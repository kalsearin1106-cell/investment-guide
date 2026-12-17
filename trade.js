import { trackFeatureUsage } from './usage.js';
import { easyCard, easyTrade } from './easy-explain.js';
import { TRADE_THEMES, TRADE_STOCK_TYPES, relatedStockEntries } from './trade-catalog.js';
export function mountTrade(root,{onAnalysis=()=>{},onFinancial=()=>{}}={}){
let disposed=false,controller=new AbortController();const events=new AbortController();const $=id=>root.querySelector('#'+id);const themes=TRADE_THEMES;root.classList.add('trade-page');root.innerHTML="\n<div class=\"notice\" id=\"notice\" role=\"status\">수출입 통계를 조회하고 있습니다.</div>\n<section class=\"heading\"><div><div class=\"eyebrow\">KOREA TRADE EXPLORER</div><h1>대한민국 수출입</h1><p>매달 발표되는 무역 흐름을 살펴보고, 관련 테마와 종목을 찾아보세요.</p></div><div class=\"month-control\"><label for=\"month\">조회 월</label><select id=\"month\"><option value=\"9\">2026년 9월</option><option value=\"8\">2026년 8월</option><option value=\"7\">2026년 7월</option></select></div></section>\n<section class=\"kpis\" aria-label=\"월별 수출입 요약\" id=\"kpis\"></section>\n<section class=\"overview\"><article class=\"card\"><div class=\"section-head\"><h2>최근 6개월 수출입 흐름</h2><div class=\"legend\"><span><i></i>수출</span><span><i></i>수입</span></div></div><div class=\"chart\" id=\"chart\"></div><div class=\"chart-note\"><span>단위: 억 달러 · 월간 전체 합계</span><span>공식 통계 조회값</span></div></article><article class=\"card insight\"><div class=\"insight-label\">통계에서 종목으로</div><h3 id=\"insight-title\"></h3><p>품목의 수출 증가와 기업의 실적은 다를 수 있어요.<br>테마를 선택한 뒤, 각 기업의 사업과 매출 구성을 함께 확인해 보세요.</p><div class=\"chips\"><button data-theme=\"semi\">반도체 ↗</button><button data-theme=\"auto\">자동차 ↗</button><button data-theme=\"beauty\">화장품 ↗</button></div></article></section>\n<section class=\"explore-head\"><div><h2>품목별 테마 탐색</h2><p>품목을 선택하면 관련 국내 상장 종목과 연결 이유를 보여드립니다.</p></div><label class=\"search\"><span aria-hidden=\"true\">⌕</span><input id=\"search\" type=\"search\" placeholder=\"테마 또는 종목명 검색\" aria-label=\"테마 또는 종목명 검색\"></label></section>\n<section class=\"explorer\"><article class=\"card theme-pane\"><div class=\"theme-toolbar\"><div class=\"segmented\" aria-label=\"통계 구분\"><button id=\"export\" class=\"active\" aria-pressed=\"true\">수출</button><button id=\"import\" aria-pressed=\"false\">수입</button></div><small>전년 동월 대비</small></div><div class=\"theme-list\" id=\"themes\"></div><div class=\"theme-foot\">대한민국 전체 수출입액 기준</div></article><article class=\"card detail\" id=\"detail\" aria-live=\"polite\"></article></section>\n<footer class=\"sources\"><p>출처: 관세청 수출입총괄 / 품목별 수출입실적<br>품목 통계는 대한민국 전체 기준입니다. 테마에 속한 개별 기업의 수출입액을 의미하지 않습니다.</p><a href=\"https://www.tradedata.go.kr/cts/index.do\" target=\"_blank\" rel=\"noopener noreferrer\">관세청 수출입무역통계 ↗</a></footer>\n";
const latest=offsetClientMonth(new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}).slice(0,7).replace('-',''),-1);
function offsetClientMonth(m,delta){const n=Number(m.slice(0,4))*12+Number(m.slice(4))-1+delta;return String(Math.floor(n/12))+String(n%12+1).padStart(2,'0')};
$('month').innerHTML=Array.from({length:Math.min(24,(Number(latest.slice(0,4))-2024)*12+Number(latest.slice(4)))},(_,i)=>offsetClientMonth(latest,-i)).map(m=>`<option value="${m}">${m.slice(0,4)}년 ${Number(m.slice(4))}월</option>`).join('');
const months=[...$('month').options].slice(0,3).reverse();
$('month').insertAdjacentHTML('afterend','<span class="archive-range">최근 월 '+months.map(o=>'<button type="button" title="'+o.textContent+'" data-archive="'+o.value+'">'+Number(o.value.slice(4))+'월</button>').join(' ')+'</span>');
for(const btn of root.querySelectorAll('[data-archive]'))btn.onclick=()=>{$('month').value=btn.dataset.archive;load(true)};
let selected='semi',direction='export',generation=0,countryGeneration=0;
let stockTheme='',stockQuery='',stockType='전체',stockPage=0,stockPageSize=6,stockGlobalQuery='';
let live={overview:null,themes:null,pending:false,overviewError:null,themeError:null},countryState={};
const countryPanel=document.createElement('section');countryPanel.id='country-block';countryPanel.className='card trade-country-panel country-block';root.querySelector('.explorer').after(countryPanel);
const availability=document.createElement('section');availability.id='availability';availability.className='availability';availability.setAttribute('aria-label','자료별 조회 상태');availability.setAttribute('aria-live','polite');root.querySelector('.notice').after(availability);
function statusBadge(status){const label={ready:'자료 있음',missing:'자료 없음',partial:'일부 자료 있음',error:'조회 실패',loading:'조회 중',idle:'조회 전'}[status]||'조회 전';return `<span class="availability-badge state-${status}">${label}</span>`}
function groupStatus(rows){if(!rows)return 'loading';if(rows.length&&rows.every(r=>r.status==='ready'))return 'ready';if(rows.some(r=>r.status==='ready'))return 'partial';if(rows.some(r=>r.status==='error'))return 'error';return 'missing'}
function renderAvailability(){
 availability.hidden=false;
 const overviewStatus=live.overview?.status||(live.overviewError?'error':'loading'),rows=live.themes?.themes;
 const themeStatus=live.themeError?'error':groupStatus(rows),count=rows?.filter(r=>r.status==='ready').length||0;
 const state=countryState[month()+'-'+selected],countryStatus=state?.pending?'loading':state?.error?'error':state?.data?groupStatus(state.data.countries):'idle';
 const themeName=themes.find(t=>t.id===selected).name,countries=state?.data?.countries,countCountries=countries?.filter(r=>r.status==='ready').length||0;
 availability.innerHTML=`<div><b>전체 수출입</b>${statusBadge(overviewStatus)}<small>${overviewStatus==='ready'?'선택한 월의 전체 통계':overviewStatus==='missing'?'선택한 월의 응답이 비어 있습니다.':overviewStatus==='error'?'연결·응답 오류':'통계 조회 중'}</small></div><div><b>품목별 통계</b>${statusBadge(themeStatus)}<small>${rows?`${count} / ${rows.length}개 테마 자료 있음`:'품목별 자료 확인 중'}</small></div><div><b>국가별 통계 · ${themeName}</b>${statusBadge(countryStatus)}<small>${countries?`${countCountries} / ${countries.length}개국 자료 있음`:'선택한 테마의 4개국 확인'}</small></div>`;
}
const signed=n=>n==null?'—':(n>0?'+':'')+n.toFixed(1)+'%';
const cls=n=>n==null?'':n>=0?'up':'down';
const money=n=>n==null?'—':(n/1e8).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
const month=()=>$('month').value;
const monthLabel=()=>`${month().slice(0,4)}년 ${Number(month().slice(4))}월`;
const escaped=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function value(t){
 {
  const row=live.themes?.themes.find(r=>r.id===t.id);
  if(!row||row.status!=='ready')return {amount:null,rate:null,status:row?.status||(live.themeError?'error':live.themes?'missing':'loading'),message:row?.message||live.themeError,scope:row?.scope};
  return {amount:row[direction],rate:row[direction+'YoY'],status:'ready',scope:row.scope,fetchedAt:row.fetchedAt};
 }

}
function shareOf(t){
 const amount=value(t).amount,total=live.overview?.totals?.[direction];
 return amount!=null&&total>0?amount/total*100:null;
}
function drawChart(history){
 const good=history.flatMap(r=>[r.export,r.import]).filter(n=>n!=null),max=Math.max(1,...good)*1.15;
 const top=Math.ceil(max/1e10)*1e10;
 const width=Math.max(220,$('chart').clientWidth),left=52,step=(width-left-8)/6,bar=Math.min(26,(step-10)/2);
 let s=`<svg viewBox="0 0 ${width} 154" role="img" aria-label="최근 6개월 수출입 금액 막대그래프">`;
 [0,1,2].forEach(i=>{const y=15+i*53;s+=`<path d="M${left} ${y}H${width-4}" stroke="var(--border)"/><text x="0" y="${y+4}">${money(top*(1-i/2))}</text>`});
 history.forEach((r,i)=>{const center=left+(i+.5)*step,x=center-bar-2;['export','import'].forEach((field,j)=>{if(r[field]!=null){const h=r[field]/top*106;s+=`<rect x="${x+j*(bar+4)}" y="${121-h}" width="${bar}" height="${h}" rx="3" fill="${j?'#b0c6ed':'#497bec'}"><title>${r.month} ${field==='export'?'수출':'수입'} ${money(r[field])}억 달러</title></rect>`}});s+=`<text x="${center}" y="145" text-anchor="middle">${Number(r.month.slice(-2))}월</text>`});
 $('chart').innerHTML=s+'</svg>';
}
function renderSummary(){
 const o=live.overview;
 const d=o?.totals;
 const er=o?.exportYoY,ir=o?.importYoY;
 const cards=[['수출액',money(d?.export),signed(er),'전년 동월 대비',cls(er)],['수입액',money(d?.import),signed(ir),'전년 동월 대비',cls(ir)],['무역수지',d?.balance==null?'—':(d.balance>0?'+':'')+money(d.balance),'수출 − 수입',d?.balance==null?'자료 확인 중':d.balance>=0?'월간 흑자':'월간 적자','blue'],['교역 규모',d?money(d.export+d.import):'—','수출 + 수입','월간 전체 합계','blue']];
 $('kpis').innerHTML=cards.map(c=>`<article class="card"><div class="kpi-label">${c[0]}${statusBadge(o?.status||(live.overviewError?'error':'loading'))}</div><div class="value">${c[1]} <small>억 달러</small></div><div class="delta"><b class="${c[4]}">${c[2]}</b>${c[3]}</div></article>`).join('');
 {let easy=$('tradeEasy');if(!easy){easy=document.createElement('div');easy.id='tradeEasy';$('kpis').after(easy);}easy.innerHTML=easyCard(easyTrade({overview:live.overview,themes:live.themes,monthNumber:Number(month().slice(4))}));}
 const history=o?.history;
 if(history)drawChart(history);else $('chart').innerHTML=`<div class="empty">${escaped(live.overviewError||'전체 통계를 조회하고 있습니다…')}</div>`;
 root.querySelector('.chart-note span:last-child').textContent='공식 통계 조회값';
 root.querySelector('.insight-label').textContent='통계에서 종목으로';
 const semi=value(themes[0]);$('insight-title').innerHTML=semi.status==='ready'?`반도체 ${direction==='export'?'수출':'수입'} ${signed(semi.rate)}<br>관련 종목은 어떤 기업일까요?`:'품목별 통계를 확인하고<br>관련 기업을 살펴보세요.';
 const notice=$('notice')||root.querySelector('.notice');notice.id='notice';
 {const info=live.pending?'자료별로 관세청 통계를 조회하고 있습니다.':'월별·품목별·국가별 통계는 제공 시점이 달라 일부 자료가 아직 모두 나오지 않았을 수 있습니다. 자료 없음은 0이 아니며, 이전 월을 선택해 확인할 수 있습니다. 연결 오류는 조회 실패로 표시합니다.';notice.innerHTML=`<span class="badge">${live.pending?'조회 중':'자료 제공 안내'}</span><span>${escaped(info)}</span><button id="reload" type="button" ${live.pending?'disabled':''}>다시 조회</button>`}
 const dates=[o?.fetchedAt,...(live.themes?.themes||[]).map(r=>r.fetchedAt)].filter(Boolean).sort();
 const fetched=dates.length?new Date(dates.at(-1)).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'조회 전';
 updateBasis(fetched);
 root.querySelector('.sources').innerHTML=`<p>출처: 관세청 수출입총괄 / 품목별 수출입실적 · 금액 단위: 미화 달러<br>조회 시각: ${escaped(fetched)} (한국 시간) · 서버 캐시 최대 6시간 · 월초 발표 잠정치와 다를 수 있습니다.<br>품목 범위는 HS코드 기준이며, 월간 발표의 산업 분류와 다를 수 있습니다.</p><a href="https://www.tradedata.go.kr/cts/index.do" target="_blank" rel="noopener noreferrer">공식 통계 안내 ↗</a>`;
 renderAvailability();
}
function render(){
 const stockFocus=$('stockSearch')===document.activeElement,stockCursor=stockFocus?[$('stockSearch').selectionStart,$('stockSearch').selectionEnd]:null;
 const q=$('search').value.trim().toLowerCase(),visible=themes.filter(t=>(t.name+' '+t.scope+' '+t.stocks.map(s=>s.slice(0,3).join(' ')).join(' ')).toLowerCase().includes(q)).sort((a,b)=>(shareOf(b)??-1)-(shareOf(a)??-1));
 if(visible.length&&!visible.some(t=>t.id===selected))selected=visible[0].id;
 ['export','import'].forEach(id=>{$(id).classList.toggle('active',direction===id);$(id).setAttribute('aria-pressed',direction===id)});
 const kindLabel=direction==='export'?'수출':'수입';
 root.querySelector('.theme-toolbar>small').textContent=`전체 ${kindLabel} 비중순`;
 root.querySelector('.theme-foot').textContent=`대한민국 전체 ${kindLabel}액 기준 · 표시된 6개 테마 외 품목도 포함`;
 $('themes').innerHTML=visible.length?visible.map(t=>{
  const v=value(t),share=shareOf(t),shareText=share==null?'—':share.toFixed(1)+'%',text=v.status==='ready'?signed(v.rate):v.status==='loading'?'조회 중':v.status==='error'?'조회 실패':'자료 없음';
  return `<button class="theme-row ${t.id===selected?'selected':''}" data-theme="${t.id}" aria-pressed="${t.id===selected}" aria-label="${t.name}, 전체 ${kindLabel} 비중 ${shareText}, ${v.status==='ready'?'전년 동월 대비 '+text:text}"><span class="theme-icon" aria-hidden="true">${t.icon}</span><span><span class="theme-name">${t.name}${statusBadge(v.status)}</span><span class="theme-sub" style="display:block">${escaped(v.scope||t.scope)}</span></span><span class="theme-metrics"><strong class="theme-share">${shareText}</strong><small>${v.amount==null?'—':money(v.amount)+'억 달러'}</small><span class="theme-growth ${cls(v.rate)}">${v.status==='ready'?'전년 대비 ':''}${text}</span></span><span class="theme-share-track" aria-hidden="true"><i style="width:${share==null?0:Math.min(100,Math.max(0,share))}%"></i></span></button>`;
 }).join(''):'<p class="empty">검색 결과가 없습니다.<br>다른 테마나 종목명을 입력해 주세요.</p>';
 if(!visible.length){$('detail').innerHTML='<p class="empty">테마를 찾으면 관련 종목을 여기에서 확인할 수 있어요.</p>';return}
 const t=themes.find(t=>t.id===selected),v=value(t),kind=direction==='export'?'수출':'수입';
 const total=live.overview?.totals?.[direction];
 const share=v.amount!=null&&total>0?(v.amount/total*100).toFixed(1):'—';
 const warning=v.status==='ready'?'':`<div class="data-warning">${escaped(v.message||(v.status==='loading'?'품목 통계를 조회하고 있습니다…':'이 월의 품목 통계가 조회되지 않습니다.'))}${v.status==='missing'&&$('month').selectedIndex<$('month').options.length-1?' <button type="button" data-prior-month>이전 달 보기</button>':''}</div>`;
 const codes=live.themes?.themes.find(r=>r.id===selected)?.codes||[];
 const overall=live.overview?.[direction+'YoY'];
 const relative=Number.isFinite(overall)&&Number.isFinite(v.rate)?v.rate-overall:null;
 const basis=relative===null?'':`<strong class="trade-relative">전년 동월 대비 전체 ${kind} ${signed(overall)} · 품목 증가율은 전체보다 ${Math.abs(relative).toFixed(1)}%p ${relative>0?'높음':relative<0?'낮음':'차이'}</strong> `;
 const mapping=`${basis}<b>통계 범위</b> &nbsp; ${escaped(v.scope||t.scope)}<br>선택한 HS코드 하위 품목을 합산합니다. 총계 행은 중복 합산하지 않습니다. ${t.id==='chemical'?'석유화학 전체가 아닌 일부 합성수지 통계입니다. ':''}테마·기업 연결은 사업 연관성에 따라 분류합니다.`;
 $('detail').innerHTML=`<div class="detail-title"><div><h2>${t.name} <span class="blue" style="font-size:14px">→ 관련 종목</span></h2><p>${monthLabel()} · ${escaped(v.scope||t.scope)} · ${kind} 기준</p></div>${statusBadge(v.status)}</div>${warning}<div class="detail-stats"><div><span>품목 ${kind}액</span><strong>${money(v.amount)} <small>억 달러</small></strong></div><div><span>전년 동월 대비</span><strong class="${cls(v.rate)}">${signed(v.rate)}</strong></div><div><span>전체 ${kind}에서 비중</span><strong>${share}<small> %</small></strong></div></div><p class="mapping">${mapping}${direction==='import'?'<br>수입 통계는 산업의 조달·수요 참고 자료이며, 아래 기업이 직접 수입했다는 뜻은 아닙니다.':''}</p><section id="relatedStocks" aria-label="관련 기업 탐색"></section><div class="detail-foot">공식 사업 자료를 바탕으로 연결 유형을 분류했습니다. 공급망·인접 산업은 해당 HS 품목 자체와 구분하며, 이 목록은 전체 기업을 망라하지 않습니다.</div>`;
 if(stockTheme!==t.id){stockTheme=t.id;stockType='전체';stockPage=0;stockQuery='';}
 if(stockGlobalQuery!==q){stockGlobalQuery=q;stockQuery=q&&!(t.name+' '+t.scope).toLowerCase().includes(q)?q:'';stockPage=0;}
 renderStocks();
 if(stockFocus){$('stockSearch').focus({preventScroll:true});try{$('stockSearch').setSelectionRange(...stockCursor);}catch{}}
 renderCountries();
 const prior=$('detail').querySelector('[data-prior-month]');
 if(prior)prior.onclick=()=>{$('month').selectedIndex++;load(true)};
 if(!countryState[month()+'-'+selected])loadCountries();
}
function renderStocks(){
 const panel=$('relatedStocks');if(!panel)return;
 const t=themes.find(t=>t.id===selected),size=window.matchMedia('(max-width:700px)').matches?4:6;
 if(stockPageSize!==size){stockPage=0;stockPageSize=size;}
 if(!panel.querySelector('#stockList')){
  const types=TRADE_STOCK_TYPES.filter(type=>t.stocks.some(s=>s[4].category===type));
  panel.innerHTML=`<div class="stock-heading"><h3>관련 국내 종목 <span class="blue">${t.stocks.length}</span></h3><span>기업별 ${direction==='export'?'수출':'수입'}액 아님</span></div><div class="stock-tools"><div class="stock-types" role="group" aria-label="기업 연결 유형">${['전체',...types].map(type=>`<button type="button" data-stock-type="${type}" aria-pressed="false">${type} <small>${type==='전체'?t.stocks.length:t.stocks.filter(s=>s[4].category===type).length}</small></button>`).join('')}</div><label class="stock-search"><span class="stock-sr-only">관련 기업명·종목코드·사업 검색</span><input type="search" id="stockSearch" placeholder="기업명·종목코드·사업 검색" value="${escaped(stockQuery)}" autocomplete="off"></label></div><p class="stock-order-note">전체 보기에서는 연결 유형을 번갈아 표시합니다.</p><div class="stock-cards" id="stockList"></div><div class="stock-pagination"><span id="stockResults" role="status"></span><div><button type="button" id="stockPrevious" aria-label="관련 기업 이전 페이지">← 이전</button><span id="stockPageLabel"></span><button type="button" id="stockNext" aria-label="관련 기업 다음 페이지">다음 →</button></div></div>`;
 }
 const entries=relatedStockEntries(t,{query:stockQuery,type:stockType}),pages=Math.max(1,Math.ceil(entries.length/stockPageSize));stockPage=Math.min(stockPage,pages-1);
 const start=stockPage*stockPageSize,shown=entries.slice(start,start+stockPageSize);
 $('stockList').innerHTML=shown.length?shown.map(({stock:s,index})=>`<article class="stock-card"><div class="stock-card-title"><b>${escaped(s[0])}</b><small>${escaped(s[1])}</small></div><div class="stock-tags"><span>${escaped(s[4].category)}</span><span class="stock-relation">${escaped(s[3])}</span></div><p class="stock-role">${escaped(s[2])}</p><a class="stock-source" href="${escaped(s[4].sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escaped(s[0])} 공식 사업 근거">사업 근거 ↗</a><div class="trade-stock-actions"><button type="button" data-stock="${index}" aria-label="${escaped(s[0])} 종목 분석">종목 분석 ↗</button><button type="button" data-financial="${index}" aria-label="${escaped(s[0])} 재무 상태">재무 상태 ↗</button></div></article>`).join(''):`<div class="stock-empty"><p>일치하는 관련 기업이 없습니다.</p><button type="button" id="stockReset">필터 초기화</button></div>`;
 panel.querySelectorAll('[data-stock-type]').forEach(button=>{const active=button.dataset.stockType===stockType;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
 $('stockResults').textContent=entries.length?`${entries.length}개 중 ${start+1}–${start+shown.length}개`:'검색 결과 0개';
 $('stockPageLabel').textContent=`${stockPage+1} / ${pages}`;
 $('stockPrevious').disabled=stockPage===0;$('stockNext').disabled=stockPage>=pages-1;
 panel.querySelector('.stock-order-note').textContent=stockType==='전체'?'연결 유형을 번갈아 표시 · 추천 순위 아님':`${stockType} 기업 · 추천 순위 아님`;
}
function renderCountries(){
 renderAvailability();
 const container=$('country-block');if(!container)return;
 const state=countryState[month()+'-'+selected];
 container.innerHTML=`<div class="country-heading"><h3>주요 4개국 ${direction==='export'?'수출':'수입'} 비교</h3><button id="countries" ${state?.pending?'disabled':''}>${state?.pending?'조회 중…':state?.data?'다시 확인':'국가별 조회'}</button></div>`;
 if(state?.error){container.innerHTML+=`<p class="data-warning">조회 실패 · ${escaped(state.error)}</p>`;return}
 if(!state?.data){container.innerHTML+=`<p class="country-note">${state?.pending?'조회 중':'조회 전'} · 미국·중국·베트남·일본</p>`;return}
 const rows=[...state.data.countries].sort((a,b)=>(b[direction]??-1)-(a[direction]??-1)),max=Math.max(1,...rows.map(r=>r[direction]||0));
 container.innerHTML+=rows.map(r=>`<div class="country-row"><span class="country-name">${escaped(r.name)}${statusBadge(r.status)}</span><div><i style="width:${(r[direction]||0)/max*100}%"></i></div><strong>${r.status==='ready'?money(r[direction])+'억 달러':r.status==='missing'?'자료 없음':'조회 실패'}</strong></div>`).join('')+`<p class="country-note">${escaped(state.data.note)} <a href="${state.data.sourceUrl}" target="_blank" rel="noopener noreferrer">출처 ↗</a></p>`;
}
async function getData(url){const response=await fetch(url,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(120000)])});const data=await response.json();if(!response.ok)throw Error(data.message||data.error?.message||'통계를 조회하지 못했습니다.');return data}
async function load(userAction=false){
 if(disposed)return;controller?.abort();controller=new AbortController();
 const token=++generation;countryGeneration++;countryState={};
 for(const btn of root.querySelectorAll('[data-archive]'))btn.setAttribute('aria-pressed',String(btn.dataset.archive===month()));
 live={overview:null,themes:null,pending:true,overviewError:null,themeError:null};renderSummary();render();
 await Promise.allSettled([
  getData('/api/trade/overview?month='+month()).then(data=>{if(disposed||token!==generation)return;live.overview=data;renderSummary();render()}).catch(e=>{if(disposed||token!==generation)return;live.overviewError=e.message;renderSummary();render()}),
  getData('/api/trade/themes?month='+month()).then(data=>{if(disposed||token!==generation)return;live.themes=data;renderSummary();render()}).catch(e=>{if(disposed||token!==generation)return;live.themeError=e.message;renderSummary();render()})
 ]);
 if(!disposed&&token===generation){live.pending=false;renderSummary();render();if(userAction&&(live.overview?.status==='ready'||live.themes?.themes.some(t=>t.status==='ready')))trackFeatureUsage('trade','run')}
}
async function loadCountries(userAction=false){
 if(disposed)return;
 const key=month()+'-'+selected,token=generation,requestId=++countryGeneration;countryState[key]={pending:true,requestId};renderCountries();
 try{const data=await getData('/api/trade/countries?month='+month()+'&theme='+selected);if(!disposed&&token===generation&&countryState[key]?.requestId===requestId){countryState[key]={data};renderCountries();if(userAction&&data.countries.some(r=>r.status==='ready'))trackFeatureUsage('trade','run')}}
 catch(e){if(!disposed&&token===generation&&countryState[key]?.requestId===requestId){countryState[key]={error:e.message};renderCountries()}}
}

{
 // Common page order: location line, title, data-basis bar, then notice and content.
 const heading=root.querySelector('.heading'),notice=$('notice');
 const location=document.createElement('div');location.className='page-location';
 location.innerHTML='<nav aria-label="현재 위치"><span>시장 흐름</span> › <b>대한민국 수출입</b></nav><span class="page-basis-tag" id="tradeBasisTag"></span>';
 const basis=document.createElement('section');basis.className='data-basis';basis.id='dataBasis';basis.setAttribute('aria-label','자료 기준');
 basis.innerHTML='<div><small>통계 기준</small><b id="basisMonth"></b></div><div><small>받아온 시각</small><b id="basisFetched"></b></div><p>월 단위 통계라 다음 달 자료가 공개되기 전까지 같은 값이 보입니다.</p>';
 root.prepend(heading);root.prepend(location);heading.after(basis);
 if(notice&&basis.nextElementSibling!==notice)basis.after(notice);
}
function updateBasis(fetched){
 const status=live.overview?.status||(live.overviewError?'error':'loading');
 $('basisMonth').textContent=`${monthLabel()} (월 단위)`;
 $('basisFetched').textContent=fetched==='조회 전'?'조회 전':`${fetched} KST`;
 $('tradeBasisTag').textContent=status==='ready'?`실제 값 · 관세청 ${monthLabel()}`:status==='missing'?'자료 없음':status==='error'?'조회 실패':'조회 중';
 $('tradeBasisTag').dataset.state=status;
}
$('month').addEventListener('change',()=>load(true));$('search').addEventListener('input',render);
$('export').onclick=()=>{direction='export';renderSummary();render();if(live.themes?.themes.some(t=>t.status==='ready'))trackFeatureUsage('trade','run')};
$('import').onclick=()=>{direction='import';renderSummary();render();if(live.themes?.themes.some(t=>t.status==='ready'))trackFeatureUsage('trade','run')};
async function openStock(index,financial){
 const s=themes.find(t=>t.id===selected).stocks[index];if(!s||disposed)return;
 const token=generation,themeId=selected;try{const data=await getData('/api/stocks?q='+encodeURIComponent(s[1])+'&market=ALL&limit=12');if(disposed||token!==generation||themeId!==selected)return;const stock=data.stocks?.find(t=>t.symbol===s[1]);if(!stock)throw Error('현재 상장 종목 목록에서 해당 종목을 확인하지 못했습니다.');financial?onFinancial(stock):onAnalysis(stock)}catch(e){if(!disposed&&token===generation&&themeId===selected&&e.name!=='AbortError')$('notice').textContent=e.message}
}
root.addEventListener('input',e=>{if(e.target.id==='stockSearch'){stockQuery=e.target.value;stockPage=0;renderStocks();}},{signal:events.signal});
root.addEventListener('click',e=>{
 const type=e.target.closest('[data-stock-type]');if(type){stockType=type.dataset.stockType;stockPage=0;renderStocks();}
 if(e.target.closest('#stockPrevious')||e.target.closest('#stockNext')){stockPage+=e.target.closest('#stockNext')?1:-1;renderStocks();}
 if(e.target.closest('#stockReset')){stockQuery='';stockType='전체';stockPage=0;$('stockSearch').value='';renderStocks();}
 const t=e.target.closest('[data-theme]');if(t&&root.contains(t)&&themes.some(theme=>theme.id===t.dataset.theme)){selected=t.dataset.theme;stockTheme='';stockGlobalQuery='';$('search').value='';render();if(value(themes.find(t=>t.id===selected)).status==='ready')trackFeatureUsage('trade','run')}
 if(e.target.closest('#reload'))load(true);if(e.target.closest('#countries'))loadCountries(true);
 const b=e.target.closest('[data-stock]'),f=e.target.closest('[data-financial]');if(b)void openStock(Number(b.dataset.stock),false);if(f)void openStock(Number(f.dataset.financial),true);
},{signal:events.signal});
void load();
let chartWidth=0;const chartResize=new ResizeObserver(entries=>{const width=entries[0].contentRect.width;if(Math.abs(width-chartWidth)<1)return;chartWidth=width;if(!disposed){if(live.overview?.history)drawChart(live.overview.history);renderStocks();}});chartResize.observe($('chart'));
return ()=>{disposed=true;generation++;controller.abort();events.abort();chartResize.disconnect();root.classList.remove('trade-page')};

}
