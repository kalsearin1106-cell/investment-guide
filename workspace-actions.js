// Local filtering leaves all record identifiers, callbacks and order untouched.
const locale=(ko,en)=>document.documentElement.lang==='en'?en:ko;
export function filterList(container,selector,target,kind){
 const items=[...container.querySelectorAll(selector)];
 if(!items.length||!target)return;
 const bar=document.createElement('div');bar.className='list-find';bar.dataset.find=kind;
 bar.innerHTML='<input type="search" maxlength="100"><span role="status"></span><button type="button" hidden>×</button>';
 const input=bar.querySelector('input'),label=bar.querySelector('span'),clear=bar.querySelector('button');
 const searchName=locale('이름·종목·메모 찾기','Search name, symbol or notes');
 input.placeholder=kind==='watch'?locale('종목명·코드 찾기','Search stock or ticker'):searchName;
 input.setAttribute('aria-label',input.placeholder);
 clear.setAttribute('aria-label',locale('검색어 지우기','Clear search'));
 const normalize=s=>s.toLowerCase().replace(/\s+/g,'').normalize('NFC');
 function apply(){
  const q=normalize(input.value);
  let n=0;
  for(const row of items){
   const match=normalize(row.textContent).includes(q);
   row.toggleAttribute('data-filtered-out',!match);
   if(match)n++;
  }
  label.textContent=n?n+' / '+items.length:locale('결과 없음','No results');
  clear.hidden=!q;
 }
 input.oninput=apply;
 clear.onclick=()=>{input.value='';apply();input.focus()};
 target.before(bar);apply();
}
export function settingsFeedback(form){
 const cost=document.createElement('output');cost.className='field-result';cost.id='roundTripExample';
 form.querySelector('#resetCostSettings').before(cost);
 const weights=document.createElement('output');weights.className='field-result';weights.id='weightExample';
 form.querySelector('#resetAnalysisSettings').before(weights);
 return ()=>{
  const values=keys=>keys.map(key=>form.elements[key]).map(e=>e.checkValidity()&&e.value!==''?e.valueAsNumber:NaN);
  const [fee,slip]=values(['fee','slippage']),round=2*(fee+slip);
  cost.textContent=Number.isFinite(round)?locale(`편도 수수료와 슬리피지를 각각 두 번 적용합니다. 왕복 ${round.toFixed(2)}%p · 비용 전 +3.00%라면 비용 후 ${(3-round).toFixed(2)}%`,`Two legs × (fee + slippage) = ${round.toFixed(2)} pp. A 3% move leaves ${(3-round).toFixed(2)}%.`):locale('각 비용에 0~5%를 입력하세요.','Enter 0 to 5% for each cost.');
  const raw=values(['price','volume','volatility','indicator']),sum=raw.reduce((a,b)=>a+b,0);
  weights.textContent=sum>0?locale('점수 반영 비율　','Score weights　')+raw.map((n,i)=>locale(['가격','거래량','변동폭','이평선'][i],['Price','Volume','Volatility','MA'][i])+' '+(n/sum*100).toFixed(1)+'%').join(' · '):locale('0~10 사이에서 최소 한 항목을 0보다 크게 설정하세요.','Use values from 0 to 10 with at least one positive weight.');
 };
}
export function initActions(){
 const main=document.querySelector('main'),notice=main.querySelector('.ws-notice');
 const open=document.createElement('button');
 open.type='button';open.className='work-launch';open.setAttribute('aria-haspopup','dialog');
 open.innerHTML='<span></span><kbd>Alt K</kbd>';
 const localize=()=>{open.firstChild.textContent=locale('빠른 이동','Go to')};
 window.addEventListener('language-rendered',localize);localize();
 notice.querySelector('[data-ws-review]').before(open);
 const dlg=document.createElement('dialog');dlg.className='work-finder';dlg.setAttribute('aria-labelledby','findTitle');
 dlg.innerHTML='<header><h2 id="findTitle">빠른 이동</h2><button type="button" data-close>×</button></header><input type="search" autocomplete="off" maxlength="70"><div role="status"></div><div class="work-list"></div>';
 document.body.append(dlg);
 const input=dlg.querySelector('input'),list=dlg.querySelector('.work-list'),status=dlg.querySelector('[role=status]');
 const targets=[
 ['home','홈','Home'],['analysis','종목 분석','Stock chart'],['financial','재무 상태','Financials'],['trade','대한민국 수출입','Trade'],
 ['pattern','패턴 검색','Pattern search'],['backtest','백테스트','Backtest'],['saved','저장된 분석','Saved analyses'],['recent','최근 활동','Recent activity'],
 ['portfolio','포트폴리오','Portfolio'],['watchlist','관심 종목','Watchlist'],['my-pattern-analysis','분석 메모','Journal'],['mypage','마이페이지','My account'],['settings','설정','Preferences'],
 ['data-quality','거래정지 · 자료 확인','Trading halts'],['/company-report','기업 리포트','Company reports'],
 ['/guide.html','사용 가이드','Guide']
 ];
 function draw(){
  const keyText=s=>s.toLowerCase().replace(/[\s·.,/!_-]/g,'');
  const q=keyText(input.value);
  const current=document.querySelector('#technicalChart');
  const choices=current?[
   ['!flow','종합 해석','Summary'],['!frames','일·주·월봉 비교','Compare intervals'],['!risk','최대 낙폭과 기준선','Drawdown and levels'],
   ...Object.entries({ma5:'MA 5',ma20:'MA 20',ma60:'MA 60',ma120:'MA 120',volume:'거래량',macd:'MACD',rsi:'RSI',bollinger:'볼린저밴드',ichimoku:'일목균형표'}).map(([id,n])=>['!'+id,n+' 해석',id.toUpperCase()+' reading'])]:[];
  list.replaceChildren();
  for(const [id,ko,en] of [...choices,...targets]){
   if(id==='/company-report'&&!document.querySelector('.sidebar a[href="/company-report"]:not([hidden])'))continue;
   if(!keyText([id,ko,en].join('')).includes(q))continue;
   const b=document.createElement('button');b.type='button';b.dataset.destination=id;
   const mark=document.createElement('small');mark.textContent=id.startsWith('!')?locale('현재 구간','This range'):locale('메뉴','Menu');
   b.append(mark,locale(ko,en));b.onclick=()=>{
     dlg.close();
     if(id.startsWith('!')){
       const key=id.slice(1);
       if(key==='risk'||key==='frames'){
         document.querySelector('[data-inspect=flow]')?.click();
         document.querySelector('.read-nav [data-read="'+key+'"]')?.click();
       }else document.querySelector('[data-inspect="'+key+'"]')?.click();
     }
     else if(id.startsWith('/'))location.assign(id);
     else if(id==='recent'||id==='data-quality')window.dispatchEvent(new CustomEvent('workspace-go',{detail:id}));
     else document.querySelector('.sidebar [data-view="'+id+'"]')?.click();
   };
   list.append(b);
  }
  status.textContent=list.childElementCount?locale('↑ ↓ 선택　Enter 열기　Esc 닫기','↑ ↓ select · Enter open · Esc close'):locale('해당 메뉴가 없습니다. 종목은 상단 통합검색에서 찾으세요.','No matching tools. Use the stock search for tickers.');
  list.scrollTop=0;
 }
 function show(){
  if(document.querySelector('dialog[open]'))return;
  dlg.querySelector('#findTitle').textContent=locale('빠른 이동','Go to');
  input.value='';input.placeholder=locale('메뉴 또는 지표 검색','Search tools or menus');input.setAttribute('aria-label',input.placeholder);
  dlg.querySelector('[data-close]').setAttribute('aria-label',locale('닫기','Close'));
  draw();dlg.showModal();input.focus();
 }
 dlg.querySelector('[data-close]').onclick=()=>dlg.close();open.onclick=show;input.oninput=draw;
 dlg.onkeydown=e=>{
  if(e.key==='Enter'&&e.target===input&&!e.isComposing){e.preventDefault();list.firstChild?.click();return}
  if(['ArrowUp','ArrowDown'].includes(e.key)&&!e.isComposing){
   const group=[input,...list.children],i=group.indexOf(e.target);e.preventDefault();
   group[(i+(e.key==='ArrowDown'?1:-1)+group.length)%group.length].focus();
  }
 };
 document.addEventListener('keydown',e=>{if(e.altKey&&e.code==='KeyK'&&!e.repeat){e.preventDefault();show()}});
}
