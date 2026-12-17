import {trackFeatureUsage} from './usage.js';
import {account} from './account.js';
import {initActions} from './workspace-actions.js';
import {readingView,refreshReading} from './signal-panel.js';
// Presentation adapter. Existing handlers, formulas and data formats are reused.
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const host=$('#featureView'),main=$('main');
const landing=new URLSearchParams(location.search).get('reading');
const startReading=['flow','risk','frames','ma5','ma20','ma60','ma120','volume','macd','rsi','bollinger','ichimoku'].includes(landing);
let selected=startReading?'summary':'tools',mobileView=startReading?'panel':'chart',collapsed=false,help=false,lastCard=null;
let openReading=startReading;
const names={ma5:'MA 5 · 단기 평균선',ma20:'MA 20 · 중기 평균선',ma60:'MA 60 · 장기 평균선',ma120:'MA 120 · 초장기 평균선',bollinger:'볼린저밴드',ichimoku:'일목균형표',volume:'거래량',macd:'MACD · 추세 강도',rsi:'RSI · 과열·침체'};
const notice=document.createElement('div');notice.className='ws-notice';notice.innerHTML='<span><b>투자 길잡이</b><span class="ws-account"><span data-locale="ko"> · 분석 도구</span><span data-locale="en"> · Research tools</span></span></span><button type="button" data-ws-review><span data-locale="ko">사용 가이드 ↗</span><span data-locale="en">Guide ↗</span></button>';
const tabs=document.createElement('nav');tabs.className='workspace-tabs';tabs.setAttribute('aria-label','분석 작업');
tabs.innerHTML=[['analysis','차트 분석'],['pattern','패턴 탐색'],['backtest','백테스트'],['financial','재무 분석'],['saved','저장한 분석']].map(([id,name])=>`<button type="button" data-ws-view="${id}">${name}</button>`).join('');
main.prepend(tabs);main.prepend(notice);initActions();
const topbar=$('.topbar');
const search=$('.global-search');
const searchToggle=document.createElement('button');
searchToggle.type='button';
searchToggle.className='icon-button ws-mini-search';
searchToggle.innerHTML='<span class="material-symbols-rounded" aria-hidden="true">search</span>';
searchToggle.setAttribute('aria-label','종목 검색');
searchToggle.setAttribute('aria-expanded','false');
searchToggle.setAttribute('aria-controls','globalSearch');
search.before(searchToggle);
function miniSearch(open){
 topbar.classList.toggle('ws-search-open',open);
 searchToggle.setAttribute('aria-expanded',String(open));
 if(open)$('#globalSearch').focus();
}
searchToggle.onclick=()=>miniSearch(!topbar.classList.contains('ws-search-open'));
document.addEventListener('click',event=>{
 if(event.target.closest('.ws-mini-search'))return;
 if(!event.target.closest('.global-search')||event.target.closest('[data-symbol]'))miniSearch(false);
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&topbar.classList.contains('ws-search-open')){miniSearch(false);searchToggle.focus();}
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&searchToggle.getClientRects().length){event.preventDefault();miniSearch(true)}
});
tabs.onclick=e=>{const b=e.target.closest('[data-ws-view]');if(b)$(`.sidebar [data-view="${b.dataset.wsView}"]`)?.click();};
const extra=document.createElement('div');extra.className='market-nav-common ws-extra-nav';extra.innerHTML='<a class="nav-item" href="/guide.html"><span class="material-symbols-rounded">help</span><span>사용 가이드</span></a>';$('.sidebar nav').append(extra);
$('[data-ws-review]').onclick=()=>window.open('/guide.html','_blank','noopener,noreferrer');
const isMobile=()=>document.documentElement.dataset.appLayout==='mobile';
function syncPanel(){
 if(!host.classList.contains('workspace-analysis'))return;
 host.dataset.wsActivePanel=selected;host.dataset.wsCollapsed=String(collapsed);host.dataset.wsMobile=mobileView;
 $$('[data-ws-panel]',host).forEach(b=>{const active=b.dataset.wsPanel===selected;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;});
 $$('[data-ws-pane]',host).forEach(p=>{const hide=p.dataset.wsPane!==selected;if(p.hidden!==hide)p.hidden=hide;});
 $$('[data-ws-mobile-view]',host).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.wsMobileView===mobileView)));
 const detail=$('#technicalDetails',host);if(detail&&selected==='evidence'&&detail.hidden)detail.hidden=false;
 const drawer=$('#toolsDrawer',host);if(drawer&&drawer.hidden)drawer.hidden=false;
 const menu=$('.ws-actions-menu',host);if(menu){const mode=isMobile()?'mobile':'pc';if(menu.dataset.mode!==mode){menu.dataset.mode=mode;menu.open=mode==='pc';const png=$('#downloadChart',host);if(png){if(mode==='mobile')$('.header-actions',menu).append(png);else $('[data-ws-expand]',host).before(png);}}}
 const button=$('[data-ws-help]',host);if(button){const label=help?'설명 접기':'설명 보기';if(button.dataset.help!==String(help)){button.dataset.help=String(help);button.textContent=label;}button.setAttribute('aria-pressed',String(help));}
 host.classList.toggle('ws-tool-help',help);
}
function selectPanel(id,focus=false){selected=id;collapsed=false;if(isMobile())mobileView='panel';syncPanel();if(focus)$(`[data-ws-panel="${id}"]`,host)?.focus({preventScroll:true});}
function buildAnalysis(){
 const card=$('.chart-card',host),layout=$('.analysis-layout',host),drawer=$('#toolsDrawer',host),insight=$('#technicalInsight',host),detail=$('#technicalDetails',host);
 if(!card||!layout||!drawer||!insight||!detail)return;
 if(card===lastCard){syncPanel();return;}lastCard=card;
 const inspector=document.createElement('aside');inspector.className='ws-inspector';inspector.setAttribute('aria-label','분석 보조 패널');
 inspector.innerHTML='<div class="ws-inspector-heading"><span>분석 패널</span><button type="button" class="read-jump" data-inspect="flow"></button><button type="button" data-ws-collapse aria-label="분석 패널 접기"><span class="material-symbols-rounded">right_panel_close</span></button></div><div class="ws-inspector-tabs" role="tablist" aria-label="분석 패널 보기">'+[['tools','지표','tune'],['summary','해석','article'],['colors','색상','palette'],['evidence','근거','fact_check']].map(([id,label,icon])=>`<button type="button" role="tab" id="wsTab-${id}" aria-controls="wsPane-${id}" data-ws-panel="${id}"><span class="material-symbols-rounded">${icon}</span>${label}${id==='tools'?'<b>9</b>':''}</button>`).join('')+'</div><div class="ws-inspector-body">'+['tools','summary','colors','evidence'].map(id=>`<section id="wsPane-${id}" role="tabpanel" aria-labelledby="wsTab-${id}" data-ws-pane="${id}"></section>`).join('')+'</div>';
 layout.append(inspector);
 const priceToggle=document.createElement('button');
 priceToggle.type='button';priceToggle.className='ws-price-toggle';
 priceToggle.setAttribute('aria-controls','analysisPriceComparison');
 priceToggle.setAttribute('aria-expanded','false');
 priceToggle.textContent='구간 가격 ▾';
 priceToggle.onclick=()=>{
  const show=priceToggle.getAttribute('aria-expanded')==='false';
  priceToggle.setAttribute('aria-expanded',String(show));
  priceToggle.textContent=show?'가격 접기 ▴':'구간 가격 ▾';
  card.classList.toggle('ws-prices-open',show);
 };
 card.prepend(priceToggle);
 const tools=$('[data-ws-pane="tools"]',inspector);tools.innerHTML='<div class="ws-panel-intro"><div><strong>표시 중 <span class="ws-count"></span></strong><small>오른쪽 값으로 해석 보기 · MACD와 RSI는 택 1</small></div><button type="button" data-ws-help>설명 보기</button></div>';tools.append(drawer);
 const colors=$('[data-ws-pane="colors"]',inspector);colors.innerHTML='<div class="ws-panel-intro"><div><strong>차트 색상</strong><small>변경하면 차트에 바로 반영됩니다.</small></div></div><h4>기술 지표</h4><div class="ws-indicator-colors"></div>';
 $$('.tool-setting-row',drawer).forEach(row=>{const key=$('[data-tool-toggle]',row)?.dataset.toolToggle,strong=$('strong',row),label=$('label',row);if(strong)strong.textContent=names[key];if(label){const line=document.createElement('div');line.className='ws-color-row';const text=document.createElement('span');text.textContent=names[key];line.append(text,label);$('.ws-indicator-colors',colors).append(line);}});
 const buttons=$$('[data-tool-toggle]',drawer);
 const count=buttons.filter(b=>b.getAttribute('aria-pressed')==='true').length;
 $('.ws-count',inspector).textContent=count+' / '+buttons.length;
 for(const b of buttons){
  const key=b.dataset.toolToggle;
  const swatch=document.createElement('i');swatch.className='ws-line-key';swatch.setAttribute('aria-hidden','true');swatch.dataset.line=key;
  b.append(swatch);
  const value=document.createElement('button');
  value.type='button';value.dataset.inspect=key;value.className='read-value';
  b.after(value);
 }
 function syncSwatches(){
  for(const sample of $$('.ws-line-key',drawer)){
   const key=sample.dataset.line==='volume'?'volumeRise':sample.dataset.line;
   const input=$('[data-color-key="'+key+'"]',inspector);
   if(input)sample.style.setProperty('--swatch',input.value);
  }
 }
 inspector.addEventListener('input',syncSwatches);
 const candleColors=$('.candle-color-settings',drawer);if(candleColors)colors.append(candleColors);syncSwatches();
 $('[data-ws-pane="summary"]',inspector).append(insight);$('[data-ws-pane="evidence"]',inspector).append(detail);
 const toolbar=$('.analysis-toolbar',host);if(toolbar&&!$('[data-ws-expand]',toolbar)){const b=document.createElement('button');b.className='ws-inspector-open';b.type='button';b.dataset.wsExpand='';b.innerHTML='<span class="material-symbols-rounded">right_panel_open</span> 분석 패널';toolbar.append(b);}
 const switcher=document.createElement('div');switcher.className='ws-mobile-switch';switcher.setAttribute('aria-label','모바일 작업 영역');switcher.innerHTML='<button type="button" data-ws-mobile-view="chart">차트</button><button type="button" data-ws-mobile-view="panel">지표 · 분석</button>';$('.feature-header',host).after(switcher);
 const actions=$('.feature-header>.header-actions',host);if(actions){const menu=document.createElement('details');menu.className='ws-actions-menu';menu.innerHTML='<summary>분석 작업 ⋯</summary>';actions.before(menu);menu.append(actions);}
 syncPanel();refreshReading();
 if(openReading&&insight.querySelector('.read-now')){openReading=false;readingView(landing)}
}
let scheduled=false;
let observedChart;
const chartResize=new ResizeObserver(fitChartLabels);
function fitChartLabels(){
 const svg=$('#technicalChart>svg',host);
 if(svg!==observedChart){
  chartResize.disconnect();observedChart=svg;if(svg)chartResize.observe(svg);
 }
 if(!svg||!svg.clientHeight||!svg.clientWidth)return;
 svg.setAttribute('preserveAspectRatio','none');
 const box=svg.viewBox.baseVal, sy=box.height/svg.clientHeight, sx=box.width/svg.clientWidth;
 const height=svg.clientHeight;
 for(const t of $$('text',svg)){
  const x=Number(t.getAttribute('x')), y=Number(t.getAttribute('y'));
  const dateTick=t.matches('.chart-axis[text-anchor=middle]');
  const priceTick=t.matches('.chart-axis[text-anchor=end]');
  const width=t.getComputedTextLength();
  let screenX=x/sx,screenY=y/sy;
  if(dateTick){
   screenX=Math.max(width/2+1,Math.min(screenX,svg.clientWidth-width/2-1));
   screenY+=height<310?5:2;
  }
  if(priceTick)screenX=Math.max(width+1,screenX);
  if(height<200&&priceTick){
   const ticks=Array.from(svg.querySelectorAll('.chart-axis[text-anchor=end]'));
   t.style.display=ticks.indexOf(t)%2?'none':'';
  }else if(priceTick)t.style.display='';
  if(height<200&&dateTick)screenY=y/sy+4;
  if(t.classList.contains('panel-label')){
   if(y<box.height*.8)screenY+=height<305?3:0;
   else screenY=height-4;
  }
  screenY=Math.max(13,Math.min(screenY,height-3));
  t.setAttribute('transform','translate('+(screenX*sx)+' '+(screenY*sy)+') scale('+sx+' '+sy+') translate('+(-x)+' '+(-y)+')');
 }
}
function enhance(){scheduled=false;const analysis=!!$('#technicalChart',host);host.classList.toggle('workspace-analysis',analysis);document.body.classList.toggle('ws-analysis-active',analysis);if(analysis)buildAnalysis();else lastCard=null;const current=$('.sidebar [data-view].active')?.dataset.view;$$('[data-ws-view]',tabs).forEach(b=>{b.classList.toggle('active',b.dataset.wsView===current);b.setAttribute('aria-current',b.dataset.wsView===current?'page':'false');});fitChartLabels();}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(enhance);}}
new MutationObserver(schedule).observe(host,{childList:true,subtree:true});
new ResizeObserver(fitChartLabels).observe(host);
document.fonts.ready.then(schedule);
host.addEventListener('click',e=>{
 const read=e.target.closest('[data-inspect],[data-read]');
 if(read){
   const k=read.dataset.inspect||read.dataset.read;
   selectPanel('summary');readingView(k);if(e.isTrusted)trackFeatureUsage('technical-reading','view');
   (host.querySelector('.read-now .read-back')||host.querySelector('.read-now .read-nav [aria-pressed=true]'))?.focus({preventScroll:true});
   return;
 }
 const tab=e.target.closest('[data-ws-panel]');if(tab){selectPanel(tab.dataset.wsPanel);if(e.isTrusted&&tab.dataset.wsPanel==='summary')trackFeatureUsage('technical-reading','view')}if(e.target.closest('[data-ws-help]')){help=!help;syncPanel();}if(e.target.closest('[data-ws-collapse]')){if(isMobile())mobileView='chart';else collapsed=true;syncPanel();}if(e.target.closest('[data-ws-expand]')){collapsed=false;mobileView='panel';syncPanel();}const mobile=e.target.closest('[data-ws-mobile-view]');if(mobile){mobileView=mobile.dataset.wsMobileView;syncPanel();}if(e.target.closest('#openTools'))selectPanel('tools');if(e.target.closest('#closeTools'))selectPanel('summary');if(e.target.closest('.analysis-detail-link'))selectPanel('evidence');});
host.addEventListener('keydown',e=>{if(!e.target.closest('[data-ws-panel]')||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const ids=['tools','summary','colors','evidence'];let i=ids.indexOf(selected);i=e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4;selectPanel(ids[i],true);});
window.addEventListener('resize',schedule);new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-app-layout']});
function firstChart(){if(history.state?.stock?.symbol)return;if(!['#stock-analysis','#analysis'].includes(location.hash))return;window.dispatchEvent(new CustomEvent('open-stock-analysis',{detail:{symbol:'005930',name:'삼성전자',market:'KOSPI'}}));}
if(window.mplAnalysisReady)firstChart();else window.addEventListener('analysis-ready',firstChart,{once:true});
