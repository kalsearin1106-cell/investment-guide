
import {mountFocusPages,parseFocusRoute,reuseFocusRoute} from './focus-pages.js';
import {createRecentResultCache} from './recent-result-cache.js';
import {encodeAccountResult,decodeAccountResult,fitAccountResults,RESULT_LIMITS} from './account-result-snapshot.js';
import {mountPatternWorkbench,compactPatternComparison} from './pattern-workbench.js';
import {readingProposals} from './reading-proposals.js';
import {indicators,bandRegime,chartIndicators,readPeriods,quoteUnit} from './signal-model.js';
import {filterList,settingsFeedback} from './workspace-actions.js';
import {renderReading} from './signal-panel.js';
import {interpretIchimoku} from './ichimoku.js';
import {explainTechnicalTools} from './technical-explanations.js';
import { trackUsage } from './usage.js';
import { easyCard, easyAnalysis, easyPatternSearch } from './easy-explain.js';
import { marketOptionsHtml, getSearchMarket, syncSearchMarketControls } from './market-search.js';
import { resolveAnalysisPrices } from './analysis-prices.js';
import {prepareSvgExport} from './chart-export.js';
import {aggregateCandles as aggregate,sessionCalendarDate} from './candle-periods.js';


import { createRecordId } from './browser-id.js';


import { mountBacktest, lineChart } from './backtest.js';


import { themePresets } from './backtest-model.js';


import { mountPatternCharts, patternDataInfo } from './pattern-charts.js';


import { importance, ratios, weightKeys, weightLabels, patternScore, defaultPatterns, defaultPatternCandles } from './pattern-model.js';


import { account, storage, initializeAccount, persist, rememberChart, restoreChart, importLegacy, logout, showJournalForm, showWithdrawalDialog } from './account.js';


import { portfolioSummary, openPortfolio } from './portfolio.js';


import { mountFinancial } from './financial.js';
import { mountTrade } from './trade.js';
import { trackFeatureUsage } from './usage.js';


await initializeAccount();


trackUsage('page_view', {view:'home'});


if (account.user?.isAdmin) {


  const link=document.createElement('a');link.className='nav-item';link.href='/admin.html';


  link.innerHTML='<span class="material-symbols-rounded" aria-hidden="true">admin_panel_settings</span><span>운영 현황</span>';


  document.querySelector('.sidebar nav').append(link);


}


// Display preferences belong to this browser, independently of analysis/account data.


const displaySizes = [{value:16,label:'작게'},{value:18,label:'기본'},{value:22,label:'크게'},{value:26,label:'아주 크게'},{value:32,label:'최대'}];


const displayKey = 'mpl-display-font-size';


let displaySize = 18;


try { const saved=Number(localStorage.getItem(displayKey)); if(displaySizes.some(size=>size.value===saved))displaySize=saved; } catch {}





function displaySizeLabel(value) {


  return displaySizes.find(size=>size.value===value)?.label||'기본';


}


function syncHomeDisplayShortcut() {


  const trigger=document.querySelector('#homeDisplayShortcut');


  if(!trigger)return;


  const label=`글씨 크기 조절, 현재 ${displaySizeLabel(displaySize)}`;


  trigger.setAttribute('aria-label',label);


  trigger.title=label;


}


function applyDisplaySize(value) {


  displaySize=value;


  document.documentElement.style.setProperty('--reading-size',`${value}px`);


  document.documentElement.style.setProperty('--reading-scale',String(value/16));


  document.documentElement.dataset.readingSize=String(value);


  refreshReadableCharts();


  syncHomeDisplayShortcut();


}





function mountHomeDisplayShortcut() {


  const trigger=document.querySelector('#homeDisplayShortcut');


  const dialog=document.querySelector('#homeDisplaySizeDialog');


  const optionList=document.querySelector('#homeDisplaySizeOptions');


  if(!trigger||!dialog||!optionList)return;


  const preview=document.querySelector('#homeDisplaySizePreview');


  const status=document.querySelector('#homeDisplaySizeStatus');


  let draftSize=displaySize;


  const render=()=>{


    draftSize=displaySize;


    optionList.innerHTML=displaySizes.map(size=>`<label class="home-display-option"><input type="radio" name="homeDisplaySize" value="${size.value}" ${size.value===draftSize?'checked':''}><span class="home-display-option-sample" aria-hidden="true" style="--option-font-size:${size.value}px">가A</span><span class="home-display-option-label">${size.label}</span><small>${size.value}px</small></label>`).join('');


    preview.style.setProperty('font-size',`${draftSize}px`,'important');


  };


  trigger.addEventListener('click',()=>{


    render();status.textContent='';dialog.showModal();trigger.setAttribute('aria-expanded','true');


  });


  optionList.addEventListener('change',event=>{


    const input=event.target.closest('input[name="homeDisplaySize"]');if(!input)return;


    draftSize=Number(input.value);preview.style.setProperty('font-size',`${draftSize}px`,'important');status.textContent=`${displaySizeLabel(draftSize)} 크기 미리보기입니다.`;


  });


  dialog.querySelector('[data-close-display-size]').addEventListener('click',()=>dialog.close());


  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});


  dialog.addEventListener('close',()=>trigger.setAttribute('aria-expanded','false'));


  dialog.querySelector('#applyHomeDisplaySize').addEventListener('click',()=>{


    try { localStorage.setItem(displayKey,String(draftSize));applyDisplaySize(draftSize);dialog.close(); }


    catch { status.textContent='저장하지 못했습니다. 브라우저의 저장소 설정을 확인하고 다시 시도해 주세요.'; }


  });


}


// Grow body copy fully, but keep headings/numbers proportional rather than doubling them.


// Use the loaded CSS rules so future screen components inherit the same preference.


function installReadableTypography() {


  const selectors=text=>{


    const result=[];let depth=0,start=0;


    for(let i=0;i<text.length;i++){


      if(text[i]==='('||text[i]==='[')depth++;


      else if(text[i]===')'||text[i]===']')depth--;


      else if(text[i]===','&&depth===0){result.push(text.slice(start,i));start=i+1;}


    }


    result.push(text.slice(start));return result;


  };


  const walk=rules=>[...rules].map(rule=>{


    if(rule.type===CSSRule.STYLE_RULE){


      const value=rule.style.fontSize;


      if(!/^\d+(?:\.\d+)?px$/.test(value)||parseFloat(value)===0||/chart-axis|panel-label/.test(rule.selectorText))return '';


      // This fixed-size header control has deliberately compact text; don't scale it with page copy.
      const selector=selectors(rule.selectorText).filter(s=>! /::|:(before|after)\b/.test(s)&&! /\.home-display-shortcut|\.layout-mode-toggle|\.topbar-lang|\.theme-toggle|\.layout-header-switch/.test(s)).map(s=>`${s.trim()}:where(:not(.material-symbols-rounded))`).join(',');


      if(!selector)return '';


      const baseSize=parseFloat(value);


      const scaled=baseSize>16


        ? `max(${value},calc(var(--reading-size,18px) + ${(baseSize-16)*.75}px))`


        : `max(calc(${value} * var(--reading-scale,1.125)),calc(var(--reading-size,18px) * .85))`;


      return `${selector}{font-size:${scaled}${rule.style.getPropertyPriority('font-size')?'!important':''};}`;


    }


    if(rule.type===CSSRule.MEDIA_RULE)return `@media ${rule.conditionText}{${walk(rule.cssRules)}}`;


    if(rule.type===CSSRule.SUPPORTS_RULE)return `@supports ${rule.conditionText}{${walk(rule.cssRules)}}`;


    return '';


  }).join('\n');


  const style=document.createElement('style');style.id='readableTypography';


  style.textContent=[...document.styleSheets].map(sheet=>{try{return walk(sheet.cssRules)}catch{return ''}}).join('\n');


  document.head.append(style);


}





function refreshReadableCharts(scope = document) {


  scope.querySelectorAll('svg[viewBox]').forEach(svg=>{


    if(!svg.querySelector('text')||svg.closest('.display-sample'))return;


    if (svg.closest('#technicalChart')) {


      svg.style.minWidth = '0';


      svg.parentElement.classList.remove('readable-chart-scroll');


      svg.parentElement.removeAttribute('tabindex');


      svg.parentElement.setAttribute('aria-label','전체 기간 차트 · 드래그하여 분석 구간 선택');


      return;


    }


    // Easy mode shows the whole reference interval within its card.


    if (svg.closest('.pattern-v,.btv')) {


      svg.style.minWidth = '0';


      svg.parentElement.classList.remove('readable-chart-scroll');


      svg.parentElement.removeAttribute('tabindex');


      svg.parentElement.setAttribute('aria-label','전체 구간 차트 · 가로 스크롤 없이 표시');


      return;


    }


    const width=svg.viewBox.baseVal.width;if(!width)return;


    const nativeSizes=[...svg.querySelectorAll('text')].map(t=>parseFloat(getComputedStyle(t).fontSize)).filter(n=>n>0);


    const smallest=Math.min(...nativeSizes);if(!Number.isFinite(smallest))return;


    // Scale the entire chart, preserving label margins, pointer coordinates and tick spacing.


    svg.style.minWidth=`${Math.ceil(width * displaySize * .85 / smallest)}px`;


    svg.parentElement.classList.add('readable-chart-scroll');


    if(!svg.parentElement.hasAttribute('tabindex'))svg.parentElement.tabIndex=0;


    svg.parentElement.setAttribute('aria-label','차트 · 좌우로 이동해 전체 구간 확인');


  });


}


if(!document.querySelector('#readableTypographyStyles'))installReadableTypography();


applyDisplaySize(displaySize);


mountHomeDisplayShortcut();


let chartRefreshPending=false;


new MutationObserver(()=>{


  if(chartRefreshPending)return;chartRefreshPending=true;


  requestAnimationFrame(()=>{chartRefreshPending=false;refreshReadableCharts()});


}).observe(document.querySelector('main'),{childList:true,subtree:true});


window.addEventListener('storage',event=>{if(event.key===displayKey){const next=Number(event.newValue)||18;if(displaySizes.some(s=>s.value===next)){applyDisplaySize(next);if(!document.querySelector('#displaySettingsPanel')?.hidden&&document.querySelector('#settingsForm'))openSettings();}}});


const featureView = document.querySelector('#featureView');


let viewRevision = 0;
let replaying=false;
function visit(view){
 const current=location.hash.slice(1).split('/')[0];
 const same=current===view||(current==='stock-analysis'&&view==='analysis');
 const symbol=state.stock?.symbol;
 const changed=same&&view==='analysis'&&symbol&&history.state?.stock?.symbol&&history.state.stock.symbol!==symbol;
 const push=!replaying&&current&&(!same||changed);
 const entry={view,stock:state.stock&&{name:state.stock.name,symbol,market:state.stock.market,currency:state.stock.currency}};
 history[push?'pushState':'replaceState'](entry,'','#'+view);
 featureView.scrollTop=0;
}
function rememberRange(){
 if(location.hash!=='#analysis'||!state.stock||!state.selection)return;
 const info={...history.state,selection:[...state.selection],timeframe:state.timeframe,chartType:state.chartType};
 if(JSON.stringify(info)!==JSON.stringify(history.state))history.replaceState(info,'',location.href);
}
function restorePage(){
 const view=location.hash.slice(1)||'home',entry=history.state;
 replaying=true;
 try{
  if((view==='analysis'||view==='stock-analysis')&&entry?.stock){
    if(entry.timeframe)state.timeframe=entry.timeframe;
    if(entry.chartType)state.chartType=entry.chartType;
    return openAnalysis(entry.stock,entry.selection,true);
  }
  if(view==='financial'&&entry?.stock)return openFinancial(entry.stock);
  return navigate(view);
 }finally{replaying=false}
}


const dashboardSections = [...document.querySelectorAll('main > section:not(#featureView),main > .home-advanced')];


const pageTitle = document.querySelector('.topbar h1');











const state = {


  stock: null,


  rawCandles: [],


  candles: [],


  timeframe: '1d',


  chartType: 'candlestick',


  detailsOpen: false,


  selection: [0, 0],


  analysisPayload: null,


  indicators: { ma5: true, ma20: true, ma60: false, ma120: false, bollinger: true, ichimoku: true, volume: true, macd: true, rsi: false },


  lastResults: [],


  patternMode: 'easy',


};


let patternJob=null;


let backtestSession=null;


const recentPatternReferences=[];


const taskNotifications=[];


const bell=document.querySelector('#notificationBell');


const notificationPanel=document.querySelector('#notificationPanel');





function renderTaskNotifications() {


  const unread=taskNotifications.filter(item=>!item.read).length;


  const running=[patternJob?.status==='running'?{kind:'패턴 검색',message:document.querySelector('#patternJobMessage')?.textContent,open:openPatternJob,stop:()=>patternJob.control.abort()}:null,backtestSession?.status==='running'?{kind:'백테스트',message:backtestSession.message,open:showBacktestSession,stop:()=>backtestSession.controller.cancel()}:null].filter(Boolean);


  document.querySelector('#notificationDot').hidden=!unread;


  bell.setAttribute('aria-label',unread?`알림 열기 · 미확인 ${unread}개`:'알림 열기 · 미확인 알림 없음');


  document.querySelector('#notificationCount').textContent=unread||'';


  document.querySelector('#notificationSummary').textContent=unread?`미확인 ${unread}개`:running.length?`진행 중 ${running.length}개`:'모든 알림을 확인했어요';


  document.querySelector('#readNotifications').disabled=!unread;


  const list=document.querySelector('#notificationList');list.replaceChildren();


  const addRow=(item,isRunning=false)=>{


    const row=document.createElement('article');row.className=`notification-row ${isRunning?'is-running':item.read?'':'is-unread'}`;


    const glyph=isRunning?'hourglass_top':item.status==='error'?'error':item.status==='cancelled'?'pause_circle':'check_circle';


    const label=isRunning?'진행 중':item.status==='error'?'오류':item.status==='cancelled'?'중단':'완료';


    row.innerHTML=`<span class="material-symbols-rounded notification-status ${isRunning?'running':item.status}" aria-hidden="true">${glyph}</span><div class="notification-copy"><div class="notification-meta"><span>${item.kind}</span><time>${isRunning?'실시간':new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false}).format(item.createdAt)}</time></div><h3>${item.kind} ${label}</h3><p></p><div class="notification-row-actions"></div></div>`;


    row.querySelector('p').textContent=item.message;


    const actions=row.querySelector('.notification-row-actions');


    const button=document.createElement('button');button.type='button';button.className='link-button';


    const available=isRunning||item.available();


    button.textContent=isRunning?'진행 보기 →':available?'결과 보기 →':'이전 작업 · 결과 보관 종료';button.disabled=!available;


    button.onclick=()=>{item.read=true;setNotificationPanel(false);item.open();renderTaskNotifications();};actions.append(button);


    if(isRunning){const stop=document.createElement('button');stop.type='button';stop.className='link-button';stop.textContent='중지';stop.onclick=item.stop;actions.append(stop);}


    else if(!item.read){const read=document.createElement('button');read.type='button';read.className='link-button';read.textContent='읽음 처리';read.onclick=()=>{item.read=true;renderTaskNotifications();};actions.append(read);}


    list.append(row);


  };


  running.forEach(item=>addRow(item,true));taskNotifications.forEach(item=>addRow(item));


  if(!list.children.length)list.innerHTML='<div class="notification-empty"><span class="material-symbols-rounded" aria-hidden="true">notifications_none</span><strong>아직 도착한 알림이 없어요</strong><p>패턴 검색이나 백테스트가 끝나면<br>여기에서 결과를 확인할 수 있어요.</p></div>';


}


function setNotificationPanel(open) {


  notificationPanel.hidden=!open;bell.setAttribute('aria-expanded',String(open));


  if(open){taskNotifications.forEach(item=>item.read=true);renderTaskNotifications();}


}


function publishTaskNotification(owner,key,item) {


  if(owner.notificationKey===key)return;


  owner.notificationKey=key;taskNotifications.unshift({...item,read:false,createdAt:Date.now()});taskNotifications.splice(20);


}


bell.onclick=()=>setNotificationPanel(notificationPanel.hidden);


document.querySelector('#closeNotifications').onclick=()=>{setNotificationPanel(false);bell.focus();};


document.querySelector('#readNotifications').onclick=()=>{taskNotifications.forEach(item=>item.read=true);renderTaskNotifications();};


document.addEventListener('click',event=>{if(!event.composedPath().includes(bell.parentElement))setNotificationPanel(false);});


document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!notificationPanel.hidden){setNotificationPanel(false);bell.focus();}});


renderTaskNotifications();





const icon = (name, className = '') => `<span class="material-symbols-rounded ${className}" aria-hidden="true">${name}</span>`;


const fmt = (value, digits = 2) => Number.isFinite(value) ? new Intl.NumberFormat('ko-KR', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value) : '—';


const pct = value => `${value >= 0 ? '+' : ''}${fmt(value, 2)}%`;


const date = value => new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value)).replace(/\. /g, '.').replace(/\.$/, '');


const dateTime = value => new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value)).replace(/\. /g, '.').replace(/\.$/, '');


const escapeHtml = value => String(value).replace(/[&<>"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);


const savedPresets = () => JSON.parse(storage.getItem('mpl-presets') || '[]');


const savePresets = items => storage.setItem('mpl-presets', JSON.stringify(items));


const recentHistory = () => JSON.parse(storage.getItem('mpl-recent') || '[]');


const saveRecentHistory = items => storage.setItem('mpl-recent', JSON.stringify(items.slice(0, 40)));


const settings = () => ({ price: 5, volume: 2, volatility: 1.5, indicator: 1.5, fee: .15, slippage: .1, ...JSON.parse(storage.getItem('mpl-settings') || '{}') });


const defaultChartColors = { rise:'#16864a', fall:'#d84a4a', ma5:'#e7a529', ma20:'#3568ff', ma60:'#9c6ade', ma120:'#34495e', bollinger:'#8c83ee', ichimoku:'#28a58a', volumeRise:'#79c59d', volumeFall:'#eca1a1', macd:'#3568ff', rsi:'#d97706', priceLine:'#007f86' };


state.colors = { ...defaultChartColors, ...JSON.parse(storage.getItem('mpl-chart-colors') || '{}') };
if (['#182a4a','#3568ff'].includes(state.colors.priceLine?.toLowerCase())) state.colors.priceLine = defaultChartColors.priceLine;





const recentResultCache=createRecentResultCache();
const resultOwner=()=>account.user?`member:${account.user.id}`:'guest';
const recentStateKeys=['stock','timeframe','selection','rawCandles','candles','analysisPayload','chartType','indicators','colors','defaultPattern','searchWeights','searchMarket','searchMinimum','patternMode','searchTopCount'];
const recentStateSnapshot=(source=state)=>structuredClone(Object.fromEntries(recentStateKeys.map(k=>[k,source[k]])));
let completedPatternInput=null;
function patternResultState(){const run=state.searchRun,source=completedPatternInput&&completedPatternInput.stock?.symbol===run?.stock?.symbol?completedPatternInput:state;return recentStateSnapshot({...source,stock:run?.stock||source.stock,timeframe:run?.timeframe||source.timeframe,selection:run?.selection||source.selection,searchWeights:run?.weights||source.searchWeights,searchMinimum:run?.minimum??state.searchMinimum});}

const cacheCopy=(ko,en)=>`<span data-locale="ko">${escapeHtml(ko)}</span><span data-locale="en">${escapeHtml(en)}</span>`;
const pendingCloudResults=new Map(),failedCloudResults=new Map(),snapshotGenerations=new Map();
function recentStorageState(item){if(pendingCloudResults.has(item.id))return 'account-pending';if(failedCloudResults.has(item.id))return 'account-error';return item.accountResult?'account':item.cacheState;}
function recentStorageLabel(item){const mode=recentStorageState(item);return ({account:()=>cacheCopy('계정 저장','Saved to account'),'account-pending':()=>cacheCopy('계정 저장 중','Saving to account'),'account-error':()=>cacheCopy('계정 저장 실패','Account save failed'),device:()=>cacheCopy('이 기기에서만','This device only'),tab:()=>cacheCopy('이 탭에서만','This tab only'),pending:()=>cacheCopy('결과 보관 중','Saving result')})[mode]?.()||cacheCopy('보관된 결과 없음','No stored result');}
function refreshRecentCacheLabels(){const items=recentHistory();for(const label of featureView.querySelectorAll('[data-recent-cache-state]')){const item=items.find(r=>r.id===label.dataset.recentCacheState);if(item){label.innerHTML=recentStorageLabel(item);const button=featureView.querySelector(`[data-open-recent="${item.id}"]`);if(button&&item.accountResult)button.innerHTML=cacheCopy('저장 결과 보기','View saved result');}}}
window.addEventListener('account-save-complete',e=>{if(resultOwner()!==`member:${e.detail.owner}`)return;for(const ack of e.detail.results){if(pendingCloudResults.get(ack.id)===ack.stamp)pendingCloudResults.delete(ack.id);if(failedCloudResults.get(ack.id)===ack.stamp)failedCloudResults.delete(ack.id);}refreshRecentCacheLabels();});
window.addEventListener('account-data-deleted',e=>{if(e.detail.owner)recentResultCache.clear(`member:${e.detail.owner}`);});
let analysisRecentId=null,recentSnapshotTimer;
async function saveRecentSnapshot(item,snapshot){
 const owner=resultOwner();
 const payload=structuredClone({schema:1,type:item.type,createdAt:item.createdAt,cacheStamp:createRecordId(),...snapshot});
 snapshotGenerations.set(item.id,payload.cacheStamp);
 const localState=await recentResultCache.put(owner,item.id,payload);
 if(owner!==resultOwner()||snapshotGenerations.get(item.id)!==payload.cacheStamp)return;
 if(account.user){
  failedCloudResults.delete(item.id);pendingCloudResults.set(item.id,payload.cacheStamp);refreshRecentCacheLabels();
  try{
   const envelope=await encodeAccountResult(payload);if(owner!==resultOwner()||snapshotGenerations.get(item.id)!==payload.cacheStamp)return;
   const items=recentHistory(),saved=items.find(r=>r.id===item.id);if(!saved){recentResultCache.remove(owner,item.id);return;}
   saved.accountResult=envelope;saved.cacheState='account';
   const withoutResults={...account.data,recent:items.map(r=>{const copy={...r};delete copy.accountResult;return copy;})};
   const remaining=4*1024*1024-128*1024-new TextEncoder().encode(JSON.stringify(withoutResults)).length;
   const fitted=fitAccountResults(items,{maxBytes:Math.min(RESULT_LIMITS.totalBytes,remaining)});
   if(!fitted.items.find(r=>r.id===item.id)?.accountResult)throw new Error('계정 보관 공간이 부족합니다.');
   account.data.recent=fitted.items;await persist();
   if(fitted.removed.length)toast('계정 보관 용량 관리로 오래된 최근 결과를 정리했습니다. 분석 기록과 포트폴리오는 유지했습니다.');
   refreshRecentCacheLabels();return true;
  }catch(error){
   if(owner!==resultOwner())return;
   failedCloudResults.set(item.id,payload.cacheStamp);pendingCloudResults.delete(item.id);
   const saved=account.data?.recent.find(r=>r.id===item.id);if(saved&&!saved.accountResult){saved.cacheState='account-error';persist().catch(()=>{});}
   refreshRecentCacheLabels();toast(error.message||'계정에 결과를 저장하지 못했습니다.');return false;
  }
  return;
 }
 {
  if(owner!==resultOwner())return;
  const items=recentHistory(),saved=items.find(r=>r.id===item.id);
  if(!saved){recentResultCache.remove(owner,item.id);return;}
  saved.cacheState=localState;saveRecentHistory(items);refreshRecentCacheLabels();return localState!=='unavailable';
 }
}
function updateRecentAnalysisSnapshot(){
 clearTimeout(recentSnapshotTimer);if(!analysisRecentId||state.restoredSnapshot)return;
 const id=analysisRecentId;
 recentSnapshotTimer=setTimeout(()=>{const item=recentHistory().find(r=>r.id===id&&r.type==='analysis'&&r.stock.symbol===state.stock.symbol);if(!item)return;item.selection=[...state.selection];item.timeframe=state.timeframe;saveRecentSnapshot(item,{state:recentStateSnapshot()});},350);
}
function cachedResultBanner(item,onRerun){
 const banner=document.createElement('section');banner.className='cached-result-banner';banner.dataset.cachedResult=item.type;
 banner.innerHTML=`<div><details class="cached-run-details"><summary><strong>${cacheCopy('저장된 실행 결과 · 실시간 자료 아님','Saved run · not live data')}</strong></summary><p>${cacheCopy('실행 시각','Run time')} ${dateTime(item.createdAt)} · ${item.accountResult?cacheCopy('계정 보관 · 다른 기기에서도 같은 계정으로 조회','Stored with your account · available on your other devices'):cacheCopy('비회원 결과는 이 기기에서만 보관','Guest results stay on this device')}</p></details></div><button type="button" class="secondary-button">${cacheCopy('조건 수정·재실행','Edit conditions and rerun')}</button>`;
 banner.querySelector('button').onclick=onRerun;banner.querySelector('.cached-run-details').append(banner.querySelector('button'));featureView.prepend(banner);
 const heading=featureView.querySelector('.workbench-head h3,.btv-run-info b');
 if(heading&&!heading.querySelector('.cached-result-badge')){const badge=document.createElement('small');badge.className='cached-result-badge';badge.innerHTML=cacheCopy('저장 결과 · 실시간 아님','Saved run · not live');heading.append(' ',badge);}
}
async function openRecentResult(item){
 if(patternJob?.status==='running'||backtestSession?.status==='running')return toast('진행 중인 조회를 완료하거나 중지한 뒤 저장 결과를 열어 주세요.');
 item=recentHistory().find(r=>r.id===item.id)||item;
 const revision=viewRevision,owner=resultOwner();let saved=await recentResultCache.get(owner,item.id);
 if(account.user&&item.accountResult&&saved?.cacheStamp!==item.accountResult.stamp){try{saved=await decodeAccountResult(item.accountResult,{type:item.type,stockSymbol:item.stock.symbol});recentResultCache.put(owner,item.id,saved).catch(()=>{});}catch(error){return toast(error.message);}}
 if(viewRevision!==revision||owner!==resultOwner())return;
 if(!saved||saved.schema!==1||saved.type!==item.type)return toast('이 기기에 저장된 결과가 없거나 보관 기간이 지났습니다. 조건 열기로 다시 실행해 주세요.');
 trackFeatureUsage('recent-results','view');
 if(item.type==='backtest'){
  openBacktest(false,{...saved.config,fee:saved.result.fee,slippage:saved.result.slippage,restoreSnapshot:true},saved.reference);
  backtestSession.controller.restore(saved.result);backtestSession.status='complete';featureView.dataset.focusResultId=item.id;featureView.focusPages?.show('results');
  cachedResultBanner(item,()=>openBacktest(false,{...saved.config,fee:saved.result.fee,slippage:saved.result.slippage,restoreSnapshot:true},saved.reference));
 }else{
  Object.assign(state,structuredClone(Object.fromEntries(recentStateKeys.filter(k=>Object.hasOwn(saved.state,k)).map(k=>[k,saved.state[k]]))));state.restoredSnapshot=item.createdAt;state.colors={...defaultChartColors,...Object.fromEntries(Object.entries(state.colors||{}).filter(([key,value])=>Object.hasOwn(defaultChartColors,key)&&/^#[a-fA-F0-9]{6}$/.test(value)))};
  if(item.type==='analysis'){
   showFeature('종목 분석','analysis');renderAnalysisPage(state.analysisPayload);history.replaceState(null,'','#analysis/results/'+encodeURIComponent(item.id));
   cachedResultBanner(item,()=>{state.restoredSnapshot=null;openAnalysis(item.stock,state.selection,false);});
  }else{
   completedPatternInput=recentStateSnapshot(saved.state);state.searchRun=structuredClone(saved.run);state.scoredResults=structuredClone(saved.results);state.lastResults=state.scoredResults;state.patternSnapshot=structuredClone(saved.snapshot);state.searchMinimum=saved.minimum;state.patternBusy=false;
   openPatternSearch('results');renderPatternResults();featureView.dataset.focusResultId=item.id;featureView.focusPages?.show('results');
   cachedResultBanner(item,()=>{state.restoredSnapshot=null;state.searchRun=null;state.lastResults=[];state.scoredResults=[];prepareThen(openPatternSearch,'패턴 검색','pattern');});
  }
 }
 if(item.type!=='analysis')requestAnimationFrame(()=>requestAnimationFrame(()=>featureView.querySelector('[data-mobile-tab=results]')?.click()));
}
function openRecentConditions(item){
 state.restoredSnapshot=null;
 if(item.stock.symbol.startsWith('default:'))return useDefaultPattern(item.stock.symbol.slice(8));
 state.stock=item.stock;state.timeframe=item.timeframe||'1d';
 if(item.type==='analysis')openAnalysis(item.stock,item.selection);
 else if(item.type==='pattern')prepareThen(openPatternSearch,'패턴 검색','pattern');
 else prepareThen(openBacktest,'백테스트','backtest');
}
let previousResultOwner=resultOwner();
window.addEventListener('account-state-change',()=>{const next=resultOwner();if(previousResultOwner!==next&&previousResultOwner!=='guest')recentResultCache.clear(previousResultOwner);previousResultOwner=next;analysisRecentId=null;clearTimeout(recentSnapshotTimer);});

function recordRecent(type, metadata = {}, snapshot = null) {


  trackUsage(type, {symbol:(metadata.stock || state.stock).symbol,timeframe:metadata.timeframe || state.timeframe});


  const item = { id: createRecordId(), type, stock: state.stock, timeframe: state.timeframe, selection: [...state.selection], createdAt: new Date().toISOString(), ...metadata };


  const items = type==='analysis'?recentHistory().filter(entry => !(entry.type === type && entry.stock?.symbol === item.stock.symbol)):recentHistory();


  if(snapshot)item.cacheState='pending';
  if(account.user&&snapshot)account.data.recent=[item,...items].slice(0,40);else saveRecentHistory([item, ...items]);
  if(type==='analysis')analysisRecentId=item.id;
  if(snapshot)saveRecentSnapshot(item,snapshot).catch(error=>toast(error.message||'결과 보관에 실패했습니다.'));


  syncHomeCollections();
  return item;
}

function timeframeLabel(value) {


  return ({ '1d': '일봉', '1w': '주봉', '1m': '월봉' })[value] || value || '—';


}





function toast(message) {


  const el = document.querySelector('#toast');


  el.textContent = message;


  el.classList.add('show');


  clearTimeout(toast.timer);


  toast.timer = setTimeout(() => el.classList.remove('show'), 2600);


}





function setActiveView(view) {


  document.querySelector('.sidebar [data-view="mypage"]').classList.toggle('has-active-submenu', ['portfolio', 'watchlist', 'my-pattern-analysis'].includes(view));


  document.querySelectorAll('[data-view]').forEach(item => {


    item.classList.toggle('active', item.dataset.view === view);


    if (item.dataset.view === view) item.setAttribute('aria-current', 'page');


    else item.removeAttribute('aria-current');


  });


}





function showHome() {
  delete featureView.dataset.focusKind;delete featureView.dataset.focusView;featureView.focusPages=null;delete featureView.dataset.taskPane;


  viewRevision++;


  featureView.financialCleanup?.();
  featureView.tradeCleanup?.();featureView.tradeCleanup=null;


  trackUsage('page_view', {view:'home'});


  featureView.portfolioHistoryCleanup?.();


  featureView.parentElement.classList.add('home-dashboard');


  featureView.classList.remove('btv','portfolio-history');featureView.backtestAbort?.abort();


  dashboardSections.forEach(section => section.hidden = false);


  featureView.hidden = true;


  featureView.innerHTML = '';


  pageTitle.textContent = '투자 길잡이';


  setActiveView('home');


  visit('home');
  window.dispatchEvent(new Event('app-home-view'));


  window.scrollTo({ top: 0, behavior: 'instant' });


}





function showFeature(title, view) {
  delete featureView.dataset.focusKind;delete featureView.dataset.focusView;delete featureView.dataset.focusResultId;featureView.focusPages=null;delete featureView.dataset.taskPane;


  viewRevision++;


  featureView.financialCleanup?.();
  featureView.tradeCleanup?.();featureView.tradeCleanup=null;


  if(view==='trade')trackFeatureUsage('trade','view');else trackUsage('page_view', {view});


  featureView.portfolioHistoryCleanup?.();


  featureView.parentElement.classList.remove('home-dashboard');


  featureView.classList.remove('btv','portfolio-history');featureView.backtestAbort?.abort();


  dashboardSections.forEach(section => section.hidden = true);


  featureView.hidden = false;


  pageTitle.textContent = title;


  setActiveView(view);


  visit(view);


  window.scrollTo({ top: 0, behavior: 'instant' });


}





function loading(title, message = '시장 데이터를 불러오고 있습니다.') {


  featureView.innerHTML = `<div class="feature-loading"><span class="spinner"></span><h2>${title}</h2><p>${message}</p></div>`;


}





const patternCandleCache=new Map();


async function fetchChart(symbol, count = 1000, signal = null, searchOnly = false) {





  const key=`${symbol}:${count}`,cached=patternCandleCache.get(key);


  if(searchOnly&&cached&&Date.now()-cached.savedAt<300000) return cached.payload;


  const payload = await fetchMarketPayload(`/api/chart?symbol=${encodeURIComponent(symbol)}&count=${count}${searchOnly?'&purpose=pattern':''}`, signal);


  if (!Array.isArray(payload?.candles)) throw Object.assign(new Error('서버 응답에 캔들 자료가 없습니다.'), { code:'invalid_response', category:'api' });


  if(searchOnly) {


    patternCandleCache.set(key,{payload,savedAt:Math.min(Date.now(),Date.parse(payload.fetchedAt)||Date.now())});


    if(patternCandleCache.size>10000)patternCandleCache.delete(patternCandleCache.keys().next().value);


  }


  return payload;


}





async function fetchMarketPayload(url, signal = null) {


  let response;


  try { response = await fetch(url, { cache:'no-store', signal:signal?AbortSignal.any([signal,AbortSignal.timeout(35000)]):AbortSignal.timeout(35000) }); }


  catch (error) { throw Object.assign(new Error(error.name==='TimeoutError' ? '시장 데이터 서버의 응답 시간이 초과되었습니다.' : '시장 데이터 서버에 연결하지 못했습니다. 인터넷 연결과 데이터 서버 실행 상태를 확인해 주세요.'), { code:error.name==='TimeoutError'?'request_timeout':'network_error', category:'api' }); }


  let payload;


  try { payload = await response.json(); }


  catch { throw Object.assign(new Error('시장 데이터 서버가 올바른 JSON 응답을 보내지 않았습니다.'), { status:response.status, code:'invalid_response', category:'api' }); }


  if (!response.ok) throw Object.assign(new Error(payload?.error?.message || '시장 데이터 요청에 실패했습니다.'), { status:response.status, code:payload?.error?.code, category:'api' });


  return payload;


}





function patternFailure(error) {


  const status=error.status, code=error.code;


  let category=error.category || (status?'api':'data'), reason=error.message || '원인을 확인할 수 없는 오류가 발생했습니다.';


  if(status===429 || ['rate-limit-exceeded','rate_limited'].includes(code)) { category='rate-limit'; reason='조회 요청이 많습니다. 잠시 후 다시 검색해 주세요.'; }


  else if(status===401 || status===403 || code==='unauthorized') reason='시세 조회가 일시적으로 제한됐습니다. 잠시 후 다시 조회해 주세요.';


  else if(['missing_gateway_configuration','invalid_gateway_url'].includes(code)) reason='시장 데이터 서버 연결 설정 오류 · 게이트웨이 주소와 인증 설정을 확인해 주세요.';


  else if(status===504 || code==='request_timeout') reason='데이터 서버 응답 시간 초과 · 서버 상태를 확인한 뒤 다시 검색해 주세요.';


  else if(status>=500) reason=`시장 데이터 서버 오류 · ${reason} 서버 실행 상태와 연결을 확인해 주세요.`;


  else if(category==='data') reason=`비교에 필요한 자료 부족 또는 시세 오류 · ${reason}`;


  return { category, reason, status, code };


}





function patternMarketScope(stock=state.stock) {


  return ['KOSPI','KOSDAQ'].includes(stock.market)||/^\d{6}$/.test(stock.symbol)?'domestic':'overseas';


}


function patternMarketLabel(scope) { return scope==='domestic'?'국내 전체':'해외 전체 (미국)'; }


async function refreshPatternCatalog(scope, signal=null, capCount=null) {


  const market=scope==='domestic'?'KOSPI,KOSDAQ':'NYSE,NASDAQ,AMEX';


  const payload = await fetchMarketPayload(`/api/stocks?market=${encodeURIComponent(market)}&universe=1${capCount?`&capCount=${capCount}`:''}`,signal);


  if(!Array.isArray(payload?.stocks)) throw Object.assign(new Error('서버 응답에 검색 대상 종목 목록이 없습니다.'), { code:'invalid_response', category:'api' });


  const stocks=payload.stocks.filter(s=>patternMarketScope(s)===scope);


  return { ...payload, stocks, complete:payload.complete===true&&stocks.length===payload.total };


}





function candlesForTimeframe() {


  const limits = { '1d': 160, '1w': 120, '1m': 60 };


  return aggregate(state.rawCandles, state.timeframe).slice(-limits[state.timeframe]);


}





function defaultSelectionCount() {


  return { '1d': 50, '1w': 40, '1m': 24 }[state.timeframe];


}





function linePath(values, x, y) {


  let path = '';


  values.forEach((value, index) => {


    if (!Number.isFinite(value)) return;


    path += `${path ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)} `;


  });


  return path;


}





function bandPath(upper, lower, x, y) {


  const points = upper.map((value,index)=>Number.isFinite(value)&&Number.isFinite(lower[index])?{index,upper:value,lower:lower[index]}:null).filter(Boolean);


  if (!points.length) return '';


  const top = points.map((point,index)=>`${index?'L':'M'}${x(point.index).toFixed(1)} ${y(point.upper).toFixed(1)}`).join(' ');


  const bottom = points.reverse().map(point=>`L${x(point.index).toFixed(1)} ${y(point.lower).toFixed(1)}`).join(' ');


  return `${top} ${bottom} Z`;


}





function axisDateLabel(timestamp) {


  const value = sessionCalendarDate(timestamp);


  if (state.timeframe === '1d') return `${String(value.getUTCMonth()+1).padStart(2,'0')}.${String(value.getUTCDate()).padStart(2,'0')}`;


  if (state.timeframe === '1w') return `${value.getUTCFullYear()}.${String(value.getUTCMonth()+1).padStart(2,'0')}`;


  return String(value.getUTCFullYear());


}





const analysisChartResize = new ResizeObserver(entries => {


  const host = featureView.querySelector('#technicalChart');


  if (!host || !entries.some(entry => entry.target === host)) return;


  const svg = host.querySelector('svg');


  if (svg && Math.abs(svg.viewBox.baseVal.width - host.clientWidth) > 1) renderChart();


});





function renderChart() {


  const host = featureView.querySelector('#technicalChart');


  if (!host || !state.candles.length) return;


  const scrollLeft = host.scrollLeft, card = host.closest('.chart-card'), cardScrollLeft = card?.scrollLeft || 0;


  const candles = state.candles;


  const data = chartIndicators(state.rawCandles,state.timeframe,candles);


  const width = Math.max(1, host.clientWidth), axisFont = Math.min(16, Math.max(12, displaySize * .75));

  const mobileLayout = document.documentElement.dataset.appLayout === 'mobile';


  const left = Math.ceil(axisFont * (mobileLayout ? 4.6 : 5.8) + (mobileLayout ? 8 : 10)), right = Math.ceil(axisFont * (mobileLayout ? 1.1 : 2.5)), plotWidth = Math.max(1, width - left - right);


  const priceTop = mobileLayout ? 20 : 28, priceBottom = mobileLayout ? 212 : 300, volumeTop = mobileLayout ? 228 : 318, volumeBottom = mobileLayout ? 272 : 385, macdTop = mobileLayout ? 309 : 415, macdBottom = mobileLayout ? 359 : 485, chartHeight = mobileLayout ? 392 : 510, timeLabelY = mobileLayout ? 292 : 402;


  const x = index => left + (index + .5) * plotWidth / candles.length;


  const allPrices = candles.flatMap(c => [c.high, c.low]);


  for (const key of ['ma5','ma20','ma60','ma120']) {


    if (state.indicators[key]) allPrices.push(...data[key].filter(Number.isFinite));


  }


  if (state.indicators.bollinger) {


    allPrices.push(...data.bollinger.filter(Boolean).flatMap(band=>[band.upper,band.lower]));


  }


  if (state.indicators.ichimoku) {


    for (const key of ['conversion','base','spanA','spanB']) allPrices.push(...data[key].filter(Number.isFinite));


  }


  const dataLow = Math.min(...allPrices), dataHigh = Math.max(...allPrices);


  const padding = Math.max((dataHigh-dataLow)*.08, Math.abs(dataHigh)*.005, .01);


  const nonNegativeSeries = candles.every(candle => candle.low >= 0);


  const minPrice = mobileLayout && nonNegativeSeries ? Math.max(0,dataLow-padding) : dataLow-padding, maxPrice = dataHigh+padding, priceSpread = maxPrice-minPrice;


  const y = value => {


    const position = priceBottom - (value - minPrice) / priceSpread * (priceBottom - priceTop);


    return mobileLayout && nonNegativeSeries ? Math.max(priceTop,Math.min(priceBottom,position)) : position;


  };


  const maxVolume = Math.max(...candles.map(c => c.volume)) || 1;


  const macdAbs = Math.max(...data.macd.map(Math.abs), 1);


  const macdY = value => (macdTop + macdBottom) / 2 - value / macdAbs * ((macdBottom - macdTop) / 2);


  const rsiY = value => macdBottom - value / 100 * (macdBottom-macdTop);


  const candleWidth = Math.max(2, Math.min(8, plotWidth / candles.length * .62));


  const candleSvg = candles.map((c, i) => {


    const up = c.close >= c.open;


    const color = up ? state.colors.rise : state.colors.fall;


    const bodyY = Math.min(y(c.open), y(c.close));


    const bodyH = Math.max(1.5, Math.abs(y(c.open) - y(c.close)));


    return `<g class="price-candle"><line x1="${x(i)}" y1="${y(c.high)}" x2="${x(i)}" y2="${y(c.low)}" stroke="${color}"/><rect x="${x(i)-candleWidth/2}" y="${bodyY}" width="${candleWidth}" height="${bodyH}" rx="1" fill="${color}"/></g>`;


  }).join('');


  const volumeSvg = state.indicators.volume ? candles.map((c, i) => `<rect x="${x(i)-candleWidth/2}" y="${volumeBottom-c.volume/maxVolume*(volumeBottom-volumeTop)}" width="${candleWidth}" height="${c.volume/maxVolume*(volumeBottom-volumeTop)}" fill="${c.close>=c.open?state.colors.volumeRise:state.colors.volumeFall}"/>`).join('') : '';


  const macdSvg = state.indicators.macd && !state.indicators.rsi ? data.macd.map((value, i) => `<rect x="${x(i)-candleWidth/2}" y="${Math.min(macdY(value),macdY(0))}" width="${candleWidth}" height="${Math.max(1,Math.abs(macdY(value)-macdY(0)))}" fill="${value>=0?state.colors.volumeRise:state.colors.volumeFall}"/>`).join('') : '';


  const [start, end] = state.selection;


  const selectionX = x(start) - plotWidth / candles.length / 2;


  const selectionWidth = Math.max(plotWidth / candles.length, x(end) - x(start) + plotWidth / candles.length);


  const grid = [0,.25,.5,.75,1].map(t => `<line x1="${left}" y1="${priceTop+t*(priceBottom-priceTop)}" x2="${width-right}" y2="${priceTop+t*(priceBottom-priceTop)}" class="chart-grid"/><text x="${left-9}" y="${priceTop+t*(priceBottom-priceTop)+4}" text-anchor="end" class="chart-axis">${fmt(maxPrice-t*priceSpread,0)}</text>`).join('');


  const tickCount = Math.max(1, Math.min(5, Math.floor(plotWidth / (axisFont * 9))));


  const tickIndices = [...new Set(Array.from({length:tickCount+1},(_,step) => Math.min(candles.length-1,Math.round(step*(candles.length-1)/tickCount))))];


  const tickEntries = tickIndices.map(index => ({ index, label:axisDateLabel(candles[index].timestamp) })).filter((entry,index,items)=>index===0||entry.label!==items[index-1].label);


  const timeAxis = tickEntries.map(({index,label}) => `<line x1="${x(index)}" y1="${volumeBottom}" x2="${x(index)}" y2="${volumeBottom+5}" class="chart-grid"/><text x="${x(index)}" y="${timeLabelY}" text-anchor="middle" class="chart-axis">${label}</text>`).join('');


  const bollUpper = data.bollinger.map(v => v?.upper ?? null), bollLower = data.bollinger.map(v => v?.lower ?? null);


  const oscillatorGrid = state.indicators.rsi


    ? `<line x1="${left}" y1="${rsiY(70)}" x2="${width-right}" y2="${rsiY(70)}" class="oscillator-guide"/><line x1="${left}" y1="${rsiY(30)}" x2="${width-right}" y2="${rsiY(30)}" class="oscillator-guide"/>`


    : `<line x1="${left}" y1="${macdY(0)}" x2="${width-right}" y2="${macdY(0)}" class="chart-grid"/>`;


  const priceSvg = state.chartType==='line'


    ? `<path d="${linePath(candles.map(c=>c.close),x,y)}" class="price-close-line" fill="none" stroke="${state.colors.priceLine}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>`


    : candleSvg;


  host.innerHTML = `<p class="chart-context">${state.timeframe==='1d'?'일봉':state.timeframe==='1w'?'주봉':'월봉'} · ${axisDateLabel(candles[0].timestamp)}–${axisDateLabel(candles.at(-1).timestamp)} · 전체 기간</p><svg viewBox="0 0 ${width} ${chartHeight}" style="--chart-label-size:${axisFont}px" role="img" aria-label="${state.stock.name} ${state.chartType==='line'?'종가 선 그래프':'캔들'} 차트">


    ${grid}<line x1="${left}" y1="${volumeBottom}" x2="${width-right}" y2="${volumeBottom}" class="chart-grid"/>${timeAxis}${oscillatorGrid}


    ${priceSvg}${volumeSvg}${macdSvg}


    ${state.indicators.bollinger?`<path d="${linePath(bollUpper,x,y)}" class="indicator-line" style="stroke:${state.colors.bollinger};stroke-dasharray:4 3"/><path d="${linePath(bollLower,x,y)}" class="indicator-line" style="stroke:${state.colors.bollinger};stroke-dasharray:4 3"/>`:''}


    ${state.indicators.ichimoku?`<path d="${bandPath(data.spanA,data.spanB,x,y)}" class="ichimoku-cloud" style="fill:${state.colors.ichimoku}"/><path d="${linePath(data.conversion,x,y)}" class="indicator-line" style="stroke:${state.colors.ichimoku}"/><path d="${linePath(data.base,x,y)}" class="indicator-line ichimoku-base"/><path d="${linePath(data.lagging,x,y)}" class="indicator-line ichimoku-lagging" style="stroke:${state.colors.ichimoku};stroke-dasharray:5 3;opacity:.65"/>`:''}


    ${state.indicators.ma120?`<path d="${linePath(data.ma120,x,y)}" class="indicator-line" style="stroke:${state.colors.ma120}"/>`:''}


    ${state.indicators.ma60?`<path d="${linePath(data.ma60,x,y)}" class="indicator-line" style="stroke:${state.colors.ma60}"/>`:''}


    ${state.indicators.ma20?`<path d="${linePath(data.ma20,x,y)}" class="indicator-line" style="stroke:${state.colors.ma20}"/>`:''}


    ${state.indicators.ma5?`<path d="${linePath(data.ma5,x,y)}" class="indicator-line" style="stroke:${state.colors.ma5}"/>`:''}


    ${state.indicators.rsi?`<path d="${linePath(data.rsi,x,rsiY)}" class="indicator-line rsi-line" style="stroke:${state.colors.rsi}"/>`:state.indicators.macd?`<path d="${linePath(data.signal,x,macdY)}" class="indicator-line" style="stroke:${state.colors.macd}"/>`:''}


    <rect class="selection-zone" x="${selectionX}" y="${priceTop}" width="${selectionWidth}" height="${macdBottom-priceTop}"/><line class="selection-handle" x1="${selectionX}" y1="${priceTop}" x2="${selectionX}" y2="${macdBottom}"/><line class="selection-handle" x1="${selectionX+selectionWidth}" y1="${priceTop}" x2="${selectionX+selectionWidth}" y2="${macdBottom}"/>


    <rect class="chart-hit" x="${left}" y="${priceTop}" width="${plotWidth}" height="${macdBottom-priceTop}" data-chart-hit/>


    <text x="${left}" y="${volumeTop+11}" class="panel-label">거래량</text><text x="${left}" y="${macdBottom+18}" class="panel-label">${state.indicators.rsi?'과열·침체 (RSI 14)':'추세 강도 (MACD 12, 26, 9)'}</text>


  </svg>`;


  bindChartSelection(host.querySelector('[data-chart-hit]'));


  updateSelectionSummary();
  updateRecentAnalysisSnapshot();


  // Size the replacement SVG before the browser clamps the horizontal scroll.


  refreshReadableCharts(host);


  host.scrollLeft = scrollLeft;


  if (card) card.scrollLeft = cardScrollLeft;


  analysisChartResize.disconnect();


  analysisChartResize.observe(host);


}





function bindChartSelection(hit) {


  let anchor = null;


  const indexAt = event => {


    const rect = hit.getBoundingClientRect();


    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));


    return Math.min(state.candles.length - 1, Math.floor(ratio * state.candles.length));


  };


  hit.addEventListener('pointerdown', event => {


    anchor = indexAt(event);


    hit.setPointerCapture(event.pointerId);


    state.selection = [anchor, anchor];


    paintSelection();


  });


  hit.addEventListener('pointermove', event => {


    if (anchor === null || !hit.hasPointerCapture(event.pointerId)) return;


    const current = indexAt(event);


    state.selection = [Math.min(anchor,current), Math.max(anchor,current)];


    paintSelection();


  });


  hit.addEventListener('pointerup', event => {


    if (anchor === null) return;


    const current = indexAt(event);


    let start = Math.min(anchor,current), end = Math.max(anchor,current);


    if (end-start+1 < 20) start = Math.max(0, end-19);


    if (end-start+1 > 120) start = end-119;


    state.selection = [start,end];


    anchor = null;


    renderChart();


  });


  function paintSelection() {


    const [start,end] = state.selection;


    const plotWidth = hit.width.baseVal.value;


    const step = plotWidth / state.candles.length;


    const x = hit.x.baseVal.value + start * step;


    const width = Math.max(step, (end-start+1)*step);


    const svg = hit.ownerSVGElement;


    svg.querySelector('.selection-zone').setAttribute('x', x);


    svg.querySelector('.selection-zone').setAttribute('width', width);


    const handles = svg.querySelectorAll('.selection-handle');


    handles[0].setAttribute('x1',x);handles[0].setAttribute('x2',x);


    handles[1].setAttribute('x1',x+width);handles[1].setAttribute('x2',x+width);


    updateSelectionSummary();
  updateRecentAnalysisSnapshot();


  }


}





function updateSelectionSummary() {
  rememberRange();


  const el = featureView.querySelector('#selectionSummary');


  if (!el || !state.candles.length) return;


  const [start,end] = state.selection;


  const selected = state.candles.slice(start,end+1);


  const change = (selected.at(-1).close / selected[0].close - 1) * 100;


  const periods = {'1d':252,'1w':52,'1m':12}[state.timeframe];


  const volatility = vol(selected) * Math.sqrt(periods / 252) * 100;


  const trend=change>0?'up':change<0?'down':'flat';
  const trendName=change>0?'상승':change<0?'하락':'보합';
  const direction=change>0?'▲':change<0?'▼':'→';
  el.innerHTML = `<strong>${selected.length}봉 선택</strong><span class="range-dates">${date(selected[0].timestamp)} – ${date(selected.at(-1).timestamp)}</span><span class="range-change ${trend}"><i aria-hidden="true">${direction}</i> 구간 ${trendName} ${change===0?'0.00%':pct(change)}</span><span title="선택 구간 종가의 로그 수익률 표준편차를 표시 주기에 맞춰 연환산한 값입니다. 수익률이나 예상 손실률이 아닙니다.">연환산 변동성 ${selected.length>=3?`${fmt(volatility,1)}%`:'자료 부족'}</span>`;


  updateTechnicalPanel();


}





function technicalSummary() {


  // Historical interpretation can only use observations available at selection end.


  const [start,end] = state.selection;


  const selectedBars = state.candles.slice(start,end+1);


  const endTime = new Date(selectedBars.at(-1).timestamp).getTime();


  const context = state.rawCandles.filter(c=>new Date(c.timestamp).getTime()<=endTime);


  const selected = selectedBars;
  const ichimoku=interpretIchimoku(context);


  const data = indicators(context);


  const last = context.at(-1);


  const i = context.length - 1;


  const bandwidth = bandRegime(data.bollinger, data.ma20);


  const average20 = data.ma20[i];


  const above20 = last.close >= average20;


  const macdUp = data.macd[i] >= data.signal[i];


  const rangeReturn = selected.length > 1 ? (last.close/selected[0].close-1)*100 : 0;


  const latestYear = context.slice(-252);


  const yearHigh = Math.max(...latestYear.map(candle=>candle.high));


  const yearLow = Math.min(...latestYear.map(candle=>candle.low));


  const previous = Math.max(0, i - Math.min(4, i));


  const toolPair=value=>`<span data-locale="ko">${escapeHtml(value.ko)}</span><span data-locale="en">${escapeHtml(value.en)}</span>`;
  const explanationSections=[['purpose','지표의 역할','What it measures'],['reading','선택 종료 시점의 의미','Reading at the selected end'],['check','다음 확인점','What to check next'],['limit','해석의 한계','Limits']];
  const toolInsights=explainTechnicalTools({context,data,enabled:state.indicators,bandwidth,currency:quoteUnit(state.stock,state.analysisPayload),ichimoku}).map(item=>({...item,label:toolPair(item.label),value:toolPair(item.value),text:explanationSections.filter(([key])=>item[key]?.ko).map(([key,ko,en])=>`<strong>${toolPair({ko,en})}</strong><br>${toolPair(item[key])}`).join('<br><br>'),detail:toolPair(item.formula)}));

  const gap = data.macd[i]-data.signal[i];


  const ready = context.length>=35 && Number.isFinite(average20);


  const bullish = ready && last.close>average20 && gap>0;


  const bearish = ready && last.close<average20 && gap<0;


  const verdict = !ready?'판단 자료 부족':bullish?'상승 근거 우세':bearish?'하락 근거 우세':'상승·하락 근거 혼재';


  const rise = [], fall = [];


  if(Number.isFinite(average20) && last.close!==average20) (last.close>average20?rise:fall).push(`종가가 20일 평균보다 ${fmt(Math.abs((last.close/average20-1)*100),1)}% ${last.close>average20?'높음':'낮음'}`);


  if(ready && gap!==0) (gap>0?rise:fall).push(`MACD가 신호선 ${gap>0?'위':'아래'} (차이 ${fmt(gap)})`);


  const uncertainty = !ready?'종합 분석에는 기준일까지 35개 이상의 일봉이 필요합니다.':bullish||bearish?'평균선과 MACD는 같은 가격 데이터에서 계산됩니다. 두 지표의 공통 신호와 변화를 함께 비교합니다.':'평균 가격 대비 종가 위치와 MACD가 서로 다른 방향을 가리킵니다.';


  const check = Number.isFinite(average20)?`종가가 20일 평균(${fmt(average20,0)})을 ${last.close>=average20?'밑돌거나':'넘어서거나'}, MACD와 신호선의 위아래 관계가 바뀌면 근거를 다시 확인하세요. 평균값은 매 거래일 갱신됩니다.`:'새 일봉이 쌓이면 평균 가격과 흐름 신호를 다시 확인하세요.';


  const previousGap = data.macd[i-1]-data.signal[i-1];


  const averageRising = ready && average20>data.ma20[i-4];


  const averageFalling = ready && average20<data.ma20[i-4];


  // A directional trend needs agreement in price location, average slope and MACD sign.


  // BandWidth describes volatility independently; compression alone assigns no direction.


  const upwardTrend = ready && last.close>average20 && averageRising && data.macd[i]>0;


  const downwardTrend = ready && last.close<average20 && averageFalling && data.macd[i]<0;


  let direction = 'unconfirmed';


  let phase = '가격 위치와 흐름 신호가 엇갈리는 시점';


  let phaseText = '종가의 20일 평균 대비 위치, 평균선의 방향, MACD가 서로 다른 흐름을 보입니다. 방향 신호가 혼재한 상태입니다.';


  if(!ready){phase='기술적 국면을 판단할 자료가 부족한 상태';phaseText='최소 35개 일봉이 필요합니다. 데이터가 더 쌓인 뒤 가격 위치와 흐름 변화를 함께 확인합니다.';}


  else if(upwardTrend){


    direction='up';


    phase=gap>0 && gap>previousGap?'상승 흐름과 상승 쪽 신호가 함께 강화되는 시점':gap<previousGap || gap<0?'상승 흐름 속에서 상승 쪽 힘의 둔화를 확인하는 시점':'상승 흐름의 지속 여부를 확인하는 시점';


    phaseText='종가가 20일 평균 위에 있고 평균은 4거래일 전보다 높으며 MACD도 양수입니다. 세 기준이 상승 방향으로 일치합니다. '+(gap>0 && gap>previousGap?'MACD가 신호선 위에 있고 양의 차이도 직전 거래일보다 커졌습니다.':gap<previousGap?'다만 MACD−신호선 차이는 직전 거래일보다 작아져 상승 흐름과 힘의 둔화를 함께 살펴봅니다.':gap<0?'다만 MACD는 신호선 아래로, 상승 흐름과 단기 신호가 엇갈립니다.':'MACD−신호선 차이에서는 추가 변화가 확인되지 않았습니다.');


  } else if(downwardTrend){


    direction='down';


    phase=gap<0 && gap<previousGap?'하락 흐름과 하락 쪽 신호가 함께 강화되는 시점':gap>previousGap || gap>0?'하락 흐름 속에서 하락 쪽 힘의 완화를 확인하는 시점':'하락 흐름의 지속 여부를 확인하는 시점';


    phaseText='종가가 20일 평균 아래에 있고 평균은 4거래일 전보다 낮으며 MACD도 음수입니다. 세 기준이 하락 방향으로 일치합니다. '+(gap<0 && gap<previousGap?'MACD가 신호선 아래에 있고 음의 차이도 직전 거래일보다 더 커졌습니다.':gap>previousGap?'다만 MACD−신호선 차이는 직전 거래일보다 커져 하락 쪽 힘의 완화 여부를 살펴봅니다.':gap>0?'다만 MACD는 신호선 위로, 하락 흐름과 단기 신호가 엇갈립니다.':'MACD−신호선 차이에서는 추가 변화가 확인되지 않았습니다.');


  } else if(last.close===average20 && gap===0){phase='방향 신호가 중립인 시점';phaseText='종가가 20일 평균과 같고 MACD와 신호선의 차이도 0입니다. 이 기준에서 뚜렷한 방향 신호는 없습니다.';}


  let volatilityState = null;


  let volatilityText = '';


  if(ready && bandwidth.current===0){


    volatilityState='flat';


    phase='최근 종가의 변동이 관찰되지 않는 상태';


    phaseText='최근 20거래일 종가가 같아 볼린저 밴드 폭이 0%입니다. 가격 변화가 없는 상태입니다. 거래량과 일봉 데이터가 정상적으로 기록됐는지도 확인합니다.';


    direction='unconfirmed';


  } else if(ready && bandwidth.compressed){


    volatilityState='compressed';


    volatilityText=`현재 밴드 폭은 ${fmt(bandwidth.current,2)}%로, 이전 ${bandwidth.comparisonCount}거래일과 비교하면 ${fmt(bandwidth.rank,0)}백분위에 해당합니다. 변동 폭은 상대적으로 압축되어 있습니다. 밴드가 다시 넓어질 때 가격이 어느 쪽으로 움직이는지 확인할 단계입니다.`;


  } else if(ready && bandwidth.expanded){


    volatilityState='expanded';


    volatilityText=`밴드 폭이 5거래일 전보다 ${fmt(bandwidth.change,1)}% 넓어졌고, 과거 비교에서 ${fmt(bandwidth.rank,0)}백분위에 해당합니다. 최근 가격의 움직임이 커진 상태입니다. 가격 방향은 평균선과 MACD의 흐름을 함께 비교합니다.`;


  } else if(ready && bandwidth.change!==null && bandwidth.change<=-20){


    volatilityState='narrowing';


    volatilityText=`밴드 폭이 5거래일 전보다 ${fmt(Math.abs(bandwidth.change),1)}% 좁아졌습니다. 최근 변동이 줄고 있지만 ${bandwidth.rank===null?'과거 대비 압축 여부를 판단할 비교 자료는 부족합니다.':'과거 비교에서는 하위 20백분위보다 높은 수준입니다.'}`;


  }


  if(volatilityText){


    if(direction==='unconfirmed'){


      phase=volatilityState==='compressed'?'변동 폭이 압축되어 방향 변화를 관찰하는 시점':volatilityState==='expanded'?'변동 폭이 확대되고 있으나 방향 근거는 혼재한 시점':'변동 폭이 줄어들고 있으나 방향 근거는 혼재한 시점';


      phaseText=volatilityText+' '+phaseText;


    } else {


      phase+=volatilityState==='compressed'?' · 변동 폭 압축':volatilityState==='expanded'?' · 변동 폭 확대':' · 변동 폭 축소';


      phaseText+=' '+volatilityText;


    }


  }


  const phaseNotes = [];


  const oppositeAverages = toolInsights.filter(item=>/^ma/.test(item.key) && (bullish?item.tone==='negative':bearish?item.tone==='positive':false));


  if(oppositeAverages.length) phaseNotes.push(`${oppositeAverages.map(item=>item.label).join('·')}의 가격 위치는 기본 판단과 엇갈립니다. 기간에 따라 흐름이 다를 수 있습니다.`);


  const band = data.bollinger[i];


  if(state.indicators.bollinger && band && band.upper>band.lower){


    const position=(last.close-band.lower)/(band.upper-band.lower)*100;


    if(position>=80) phaseNotes.push('가격은 최근 변동 범위 상단 쪽에 있습니다. 상단 부근에서 가격이 유지되는지 확인합니다.');


    else if(position<=20) phaseNotes.push('가격은 최근 변동 범위 하단 쪽에 있습니다. 하단 부근에서 하락이 이어지는지, 가격이 회복되는지 확인합니다.');


  }


  if(state.indicators.volume && context.length>=25){


    const recent=context.slice(-5).reduce((sum,c)=>sum+c.volume,0)/5;


    const baseline=context.slice(-25,-5).reduce((sum,c)=>sum+c.volume,0)/20;


    if(baseline>0 && recent/baseline<=.7) phaseNotes.push('최근 거래량이 비교 기간보다 30% 이상 적어 거래 참여가 줄어든 상태입니다.');


    else if(baseline>0 && recent/baseline>=1.3) phaseNotes.push('최근 거래량이 비교 기간보다 30% 이상 많습니다. 참여 증가는 가격 방향과 함께 확인합니다.');


  }


  if(state.indicators.rsi && Number.isFinite(data.rsi[i]) && (data.rsi[i]>=70 || data.rsi[i]<=30)) phaseNotes.push(`RSI도 ${data.rsi[i]>=70?'70 이상':'30 이하'}로 한쪽에 치우쳐 있습니다. 이 수준이 유지되는지와 가격 흐름의 변화를 함께 확인합니다.`);


  const phaseFacts = [];


  if(Number.isFinite(average20)) phaseFacts.push(`20일 평균 대비 종가 ${pct((last.close/average20-1)*100)} · 평균선 4일 변화 ${Number.isFinite(data.ma20[i-4])?pct((average20/data.ma20[i-4]-1)*100):'자료 부족'}`);


  if(ready) phaseFacts.push(`MACD−신호선 ${fmt(gap)} · 직전 거래일 ${fmt(previousGap)}`);


  if(Number.isFinite(bandwidth.current)) phaseFacts.push(`밴드 폭 ${fmt(bandwidth.current,2)}% · 5거래일 전 ${fmt(bandwidth.fiveDaysAgo,2)}%${bandwidth.rank===null?'':` · 과거 비교 ${fmt(bandwidth.rank,0)}백분위`}`);


  const phaseCheck = bandwidth.compressed?`밴드 폭이 다시 넓어지는지와 종가가 현재 상단(${fmt(band.upper,0)}) 또는 하단(${fmt(band.lower,0)}) 밖에 형성되는지 확인하세요. 이탈이 이어지는지와 거래량 변화를 함께 확인합니다. 밴드 값은 매 거래일 갱신됩니다.`:check;


  let peak = selected[0].close, maxDrawdown = 0;


  for(const candle of selected){peak=Math.max(peak,candle.close);maxDrawdown=Math.min(maxDrawdown,(candle.close/peak-1)*100);}


  const maxClose = Math.max(...selected.map(c=>c.close));


  const minClose = Math.min(...selected.map(c=>c.close));


  const fromHigh = (last.close/maxClose-1)*100;


  const patternTitle = rangeReturn>0?(fromHigh<0?'구간 상승 후 최고 종가에서 되돌림':'구간 상승, 종료 종가는 구간 최고 수준'):rangeReturn<0?(last.close>minClose?'구간 하락 후 최저 종가에서 일부 회복':'구간 하락, 종료 종가는 구간 최저 수준'):'시작·종료 종가가 같은 구간';


  const priceUnit = quoteUnit(state.stock,state.analysisPayload)==='KRW'?'원':' '+escapeHtml(quoteUnit(state.stock,state.analysisPayload));


  const priceDigits = priceUnit==='원'?0:2;


  const periodUnit = {'1d':'거래일','1w':'주','1m':'개월'}[state.timeframe];


  const periodChange = rangeReturn===0?'시작과 종료 종가가 같습니다':`주가는 ${fmt(Math.abs(rangeReturn),2)}% ${rangeReturn>0?'상승':'하락'}했습니다`;


  const endPosition = fromHigh===0?`종료일 종가는 구간 최고 종가인 ${fmt(maxClose,priceDigits)}${priceUnit}입니다`:`종료일 종가는 구간 최고 종가(${fmt(maxClose,priceDigits)}${priceUnit})보다 ${fmt(Math.abs(fromHigh),2)}% 낮습니다`;


  const drawdownText = maxDrawdown===0?'봉별 종가 기준으로, 구간 중 고점에서 내려온 움직임은 없었습니다.':`봉별 종가를 기준으로 보면, 구간 중 앞선 고점에서 이후 저점까지 최대 ${fmt(Math.abs(maxDrawdown),2)}% 하락했습니다.`;


  const patternText = `선택한 ${selected.length}${periodUnit} 동안 ${periodChange}. ${endPosition}. ${drawdownText}`;


  return { above20, macdUp, rangeReturn, last, average20, count:context.length, selectedCount:selected.length, selectedStart:selected[0].timestamp, patternTitle, patternText, maxDrawdown, context, volatility:vol(selected)*100, yearHigh, yearLow, toolInsights, ichimoku, verdict, rise, fall, uncertainty, check:phaseCheck, ready, phase, phaseText, phaseNotes, phaseFacts, bandwidth, direction, volatilityState };


}





function updateTechnicalPanel() {


  const panel = featureView.querySelector('#technicalInsight');


  const detail = featureView.querySelector('#technicalDetails');


  if (!panel || !detail || !state.candles.length) return;


  const summary = technicalSummary();


  const priceState = resolveAnalysisPrices({ selectedBars:state.candles.slice(state.selection[0],state.selection[1]+1), dailyCandles:state.rawCandles, quote:state.analysisPayload?.current });
  const unit = quoteUnit(state.stock,state.analysisPayload);
  const currency = unit==='KRW'?'원':unit==='POINT'?'포인트':escapeHtml(unit);
  const latestLabel = state.restoredSnapshot?'저장된 조회 당시 가격':priceState.latest.kind==='quote'?'현재 가격':priceState.latest.kind==='close'?'최신 종가':'최신 가격';
  const latestBasis = priceState.latest.timestamp
    ? (priceState.latest.kind==='quote'?new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Seoul'}).format(new Date(priceState.latest.timestamp))+' KST':date(priceState.latest.timestamp))
    : '시세 자료 없음';


  const price = value => `${fmt(value,currency==='원'?0:2)} ${currency}`;


  const openDetails = new Set([...detail.querySelectorAll('details[open][data-tool]')].map(el=>el.dataset.tool));


  const flow = !summary.ready?'자료 부족':summary.direction==='up'?'상승':summary.direction==='down'?'하락':'미확인';


  const volatility = ({compressed:'압축',expanded:'확대',narrowing:'축소',flat:'변화 없음'})[summary.volatilityState] || (Number.isFinite(summary.bandwidth.current)?'뚜렷한 변화 없음':'자료 부족');


  const headline = !summary.ready?'국면을 판단할 자료가 부족합니다':summary.direction==='up'?(summary.phase.includes('둔화')?'상승 흐름 속 힘 둔화':summary.phase.includes('강화')?'상승 흐름과 신호 강화':'상승 흐름 지속 확인'):summary.direction==='down'?(summary.phase.includes('완화')?'하락 흐름 속 힘 완화':summary.phase.includes('강화')?'하락 흐름과 신호 강화':'하락 흐름 지속 확인'):summary.volatilityState==='compressed'?'변동 폭 압축, 방향은 미확인':summary.volatilityState==='expanded'?'변동 폭 확대, 방향은 혼재':summary.volatilityState==='narrowing'?'변동 폭 축소, 방향은 혼재':summary.volatilityState==='flat'?'최근 종가 변화 없음':'방향 근거가 엇갈리고 있습니다';


  const nextCheck = !summary.ready?'일봉 자료가 더 쌓이면 다시 확인합니다.':summary.bandwidth.compressed?'밴드 폭의 재확대와 종가의 밴드 이탈 여부':summary.direction==='unconfirmed'?'가격 위치·평균선 방향·MACD가 일치하는지':'20일 평균을 넘나드는지와 MACD 신호의 변화';


  const data = indicators(summary.context);


  const i = summary.context.length-1;


  const gap = data.macd[i]-data.signal[i];


  const priorGap = data.macd[i-1]-data.signal[i-1];


  const metrics = [


    {label:'평균 대비 가격',value:Number.isFinite(summary.average20)?pct((summary.last.close/summary.average20-1)*100):'자료 부족',note:Number.isFinite(summary.average20)?`20일 평균 ${price(summary.average20)}`:'20거래일 자료 필요'},


    {label:'흐름 신호 차이',value:summary.ready?`${fmt(gap)} ${currency}`:'자료 부족',note:summary.ready?`MACD − 신호선 · 직전 ${fmt(priorGap)}`:'35개 일봉 자료 필요'},


    {label:'가격 변동 폭',value:Number.isFinite(summary.bandwidth.current)?`${fmt(summary.bandwidth.current,2)}%`:'자료 부족',note:summary.bandwidth.change!==null?`5일 전보다 ${fmt(Math.abs(summary.bandwidth.change),1)}% ${summary.bandwidth.change>0?'확대':summary.bandwidth.change<0?'축소':'동일'}`:'볼린저 밴드 폭 · 비교 자료 부족'},


  ];


  


  const pricePanel=featureView.querySelector('#analysisPriceComparison');
  if(pricePanel)pricePanel.innerHTML=`<div class="analysis-selected-prices"><h4>선택 구간 가격</h4><dl>
        <div><dt>시작 종가</dt><dd>${priceState.start?price(priceState.start.price):'—'}</dd></div>
        <div><dt>종료 종가</dt><dd>${priceState.end?price(priceState.end.price):'—'}</dd></div>
      </dl><small class="ws-price-date">${priceState.start?date(priceState.start.timestamp):'—'} – ${priceState.end?date(priceState.end.timestamp):'—'}</small><small class="ws-price-note">${state.analysisPayload?.adjusted?'수정주가 기준':'차트 종가 기준'}</small></div>
      <div class="analysis-latest-price"><h4>${latestLabel}${state.analysisPayload?.preview?' · 데모':''}</h4><strong>${priceState.latest.price!==null?price(priceState.latest.price):'—'}</strong><small class="ws-price-date">${latestBasis}</small><small class="ws-price-note">${priceState.latest.kind==='quote'?'조회된 현재가 · 구간 변경과 무관':priceState.latest.kind==='close'?'일봉 기준 · 현재가 미제공':'가격 조회 실패'}</small></div>`;

  const snapshot=readPeriods(state.rawCandles,state.timeframe,state.candles.slice(state.selection[0],state.selection[1]+1));
  const dailyOpen=panel.querySelector('.read-daily')?.open;
  panel.innerHTML = `<details class="read-daily" ${dailyOpen?'open':''}><summary><span data-locale="ko">일봉 보조 해설 · 수치와 기준</span><span data-locale="en">Daily notes and figures</span></summary>
   <p class="latest-basis">${date(summary.selectedStart)} – ${date(summary.last.timestamp)} · ${summary.context.filter(c=>c.timestamp>=summary.selectedStart).length}개 일봉<br>구간 ${pct(summary.rangeReturn)}</p>
${readingProposals({count:summary.context.filter(c=>c.timestamp>=summary.selectedStart).length,rangeReturn:summary.rangeReturn,averageGap:Number.isFinite(summary.average20)?(summary.last.close/summary.average20-1)*100:null,averageChange:Number.isFinite(data.ma20[i-4])?(summary.average20/data.ma20[i-4]-1)*100:null,gap:summary.ready?gap:null,priorGap:summary.ready?priorGap:null,bandChange:summary.bandwidth.change,ichimoku:summary.ichimoku,ready:summary.ready,headline,context:summary.context})}
<details class="reading-extra"><summary><span data-locale="ko">추가 수치·판단 기준</span><span data-locale="en">More values and reading basis</span></summary>


    <div class="state-dimensions"><span><small>가격 흐름</small><strong>${flow}</strong></span><span><small>변동 폭</small><strong>${volatility}</strong></span></div>


    <dl class="summary-metrics">${metrics.map(item=>`<div><dt>${item.label}</dt><dd><strong>${item.value}</strong><small>${item.note}</small></dd></div>`).join('')}</dl>


    <div class="next-check"><span>${icon('visibility')} 다음에 확인할 변화</span><p>${nextCheck}</p></div>


    </details></details><button type="button" class="analysis-detail-link" aria-controls="technicalDetails" aria-expanded="${state.detailsOpen}">${state.detailsOpen?'분석 상세 닫기':'근거와 지표 자세히 보기'} ${icon(state.detailsOpen?'expand_less':'expand_more')}</button><p class="summary-scope">선택 종료일까지의 일봉 기준</p>`;


  renderReading(panel,snapshot,unit,state.indicators,state.stock?.symbol);
  detail.hidden = !state.detailsOpen;


  panel.querySelector('.analysis-detail-link').addEventListener('click',event=>{


    state.detailsOpen = !state.detailsOpen;


    detail.hidden = !state.detailsOpen;


    const button = event.currentTarget;


    button.setAttribute('aria-expanded',String(state.detailsOpen));


    button.innerHTML = `${state.detailsOpen?'분석 상세 닫기':'근거와 지표 자세히 보기'} ${icon(state.detailsOpen?'expand_less':'expand_more')}`;


    if(state.detailsOpen) requestAnimationFrame(()=>{


      if(!detail.isConnected || detail.hidden) return;


      detail.focus({preventScroll:true});


      detail.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});


    });


  });


  detail.innerHTML = `<div class="analysis-detail-heading"><div><span class="section-kicker">ANALYSIS DETAILS</span><h3>분석 근거 자세히 보기</h3><p><span data-locale="ko">지표는 일봉 기준입니다. 해석 탭에서 선택한 주기를 확인하세요.</span><span data-locale="en">Daily indicators. See Reading for the selected interval.</span></p></div><span>${date(summary.last.timestamp)} · 선택 종료일 기준</span></div><div class="analysis-detail-grid">


    <section class="technical-synthesis"><span class="section-kicker">선택 구간의 가격 흐름</span><h4>${summary.patternTitle}</h4><p>${summary.patternText}</p><div class="range-pattern-divider"></div><span class="section-kicker">종료 시점에 종합적으로 보면</span><h4>${summary.phase}</h4><p>${summary.phaseText}</p><div class="phase-facts"><strong>뒷받침하거나 엇갈리는 근거</strong><ul>${summary.phaseFacts.map(fact=>`<li>${fact}</li>`).join('')}${summary.phaseNotes.map(note=>`<li>${note}</li>`).join('')}</ul></div><div class="synthesis-next"><strong>다음에 확인할 변화</strong><p>${summary.check}</p></div>


    <details data-tool="synthesis-rule" ${openDetails.has('synthesis-rule')?'open':''}><summary>계산·판단 기준</summary><p>선택 종료일 이후의 데이터는 제외하고, 그 이전 일봉을 포함해 20일 평균·MACD·볼린저 밴드를 계산합니다. 구간 전체의 가격 경로와 종료 시점의 국면은 서로 다를 수 있습니다. 종가의 20일 평균 대비 위치·평균선의 4거래일 방향·MACD의 양수 또는 음수 여부가 모두 일치할 때 상승·하락 흐름을 평가합니다. 세 기준이 엇갈리면 방향 혼재 상태로 표시합니다. 변동 폭은 방향과 별도로 판단합니다.</p><p>밴드 폭은 이전 유효 값 최대 120개와 비교하며 최소 60개가 필요합니다. 하위 20백분위는 압축, 상위 80백분위이면서 5일 전보다 20% 이상 넓으면 확대 기준입니다. 압축·확대 구분에는 이 화면의 비교 기준을 적용합니다.</p><p>${summary.uncertainty} 분석에 사용한 자료는 가격과 거래량입니다.</p></details>


    <details class="latest-range" data-tool="year-range" ${openDetails.has('year-range')?'open':''}><summary>최근 252거래일 고가·저가</summary><p>고가 ${price(summary.yearHigh)} · 저가 ${price(summary.yearLow)}</p><p>일봉 ${Math.min(summary.count,252)}개 기준. 거래일 수를 기준으로 집계한 범위입니다.</p></details></section>


    <section class="tool-interpretations"><div class="tool-interpretation-title"><span>켜진 지표 쉽게 읽기</span><small>${summary.toolInsights.length}개 관찰</small></div><p class="tool-reading-hint">궁금한 항목을 펼치면 해석과 계산 근거를 확인할 수 있습니다.</p>${summary.toolInsights.map((item,index)=>`<article class="tool-interpretation ${item.tone}"><i class="tool-color-dot" style="background:${state.colors[item.key]}"></i><details data-tool="${item.key}-${index}" ${openDetails.has(`${item.key}-${index}`)?'open':''}><summary><span class="tool-summary"><strong>${item.label}</strong><b>${item.value}</b></span></summary><p>${item.text}</p>${item.detail?`<div class="tool-calculation"><strong><span data-locale="ko">계산 근거와 해석 범위</span><span data-locale="en">Calculation and scope</span></strong><p>${item.detail}</p></div>`:''}</details></article>`).join('') || '<p class="tool-reading-hint">켜진 차트 지표가 없습니다. 위의 기술 도구에서 추가할 수 있습니다.</p>'}</section></div>`;


}





function openStockSelection(title = '종목 분석', view = 'analysis', onSelect = openAnalysis, seed = {}) {


  showFeature(title, view);


  const revision = viewRevision;


  let request = 0;
  let autoOpenSingle = seed.autoOpenSingle === true;


  featureView.innerHTML = `<div class="feature-header"><div><span class="section-kicker">STOCK SEARCH</span><h2>분석할 종목을 직접 선택하세요</h2><p>통합검색으로 종목을 찾거나, 검색창 왼쪽에서 시장을 골라 범위를 좁힐 수 있습니다.</p></div></div><section class="card analysis-selection"><form id="analysisStockSearch" class="stock-search-form stock-search-form-market"><select data-stock-market aria-label="검색할 시장 선택">${marketOptionsHtml()}</select><input type="search" name="query" autocomplete="off" aria-label="분석할 종목 검색" placeholder="종목명·코드·티커 검색"><button type="submit" class="secondary-button">검색</button></form><p role="status" id="analysisSearchStatus">종목명·코드·티커를 입력해 주세요.</p><div class="stock-options" id="analysisStockResults"></div><p class="search-market-note">일본 종목은 7203 또는 7203.T, 독일 종목은 SAP.DE처럼 검색하세요. 해외 주식 검색 범위는 해당 상장 시장이며 지수 편입 여부를 보장하지 않습니다.</p><p class="analysis-neutral-note">이 앱은 사용자가 선택한 종목의 데이터를 분석하며 특정 종목의 매수·매도를 추천하지 않습니다.</p></section>`;

  syncSearchMarketControls(featureView);


  const form = featureView.querySelector('#analysisStockSearch');
  const marketControl = form.querySelector('[data-stock-market]');
  marketControl.addEventListener('change',()=>form.elements.query.dispatchEvent(new Event('input')));
  if (seed.market && [...marketControl.options].some(option => option.value === seed.market && !option.disabled)) marketControl.value = seed.market;
  const chooseStock = stock => {
    state.stock = stock;
    state.defaultPattern = null;
    state.rawCandles = []; state.candles = []; state.analysisPayload = null;
    onSelect(stock);
  };



  const status = featureView.querySelector('#analysisSearchStatus');


  const results = featureView.querySelector('#analysisStockResults');


  form.elements.query.oninput = () => {


    request++;


    results.replaceChildren();


    status.textContent = form.elements.query.value.trim() ? '검색 버튼을 눌러 종목을 확인하세요.' : '검색어를 입력해 주세요.';


  };


  form.onsubmit = async event => {


    event.preventDefault();


    const token = ++request;


    const query = form.elements.query.value.trim();
    const market = marketControl.value;


    results.replaceChildren();


    if (!market) { status.textContent = '먼저 검색할 시장을 선택해 주세요.'; return; }
    if (!query) { status.textContent = '종목명·코드·티커를 입력해 주세요.'; return; }
    const openSingleResult = autoOpenSingle;
    autoOpenSingle = false;


    status.textContent = '종목을 찾고 있습니다.';


    try {


      const payload = await fetchMarketPayload(`/api/stocks?q=${encodeURIComponent(query)}&market=${encodeURIComponent(market)}&limit=40`);


      if (revision !== viewRevision || token !== request || marketControl.value!==market) return;


      const stocks = payload.stocks || [];
      if (openSingleResult && stocks.length === 1) { chooseStock(stocks[0]); return; }


      status.textContent = (stocks.length ? '분석할 종목을 선택하세요.' : '일치하는 종목이 없습니다.')+(payload.unavailable?.length?' 일부 시장을 조회하지 못했습니다. 시장별 검색으로 다시 확인해 주세요.':'');


      for (const stock of stocks) {


        const button = document.createElement('button');


        button.type = 'button'; button.className = 'stock-option';


        button.textContent = `${stock.name} · ${stock.symbol} · ${stock.market}`;


        button.onclick = () => {


          if (revision !== viewRevision || token !== request) return;


          chooseStock(stock);


        };


        results.append(button);


      }


    } catch (error) {


      if (revision === viewRevision && token === request) status.textContent = error.message;


    }


  };



  marketControl.addEventListener('change', () => {
    request++; results.replaceChildren();
    status.textContent = '종목명·코드·티커를 입력해 주세요.';
  });
  form.elements.query.value = typeof seed.query === 'string' ? seed.query : '';
  queueMicrotask(() => {
    if (revision !== viewRevision) return;
    if (marketControl.value && form.elements.query.value.trim()) form.requestSubmit();
    else if (!marketControl.value) { status.textContent='먼저 검색할 시장을 선택해 주세요.'; marketControl.focus(); }
    else { status.textContent='종목명·코드·티커를 입력해 주세요.'; form.elements.query.focus(); }
  });
}





async function openAnalysis(stock = state.stock, savedSelection = null, applyPreferences = true, rangeDates = null) {
  state.restoredSnapshot=null;


  if (!stock || stock.symbol.startsWith('default:')) return openStockSelection();


  state.defaultPattern = null;


  state.stock = stock;


  state.searchWeights = importance(settings());


  state.lastResults = [];


  state.searchRun = null;


  state.searchMarket=patternMarketScope(stock);


  state.scoredResults = [];


  state.patternSnapshot = null;


  if (!savedSelection && applyPreferences) restoreChart(state);


  showFeature('종목 분석', 'analysis');


  const revision = viewRevision;


  loading(`${stock.name} 차트 준비 중`);


  try {


    const payload = await fetchChart(stock.symbol);


    if (revision !== viewRevision) return;


    state.rawCandles = payload.candles;


    state.analysisPayload = payload;


    state.candles = candlesForTimeframe();


    if(rangeDates){


      savedSelection=rangeDates.map(day=>state.candles.findIndex(c=>c.timestamp.slice(0,10)===day.slice(0,10)));


      if(savedSelection.some(i=>i<0)||savedSelection[1]<savedSelection[0])throw new Error('저장한 날짜의 시세가 조회 범위에 없습니다. 백테스트의 패턴 가져오기에서 최근 동일 봉 수를 선택할 수 있습니다.');


    }


    state.selection = savedSelection && savedSelection[1] < state.candles.length ? savedSelection : [Math.max(0,state.candles.length-defaultSelectionCount()),state.candles.length-1];


    renderAnalysisPage(payload);


    recordRecent('analysis', { count: state.selection[1]-state.selection[0]+1 },{state:recentStateSnapshot()});


  } catch (error) {


    if (revision !== viewRevision) return;


    renderError(error, () => openAnalysis(stock,savedSelection,applyPreferences,rangeDates));


  }


}





function analysisWatchlistButton() {


  const selected = account.data?.watchlist.some(item => item.symbol === state.stock.symbol) || false;


  const label = `${state.stock.name} 관심 종목 ${selected ? '해제' : '등록'}`;


  return `<button type="button" id="toggleWatchlist" class="icon-button analysis-watchlist" aria-pressed="${selected}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.78 5.63L21 9.54l-4.5 4.39 1.06 6.2L12 17.2l-5.56 2.93 1.06-6.2L3 9.54l6.22-.91Z"/></svg></button>`;


}





  const toolHelp={
    ma5:['최근 5봉 평균으로 단기 방향을 봅니다. 짧아서 변화에 민감합니다.','A 5-bar average tracks short-term direction and responds quickly.'],
    ma20:['최근 20봉 평균으로 중기 흐름과 가격의 이격을 봅니다.','A 20-bar average helps read the medium-term trend and price distance.'],
    ma60:['최근 60봉 평균으로 긴 추세를 봅니다. 변화 반영은 느립니다.','A 60-bar average smooths the longer trend but reacts later.'],
    ma120:['최근 120봉 평균으로 더 긴 추세의 기준을 봅니다.','A 120-bar average provides a longer-term trend reference.'],
    bollinger:['평균 주변의 가격 위치와 변동성을 봅니다. 상·하단이 매도·매수 지시는 아닙니다.','Shows relative price position and volatility; band touches are not automatic trades.'],
    ichimoku:['추세와 지지·저항 후보를 함께 봅니다. 구름이 반등·하락을 보장하지 않습니다.','Combines trend with potential support/resistance, without guaranteeing a bounce or decline.'],
    volume:['가격 움직임에 거래가 동반됐는지 봅니다. 매집 여부는 알 수 없습니다.','Reads trading participation alongside price, without identifying accumulation.'],
    macd:['단기·장기 평균 차이로 추세의 힘과 변화를 봅니다.','Uses the difference between short/long averages to read momentum changes.'],
    rsi:['상승·하락 폭의 상대 강도를 봅니다. 과열·침체가 즉시 반전을 뜻하지 않습니다.','Compares gains with losses; extremes do not imply immediate reversals.']
  };
  const toolHelpText=(key,fallback)=>toolHelp[key]?`<span data-locale="ko">${escapeHtml(toolHelp[key][0])}</span><span data-locale="en">${escapeHtml(toolHelp[key][1])}</span>`:fallback;

function renderAnalysisPage(payload) {


  if (['#182a4a','#3568ff'].includes(state.colors.priceLine?.toLowerCase())) {
    state.colors.priceLine = defaultChartColors.priceLine;
    if(!state.restoredSnapshot)storage.setItem('mpl-chart-colors', JSON.stringify(state.colors));
  }

  const scrolls = ['#technicalChart', '.chart-card', '.indicator-toggles'].map(selector => [selector, featureView.querySelector(selector)?.scrollLeft || 0]);


  if(!state.restoredSnapshot)rememberChart(state);


  const primaryTools = [['ma5','단기 평균선 (5봉)','ma5'],['ma20','중기 평균선 (20봉)','ma20'],['bollinger','가격 변동 범위','bollinger'],['volume','거래량','volumeRise'],['macd','추세 강도','macd']];



  const toolRows = [


    ['ma5','단기 평균선','최근 5봉 평균','ma5'],['ma20','중기 평균선','최근 20봉 평균','ma20'],['ma60','장기 평균선','최근 60봉 평균','ma60'],['ma120','초장기 평균선','최근 120봉 평균','ma120'],


    ['bollinger','가격 변동 범위','20봉 평균 ± 표준편차 2배','bollinger'],['ichimoku','일목균형표','9·26·52봉 · 구름26봉 선행','ichimoku'],['volume','거래량','상승·하락 거래량 막대','volumeRise'],['macd','추세 강도','단기와 장기 흐름의 차이','macd'],['rsi','과열·침체','14봉 상대강도 30·70 기준','rsi'],


  ];


  featureView.innerHTML = `<div class="feature-header"><div><span class="section-kicker">STOCK ANALYSIS</span><h2 class="analysis-stock-title"><span>${escapeHtml(state.stock.name)}</span>${analysisWatchlistButton()}<small>${escapeHtml(state.stock.symbol)} · ${escapeHtml(state.stock.market)}</small></h2><p><span data-locale="ko">${payload.preview?'예시 시세':'시장 데이터'} · 마지막 거래일 ${date(state.rawCandles.at(-1).timestamp)} · ${payload.adjusted?'수정주가':payload.instrumentType==='INDEX'?'지수 원본':'종가 기준'}</span><span data-locale="en">${payload.preview?'Example':'Market data'} · Last session ${date(state.rawCandles.at(-1).timestamp)} · ${payload.adjusted?'Adjusted':payload.instrumentType==='INDEX'?'Index':'Close'}</span></p></div><div class="header-actions"><button class="secondary-button" id="latestRange">${icon('update')} 최신 구간으로</button><button class="secondary-button" id="savePreset">${icon('bookmark_add')} 프리셋 저장</button><button class="primary-button" id="goPattern">${icon('search')} 이 구간으로 패턴 검색</button></div></div>


    <div class="analysis-toolbar"><div class="toolbar-group chart-type-toggle" role="group" aria-label="차트 표시 방식"><button data-chart-type="candlestick" aria-pressed="${state.chartType==='candlestick'}" class="${state.chartType==='candlestick'?'selected':''}">캔들형</button><button data-chart-type="line" title="각 일봉·주봉·월봉의 종가를 연결합니다" aria-pressed="${state.chartType==='line'}" class="${state.chartType==='line'?'selected':''}">선 그래프형</button></div><label class="price-line-color" ${state.chartType==='line'?'':'hidden'}><span>선 색상</span><i class="preview-color" style="background:${state.colors.priceLine}"></i><input type="color" value="${state.colors.priceLine}" data-color-key="priceLine" aria-label="종가 선 그래프 색상 변경"></label><div class="toolbar-group" aria-label="주기 선택"><button data-timeframe="1d" class="${state.timeframe==='1d'?'selected':''}">일봉</button><button data-timeframe="1w" class="${state.timeframe==='1w'?'selected':''}">주봉</button><button data-timeframe="1m" class="${state.timeframe==='1m'?'selected':''}">월봉</button></div><details class="analysis-indicator-options"><summary><span data-locale="ko">지표 표시</span><span data-locale="en">Indicators</span></summary><div class="indicator-toggles">${primaryTools.map(([key,label,color])=>`<button data-indicator="${key}" class="${state.indicators[key]?'selected':''}">${icon(state.indicators[key]?'check_box':'check_box_outline_blank')}<i class="tool-color-dot" style="background:${state.colors[color]}"></i>${label}</button>`).join('')}<button class="add-tools-button" id="openTools">${icon('tune')} 기술 도구</button></div></details><button class="icon-text-button" id="downloadChart">${icon('download')} PNG 저장</button></div>


    <div class="technical-tools-drawer" id="toolsDrawer" hidden><div class="tools-drawer-head"><div><span class="section-kicker">CHART TOOLS</span><h3>기술 도구 추가·색상 설정</h3><p>가격·거래량 데이터를 표준 공식으로 계산하며 설정은 ${account.user ? "현재 로그인 계정" : "이 브라우저"}에 저장됩니다.</p></div><button class="icon-button" id="closeTools" aria-label="기술 도구 닫기">${icon('close')}</button></div><div class="tool-settings-grid">${toolRows.map(([key,name,description,color])=>`<div class="tool-setting-row"><button type="button" data-tool-toggle="${key}" class="${state.indicators[key]?'enabled':''}" aria-pressed="${state.indicators[key]}">${icon(state.indicators[key]?'check_circle':'add_circle')}<span><strong>${name}</strong><small>${toolHelpText(key,description)}</small></span></button><label title="${name} 색상"><i class="preview-color" style="background:${state.colors[color]}"></i><input type="color" value="${state.colors[color]}" data-color-key="${color}" aria-label="${name} 색상 변경"></label></div>`).join('')}</div><div class="candle-color-settings"><strong>가격·거래량 색상</strong>${[['rise','상승 캔들'],['fall','하락 캔들'],['volumeRise','상승 거래량'],['volumeFall','하락 거래량'],['priceLine','종가 선 그래프']].map(([key,label])=>`<label><span>${label}</span><i class="preview-color" style="background:${state.colors[key]}"></i><input type="color" value="${state.colors[key]}" data-color-key="${key}" aria-label="${label} 색상 변경"></label>`).join('')}<button class="secondary-button" id="resetToolColors">기본 색상 복원</button></div></div>


    <div class="analysis-layout"><article class="card chart-card"><section id="analysisPriceComparison" class="analysis-price-comparison" aria-label="선택 구간 가격과 최신 가격"></section><div id="technicalChart" class="technical-chart"></div><div class="selection-footer"><div id="selectionSummary"></div><span>${icon('drag_pan')} 드래그하여 과거 구간 분석</span></div></article>


    <aside class="card insight-panel" id="technicalInsight"></aside></div><section class="card analysis-details" id="technicalDetails" tabindex="-1" aria-label="최신 분석 상세"></section>


    <div class="save-drawer" id="saveDrawer" hidden><div><h3>프리셋 저장</h3><p>현재 종목, 주기, 선택 구간과 지표 설정을 저장합니다.</p></div><label>프리셋 이름<input id="presetName" value="${state.stock.name} ${state.selection[1]-state.selection[0]+1}봉 패턴" maxlength="40"></label><button class="primary-button" id="confirmSave">${icon('save')} 저장</button><button class="icon-button" id="closeSave" aria-label="닫기">${icon('close')}</button></div>`;


  renderChart();


  bindAnalysisEvents();


  for (const [selector, left] of scrolls) {


    const container = featureView.querySelector(selector);


    if (container) container.scrollLeft = left;


  }


}





function bindAnalysisEvents() {


  const financialButton=document.createElement('button');financialButton.type='button';financialButton.className='secondary-button';financialButton.id='openFinancialState';financialButton.textContent='재무 상태';financialButton.onclick=()=>openFinancial(state.stock);


  featureView.querySelector('.header-actions').prepend(financialButton);


  featureView.querySelector('#toggleWatchlist').addEventListener('click', async event => {


    if (!account.user) { location.assign('/login.html'); return; }


    if (!account.data) { toast('계정 자료를 먼저 불러와 주세요.'); return; }


    const button = event.currentTarget;


    const stock = { id: createRecordId(), symbol: state.stock.symbol, name: state.stock.name, market: state.stock.market };


    const index = account.data.watchlist.findIndex(item => item.symbol === stock.symbol);


    const selected = index < 0;


    if (selected) account.data.watchlist.push(stock);


    else account.data.watchlist.splice(index, 1);


    const label = `${stock.name} 관심 종목 ${selected ? '해제' : '등록'}`;


    button.setAttribute('aria-pressed', String(selected));


    button.setAttribute('aria-label', label);


    button.title = label;


    button.disabled = true;


    try {


      await persist();


      toast(`${stock.name} 관심 종목 ${selected ? '등록' : '해제'} 완료`);


    } catch (error) { toast(error.message); }


    finally { button.disabled = false; }


  });


  featureView.querySelector('#latestRange').addEventListener('click',()=>{


    state.selection=[Math.max(0,state.candles.length-defaultSelectionCount()),state.candles.length-1];


    renderChart();


  });


  featureView.querySelectorAll('[data-chart-type]').forEach(button => button.addEventListener('click', () => {


    state.chartType = button.dataset.chartType;


    renderAnalysisPage(state.analysisPayload);


  }));


  featureView.querySelectorAll('[data-timeframe]').forEach(button => button.addEventListener('click', () => {


    state.timeframe = button.dataset.timeframe;


    state.candles = candlesForTimeframe();


    state.selection = [Math.max(0,state.candles.length-Math.min(defaultSelectionCount(),state.candles.length)),state.candles.length-1];


    renderAnalysisPage(state.analysisPayload);


  }));


  featureView.querySelectorAll('[data-indicator]').forEach(button => button.addEventListener('click', () => {


    const key = button.dataset.indicator;


    state.indicators[key] = !state.indicators[key];


    if (key === 'macd' && state.indicators.macd) state.indicators.rsi = false;


    renderAnalysisPage(state.analysisPayload);


  }));


  featureView.querySelector('#openTools').addEventListener('click', () => {


    state.toolsOpen = true;


    featureView.querySelector('#toolsDrawer').hidden = false;


  });


  featureView.querySelector('#closeTools').addEventListener('click', () => {


    state.toolsOpen = false;


    featureView.querySelector('#toolsDrawer').hidden = true;


  });


  featureView.querySelectorAll('[data-tool-toggle]').forEach(button => button.addEventListener('click', () => {


    const key = button.dataset.toolToggle;


    state.indicators[key] = !state.indicators[key];


    if (key === 'rsi' && state.indicators.rsi) state.indicators.macd = false;


    if (key === 'macd' && state.indicators.macd) state.indicators.rsi = false;


    state.toolsOpen = true;


    renderAnalysisPage(state.analysisPayload);


    featureView.querySelector('#toolsDrawer').hidden = false;


  }));


  featureView.querySelectorAll('[data-color-key]').forEach(input => input.addEventListener('input', () => {


    state.colors[input.dataset.colorKey] = input.value;


    storage.setItem('mpl-chart-colors', JSON.stringify(state.colors));


    rememberChart(state);


    featureView.querySelectorAll(`[data-color-key="${input.dataset.colorKey}"]`).forEach(picker=>{


      picker.value=input.value;


      picker.previousElementSibling.style.background=input.value;


    });


    const indicatorKey = input.dataset.colorKey === 'volumeRise' ? 'volume' : input.dataset.colorKey;


    featureView.querySelector(`[data-indicator="${indicatorKey}"] .tool-color-dot`)?.style.setProperty('background',input.value);


    renderChart();


  }));


  featureView.querySelector('#resetToolColors').addEventListener('click', () => {


    state.colors = { ...defaultChartColors };


    storage.removeItem('mpl-chart-colors');


    state.toolsOpen = true;


    renderAnalysisPage(state.analysisPayload);


    featureView.querySelector('#toolsDrawer').hidden = false;


    toast('기술 도구 색상을 기본값으로 복원했습니다.');


  });


  featureView.querySelector('#goPattern').addEventListener('click', openPatternSearch);


  featureView.querySelector('#savePreset').addEventListener('click', () => featureView.querySelector('#saveDrawer').hidden = false);


  featureView.querySelector('#closeSave').addEventListener('click', () => featureView.querySelector('#saveDrawer').hidden = true);


  featureView.querySelector('#confirmSave').addEventListener('click', async () => {


    const name = featureView.querySelector('#presetName').value.trim();


    if (!name) return toast('프리셋 이름을 입력해 주세요.');


    const items = savedPresets();


    const id = state.pendingPresetId || createRecordId();


    state.pendingPresetId = id;


    const entry = { id, name, stock: structuredClone(state.stock), timeframe: state.timeframe, chartType: state.chartType, selection: [...state.selection], rangeDates:state.selection.map(i=>state.candles[i].timestamp), patternPreview:structuredClone(state.candles.slice(state.selection[0],state.selection[1]+1)), indicators: {...state.indicators}, colors:{...state.colors}, settings:{...settings(),...(state.searchWeights||{})}, createdAt: new Date().toISOString() };


    const existing = items.findIndex(item => item.id === id);


    if(existing < 0) items.unshift(entry); else items[existing] = entry;


    savePresets(items);


    if (account.data) { try { await persist(); } catch (error) { toast(error.message); return; } }


    syncHomeCollections();


    featureView.querySelector('#saveDrawer').hidden = true;


    state.pendingPresetId = null;


    trackUsage('preset_save', {symbol:state.stock.symbol,timeframe:state.timeframe});


    toast('프리셋을 저장했습니다.');


  });


  featureView.querySelector('#downloadChart').addEventListener('click', downloadChart);


}





function downloadChart() {


  const svg = featureView.querySelector('#technicalChart svg');


  const copy=prepareSvgExport(svg);
  // Screen labels compensate for the live aspect ratio. Export in chart coordinates.
  copy.querySelectorAll('text.chart-axis,text.panel-label').forEach(t=>t.removeAttribute('transform'));
  const source = new XMLSerializer().serializeToString(copy);
  const chartBackground=getComputedStyle(svg.closest('.chart-card')).backgroundColor;


  const svgUrl = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));


  const image = new Image();


  image.onload = () => {


    const canvas = document.createElement('canvas');


    canvas.width = 2000;


    canvas.height = 1020;


    const context = canvas.getContext('2d');


    context.fillStyle = chartBackground==='rgba(0, 0, 0, 0)' ? '#ffffff' : chartBackground;


    context.fillRect(0, 0, canvas.width, canvas.height);


    context.drawImage(image, 0, 0, canvas.width, canvas.height);


    canvas.toBlob(blob => {


      const link = document.createElement('a');


      link.href = URL.createObjectURL(blob);


      link.download = `${state.stock.symbol}-${state.timeframe}-chart.png`;


      link.click();


      URL.revokeObjectURL(link.href);


      URL.revokeObjectURL(svgUrl);


      toast('PNG 차트 파일을 저장했습니다.');


    }, 'image/png');


  };


  image.src = svgUrl;


}





function normalizeShape(values) {


  const first = values[0] || 1;


  const returns = values.map(v => v/first-1);


  const mean = returns.reduce((a,b)=>a+b,0)/returns.length;


  const sd = Math.sqrt(returns.reduce((s,v)=>s+(v-mean)**2,0)/returns.length)||1;


  return returns.map(v=>(v-mean)/sd);


}





function correlation(a,b) {


  const n = Math.min(a.length,b.length);


  if (!n) return 0;


  return a.slice(-n).reduce((sum,value,index)=>sum+value*b[b.length-n+index],0)/n;


}





function similarity(base, candidate) {


  const n = Math.min(base.length,candidate.length);


  const price = Math.max(0, correlation(normalizeShape(base.slice(-n).map(c=>c.close)), normalizeShape(candidate.slice(-n).map(c=>c.close))))*100;


  const baseVol = normalizeShape(base.slice(-n).map(c=>Math.log1p(c.volume)));


  const candidateVol = normalizeShape(candidate.slice(-n).map(c=>Math.log1p(c.volume)));


  const volume = Math.max(0, correlation(baseVol,candidateVol))*100;


  const volatility = Math.max(0,100-Math.abs(vol(base.slice(-n))-vol(candidate.slice(-n)))*600);


  const indicator = 50 + Math.sign(base.at(-1).close-base.at(-Math.min(20,n)).close)*Math.sign(candidate.at(-1).close-candidate.at(-Math.min(20,n)).close)*35;


  const w = settings();


  const totalWeight = w.price + w.volume + w.volatility + w.indicator || 1;


  return { price,volume,volatility,indicator,total:(price*w.price+volume*w.volume+volatility*w.volatility+indicator*w.indicator)/totalWeight };


}





function vol(candles) {


  const returns = candles.slice(1).map((c,i)=>Math.log(c.close/candles[i].close));


  const mean = returns.reduce((a,b)=>a+b,0)/(returns.length||1);


  return Math.sqrt(returns.reduce((s,v)=>s+(v-mean)**2,0)/(returns.length||1))*Math.sqrt(252);


}








function patternContext(source=state) {


  const end=source.candles[source.selection[1]]?.timestamp;


  return aggregate(source.rawCandles,source.timeframe).filter(c=>new Date(c.timestamp)<=new Date(end));


}


function patternChartOptions(series,count) {


  return {series,count,calculate:indicators,colors:state.colors,timeframe:timeframeLabel(state.timeframe)};


}





function similarityGuide() {


  return `<section class="similarity-guide" aria-labelledby="similarityGuideTitle"><h4 id="similarityGuideTitle">유사도 점수는 어떻게 계산하나요?</h4><p>기준 패턴과 후보 종목의 <strong>같은 주기·같은 봉 수</strong>를 비교합니다. 각 항목을 0~100점으로 계산한 뒤, 설정한 중요도에 따라 합산합니다.</p><p class="similarity-meaning"><strong>80점은 현재 비교 조건에서 패턴이 닮은 정도입니다.</strong> 상승 확률 80%나 예상 수익률 80%를 뜻하지 않습니다.</p><dl><div><dt>가격 모양</dt><dd>종가 흐름의 굴곡과 움직임이 함께 나타나는지 비교합니다. 주가 수준이나 상승 폭이 달라도 모양이 비슷하면 높은 점수를 받을 수 있습니다.</dd></div><div><dt>거래량 흐름</dt><dd>각 봉의 거래량을 직전 20봉의 중앙값과 비교해, 평소보다 거래가 늘거나 줄어드는 흐름이 비슷한지 측정합니다.</dd></div><div><dt>변동폭</dt><dd>봉별 수익률이 흔들리는 크기를 비교합니다. 한쪽의 변동폭이 다른 쪽의 절반이면 이 항목은 50점입니다.</dd></div><div><dt>이동평균선 상태</dt><dd>종가와 20봉·60봉 평균선 사이의 상대 거리, 두 평균선 사이의 상대 거리가 비슷한지 비교합니다.</dd></div></dl><div class="similarity-example"><strong>종합 점수 = 항목별 점수 × 반영 비율의 합</strong><p>예를 들어 가격 90점, 거래량 70점, 변동폭 60점, 이동평균선 80점인 후보라면:</p><p id="similarityExample" aria-live="polite"></p><small>현재 중요도로 계산한 설명용 예시이며, 실제 검색 결과는 아닙니다. 중요도 0인 항목은 제외합니다.</small></div><details><summary>정확한 계산식과 비교 범위 보기</summary><ul><li>가격 모양: 종가의 피어슨 상관계수 × 100. 음수는 0점으로 처리합니다. 양쪽 모두 일정한 가격이면 100점, 한쪽만 일정하면 0점입니다.</li><li>거래량 흐름: 각 봉의 거래량 ÷ 직전 20봉 거래량 중앙값에 log(1 + 값)을 적용한 뒤, 같은 상관계수 방식으로 계산합니다.</li><li>변동폭: 봉별 로그수익률 log(현재 종가 ÷ 이전 종가)의 표준편차를 계산해, 작은 표준편차 ÷ 큰 표준편차 × 100으로 비교합니다. 둘 다 0이면 100점입니다.</li><li>이동평균선 상태: 종가/MA20 − 1, 종가/MA60 − 1, MA20/MA60 − 1을 비교합니다. 각 상대 거리의 차이가 0이면 100점, 10%p 이상이면 0점이며, 그 사이는 비례 계산합니다. 세 특징의 점수를 모든 비교 봉에서 평균합니다.</li><li>반영 비율: 항목 중요도 ÷ 중요도 합계. 가격 모양 점수는 종가를 사용하므로 캔들의 몸통·꼬리 모양을 직접 비교하지 않습니다.</li><li>후보는 현재 데이터의 마지막 구간과 비교합니다. 거래량은 비교 구간 전 20봉, MA60은 전 59봉의 준비 자료가 필요합니다. 최소 유사도는 계산 후 결과를 걸러내는 기준입니다.</li></ul><p>높은 점수는 선택한 특징이 비슷하다는 의미입니다. 미래 수익이나 상승 가능성을 검증한 확률값은 아닙니다.</p></details></section>`;


}





function similarityBreakdown(result, weights) {


  const share=ratios(weights);


  return `<div class="similarity-breakdown"><h4>이 후보의 점수 계산</h4><p>검색 당시 중요도를 사용합니다. 0인 항목은 종합 점수에서 제외합니다.</p><div class="similarity-table-wrap"><table><thead><tr><th>비교 항목</th><th>항목 점수</th><th>반영 비율</th><th>종합에 더한 점수</th></tr></thead><tbody>${weightKeys.map(k=>`<tr><th scope="row">${weightLabels[k]}</th><td>${weights[k]?`${fmt(result[k],1)}점`:'비교 제외'}</td><td>${fmt(share[k]*100,1)}%</td><td>${fmt(weights[k]?result[k]*share[k]:0,1)}점</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row" colspan="3">종합 유사도</th><td>${fmt(result.total,1)} / 100점</td></tr></tfoot></table></div><small>표시값은 소수점 첫째 자리로 반올림합니다. 계산에는 반올림 전 값을 사용합니다.</small></div>`;


}





const easyPatternPresets = {


  base: { name:'여러 특징 함께 비교', description:'가격 모양에 거래량, 흔들림, 이동평균선 상태를 더해요.', weights:{price:5,volume:2,volatility:1.5,indicator:1.5} },


  shape: { name:'가격 모양 위주로 비교', description:'올랐다가 쉬는 모습처럼 가격의 굴곡을 더 중요하게 봐요.', weights:{price:8,volume:1,volatility:1,indicator:0} },


};


const easyWeightDescriptions = {


  price:'절대 가격보다 오르내린 순서와 굴곡을 비교해요.',


  volume:'평소보다 거래가 늘거나 줄어든 흐름을 비교해요.',


  volatility:'가격이 잔잔한지, 크게 흔들리는지 비교해요.',


  indicator:'가격과 MA20·MA60 사이의 거리와 평균선의 순서를 비교해요.',


};


function activeEasyPreset() {


  return Object.keys(easyPatternPresets).find(id=>weightKeys.every(k=>state.searchWeights[k]===easyPatternPresets[id].weights[k]));


}


function patternReferenceSummary() {


  if(state.defaultPattern)return '<strong>기본 패턴의 모양 예시</strong><p>실제 종목 시세가 아닌 예시예요. 후보 종목은 현재 시세의 같은 봉 수로 비교해요.</p>';


  const selected=state.candles.slice(state.selection[0],state.selection[1]+1),first=selected[0],last=selected.at(-1);


  if(!first||!last||!Number.isFinite(first.close)||first.close<=0||!Number.isFinite(last.close))return '<strong>선택 구간을 요약할 수 없어요.</strong><p>가격 자료를 확인해 주세요.</p>';


  const change=(last.close/first.close-1)*100;


  let volumeText='';


  if(selected.length>=10){


    const recent=selected.slice(-5),previous=selected.slice(-10,-5);


    if([...recent,...previous].every(c=>Number.isFinite(c.volume)&&c.volume>=0)){


      const avg=items=>items.reduce((sum,c)=>sum+c.volume,0)/items.length,base=avg(previous);


      if(base>0)volumeText=` 최근 5봉의 평균 거래량은 앞선 5봉보다 ${fmt(Math.abs((avg(recent)/base-1)*100),1)}% ${avg(recent)>=base?'많아요':'적어요'}.`;


    }


  }


  return `<strong>선택한 구간 쉽게 읽기${state.analysisPayload?.preview?' · 데모 시세':''}</strong><p>첫 종가에서 마지막 종가까지 ${change===0?'가격이 같아요':`${fmt(Math.abs(change),1)}% ${change>0?'올랐어요':'내렸어요'}`}.${volumeText}</p><small>선택 구간의 관찰값이며, 이후 방향을 예측하지 않아요.</small>`;


}


function patternEasyResult(result,run) {


  const applied=weightKeys.filter(k=>run.weights[k]>0&&Number.isFinite(result[k])).sort((a,b)=>result[b]-result[a]);


  const high=applied[0],low=applied.at(-1);


  const explanation=high?`${weightLabels[high]}의 닮은 정도가 ${fmt(result[high],1)}점으로 가장 높아요.${applied.length>1?` ${weightLabels[low]}는 ${fmt(result[low],1)}점이에요. 두 차트에서 차이도 함께 확인해 보세요.`:''}`:'비교할 수 있는 항목 점수가 없어요.';


  return `<div class="easy-result-heading"><div><small>선택한 후보${result.preview?' · 데모 시세':''}</small><h3>${escapeHtml(result.name)} <small>${escapeHtml(result.symbol)}</small></h3></div><div><small>유사도</small><strong>${fmt(result.total,1)} / 100점</strong></div></div><p>${explanation}</p><small>이 점수는 선택한 특징의 닮은 정도예요. 미래 상승 확률이나 예상 수익률이 아니에요.</small>`;


}


function updatePatternMode() {


  const easy=state.patternMode==='easy';


  featureView.classList.toggle('pattern-easy',easy);


  featureView.querySelectorAll('[data-pattern-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.patternMode===state.patternMode)));


  featureView.querySelector('#easySettingsTitle').textContent=easy?'어떤 특징을 비교할까요?':'검색 설정 · 비교 중요도';


  featureView.querySelector('#easySettingsDescription').textContent=easy?'처음이라면 ‘여러 특징 함께 비교’로 시작해 보세요.':'0은 비교 제외예요. 합계와 관계없이 실제 반영 비율로 환산해요.';


  featureView.querySelector('#easyDetailLink').textContent=easy?'비교 항목을 자세히 조절 →':'쉬운 선택 화면으로 돌아가기 →';


  featureView.querySelector('.pattern-weight-grid').hidden=easy;


  featureView.querySelector('#easyGuide').hidden=easy;


  featureView.querySelectorAll('.pattern-easy-only').forEach(el=>el.hidden=!easy);


  refreshReadableCharts(featureView);


}


function mountPatternEasyControls() {


  const header=featureView.querySelector('.feature-header');


  header.insertAdjacentHTML('beforeend','<div class="pattern-mode-switch" role="group" aria-label="분석 모드"><button type="button" data-pattern-mode="easy" aria-pressed="true">Easy 모드</button><button type="button" data-pattern-mode="advanced" aria-pressed="false">상세 설정</button></div>');


  const controls=featureView.querySelector('.pattern-search-controls'),reference=featureView.querySelector('.pattern-reference');


  const workspace=document.createElement('div');workspace.className='pattern-easy-workspace';reference.before(workspace);workspace.append(controls,reference);


  controls.querySelector('h3').id='easySettingsTitle';controls.querySelector(':scope > p').id='easySettingsDescription';


  const guide=document.createElement('details');guide.id='easyGuide';guide.innerHTML='<summary>비교 항목의 의미와 계산 근거 보기</summary>'+similarityGuide();


  controls.querySelector('.pattern-weight-grid').after(guide);


  controls.querySelector('.pattern-presets').innerHTML=Object.entries(easyPatternPresets).map(([id,p])=>`<button type="button" class="easy-purpose" data-preset="${id}" aria-pressed="false"><span class="easy-purpose-radio" aria-hidden="true"></span><span><strong>${p.name}</strong><small>${p.description}</small></span></button>`).join('');


  controls.querySelector('.pattern-weight-grid').insertAdjacentHTML('afterend','<div class="easy-ratio-card"><div class="easy-ratio-title"><strong id="patternPreset"></strong><span id="easyCustomBadge" hidden>직접 설정</span></div><div id="easyRatioBar" class="easy-ratio-bar" aria-hidden="true"></div><div id="easyRatioValues" class="easy-ratio-values"></div><p id="easyModifiedItems"></p></div><div class="easy-controls-links"><button type="button" class="link-button" id="easyDetailLink">비교 항목을 자세히 조절 →</button><button type="button" class="link-button" id="resetSearchWeights">기본값 복원</button></div><p id="easyInputStatus" role="status" aria-live="polite"></p>');


  weightKeys.forEach(k=>controls.querySelector(`[data-weight="${k}"]`).closest('label').querySelector('small').textContent=easyWeightDescriptions[k]);


  reference.querySelector('#referencePreview').insertAdjacentHTML('afterend',`<div class="easy-reference-summary pattern-easy-only">${patternReferenceSummary()}</div><div class="easy-feature-explanations pattern-easy-only">${weightKeys.map(k=>`<div><strong>${weightLabels[k]}</strong><p>${easyWeightDescriptions[k]}</p></div>`).join('')}</div>`);


  featureView.querySelector('#patternResults').insertAdjacentHTML('beforebegin','<div class="easy-stale-notice" id="patternConditionsNotice" role="status" hidden><strong>설정이 바뀌었어요.</strong> 아래는 이전 검색 결과예요. 현재 조건으로 다시 검색해 주세요.</div>');


  header.querySelectorAll('[data-pattern-mode]').forEach(b=>b.onclick=()=>{state.patternMode=b.dataset.patternMode;updatePatternMode();});


  controls.querySelector('#easyDetailLink').onclick=()=>{state.patternMode=state.patternMode==='easy'?'advanced':'easy';updatePatternMode();};


  controls.querySelector('#resetSearchWeights').onclick=()=>applyEasyPreset('base');


  controls.querySelector('#runSearch').innerHTML=icon('travel_explore')+' 패턴 실행';


  updatePatternMode();


}


function applyEasyPreset(id) {


  state.searchWeights={...easyPatternPresets[id].weights};


  weightKeys.forEach(k=>{


    const slider=featureView.querySelector(`[data-weight="${k}"]`),input=featureView.querySelector(`[data-weight-number="${k}"]`);


    slider.value=state.searchWeights[k];input.value=state.searchWeights[k];input.setCustomValidity('');


  });updateSearchWeights();


}






function defaultPatternSeries(pattern,count,timeframe) {
  const candles=defaultPatternCandles({...pattern,count});
  if(timeframe!=='1d'){const end=Date.parse(candles.at(-1).timestamp),step=(timeframe==='1w'?7:31)*86400000;candles.forEach((c,i)=>{c.timestamp=new Date(end-(candles.length-1-i)*step).toISOString();});}
  return candles;
}

function mountPatternUniverseControls() {
  state.searchTopCount??=null;
  const section=featureView.querySelector('.pattern-theme-settings');
  section.insertAdjacentHTML('beforeend',`<div class="pattern-universe-controls"><label>검색 범위<select id="patternUniverseMode"><option value="all" ${!state.searchTopCount?'selected':''}>전체 종목</option><option value="cap" ${state.searchTopCount?'selected':''}>시가총액 상위 종목</option></select></label><div id="patternCapControls" ${state.searchTopCount?'':'hidden'}><label for="patternTopCount">검색할 상위 종목 수</label><input id="patternTopCount" type="number" min="1" max="5000" step="1" value="${state.searchTopCount||100}"><span>개</span><div class="pattern-cap-presets">${[50,100,300,500].map(count=>`<button type="button" class="secondary-button" data-cap-count="${count}">${count}개</button>`).join('')}</div><small>시가총액 자료를 확인할 수 있는 활성 보통주에서 상위 N개를 선택합니다. 기준 종목이 포함돼 있으면 비교에서는 제외합니다.</small></div></div>`);
  function update(){const mode=section.querySelector('#patternUniverseMode').value,field=section.querySelector('#patternTopCount');state.searchTopCount=mode==='cap'?Number(field.value):null;section.querySelector('#patternCapControls').hidden=mode!=='cap';updateSearchWeights();}
  section.querySelector('#patternUniverseMode').onchange=update;section.querySelector('#patternTopCount').oninput=update;
  section.querySelectorAll('[data-cap-count]').forEach(b=>b.onclick=()=>{section.querySelector('#patternTopCount').value=b.dataset.capCount;update();});
}

function mountPatternPeriodControls() {
  const reference=featureView.querySelector('.pattern-reference'),n=state.selection[1]-state.selection[0]+1;
  reference.querySelector('#referencePreview').insertAdjacentHTML('beforebegin',`<section class="pattern-period-controls" aria-label="검색 주기와 봉 수"><div class="pattern-period-heading"><strong>어떤 기간을 비교할까요?</strong><div class="pattern-timeframes" role="group" aria-label="패턴 검색 주기">${[['1d','일봉'],['1w','주봉'],...(state.timeframe==='1m'?[['1m','월봉']]:[])].map(([value,label])=>`<button type="button" data-pattern-timeframe="${value}" aria-pressed="${state.timeframe===value}" ${state.patternBusy?'disabled':''}>${label}</button>`).join('')}</div></div><p class="pattern-period-explanation">${state.timeframe==='1w'?'1봉 = 한 주 · 20~120봉은 20~120주':state.timeframe==='1m'?'1봉 = 한 달 · 20~120봉은 20~120개월':'1봉 = 한 거래일 · 주말과 휴장일은 봉 수에 포함하지 않아요.'}</p><div class="pattern-bar-presets" role="group" aria-label="최근 구간 빠른 선택">${[20,40,60,120].map(count=>`<button type="button" data-pattern-bars="${count}" aria-pressed="${n===count}" ${state.patternBusy||!state.defaultPattern&&count>state.candles.length?'disabled':''}>최근 ${count}봉</button>`).join('')}</div><div class="pattern-bar-input"><label for="patternBarCount">직접 지정</label><input id="patternBarCount" type="number" min="20" max="120" step="1" value="${n}" ${state.patternBusy?'disabled':''}><span>봉</span><button type="button" class="secondary-button" id="applyPatternBars" ${state.patternBusy?'disabled':''}>현재 종료일 기준 적용</button></div><p class="pattern-period-range">선택 구간: ${date(state.candles[state.selection[0]].timestamp)} ~ ${date(state.candles[state.selection[1]].timestamp)} · <strong>${n}봉</strong>${state.defaultPattern?' · 합성 예시':''}</p><p id="patternPeriodMessage" role="status" aria-live="polite"></p></section>`);
  function apply(count,recent=false){
    const message=featureView.querySelector('#patternPeriodMessage');
    if(!Number.isInteger(count)||count<20||count>120){message.textContent='20~120 범위의 정수 봉 수를 입력해 주세요.';return;}
    if(state.defaultPattern){state.rawCandles=defaultPatternSeries(state.defaultPattern,count,state.timeframe);state.analysisPayload={...state.analysisPayload,candles:state.rawCandles};state.candles=candlesForTimeframe();state.selection=[state.candles.length-count,state.candles.length-1];}
    else {const end=recent?state.candles.length-1:state.selection[1];if(end-count+1<0){message.textContent=`선택한 종료일 이전에 ${count}봉이 없습니다. 종료일을 옮기거나 봉 수를 줄여 주세요.`;return;}state.selection=[end-count+1,end];}
    refreshPatternReference();
  }
  reference.querySelectorAll('[data-pattern-bars]').forEach(b=>b.onclick=()=>apply(Number(b.dataset.patternBars),true));
  reference.querySelector('#applyPatternBars').onclick=()=>apply(Number(reference.querySelector('#patternBarCount').value));
  reference.querySelectorAll('[data-pattern-timeframe]').forEach(button=>button.onclick=()=>{
    const n=state.selection[1]-state.selection[0]+1,timeframe=button.dataset.patternTimeframe;if(timeframe===state.timeframe)return;
    const next=state.defaultPattern?defaultPatternSeries(state.defaultPattern,n,timeframe):state.rawCandles;
    const aggregated=aggregate(next,timeframe);
    if(aggregated.length<n){reference.querySelector('#patternPeriodMessage').textContent=`현재 자료로는 ${timeframeLabel(timeframe)} ${n}봉을 만들 수 없습니다. 봉 수를 줄여 주세요. (현재 ${aggregated.length}봉)`;return;}
    state.timeframe=timeframe;state.rawCandles=next;state.candles=candlesForTimeframe();state.selection=[state.candles.length-n,state.candles.length-1];
    if(state.defaultPattern)state.analysisPayload={...state.analysisPayload,candles:next};
    refreshPatternReference();
  });
}

function keepControlPosition(selector,change,scope=featureView) {
  const anchor=scope.querySelector(selector),top=anchor?.getBoundingClientRect().top,scroll=window.scrollY;
  const focused=document.activeElement,id=focused?.id;
  const pane=featureView.dataset.taskPane;
  const details=['.bt-detail-weights','.pv-date-selection','#easyGuide'].map(sel=>[sel,scope.querySelector(sel)?.open]);
  change();
  if(pane&&featureView.dataset.taskPane!==pane)featureView.querySelector('[data-pane="'+pane+'"]')?.click();
  details.forEach(([sel,open])=>{const el=scope.querySelector(sel);if(el&&open!==undefined)el.open=open;});
  if(id)scope.querySelector('#'+CSS.escape(id))?.focus({preventScroll:true});
  const restore=()=>{const next=scope.querySelector(selector);window.scrollTo({top:next&&Number.isFinite(top)?window.scrollY+next.getBoundingClientRect().top-top:scroll,behavior:'instant'});};
  restore();requestAnimationFrame(restore);
}
function drawPatternReference() {
  const n=state.selection[1]-state.selection[0]+1;
  mountPatternCharts(featureView.querySelector('#referencePreview'),{...patternChartOptions([{name:state.stock.name,context:patternContext(),dataInfo:patternDataInfo(state.analysisPayload,aggregate(state.rawCandles,state.timeframe),state.timeframe,!!state.defaultPattern),currency:state.stock.currency||(/^[0-9]+$/.test(state.stock.symbol)?'KRW':'USD')}],n),editable:!state.defaultPattern,onRange:(from,to)=>{


    const a=state.candles.findIndex(c=>c.timestamp.slice(0,10)>=from),b=state.candles.findLastIndex(c=>c.timestamp.slice(0,10)<=to);


    if(!from||!to||a<0||b<a||b-a+1<20||b-a+1>120)return toast('데이터 범위 안에서 20~120봉을 선택해 주세요.');


    state.selection=[a,b];refreshPatternReference();toast('구간을 변경했습니다. 새 조건으로 검색해 주세요.');


  }});


}
function refreshPatternReference() {
  keepControlPosition('.pattern-period-controls',()=>{
    const n=state.selection[1]-state.selection[0]+1,reference=featureView.querySelector('.pattern-reference');
    featureView.querySelector('.feature-header p').textContent=`${state.stock.name} · ${timeframeLabel(state.timeframe)} · ${n}봉 ${state.analysisPayload?.preview?'· 데모 시세':''}`;
    reference.querySelector('.section-heading span').textContent=state.defaultPattern?'기본 패턴 · 예시 차트':`${date(state.candles[state.selection[0]].timestamp)} ~ ${date(state.candles[state.selection[1]].timestamp)}`;
    reference.querySelectorAll('[data-pattern-timeframe]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.patternTimeframe===state.timeframe)));
    reference.querySelectorAll('[data-pattern-bars]').forEach(b=>{b.setAttribute('aria-pressed',String(Number(b.dataset.patternBars)===n));b.disabled=!state.defaultPattern&&Number(b.dataset.patternBars)>state.candles.length;});
    reference.querySelector('#patternBarCount').value=n;
    featureView.focusPages?.refresh();
    reference.querySelector('.pattern-period-explanation').textContent=state.timeframe==='1w'?'1봉 = 한 주 · 20~120봉은 20~120주':state.timeframe==='1m'?'1봉 = 한 달 · 20~120봉은 20~120개월':'1봉 = 한 거래일 · 주말과 휴장일은 봉 수에 포함하지 않아요.';
    reference.querySelector('.pattern-period-range').textContent=`선택 구간: ${date(state.candles[state.selection[0]].timestamp)} ~ ${date(state.candles[state.selection[1]].timestamp)} · ${n}봉${state.defaultPattern?' · 합성 예시':''}`;
    reference.querySelector('#patternPeriodMessage').textContent='';
    const note=reference.querySelector('.default-pattern-note');if(note)note.textContent=`${state.defaultPattern.description} · 실제 종목 시세가 아닌 패턴 모양 예시입니다. 검색 후보는 현재 시세의 같은 ${n}봉 구간과 비교합니다.`;
    reference.querySelector('.easy-reference-summary').innerHTML=patternReferenceSummary();
    drawPatternReference();updateSearchWeights();refreshReadableCharts(reference);
  });
}

// IndexedDB keeps candles out of synchronous web storage and writes each finished candidate atomically.
const patternResumeStore=(()=>{
  let tab=null,dbPromise=null;
  try{tab=sessionStorage.getItem('mpl-pattern-tab')||createRecordId();sessionStorage.setItem('mpl-pattern-tab',tab);}catch{}
  function db(){if(!tab)return Promise.reject(new Error('탭 저장소를 사용할 수 없습니다.'));return dbPromise||=(new Promise((resolve,reject)=>{const request=indexedDB.open('mpl-pattern-checkpoints',1);request.onupgradeneeded=()=>{request.result.createObjectStore('jobs',{keyPath:'tab'});request.result.createObjectStore('rows',{keyPath:'key'});};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);}));}
  async function write(job,rows=[],reset=false){
    if(job.persistenceFailed)return;
    try{
      const database=await db();
      await new Promise((resolve,reject)=>{const tx=database.transaction(['jobs','rows'],'readwrite'),jobs=tx.objectStore('jobs'),store=tx.objectStore('rows');
        if(reset){const cursor=store.openCursor(IDBKeyRange.bound(tab+'/',tab+'/\uffff'));cursor.onsuccess=()=>{if(cursor.result){cursor.result.delete();cursor.result.continue();}};}
        jobs.put({tab,owner:job.owner,id:job.id,input:job.input,minimum:job.minimum,snapshot:job.snapshot,universe:job.universe||null,status:job.status,run:job.run||null,error:job.error||null,updatedAt:Date.now()});
        rows.forEach(row=>store.put({...row,key:`${tab}/${job.id}/${row.index}`}));
        tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
      });
    }catch(error){job.persistenceFailed=true;console.warn('Pattern checkpoint unavailable',error?.name||'storage error');}
  }
  async function load(){
    try{const database=await db();return await new Promise((resolve,reject)=>{const tx=database.transaction(['jobs','rows'],'readonly'),request=tx.objectStore('jobs').get(tab);request.onsuccess=()=>{const saved=request.result;if(!saved||Date.now()-saved.updatedAt>24*60*60*1000)return resolve(null);const prefix=`${tab}/${saved.id}/`,rows=tx.objectStore('rows').getAll(IDBKeyRange.bound(prefix,prefix+'\uffff'));rows.onsuccess=()=>resolve({...saved,rows:rows.result});};tx.onerror=()=>reject(tx.error);});}catch{return null;}
  }
  return {write,load};
})();

async function restorePatternSearch(requested) {
  const revision=viewRevision;
  const saved=await patternResumeStore.load();
  if(!saved||patternJob||saved.owner!==resultOwner())return;
  // A checkpoint belongs to a job. Do not replace another chart, journal or
  // history entry while IndexedDB opens, including after an early cancellation.
  const route=parseFocusRoute(requested);
  const here=revision===viewRevision && (['pattern','pattern-search'].includes(requested)||
    (route?.kind==='pattern'&&!route.id));
  if(saved.status==='running') {
    if(here){Object.assign(state,structuredClone(saved.input));openPatternSearch();}
    runPatternSearch(saved,!here).catch(()=>toast('검색 복원에 실패했습니다. 조건을 확인해 다시 검색해 주세요.'));
    toast('새로고침 전 검색을 복원했습니다. 남은 종목부터 계속 검색합니다.');
    return;
  }
  if(!saved.run&&!here)return;
  const results=saved.rows.filter(row=>row.result).map(row=>row.result).sort((a,b)=>b.total-a.total);
  patternJob={...saved,results,done:saved.rows.length,total:saved.run?.candidateCount??null,control:new AbortController(),dismissed:true};
  if(here)openPatternJob(route?.phase||'search');
}

function openPatternSearch(phase='search') {
  if(typeof phase!=='string')phase='search';


  if(!state.candles.length)return openAnalysis(state.stock);


  showFeature('패턴 검색','pattern');


  state.patternBusy=patternJob?.status==='running';


  state.searchWeights ||= importance(settings());


  state.searchMarket ||= patternMarketScope();


  state.searchMinimum ??= 30;


  const n=state.selection[1]-state.selection[0]+1;


  featureView.innerHTML=`<div class="feature-header"><div><span class="section-kicker">PATTERN SEARCH</span><h2>유사 패턴 탐색</h2><p>${escapeHtml(state.stock.name)} · ${timeframeLabel(state.timeframe)} · ${n}봉 ${state.analysisPayload?.preview?'· 데모 시세':''}</p></div></div><div class="pattern-reference card"><div class="section-heading"><h3>기준 패턴</h3><span>${date(state.candles[state.selection[0]].timestamp)} ~ ${date(state.candles[state.selection[1]].timestamp)}</span></div><div id="referencePreview"></div></div><div class="pattern-search-controls card"><h3>검색 설정 · 비교 중요도</h3><p>0은 비교 제외입니다. 합계와 관계없이 실제 반영 비율로 자동 환산합니다. 차트 표시 지표는 검색 조건을 바꾸지 않습니다.</p><div class="pattern-theme-settings"><label>탐색할 시장<select id="patternMarket"><option value="domestic" ${state.searchMarket==='domestic'?'selected':''}>국내 전체</option><option value="overseas" ${state.searchMarket==='overseas'?'selected':''}>해외 전체 (미국)</option></select></label><p id="patternMarketMembers">${state.searchMarket==='domestic'?'KOSPI · KOSDAQ':'NYSE · NASDAQ · AMEX'}의 데이터가 제공되는 활성 보통주 목록을 검색 시 불러옵니다.</p><small>전체 종목을 동시에 최대 4개씩 조회합니다. 최근 5분 내 시세는 재사용합니다. 검색 중에는 현재까지 찾은 후보를 보여주며 중단하면 비교 완료한 결과만 표시합니다. 해외는 현재 지원하는 미국 시장입니다.</small></div><div class="pattern-presets"><button class="secondary-button" data-preset="base">기본 비교</button><button class="secondary-button" data-preset="shape">가격 모양 중심</button><span id="patternPreset">직접 설정</span></div><div class="pattern-weight-grid">${weightKeys.map(key=>`<label>${weightLabels[key]}<small>${{price:'상승·하락 순서와 굴곡',volume:'20봉 중앙값 대비 거래량 흐름',volatility:'봉별 수익률의 흔들림 크기',indicator:'MA20·MA60 거리와 배열 비교'}[key]}</small><div><input type="range" min="0" max="10" step="0.5" data-weight="${key}" value="${state.searchWeights[key]}"><input type="number" min="0" max="10" step="any" data-weight-number="${key}" aria-label="${weightLabels[key]} 중요도" value="${state.searchWeights[key]}"></div><output data-ratio="${key}"></output></label>`).join('')}</div><div class="pattern-ratios" id="patternRatios"></div><div class="pattern-minimum"><label for="minimumSimilarity">최소 유사도 <strong id="minimumLabel">${state.searchMinimum}점 이상</strong></label><input type="range" id="minimumSimilarity" min="0" max="100" step="1" value="${state.searchMinimum}"><small>0점은 전체 보기 · 계산된 결과는 추가 조회 없이 즉시 필터링합니다. 점수는 상승 확률이 아닙니다.</small></div><div class="results-actions"><button class="secondary-button" id="saveSearchDefaults" title="기본 검색 설정으로 저장">기본값 저장</button><button class="primary-button" id="runSearch">${icon('travel_explore')} 유사 후보 검색</button></div></div><article class="card results-card"><div class="section-heading"><h3>검색 결과</h3><span id="searchProgress">${patternMarketLabel(state.searchMarket)} · 전체 목록 조회 전</span></div><div id="patternResults"><div class="empty-state"><strong>검색하면 기준·후보 캔들 차트를 크게 비교합니다.</strong></div></div></article>`;


  mountPatternEasyControls();
  mountPatternPeriodControls();
  mountPatternUniverseControls();


  featureView.querySelector('#runSearch').insertAdjacentHTML('afterend','<button class="secondary-button" id="cancelPatternSearch" hidden>검색 중단</button>');


  if (state.defaultPattern) {


    featureView.querySelector('.pattern-reference .section-heading span').textContent = '기본 패턴 · 예시 차트';


    featureView.querySelector('#referencePreview').insertAdjacentHTML('beforebegin', `<p class="default-pattern-note">${state.defaultPattern.description} · 실제 종목 시세가 아닌 패턴 모양 예시입니다. 검색 후보는 현재 시세의 같은 ${n}봉 구간과 비교합니다.</p>`);


  }


  drawPatternReference();
  bindPatternEvents();


  mountFocusPages(featureView,{kind:'pattern',phase,stock:next=>{const run=next==='results'&&state.searchRun?state.searchRun:state;return run.stock.name+' · '+timeframeLabel(run.timeframe)+' · '+(run===state?state.selection[1]-state.selection[0]+1:run.count??n)+'봉';},hasResult:()=>!!state.searchRun||state.patternBusy||!!patternJob?.error,recordId:()=>featureView.dataset.focusResultId});
  if(state.searchRun){applyMinimumFilter();renderPatternResults();}


}


function updateSearchWeights(stale=true) {


  const w=state.searchWeights, r=ratios(w),total=weightKeys.reduce((s,k)=>s+w[k],0);


  const active=activeEasyPreset(),baseline=easyPatternPresets[active||'base'].weights;


  const invalid=[...featureView.querySelectorAll('[data-weight-number]')].some(input=>input.value===''||!input.checkValidity());


  featureView.querySelector('#patternPreset').textContent='적용 중: '+(active?easyPatternPresets[active].name:'직접 조절한 조건');


  featureView.querySelector('#easyCustomBadge').hidden=!!active;


  featureView.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preset===active)));


  featureView.querySelector('#easyRatioBar').innerHTML=weightKeys.map(k=>`<i style="width:${r[k]*100}%"></i>`).join('');


  featureView.querySelector('#easyRatioValues').innerHTML=weightKeys.map(k=>`<div><span>${weightLabels[k]}</span><b>${fmt(r[k]*100,1)}%</b></div>`).join('');


  const changed=weightKeys.filter(k=>w[k]!==baseline[k]);


  featureView.querySelector('#easyModifiedItems').textContent=changed.length?'기본 비교에서 변경: '+changed.map(k=>`${weightLabels[k]} ${fmt(baseline[k],1)} → ${fmt(w[k],1)}`).join(' / '):'';


  featureView.querySelector('#easyInputStatus').textContent=invalid?'입력값을 확인해 주세요. 상세 설정에서 0~10 범위로 입력하거나 기본값을 복원할 수 있어요.':!total?'비교할 항목을 하나 이상 선택해 주세요.':!active?'상세에서 조절한 값이 Easy 모드에도 그대로 적용돼요.':'';


  const example=featureView.querySelector('#similarityExample');


  if(example) {


    const scores={price:90,volume:70,volatility:60,indicator:80};


    example.textContent=total?weightKeys.filter(k=>w[k]>0).map(k=>`${weightLabels[k]} ${scores[k]}점 × ${fmt(r[k]*100,1)}%`).join(' + ')+` = ${fmt(weightKeys.reduce((sum,k)=>sum+scores[k]*r[k],0),1)}점`:'비교 항목을 하나 이상 선택하면 예시 점수를 계산합니다.';


  }


  featureView.querySelectorAll('[data-ratio]').forEach(el=>el.textContent=w[el.dataset.ratio]?fmt(r[el.dataset.ratio]*100,1)+'% 반영':'비교 제외');


  featureView.querySelector('#patternRatios').textContent=total?`실제 반영 비율 · ${weightKeys.map(k=>weightLabels[k]+' '+fmt(r[k]*100,1)+'%').join(' / ')}`:'비교 항목을 하나 이상 선택해 주세요.';


  featureView.querySelector('#runSearch').disabled=!!state.patternBusy||!total||invalid;


  featureView.querySelector('#saveSearchDefaults').disabled=!!state.patternBusy||!total||invalid;


  if(state.searchRun)applyMinimumFilter();


  else featureView.querySelector('#patternConditionsNotice').hidden=true;


}


function bindPatternEvents() {


  featureView.querySelector('#patternMarket').onchange=e=>{state.searchMarket=e.target.value;featureView.querySelector('#patternMarketMembers').textContent=(state.searchMarket==='domestic'?'KOSPI · KOSDAQ':'NYSE · NASDAQ · AMEX')+'의 데이터가 제공되는 활성 보통주 목록을 검색 시 불러옵니다.';updateSearchWeights();};


  featureView.querySelectorAll('[data-weight],[data-weight-number]').forEach(el=>el.oninput=()=>{


    const key=el.dataset.weight||el.dataset.weightNumber,v=Number(el.value);


    if(el.value===''||!Number.isFinite(v)||v<0||v>10){el.setCustomValidity('0~10 범위의 숫자를 입력하세요.');updateSearchWeights();el.reportValidity();return;}


    el.setCustomValidity('');state.searchWeights[key]=v;


    featureView.querySelector(`[data-weight="${key}"]`).value=v;featureView.querySelector(`[data-weight-number="${key}"]`).value=v;


    featureView.querySelector(`[data-weight-number="${key}"]`).setCustomValidity('');


    featureView.querySelector('#patternPreset').textContent='직접 설정';updateSearchWeights();


  });


  featureView.querySelectorAll('[data-preset]').forEach(el=>el.onclick=()=>applyEasyPreset(el.dataset.preset));


  featureView.querySelector('#saveSearchDefaults').onclick=()=>{


    if(!weightKeys.some(k=>state.searchWeights[k]>0))return toast('비교 항목을 하나 이상 선택해 주세요.');


    storage.setItem('mpl-settings',JSON.stringify({...settings(),...state.searchWeights}));toast('기본 검색 설정을 저장했습니다.');


  };


  featureView.querySelector('#minimumSimilarity').oninput=e=>{state.searchMinimum=Number(e.target.value);featureView.querySelector('#minimumLabel').textContent=state.searchMinimum+'점 이상';if(state.searchRun){applyMinimumFilter();renderPatternResults();}};


  featureView.querySelector('#runSearch').onclick=runPatternSearch;updateSearchWeights(false);


}


function updatePatternJobNotice() {


  const job=patternJob;if(!job)return;


  let panel=document.querySelector('#patternJobNotice');


  if(!panel) {


    panel=document.createElement('aside');panel.id='patternJobNotice';panel.className='pattern-job-notice';panel.setAttribute('aria-label','패턴 검색 알림');


    panel.innerHTML='<div role="status" aria-live="polite"><strong id="patternJobTitle"></strong><p id="patternJobMessage"></p></div><div class="pattern-job-actions"><button class="link-button" id="openPatternJob">검색 보기</button><button class="link-button" id="stopPatternJob">검색 중단</button><button class="icon-button" id="dismissPatternJob" aria-label="검색 알림 닫기">×</button></div>';


    document.body.append(panel);


    panel.querySelector('#openPatternJob').onclick=openPatternJob;


    panel.querySelector('#stopPatternJob').onclick=()=>patternJob?.control.abort();


    panel.querySelector('#dismissPatternJob').onclick=()=>{if(patternJob?.status!=='running'){patternJob.dismissed=true;panel.hidden=true;}};


  }


  panel.hidden=!!job.dismissed;


  const running=job.status==='running',cancelled=job.status==='cancelled';


  panel.querySelector('#patternJobTitle').textContent=running?'패턴 검색 진행 중':job.status==='error'?'패턴 검색 오류':cancelled?'패턴 검색 중단':'패턴 검색 완료';


  const hits=(job.results||[]).filter(r=>r.total>=job.minimum).length;


  panel.querySelector('#patternJobMessage').textContent=job.error?`${job.input.stock.name} · ${job.error.reason}`:`${job.input.stock.name} · ${(job.input.searchTopCount?patternMarketLabel(job.input.searchMarket).replace('전체','시장')+' · 시총 상위 '+job.input.searchTopCount+'개':patternMarketLabel(job.input.searchMarket))} · ${job.total===null?'종목 목록 조회 중':`비교 완료 ${job.done} / ${job.total}개 · 기준 통과 ${hits}개`}${job.run?.excluded.length?' · 미확인 '+job.run.excluded.length+'개':''}`;


  panel.querySelector('#openPatternJob').textContent=running?'검색 보기':'결과 보기';


  panel.querySelector('#stopPatternJob').hidden=!running;


  panel.querySelector('#dismissPatternJob').hidden=running;


  if(!running)publishTaskNotification(job,job.status,{kind:'패턴 검색',status:job.status,message:panel.querySelector('#patternJobMessage').textContent,open:openPatternJob,available:()=>patternJob===job});


  renderTaskNotifications();


}





function commitPatternJob(job) {
  completedPatternInput=recentStateSnapshot(job.input);


  state.searchRun=job.run;state.scoredResults=job.results;state.lastResults=job.results;


  state.patternSnapshot=structuredClone(job.snapshot);state.searchMinimum=job.minimum;


}





function attachPatternJobView(job) {


  job.view={host:featureView.querySelector('#patternResults'),progress:featureView.querySelector('#searchProgress'),button:featureView.querySelector('#runSearch')};


  featureView.querySelectorAll('.pattern-search-controls input,.pattern-search-controls select,.pattern-search-controls button').forEach(el=>el.disabled=true);


  const cancel=featureView.querySelector('#cancelPatternSearch');cancel.hidden=false;cancel.disabled=job.control.signal.aborted;


  cancel.onclick=()=>{job.control.abort();cancel.disabled=true;};


  featureView.querySelectorAll('.pattern-period-controls button,.pattern-period-controls input,#referencePreview .pv-date-selection input,#referencePreview .pv-date-selection button').forEach(el=>el.disabled=true);
  job.paint?.(true);


}





function openPatternJob(phase='results') {
  if(typeof phase!=='string')phase='results';


  const job=patternJob;if(!job)return;


  Object.assign(state,structuredClone(job.input));


  state.searchRun=null;state.scoredResults=[];state.lastResults=[];state.patternSnapshot=null;


  if(job.run)commitPatternJob(job);


  openPatternSearch(phase);if(job.recentId){featureView.dataset.focusResultId=job.recentId;featureView.focusPages?.show(phase);}


  if(job.status==='running')attachPatternJobView(job);


  else if(job.error) {


    featureView.querySelector('#patternResults').innerHTML=`<div class="empty-state"><strong>${job.status==='cancelled'?'종목 목록 조회 중 검색을 중단했습니다.':'검색 처리 중 오류가 발생했습니다.'}</strong><span>${escapeHtml(job.error.reason)}</span><span>비슷한 패턴이 없다는 뜻이 아닙니다.</span><button class="secondary-button" id="retryPatternSearch">다시 검색</button></div>`;


    featureView.querySelector('#retryPatternSearch').onclick=runPatternSearch;


  }


}






function patternSearchContext(stock,timeframe,count,market,minimum,weights,busy=false) {
  return `<section class="pattern-live-context"><div><strong>${escapeHtml(stock.name)}</strong><p>${timeframeLabel(timeframe)} · ${count}봉 · ${patternMarketLabel(market)} · 최소 유사도 ${minimum}점</p></div>${busy?'':'<button type="button" class="secondary-button" data-pattern-setup-toggle aria-expanded="false">검색 설정·기준 차트 보기</button>'}<details><summary>검색 당시 비교 조건</summary><p>${weightKeys.map(k=>`${weightLabels[k]} ${weights[k]?fmt(ratios(weights)[k]*100,1)+'%':'비교 제외'}`).join(' · ')}</p></details></section>`;
}

function patternCandidateRows(rows, selected=-1, limit=rows.length) {
  return rows.slice(0,limit).map((r,i)=>`<${selected<0?'div':'button type="button"'} class="pattern-candidate-row ${i===selected?'is-selected':''}" ${selected<0?'':`data-candidate-index="${i}" aria-pressed="${i===selected}"`}><span class="pattern-candidate-rank">${i+1}</span><span class="pattern-candidate-name"><strong>${escapeHtml(r.name)}</strong><small>${escapeHtml(r.symbol)} · ${escapeHtml(r.market||'')}</small></span><span class="pattern-candidate-score">${fmt(r.total,1)}<small>점 / 100</small></span></${selected<0?'div':'button'}>`).join('');
}

function paintPatternSearch(job, remaining=null) {
  const host=job.view?.host;if(!host?.isConnected)return;
  const total=job.total,done=job.done,known=total!==null;
  const matched=job.results.filter(r=>r.total>=job.minimum),best=[...matched].sort((a,b)=>b.total-a.total).slice(0,5);
  const percent=known&&total>0?Math.min(100,done/total*100):0;
  const eta=remaining===null?'남은 시간 계산 중':remaining<60?`약 ${remaining}초 남음`:`약 ${Math.ceil(remaining/60)}분 남음`;
  const restoreStop=host.contains(document.activeElement)&&document.activeElement.hasAttribute('data-live-stop');
  const html=`<div class="pattern-search-live"><section class="pattern-search-status"><div class="pattern-live-heading"><h3><i aria-hidden="true"></i>${known?(job.input.searchTopCount?'시가총액 상위 '+job.input.searchTopCount+'개에서 찾고 있어요':'전체 시장을 검색하고 있어요'):'검색 대상 목록을 확인하고 있어요'}</h3><span>${known?eta:'목록 조회 중'}</span></div><div class="pattern-live-count"><strong>${known?fmt(done,0):'—'} <small>/ ${known?fmt(total,0)+' 종목':'검색 대상 확인 중'}</small></strong><span>${known?fmt(percent,1)+'%':'준비 중'}</span></div>${known?`<div class="pattern-live-track" role="progressbar" aria-label="검색 대상 처리 진행률" aria-valuemin="0" aria-valuemax="${total||1}" aria-valuenow="${done}"><span style="width:${percent}%"></span></div>`:''}<div class="pattern-live-stats"><div><small>기준 통과</small><strong>${matched.length}<small> 종목</small></strong></div><div><small>아직 확인할 종목</small><strong>${known?fmt(Math.max(0,total-done),0):'—'}</strong></div><div><small>비교 완료</small><strong>${fmt(job.results.length,0)}<small> 종목</small></strong></div></div><div class="pattern-live-footer"><div><p>앱 내 다른 화면에서도 검색이 계속돼요. 완료 시 상단 알림으로 알려드려요.</p><small>${job.persistenceFailed?'자동 저장 불가 · 새로고침하면 검색이 유실될 수 있어요':'F5 새로고침 후 남은 종목부터 재개 · 이 탭의 검색만 복원'} · 남은 시간과 중간 순위는 변동 가능${done>job.results.length?` · 조회 실패·자료 부족 ${done-job.results.length}개`:''}</small></div><button type="button" class="secondary-button" data-live-stop ${job.control.signal.aborted?'disabled':''}>검색 중단</button></div></section><section class="pattern-live-candidates"><div class="pattern-list-heading"><h3>지금까지 찾은 후보</h3><span>검색 중</span></div><p class="pattern-list-note">검색 당시 조건의 유사도 순 · 검색 중 순위가 바뀔 수 있어요.</p>${best.length?`<div class="pattern-list-columns"><span>순위</span><span>종목</span><span>유사도</span></div>${patternCandidateRows(best)}<p class="pattern-list-note">기준을 통과한 ${matched.length}개 중 상위 ${best.length}개를 표시합니다.</p>`:'<div class="pattern-live-empty">아직 기준을 통과한 후보를 찾지 못했어요.<br>검색이 진행되면 후보가 여기에 표시됩니다.</div>'}</section><details class="pattern-live-help"><summary>유사도 점수는 무엇인가요?</summary><p>선택한 조건에서 패턴이 닮은 정도입니다. 상승 확률이나 추천 순위가 아닙니다. 중단해도 비교 완료한 후보는 남고, 미조회·조회 실패·자료 부족은 각각 구분합니다.</p></details></div>`;
  if(host.querySelector('.pattern-search-live')) {
    const next=document.createElement('template');next.innerHTML=html;
    ['.pattern-live-heading h3','.pattern-live-heading>span','.pattern-live-count','.pattern-live-stats','.pattern-live-footer small','.pattern-live-candidates'].forEach(selector=>{const before=host.querySelector(selector),after=next.content.querySelector(selector);if(before&&after&&before.innerHTML!==after.innerHTML)before.innerHTML=after.innerHTML;});
    const track=host.querySelector('.pattern-live-track'),newTrack=next.content.querySelector('.pattern-live-track');
    if(track&&newTrack){track.setAttribute('aria-valuemax',newTrack.getAttribute('aria-valuemax'));track.setAttribute('aria-valuenow',newTrack.getAttribute('aria-valuenow'));track.firstElementChild.style.width=newTrack.firstElementChild.style.width;}else if(newTrack)host.querySelector('.pattern-live-count').after(newTrack.cloneNode(true));
  }else host.innerHTML=html;
  host.querySelector('[data-live-stop]').onclick=()=>{job.control.abort();host.querySelector('[data-live-stop]').disabled=true;};
  if(!host.querySelector('.pattern-live-context'))host.insertAdjacentHTML('afterbegin',patternSearchContext(job.input.stock,job.input.timeframe,job.input.selection[1]-job.input.selection[0]+1,job.input.searchMarket,job.minimum,job.input.searchWeights,true));
  const context=host.querySelector('.pattern-live-context');
  if(job.input.searchTopCount&&!context.querySelector('.pattern-cap-scope'))context.insertAdjacentHTML('beforeend',`<p class="pattern-cap-scope">시가총액 상위 ${job.input.searchTopCount}개${job.universe?.capSelection?` · ${escapeHtml(job.universe.capSelection.source)} · 조회 ${dateTime(job.universe.capSelection.fetchedAt)} · 공급자 기준일 미제공 · 시총 미확인 ${job.universe.capSelection.missingCount}개`:''}</p>`);
  if(restoreStop)host.querySelector('[data-live-stop]').focus({preventScroll:true});
}

function mountPatternCandidateWorkspace(host) {
  const bar=host.querySelector('.pattern-candidate-bar');
  const run=state.searchRun;
  host.insertAdjacentHTML('afterbegin',patternSearchContext(run.stock,run.timeframe,run.count,run.marketScope,run.minimum,run.weights));
  if(run.capSelection)host.querySelector('.pattern-live-context').insertAdjacentHTML('beforeend',`<p class="pattern-cap-scope">검색 당시 시가총액 상위 ${run.searchTopCount}개 · ${escapeHtml(run.capSelection.source)} · 조회 ${dateTime(run.capSelection.fetchedAt)} · 공급자 기준일 미제공 · 시총 미확인 ${run.capSelection.missingCount}개</p>`);
  host.querySelector('[data-pattern-setup-toggle]').setAttribute('aria-expanded','true');
  host.querySelector('[data-pattern-setup-toggle]').textContent='검색 설정·기준 차트 접기';featureView.classList.remove('pattern-hide-setup');
  host.querySelector('[data-pattern-setup-toggle]').onclick=event=>{const expanded=event.currentTarget.getAttribute('aria-expanded')!=='true';event.currentTarget.setAttribute('aria-expanded',String(expanded));event.currentTarget.textContent=expanded?'검색 설정·기준 차트 접기':'검색 설정·기준 차트 보기';featureView.classList.toggle('pattern-hide-setup',!expanded);if(expanded)featureView.querySelector('.pattern-easy-workspace').scrollIntoView({block:'start'});};
  return mountPatternWorkbench(host,state.lastResults);
}

async function runPatternSearch(resume=null,background=false) {
  if(!resume?.input)resume=null;


  const button=featureView.querySelector('#runSearch'),host=featureView.querySelector('#patternResults'),progress=featureView.querySelector('#searchProgress');


  if((!background&&(!host||button?.disabled))||patternJob?.status==='running')return;
  if(!resume&&state.searchTopCount!==null&&state.searchTopCount!==undefined&&(!Number.isInteger(state.searchTopCount)||state.searchTopCount<1||state.searchTopCount>5000))return toast('상위 종목 수를 1~5000 범위의 정수로 입력해 주세요.');


  if(!resume&&[...featureView.querySelectorAll('[data-weight-number]')].some(el=>!el.checkValidity()))return toast('중요도를 확인해 주세요.');


  const src=resume?.input||state;
  const weights={...src.searchWeights},n=src.selection[1]-src.selection[0]+1,context=structuredClone(patternContext(src)),timeframe=src.timeframe,stock={...src.stock},marketScope=src.searchMarket,selection=[...src.selection];


  try{patternScore(context,context,n,weights);}catch(e){if(background)throw e;progress.textContent='검색을 시작하지 못했습니다';host.innerHTML=`<div class="empty-state"><strong>기준 패턴: ${escapeHtml(e.message)}</strong><span>선택 구간 이전의 데이터가 부족합니다. 구간을 옮기거나 해당 중요도를 0으로 설정하세요.</span></div>`;return toast(e.message);}


  const input=resume?.input||structuredClone(Object.fromEntries(['stock','rawCandles','candles','timeframe','selection','analysisPayload','defaultPattern','chartType','indicators','colors','searchWeights','searchMarket','searchMinimum','patternMode','searchTopCount'].map(k=>[k,state[k]])));


  const job={id:resume?.id||createRecordId(),owner:resultOwner(),input,control:new AbortController(),status:'running',total:null,done:0,results:[],minimum:src.searchMinimum,snapshot:resume?.snapshot||analysisSnapshot('pattern',{}),dismissed:false};


  patternJob=job;state.patternBusy=true;
  if(!background){
    delete featureView.dataset.focusResultId;



  state.searchRun=null;state.scoredResults=[];state.lastResults=[];state.patternSnapshot=null;


  featureView.querySelector('#patternConditionsNotice').hidden=true;
  }


  job.paint=()=>{if(job.view?.host.isConnected){job.view.progress.textContent=`${patternMarketLabel(marketScope)} 종목 목록 조회 중`;paintPatternSearch(job);}updatePatternJobNotice();};


  if(!background){
    attachPatternJobView(job);
    featureView.focusPages?.show('results',{push:!resume});
  }


  paintPatternSearch(job);
  await patternResumeStore.write(job,[],!resume);


  try {


    const universe=resume?.universe||await refreshPatternCatalog(marketScope,job.control.signal,input.searchTopCount);
    job.universe=universe;await patternResumeStore.write(job);


    if(job.control.signal.aborted)throw new Error('사용자가 종목 목록 조회를 중단했습니다.');


    const catalogWarning=universe.complete||universe.preview?null:{category:'api',reason:`전체 종목 목록을 확인하지 못했습니다. 서버가 반환한 ${universe.stocks.length}개만 검색합니다. 전체 목록 조회를 지원하는 서버 버전과 연결 상태를 확인해 주세요.`};


    const targets=structuredClone(universe.stocks),candidates=targets.filter(item=>item.symbol!==stock.symbol),results=job.results,excluded=[];


    job.total=candidates.length;


    if(job.view?.host.isConnected)featureView.querySelector('#patternMarketMembers').textContent=`${patternMarketLabel(marketScope)} · 검색 대상 ${candidates.length}종목${universe.preview?' · 데모 후보 목록':universe.complete?' · 전체 목록 확인':' · 일부 목록만 확인'}`;


    const warmup=weights.indicator?59:weights.volume?20:0,factor=timeframe==='1d'?1:timeframe==='1w'?5:22;


    const requestCount=Math.min(1000,Math.max(20,Math.ceil((n+warmup+2)*factor)));


    let next=0,consecutiveLimits=0,limited=false,lastPaint=0;


    const processed=new Set((resume?.rows||[]).map(row=>row.index)),startedAt=performance.now(),resumedCount=processed.size;
    (resume?.rows||[]).forEach(row=>{if(row.result)results.push(row.result);else if(row.failure)excluded.push(row.failure);});


    job.paint=function(force=false) {


      if(!force&&performance.now()-lastPaint<150){if(!job.paintTimer)job.paintTimer=setTimeout(()=>{job.paintTimer=null;if(job.status==='running')job.paint(true);},150-(performance.now()-lastPaint));return;}


      lastPaint=performance.now();job.done=processed.size;


      updatePatternJobNotice();


      const view=job.view;if(!view?.host.isConnected)return;


      const elapsed=(lastPaint-startedAt)/1000,done=processed.size;


      const newDone=done-resumedCount;
      const remaining=newDone>=10?Math.ceil((candidates.length-done)*elapsed/newDone):null;


      view.progress.textContent=`${done} / ${candidates.length}개 확인${remaining===null?'':` · 예상 남은 시간 ${remaining<60?remaining+'초':Math.ceil(remaining/60)+'분'}`}`;


      const matched=results.filter(r=>r.total>=job.minimum),best=[...matched].sort((a,b)=>b.total-a.total).slice(0,5);


      paintPatternSearch(job,remaining);


    };


    async function worker() {


      while(next<candidates.length&&!job.control.signal.aborted&&!limited) {


        const i=next++,candidate=candidates[i];
        if(processed.has(i))continue;
        let checkpoint;


        try {


          const payload=await fetchChart(candidate.symbol,requestCount,job.control.signal,true);


          if(job.control.signal.aborted)return;


          const candles=aggregate(payload.candles,timeframe),score=patternScore(context,candles,n,weights);


          const result={...candidate,...score,candles,preview:!!payload.preview,fetchedAt:payload.fetchedAt,dataInfo:patternDataInfo(payload,candles,timeframe)};results.push(result);checkpoint={index:i,result};consecutiveLimits=0;


        } catch(e) {


          if(job.control.signal.aborted)return;


          const failure=patternFailure(e),entry={...candidate,...failure};excluded.push(entry);checkpoint={index:i,failure:entry};


          consecutiveLimits=failure.category==='rate-limit'?consecutiveLimits+1:0;if(consecutiveLimits>=1)limited=true;


        }


        await patternResumeStore.write(job,[checkpoint]);processed.add(i);job.paint(processed.size===1);


      }


    }


    job.paint(true);


    await Promise.all(Array.from({length:Math.min(4,candidates.length)},()=>worker()));


    if(job.control.signal.aborted||limited)candidates.forEach((c,i)=>{if(!processed.has(i))excluded.push({...c,reason:job.control.signal.aborted?'사용자가 검색을 중단하여 비교를 완료하지 못했습니다.':'조회 요청이 많아 일시 중단했습니다. 이 종목은 아직 비교하지 않았습니다.',category:job.control.signal.aborted?'cancelled':'rate-limit',notRequested:true});});


    job.results=results.sort((a,b)=>b.total-a.total);job.done=processed.size;


    job.run={searchTopCount:input.searchTopCount||null,capSelection:universe.capSelection||null,dataInfo:patternDataInfo(input.analysisPayload,aggregate(input.rawCandles,timeframe),timeframe,!!input.defaultPattern),weights,baseContext:context,count:n,timeframe,stock,selection,marketScope,themeId:'custom',themeName:patternMarketLabel(marketScope),targets,excluded,catalogWarning,universeComplete:universe.complete,cancelled:job.control.signal.aborted,candidateCount:candidates.length,preview:!!input.analysisPayload?.preview,fetchedAt:input.analysisPayload?.fetchedAt,allCandles:aggregate(input.rawCandles,timeframe)};


    job.snapshot.result={results:job.results.filter(r=>r.total>=job.minimum).map(({candles,...r})=>r),excluded,candidateCount:candidates.length,comparisonIndicators:['ma20','ma60'],weightRatios:ratios(weights)};


    job.snapshot.settings={...job.snapshot.settings,...weights};job.snapshot.algorithmVersion='pattern-ma-v2';


    job.status=job.control.signal.aborted?'cancelled':'complete';
    await patternResumeStore.write(job);


    if(job.view?.host.isConnected){commitPatternJob(job);applyMinimumFilter();renderPatternResults();if(featureView.focusPages)window.scrollTo({top:0,behavior:'instant'});else job.view.host.scrollIntoView({behavior:'smooth',block:'start'});}


    const recorded=recordRecent('pattern',{stock,timeframe,selection,resultCount:job.snapshot.result.results.length,count:n},{state:recentStateSnapshot(input),run:job.run,results:job.results,snapshot:job.snapshot,minimum:job.minimum,status:job.status});
    job.recentId=recorded.id;if(job.view?.host.isConnected){featureView.dataset.focusResultId=recorded.id;featureView.focusPages?.show('results');}


  } catch(error) {


    job.error=patternFailure(Object.assign(error,{category:error.category||'api'}));


    job.status=job.control.signal.aborted?'cancelled':'error';


    if(job.view?.host.isConnected) {


      job.view.progress.textContent='검색 오류 · 결과를 확인할 수 없습니다';


      job.view.host.innerHTML=`<div class="empty-state"><strong>${job.status==='cancelled'?'검색을 중단했습니다.':'검색 처리 중 오류가 발생했습니다.'}</strong><span>${escapeHtml(job.error.reason)}</span><span>비슷한 패턴이 없다는 뜻이 아닙니다.</span><button class="secondary-button" id="retryPatternSearch">다시 검색</button></div>`;


      job.view.host.querySelector('#retryPatternSearch').onclick=runPatternSearch;


    }


  } finally {


    state.patternBusy=false;await patternResumeStore.write(job);updatePatternJobNotice();
    featureView.querySelectorAll('.pattern-period-controls button,.pattern-period-controls input,#referencePreview .pv-date-selection input,#referencePreview .pv-date-selection button').forEach(el=>el.disabled=false);


    if(featureView.querySelector('#runSearch')) {


      featureView.querySelector('#cancelPatternSearch').hidden=true;


      featureView.querySelectorAll('.pattern-search-controls input,.pattern-search-controls select,.pattern-search-controls button').forEach(el=>el.disabled=false);


      updateSearchWeights(false);


    }


  }


}





function applyMinimumFilter() {


  const run=state.searchRun;if(!run)return;


  run.minimum=state.searchMinimum;


  state.lastResults=(state.scoredResults||[]).filter(r=>Number.isFinite(r.total)&&r.total>=run.minimum);


  const below=(state.scoredResults||[]).length-state.lastResults.length;


  const mismatch=(state.searchTopCount||null)!==(run.searchTopCount||null)||weightKeys.some(k=>state.searchWeights[k]!==run.weights[k])||state.searchMarket!==run.marketScope||state.stock.symbol!==run.stock.symbol||state.timeframe!==run.timeframe||state.selection.some((v,i)=>v!==run.selection[i]);


  const notice=featureView.querySelector('#patternConditionsNotice');


  if(notice)notice.hidden=!mismatch;


  const progress=featureView.querySelector('#searchProgress');


  const unrequested=run.excluded.filter(r=>r.notRequested).length;


  if(progress)progress.textContent=`${mismatch?'이전 검색 결과 · 재검색 필요 · ':''}${run.cancelled?'검색 중단 · ':''}${state.lastResults.length}개 표시 / ${below}개 점수 미달 / ${run.excluded.length-unrequested}개 조회 실패·자료 부족 / ${unrequested}개 미조회${run.preview?' · 데모 시세':''}`;


  if(state.patternSnapshot)state.patternSnapshot={...state.patternSnapshot,result:{...state.patternSnapshot.result,results:state.lastResults.map(({candles,...r})=>r),minimumSimilarity:run.minimum,scoredCount:(state.scoredResults||[]).length,belowMinimumCount:below}};


}





function renderPatternResults() {


  const host=featureView.querySelector('#patternResults'),run=state.searchRun;


  if(!run) { host.innerHTML='<div class="empty-state"><strong>검색 조건을 불러와 다시 검색해 주세요.</strong><span>현재 비교를 완료한 결과가 없습니다.</span></div>';return; }


  const scored=state.scoredResults?.length||0,below=scored-state.lastResults.length;


  const unrequested=run.excluded.filter(r=>r.notRequested).length;


  const dataErrors=run.excluded.filter(r=>r.category==='data').length;


  const fetchErrors=run.excluded.length-unrequested-dataErrors;


  const incomplete=run.excluded.length>0||!!run.catalogWarning;


  const summary=`<div class="pattern-run-status ${incomplete?'has-errors':''}" role="status"><strong>${run.cancelled?'검색을 중단했습니다.':incomplete?'일부 후보를 확인하지 못했습니다.':run.candidateCount?'검색 대상 비교를 완료했습니다.':'검색 대상 종목이 없습니다.'}</strong><p>${patternMarketLabel(run.marketScope)} · 검색 대상 ${run.candidateCount}개 · 비교 완료 ${scored}개 · 기준 통과 ${state.lastResults.length}개 · 유사도 기준 미달 ${below}개</p><p>조회 오류 ${fetchErrors}개 · 자료 부족·시세 오류 ${dataErrors}개 · 미조회 ${unrequested}개</p>${incomplete?'<p>확인하지 못한 종목이 있어 전체 검색 대상에 유사 패턴이 없다고 판단할 수 없습니다.</p>':''}${run.catalogWarning?`<p><strong>전체 종목 목록 확인 실패:</strong> ${escapeHtml(run.catalogWarning.reason)}</p>`:''}</div>`;


  const easy=easyCard(easyPatternSearch({scored,passed:state.lastResults.length,minimum:run.minimum}),{id:'patternEasy'});
  const labels={'api':'조회 오류','rate-limit':'조회 한도 초과','data':'자료 부족·시세 오류'};


  const exclusions=run.excluded.length?`<details class="pattern-excluded"${!state.lastResults.length?' open':''}><summary>비교하지 못한 후보 ${run.excluded.length}개 · 실패 사유</summary><ul>${run.excluded.map(r=>`<li><strong>${escapeHtml(r.name)} (${escapeHtml(r.symbol)}) · ${r.notRequested?'미조회':labels[r.category]||'오류'}</strong><span>${escapeHtml(r.reason)}</span>${r.status||r.code?`<small>${r.status?`HTTP ${r.status}`:''}${r.status&&r.code?' · ':''}${r.code?escapeHtml(r.code):''}</small>`:''}</li>`).join('')}</ul></details>`:'';


  if(!state.lastResults.length){


    const max=state.scoredResults?.[0]?.total;


    const title=!run.candidateCount?'비교할 검색 대상 종목이 없습니다.':scored?`비교 완료한 ${scored}개 후보 중 최소 유사도 ${run.minimum}점 이상인 후보가 없습니다.`:run.cancelled?'검색을 중단하여 비교 완료한 후보가 없습니다.':'조회 실패 또는 자료 오류로 후보 점수를 계산하지 못했습니다.';


    const detail=!run.candidateCount?'선택한 시장의 종목 목록을 확인하고 다시 검색해 주세요.':scored?`최고 유사도 ${fmt(max,1)}점 · 기준을 낮추면 비교 완료한 후보를 볼 수 있습니다.`:run.cancelled?'중단한 종목은 유사 여부를 확인하지 못했습니다. 다시 검색하면 선택한 시장 전체를 조회합니다.':'비슷한 패턴이 없다는 뜻이 아닙니다. 아래 실패 사유를 확인하고 다시 검색해 주세요.';


    host.innerHTML=`${summary}${easy}<div class="empty-state"><strong>${title}</strong><span>${detail}</span>${scored?'<button class="secondary-button" id="showAllScores">최소 유사도 0점으로 전체 보기</button>':''}${incomplete||!scored?'<button class="secondary-button" id="retryPatternSearch">다시 검색</button>':''}</div>${exclusions}`;


    host.querySelector('#showAllScores')?.addEventListener('click',()=>{state.searchMinimum=0;featureView.querySelector('#minimumSimilarity').value=0;featureView.querySelector('#minimumLabel').textContent='0점 이상';applyMinimumFilter();renderPatternResults();});host.querySelector('#retryPatternSearch')?.addEventListener('click',runPatternSearch);return;


  }


  host.innerHTML=`${easy}<div class="pattern-candidate-bar"><label>비교할 후보 <select id="patternCandidate">${state.lastResults.map((r,i)=>`<option value="${i}">${i+1}. ${escapeHtml(r.name)} · ${fmt(r.total,1)}점</option>`).join('')}</select></label><button class="secondary-button" id="previousCandidate">← 이전</button><button class="secondary-button" id="nextCandidate">다음 →</button><span>검색 당시 조건 · ${weightKeys.map(k=>`${weightLabels[k]} ${fmt(ratios(run.weights)[k]*100,1)}%`).join(' / ')}</span></div><div id="patternComparison"></div><div id="patternScoreEvidence"></div>${exclusions}<div class="results-actions"><button class="secondary-button" id="saveResults">${icon('save')} 결과 저장</button><button class="secondary-button" id="savePatternJournal">메모 저장</button><button class="primary-button" id="goBacktest" title="같은 검색 대상에서 과거 검증">${icon('account_tree')} 검증으로</button></div>`;


  host.querySelector('#patternComparison').insertAdjacentHTML('beforebegin','<section class="easy-result-summary pattern-easy-only" id="easyResultSummary" aria-label="결과 쉽게 읽기"></section>');


  const select=host.querySelector('#patternCandidate');


  const updateCandidateList=mountPatternCandidateWorkspace(host);
  const focusSummary=document.createElement('section');focusSummary.className='focus-pattern-summary';host.querySelector('.pattern-workbench').before(focusSummary);
  function show(){const scroll=host.querySelector('.workbench-detail-scroll'),top=scroll?.scrollTop||0;const r=state.lastResults[Number(select.value)];const chart=host.querySelector('#patternComparison');if(!chart.dataset.patternChartMode)chart.dataset.patternChartMode='overlay';mountPatternCharts(chart,{preserveView:true,...patternChartOptions([{name:run.stock.name,context:run.baseContext,dataInfo:run.dataInfo||{fetchedAt:run.fetchedAt,preview:run.preview},currency:run.stock.currency||'가격'},{name:r.name,context:r.candles,dataInfo:r.dataInfo||{fetchedAt:r.fetchedAt,preview:r.preview},currency:r.currency||'가격'}],run.count),timeframe:timeframeLabel(run.timeframe)});compactPatternComparison(chart);requestAnimationFrame(()=>{if(scroll?.isConnected)scroll.scrollTop=top;});


    focusSummary.innerHTML=patternEasyResult(r,run);
    const ranked=weightKeys.filter(k=>run.weights[k]>0&&Number.isFinite(r[k])).sort((a,b)=>r[b]-r[a]);
    if(ranked.length){
      const names={price:'Price',volume:'Volume',volatility:'Volatility',indicator:'MA position'};
      const impact=ratios(run.weights),main=ranked.reduce((a,b)=>r[a]*impact[a]>=r[b]*impact[b]?a:b);
      const high=ranked[0],low=ranked.at(-1),part=fmt(r[main]*impact[main],1);
      const desc=(k,en)=> (en?names[k]:weightLabels[k])+' '+fmt(r[k],1);
      focusSummary.querySelector('p').innerHTML=cacheCopy(
        (high===low?'단일 비교 '+desc(high,false):'가장 유사한 항목 '+desc(high,false)+' · 차이가 큰 항목 '+desc(low,false))+' · 총점 기여 1위 '+weightLabels[main]+' '+part+'점',
        (high===low?'Single factor '+desc(high,true):'Closest '+desc(high,true)+' · Least similar '+desc(low,true))+' · Largest contribution '+names[main]+' '+part+' pts');
    }

    host.querySelector('#easyResultSummary').innerHTML=patternEasyResult(r,run);


    host.querySelector('#easyResultSummary').hidden=state.patternMode!=='easy';


    host.querySelector('#patternScoreEvidence').innerHTML=`<div class="pattern-score-summary"><strong>종합 유사도 ${fmt(r.total,1)} / 100</strong>${weightKeys.map(k=>`<span>${weightLabels[k]} <b>${run.weights[k]?fmt(r[k],1)+'점':'비교 제외'}</b></span>`).join('')}</div><details><summary>점수 계산 근거와 데이터 기준</summary><p>${weightKeys.filter(k=>run.weights[k]).map(k=>`${weightLabels[k]} ${fmt(r[k],1)}점 × ${fmt(ratios(run.weights)[k]*100,1)}% = ${fmt(r[k]*ratios(run.weights)[k],2)}점`).join(' / ')}</p><p>가격: 종가 상관관계 · 거래량: 직전 20봉 중앙값 대비 흐름 · 변동폭: 봉별 로그수익률 표준편차의 작은 값/큰 값 · 이동평균선: MA20·MA60 대비 가격 거리와 이평선 배열. 거리 차이 10%p 이상은 0점, 차이 0은 100점이며 세 특징을 구간 전체 평균합니다. 초기 계산 기준이며 최적값으로 검증되지 않았습니다.</p><p>${r.preview?'데모 시세':'조회 시세'} · ${r.fetchedAt?dateTime(r.fetchedAt):'기준 시각 없음'} · 알고리즘 pattern-ma-v2 · 유사도는 상승 확률이 아닙니다.</p></details>`;


    host.querySelector('#patternScoreEvidence .pattern-score-summary').insertAdjacentHTML('afterend','<details class="pattern-score-detail"><summary>항목별 점수 자세히 보기</summary>'+similarityBreakdown(r,run.weights)+'</details>');


    host.querySelector('#previousCandidate').disabled=Number(select.value)===0;host.querySelector('#nextCandidate').disabled=Number(select.value)===state.lastResults.length-1;updateCandidateList();}


  select.onchange=show;host.querySelector('#previousCandidate').onclick=()=>{select.value=Number(select.value)-1;show();};host.querySelector('#nextCandidate').onclick=()=>{select.value=Number(select.value)+1;show();};show();


  host.insertAdjacentHTML('afterbegin',summary);


  if(incomplete) {host.querySelector('.pattern-run-status').insertAdjacentHTML('beforeend','<button class="secondary-button" id="retryPatternSearch">조회 오류 확인 후 다시 검색</button>');host.querySelector('#retryPatternSearch').onclick=runPatternSearch;}


  host.querySelector('#saveResults').onclick=async()=>{
    const button=host.querySelector('#saveResults');button.disabled=true;
    try{
      const items=recentHistory();let item=items.find(r=>r.id===featureView.dataset.focusResultId&&r.type==='pattern'&&r.stock.symbol===run.stock.symbol&&r.timeframe===run.timeframe);
      if(!item){item={id:createRecordId(),type:'pattern',stock:structuredClone(run.stock),timeframe:run.timeframe,selection:[...(run.selection||state.selection)],createdAt:new Date().toISOString(),resultCount:state.lastResults.length,count:run.count};saveRecentHistory([item,...items]);}
      const ok=await saveRecentSnapshot(item,{state:patternResultState(),run:structuredClone(run),results:structuredClone(state.scoredResults),snapshot:structuredClone(state.patternSnapshot),minimum:state.searchMinimum,status:'complete'});
      if(ok){
        const saved=recentHistory().find(r=>r.id===item.id);const library=JSON.parse(storage.getItem('mpl-analyses')||'[]');
        library.unshift({...structuredClone(saved),recentResultId:saved.id,id:createRecordId(),name:run.stock.name+' 패턴 검색',settings:{...settings(),...run.weights},range:[...state.selection],results:state.lastResults.map(({candles,...r})=>r)});
        storage.setItem('mpl-analyses',JSON.stringify(library));if(account.user)await persist();syncHomeCollections();
        toast(account.user?'검색 결과를 계정에 저장했습니다.':'검색 결과를 이 기기에 저장했습니다.');
      }
    }finally{button.disabled=false;}
  };


  host.querySelector('#savePatternJournal').onclick=()=>{host.querySelector('.pattern-workbench-focus [data-workbench-close]')?.click();savePatternJournal();};host.querySelector('#goBacktest').onclick=()=>openBacktest(true);
  const info=document.createElement('details');info.className='focus-run-details';info.open=false;
  info.innerHTML=`<summary>${cacheCopy('검색 대상·진행 내역','Universe and completion')} · ${scored} / ${run.candidateCount} · ${cacheCopy('미확인','Unverified')} ${run.excluded.length}</summary>`;
  for(const node of [host.querySelector('.pattern-run-status'),host.querySelector('#patternEasy')])if(node)info.append(node);
  if(incomplete)host.prepend(info);else host.append(info);
  const tools=host.querySelector('.results-actions');
  tools.classList.add('task-save');host.prepend(tools);
  const details=host.querySelector('.workbench-info');
  if(details){details.open=true;host.append(details)}
  info.open=true;



}


function openResultDetail(index) {


  openPatternSearch('results');renderPatternResults();const select=featureView.querySelector('#patternCandidate');if(select){select.value=index;select.dispatchEvent(new Event('change'));}


}





function showBacktestSession() {


  showFeature('백테스트 · 과거 패턴 검증','backtest');


  featureView.replaceChildren(backtestSession.host);
  mountFocusPages(featureView,{kind:'backtest',phase:backtestSession.focusPhase||'search',stock:backtestSession.reference.stock.name+' · '+backtestSession.reference.timeframeLabel+' · '+backtestSession.reference.count+'봉',hasResult:()=>!!backtestSession.host.querySelector('.btv-summary')||backtestSession.status==='running',recordId:()=>backtestSession.recentId,onPhase:p=>backtestSession.focusPhase=p});


  window.dispatchEvent(new Event('resize'));


}


function updateBacktestNotice(session, update) {


  if(backtestSession!==session)return;


  Object.assign(session,update);session.dismissed=false;
  if(session.host.isConnected&&featureView.contains(session.host)&&featureView.dataset.focusKind==='backtest')featureView.focusPages?.show(['idle','error','cancelled'].includes(update.status)?'search':'results',{push:update.status==='running'&&featureView.dataset.focusView==='search'});
  session.host.querySelectorAll('.bt-detail-controls button,.bt-detail-controls input').forEach(el=>el.disabled=session.status==='running');


  let panel=document.querySelector('#backtestJobNotice');


  if(!panel){


    panel=document.createElement('aside');panel.id='backtestJobNotice';panel.className='pattern-job-notice backtest-job-notice';panel.setAttribute('aria-label','백테스트 조회 알림');


    panel.innerHTML='<div role="status" aria-live="polite"><strong></strong><p></p></div><div class="pattern-job-actions"><button class="link-button" data-bt-job-open>조회 보기</button><button class="link-button" data-bt-job-stop>조회 중지</button><button class="icon-button" data-bt-job-dismiss aria-label="백테스트 알림 닫기">×</button></div>';


    document.body.append(panel);


    panel.querySelector('[data-bt-job-open]').onclick=()=>{if(backtestSession)showBacktestSession();};


    panel.querySelector('[data-bt-job-stop]').onclick=()=>backtestSession?.controller.cancel();


    panel.querySelector('[data-bt-job-dismiss]').onclick=()=>{if(backtestSession?.status!=='running'){backtestSession.dismissed=true;panel.hidden=true;}};


  }


  panel.hidden=false;


  const running=session.status==='running';


  panel.querySelector('strong').textContent=running?'백테스트 조회 진행 중':session.status==='completed'?'백테스트 조회 완료':session.status==='cancelled'?'백테스트 조회 중지':'백테스트 조회 오류';


  const themes=[...session.host.querySelectorAll('#btSelectedThemes b')].map(el=>el.textContent).join(', ');


  panel.querySelector('p').textContent=`${session.reference.stock.name}${themes?' · '+themes:''} · ${session.message}`;


  panel.querySelector('[data-bt-job-open]').textContent=running?'조회 보기':'결과 보기';


  panel.querySelector('[data-bt-job-stop]').hidden=!running;


  panel.querySelector('[data-bt-job-dismiss]').hidden=running;


  const epoch=session.epoch;


  if(!running)publishTaskNotification(session,`${epoch}:${session.status}`,{kind:'백테스트',status:session.status,message:panel.querySelector('p').textContent,open:showBacktestSession,available:()=>backtestSession===session&&session.epoch===epoch});


  renderTaskNotifications();


}





function rememberPatternReference(reference) {


  const key=JSON.stringify([reference.stock.symbol,reference.timeframe,reference.context.at(-reference.count).timestamp,reference.context.at(-1).timestamp]);


  const index=recentPatternReferences.findIndex(item=>item.key===key);


  if(index>=0)recentPatternReferences.splice(index,1);


  recentPatternReferences.unshift({key,name:reference.name||reference.stock.name,reference:structuredClone(reference)});


  recentPatternReferences.splice(10);


}





async function savedPatternReference(item, latest=false) {


  const payload=await fetchChart(item.stock.symbol);


  const allCandles=aggregate(payload.candles,item.timeframe||'1d');


  const count=item.selection[1]-item.selection[0]+1;


  let selection;


  if(latest)selection=[allCandles.length-count,allCandles.length-1];


  else {


    if(!item.rangeDates)throw new Error('이전 저장 패턴에는 날짜 정보가 없습니다. 최근 동일 봉 수를 선택하거나 분석 화면에서 구간을 확인하고 다시 저장해 주세요.');


    selection=item.rangeDates.map(day=>allCandles.findIndex(c=>c.timestamp.slice(0,10)===day.slice(0,10)));


    if(selection.some(i=>i<0))throw new Error('저장한 날짜의 시세가 조회 범위에 없습니다. 최근 동일 봉 수로 가져올 수 있습니다.');


  }


  if(selection[0]<0||selection[1]-selection[0]+1!==count)throw new Error('저장한 봉 수와 조회 자료가 다릅니다. 원래 구간을 복원할 수 없습니다.');


  return {name:item.name,stock:structuredClone(item.stock),timeframe:item.timeframe||'1d',timeframeLabel:timeframeLabel(item.timeframe||'1d'),count,selection,allCandles,rawCandles:payload.candles,context:allCandles.slice(0,selection[1]+1),weights:importance(item.settings||settings()),preview:!!payload.preview,fetchedAt:payload.fetchedAt,fromSearch:false};


}





function openBacktestPatternPicker(savedItem=null) {


  if(backtestSession?.status==='running')return toast('진행 중인 백테스트를 먼저 완료하거나 중지해 주세요.');


  const owner=backtestSession;


  const dialog=document.createElement('dialog');dialog.className='bt-pattern-dialog';


  dialog.setAttribute('aria-labelledby','btPickerTitle');


  dialog.innerHTML=`<div class="section-heading"><div><h2 id="btPickerTitle">패턴 가져오기</h2><p>기준 패턴을 고른 뒤 적용하세요. 검증은 실행 버튼으로 시작합니다.</p></div><button class="icon-button" id="btPickerClose" aria-label="패턴 선택 닫기">×</button></div><div class="bt-picker-tabs" role="tablist">${[['current','현재 선택 구간'],['saved','저장한 패턴'],['recent','최근 사용'],['example','모양 예시']].map(([id,label])=>`<button role="tab" aria-selected="false" data-bt-source="${id}">${label}</button>`).join('')}</div><label class="bt-picker-query">패턴 찾기<input id="btPickerQuery" placeholder="이름·종목명·코드로 찾기"></label><div class="bt-picker-layout"><div id="btPickerList"></div><section class="bt-picker-preview"><h3 id="btPickerName">패턴을 선택하세요</h3><div id="btPickerMeta"></div><div id="btPickerChart"></div></section></div><p id="btPickerStatus" role="status" aria-live="polite"></p><div class="results-actions"><button id="btPickerApply" class="primary-button" disabled>이 패턴 적용</button><button id="btPickerCancel" class="secondary-button">취소</button></div>`;


  document.body.append(dialog);


  const q=s=>dialog.querySelector(s);


  let tab=savedItem?'saved':'current',draft=null,sequence=0;


  const close=()=>dialog.close();q('#btPickerClose').onclick=close;q('#btPickerCancel').onclick=close;


  dialog.addEventListener('close',()=>{sequence++;dialog.remove();owner?.host.querySelector('#btImportPattern')?.focus();});


  function showDraft(reference){


    draft=structuredClone(reference);q('#btPickerApply').disabled=false;


    q('#btPickerName').textContent=draft.name||draft.stock.name;


    const updateMeta=()=>q('#btPickerMeta').textContent=`${draft.stock.name} · ${draft.example?'모양 예시':draft.stock.symbol} · ${timeframeLabel(draft.timeframe)} ${draft.count}봉 · ${date(draft.context.at(-draft.count).timestamp)} ~ ${date(draft.context.at(-1).timestamp)}${draft.example?' · 합성 모양 예시':draft.preview?' · 데모 시세':''}`;


    const draw=()=>{


      updateMeta();mountPatternCharts(q('#btPickerChart'),{...patternChartOptions([{name:draft.stock.name,context:draft.context,currency:draft.example?'예시값':/^\d+$/.test(draft.stock.symbol)?'KRW':'USD'}],draft.count),timeframe:timeframeLabel(draft.timeframe),editable:!draft.example,onRange:(from,to)=>{


        const a=draft.allCandles.findIndex(c=>c.timestamp.slice(0,10)===from),b=draft.allCandles.findIndex(c=>c.timestamp.slice(0,10)===to);


        if(a<0||b<0||b-a+1<20||b-a+1>120){q('#btPickerApply').disabled=true;q('#btPickerStatus').textContent='조회된 거래일에서 20~120봉 구간을 선택하세요.';return;}


        draft.selection=[a,b];draft.count=b-a+1;draft.context=draft.allCandles.slice(0,b+1);draft.fromSearch=false;q('#btPickerApply').disabled=false;q('#btPickerStatus').textContent='선택 구간을 변경했습니다. 적용 후 실행하세요.';draw();


      }});


      q('#btPickerChart [data-apply-range]')?.replaceChildren(document.createTextNode('기준 구간 변경'));


    };draw();


  }


  async function choose(item,latest=false){


    const token=++sequence;draft=null;q('#btPickerApply').disabled=true;q('#btPickerStatus').textContent='기준 패턴 준비 중…';q('#btPickerChart').replaceChildren();


    try{


      const reference=item.reference||await savedPatternReference(item,latest);


      if(!dialog.isConnected||token!==sequence)return;


      showDraft(reference);q('#btPickerStatus').textContent=latest?'최근 동일 봉 수로 새 기준을 만들었습니다.':reference.example?'합성 모양 예시입니다. 실제 종목의 과거 구간과 구분합니다.':'기준 구간과 비교 중요도를 함께 적용합니다.';


    }catch(error){if(dialog.isConnected&&token===sequence)q('#btPickerStatus').textContent=error.message;}


  }


  function items(){


    if(tab==='saved')return savedPresets();


    if(tab==='recent')return recentPatternReferences.map(item=>({name:item.name,stock:item.reference.stock,reference:item.reference}));


    if(tab==='example')return defaultPatterns.map(pattern=>{


      const allCandles=defaultPatternCandles(pattern),selection=[allCandles.length-pattern.count,allCandles.length-1];


      return {name:pattern.name,stock:{name:pattern.name,symbol:`default:${pattern.id}`,market:'모양 예시'},reference:{name:pattern.name,stock:{name:pattern.name,symbol:`default:${pattern.id}`,market:'모양 예시'},example:true,examplePattern:pattern,rawCandles:allCandles,timeframe:'1d',timeframeLabel:'일봉',count:pattern.count,selection,allCandles,context:allCandles,weights:pattern.weights,preview:true,fetchedAt:null,fromSearch:false}};


    });


    const refs=[];


    if(state.rawCandles.length)refs.push({name:'현재 차트에서 선택한 구간',stock:state.stock,reference:{stock:structuredClone(state.stock),count:state.selection[1]-state.selection[0]+1,timeframe:state.timeframe,timeframeLabel:timeframeLabel(state.timeframe),selection:[...state.selection],rawCandles:structuredClone(state.rawCandles),examplePattern:structuredClone(state.defaultPattern),allCandles:aggregate(state.rawCandles,state.timeframe),context:patternContext(),weights:state.searchWeights||importance(settings()),preview:!!state.analysisPayload?.preview,example:!!state.defaultPattern,fetchedAt:state.analysisPayload?.fetchedAt,fromSearch:false}});


    if(owner)refs.unshift({name:'현재 백테스트 기준',stock:owner.reference.stock,reference:owner.reference});


    return refs;


  }


  function render(){


    dialog.querySelectorAll('[data-bt-source]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.btSource===tab));b.tabIndex=b.dataset.btSource===tab?0:-1;});


    const query=q('#btPickerQuery').value.trim().toLowerCase(),list=items().filter(item=>`${item.name} ${item.stock.name} ${item.stock.symbol}`.toLowerCase().includes(query));


    q('#btPickerList').innerHTML=list.map((item,i)=>{


      const ref=item.reference,dates=item.rangeDates||(ref?[ref.context.at(-ref.count)?.timestamp,ref.context.at(-1)?.timestamp]:null),count=ref?.count||(item.selection[1]-item.selection[0]+1),bars=item.patternPreview||ref?.context.slice(-count);


      let svg='';if(bars?.length>1){const values=bars.map(c=>c.close),min=Math.min(...values),max=Math.max(...values);svg=`<svg viewBox="0 0 240 46" aria-label="가격 흐름 미리보기" role="img"><path d="${values.map((v,j)=>`${j?'L':'M'}${j/(values.length-1)*240},${42-(v-min)/(max-min||1)*38}`).join(' ')}" fill="none" stroke="#315fe9" stroke-width="2"/></svg>`;}


      return `<article class="bt-picker-card"><h4>${escapeHtml(item.name)}</h4><p>${escapeHtml(item.stock.name)} · ${ref?.example?'합성 모양 예시':escapeHtml(item.stock.symbol)}</p><small>${timeframeLabel(ref?.timeframe||item.timeframe)} ${count}봉 · ${dates?dates.map(date).join(' ~ '):'저장 날짜 없음'}</small>${svg}<div><button class="secondary-button" data-bt-pick="${i}" ${!ref&&!dates?'disabled':''}>${ref?'미리보기':'저장 당시 구간'}</button>${!ref?`<button class="link-button" data-bt-latest="${i}">최근 동일 봉 수</button>`:''}</div></article>`;


    }).join('')||'<p class="btv-muted">표시할 패턴이 없습니다.</p>';


    dialog.querySelectorAll('[data-bt-pick]').forEach(b=>b.onclick=()=>choose(list[Number(b.dataset.btPick)]));


    dialog.querySelectorAll('[data-bt-latest]').forEach(b=>b.onclick=()=>choose(list[Number(b.dataset.btLatest)],true));


  }


  dialog.querySelectorAll('[data-bt-source]').forEach(b=>{b.onclick=()=>{tab=b.dataset.btSource;q('#btPickerQuery').value='';sequence++;draft=null;q('#btPickerApply').disabled=true;q('#btPickerChart').replaceChildren();q('#btPickerName').textContent='패턴을 선택하세요';q('#btPickerMeta').textContent='';q('#btPickerStatus').textContent='';render();};b.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const tabs=[...dialog.querySelectorAll('[data-bt-source]')],next=tabs[(tabs.indexOf(b)+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length];next.click();next.focus();}};});


  q('#btPickerQuery').oninput=render;


  q('#btPickerApply').onclick=()=>{


    if(!draft)return;


    if(backtestSession!==owner||owner?.status==='running'){q('#btPickerStatus').textContent='백테스트 상태가 변경되었습니다. 선택창을 닫고 다시 가져오세요.';return;}


    const config=owner?.controller.getConfig();const reference=draft;close();openBacktest(false,config,reference);toast('기준 패턴을 적용했습니다. 실행 버튼을 눌러 검증하세요.');


  };


  render();dialog.showModal();if(savedItem?.rangeDates)choose(savedItem);else if(savedItem)q('#btPickerStatus').textContent='이전 저장 패턴에는 날짜가 없습니다. 최근 동일 봉 수 버튼으로 가져오세요.';


}





function openBacktest(fromSearch=false, restored=null, importedReference=null) {


  if(backtestSession && ((!fromSearch&&!restored&&!importedReference)||backtestSession.status==='running')){


    showBacktestSession();


    if((fromSearch||restored)&&backtestSession.status==='running')toast('진행 중인 백테스트를 먼저 완료하거나 중지해 주세요.');


    return;


  }


  backtestSession?.host.backtestAbort?.abort();


  if(!state.rawCandles.length&&!importedReference)return prepareThen(openBacktest,'백테스트','backtest');


  const run=fromSearch===true?state.searchRun:null;


  const reference=importedReference||{stock:structuredClone(run?.stock||state.stock),context:structuredClone(run?.baseContext||patternContext()),count:run?.count||(state.selection[1]-state.selection[0]+1),timeframe:run?.timeframe||state.timeframe,


    weights:structuredClone(run?.weights||state.searchWeights||importance(settings())),example:!!state.defaultPattern,preview:run?.preview??!!state.analysisPayload?.preview,fetchedAt:run?.fetchedAt||state.analysisPayload?.fetchedAt,


    rawCandles:run?null:structuredClone(state.rawCandles),examplePattern:structuredClone(state.defaultPattern),allCandles:structuredClone(run?.allCandles||aggregate(state.rawCandles,state.timeframe)),selection:[...(run?.selection||state.selection)],fromSearch:!!run};


  reference.timeframeLabel=timeframeLabel(reference.timeframe);


  showFeature('백테스트 · 과거 패턴 검증','backtest');


  if(!reference.context.length){featureView.innerHTML='<div class="card empty-state">먼저 기준 구간을 선택하세요.</div>';return;}


  const cfg={...settings(),...(restored&&{fee:restored.fee??settings().fee,slippage:restored.slippage??settings().slippage})};


   const previous=importedReference&&!restored?.restoreSnapshot?backtestSession:null;


  const session={host:document.createElement('div'),epoch:0,status:'idle',reference};backtestSession=session;featureView.replaceChildren(session.host);


  const controller=mountBacktest(session.host,{reference,searchRun:restored||run,searchResults:run?(state.scoredResults||state.lastResults):[],fee:cfg.fee,slippage:cfg.slippage,fetchChart,aggregate,


    mountComparison:(host,series,count)=>mountPatternCharts(host,{...patternChartOptions(series,count),timeframe:reference.timeframeLabel}),


    onBack:()=>{openPatternSearch();if(state.lastResults.length)renderPatternResults();},


    onImport:()=>openBacktestPatternPicker(),


    fetchUniverse:(scope,count)=>refreshPatternCatalog(scope,undefined,count),


    searchStocks:async (query,market='ALL')=>{const response=await fetch(`/api/stocks?q=${encodeURIComponent(query)}&market=${encodeURIComponent(market)}&limit=20`);const payload=await response.json();if(!response.ok)throw new Error(payload.error?.message||'종목 검색 실패');return payload.stocks||[];},


    claimRun:()=>++session.epoch,isRunCurrent:token=>backtestSession===session&&session.epoch===token,


    onStatus:update=>updateBacktestNotice(session,update),


    onRecent:result=>{const entry=recordRecent('backtest',{stock:reference.stock,timeframe:reference.timeframe,selection:reference.selection,caseCount:result.cases.length,count:reference.count,themeName:result.themeName},{reference,result,config:controller.getConfig()});session.recentId=entry.id;if(session.host.isConnected){featureView.dataset.focusResultId=entry.id;featureView.focusPages?.show('results');window.scrollTo({top:0,behavior:'instant'});}},


    onSave:async(result,ref)=>{const snapshot=analysisSnapshot('backtest',{...result,cases:result.cases.map(({context,...c})=>c)});try{const createdAt=new Date().toISOString();snapshot.replayRecord={id:createRecordId(),type:'backtest',stock:structuredClone(ref.stock),timeframe:ref.timeframe,createdAt,accountResult:await encodeAccountResult({schema:1,type:'backtest',createdAt,cacheStamp:createRecordId(),reference:structuredClone(ref),result:structuredClone(result),config:{...controller.getConfig(),targets:structuredClone(result.targets),themeId:result.themeId,themeIds:result.themeIds,themeName:result.themeName,threshold:result.threshold,mode:result.mode,fee:result.fee,slippage:result.slippage}})};}catch(error){toast(error.message);return;}Object.assign(snapshot,{stock:ref.stock,timeframe:ref.timeframe,selection:ref.selection,selectionCount:ref.count,rangeDates:[ref.context.at(-ref.count).timestamp,ref.context.at(-1).timestamp],settings:{...cfg,...ref.weights},preview:result.preview,fetchedAt:ref.fetchedAt,algorithmVersion:result.algorithmVersion});showJournalForm(featureView,snapshot,ref.stock,()=>toast('과거 검증 기록을 저장했습니다.'));}


  });


  if(previous?.host.querySelector('#btOutput')?.children.length){


    const archive=document.createElement('details');archive.className='card btv-previous';


    const title=document.createElement('summary');title.textContent=`이전 패턴의 결과 · ${previous.reference.stock.name} · ${date(previous.reference.context.at(-previous.reference.count).timestamp)} ~ ${date(previous.reference.context.at(-1).timestamp)}`;


    const copy=previous.host.querySelector('#btOutput').cloneNode(true);


    copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));copy.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);


    archive.append(title,copy);session.host.append(archive);


  }else if(previous?.host.querySelector('.btv-previous'))session.host.append(previous.host.querySelector('.btv-previous').cloneNode(true));


  rememberPatternReference(reference);


  session.controller=controller;
  mountBacktestDetailControls(session);
  mountFocusPages(featureView,{kind:'backtest',phase:restored?.restoreSnapshot?'results':'search',stock:reference.stock.name+' · '+reference.timeframeLabel+' · '+reference.count+'봉',hasResult:()=>!!session.host.querySelector('.btv-summary')||session.status==='running'||!!restored?.restoreSnapshot,recordId:()=>session.recentId,onPhase:p=>session.focusPhase=p});


  const notice=document.querySelector("#backtestJobNotice");


  if(notice)notice.hidden=true;


}





function mountBacktestDetailControls(session) {
  const {host,reference}=session,q=sel=>host.querySelector(sel);
  const controls=document.createElement('section');controls.className='pattern-period-controls bt-detail-controls';
  controls.innerHTML=`<div class="pattern-period-heading"><strong>기준 패턴 · 주기와 봉 수</strong><div class="pattern-timeframes" role="group" aria-label="백테스트 주기">${[['1d','일봉'],['1w','주봉']].map(([tf,label])=>`<button type="button" data-bt-timeframe="${tf}" aria-pressed="${reference.timeframe===tf}">${label}</button>`).join('')}</div></div><p>일봉 1봉 = 한 거래일 · 주봉 1봉 = 한 주. 결과의 5봉·20봉도 선택한 주기를 따릅니다.</p><div class="pattern-bar-presets">${[20,40,60,120].map(n=>`<button type="button" data-bt-bars="${n}" aria-pressed="${reference.count===n}">최근 ${n}봉</button>`).join('')}</div><div class="pattern-bar-input"><label for="btBarCount">직접 지정</label><input id="btBarCount" type="number" min="20" max="120" step="1" value="${reference.count}"><span>봉</span><button type="button" class="secondary-button" id="btApplyBars">현재 종료일 기준 적용</button></div><details class="bt-detail-weights"><summary>비교 특징을 자세히 조절</summary><p>0은 비교 제외 · 합계와 관계없이 반영 비율을 자동 환산합니다.</p><div class="pattern-presets"><button type="button" class="secondary-button" data-bt-preset="base">여러 특징 함께 비교</button><button type="button" class="secondary-button" data-bt-preset="shape">가격 모양 중심</button></div><div class="pattern-weight-grid">${weightKeys.map(k=>`<label>${weightLabels[k]}<small>${easyWeightDescriptions[k]}</small><div><input type="range" min="0" max="10" step="0.5" data-bt-weight="${k}" value="${reference.weights[k]}"><input type="number" min="0" max="10" step="any" data-bt-number="${k}" aria-label="${weightLabels[k]} 중요도" value="${reference.weights[k]}"></div><output data-bt-ratio="${k}"></output></label>`).join('')}</div><button type="button" class="secondary-button" id="btApplyWeights">이 비교 조건 적용</button><p>입력 후 적용 버튼을 누르면 기준 조건이 바뀝니다. 검증은 실행 버튼으로 시작합니다.</p></details><p id="btDetailMessage" role="status"></p>`;
  q('#btReference').before(controls);
  const draft={...reference.weights};
  const message=text=>q('#btDetailMessage').textContent=text;
  const update=()=>{const r=ratios(draft);weightKeys.forEach(k=>q(`[data-bt-ratio="${k}"]`).textContent=`${(r[k]*100).toFixed(1)}% 반영`);};update();
  controls.querySelectorAll('[data-bt-weight],[data-bt-number]').forEach(el=>el.oninput=()=>{const k=el.dataset.btWeight||el.dataset.btNumber,v=Number(el.value);if(el.value===''||!Number.isFinite(v)||v<0||v>10){el.setCustomValidity('0~10 범위의 숫자를 입력하세요.');return;}el.setCustomValidity('');draft[k]=v;controls.querySelectorAll(`[data-bt-weight="${k}"],[data-bt-number="${k}"]`).forEach(other=>other.value=v);update();});
  controls.querySelectorAll('[data-bt-preset]').forEach(el=>el.onclick=()=>{Object.assign(draft,easyPatternPresets[el.dataset.btPreset].weights);weightKeys.forEach(k=>controls.querySelectorAll(`[data-bt-weight="${k}"],[data-bt-number="${k}"]`).forEach(other=>{other.value=draft[k];other.setCustomValidity('');}));update();});
  function apply(next){
    if(session.status==='running')return message('진행 중인 백테스트를 완료하거나 중지해 주세요.');
    keepControlPosition('.bt-detail-controls',()=>{const config=session.controller.getConfig();openBacktest(false,config,next);});
  }
  q('#btApplyWeights').onclick=()=>{if([...controls.querySelectorAll('[data-bt-number]')].some(el=>el.value===''||!el.checkValidity())||!weightKeys.some(k=>draft[k]>0))return message('0~10 범위의 숫자를 입력하고 비교 항목을 하나 이상 선택해 주세요.');const next=structuredClone(reference);next.weights={...draft};next.fromSearch=false;apply(next);};
  async function period(tf,count,recent){
    if(session.status==='running')return message('진행 중인 백테스트를 완료하거나 중지해 주세요.');
    if(!Number.isInteger(count)||count<20||count>120)return message('20~120 범위의 정수 봉 수를 입력해 주세요.');
    controls.querySelectorAll('button,input').forEach(el=>el.disabled=true);
    try{
      const next=structuredClone(reference);
      if(next.example){const pattern=next.examplePattern||defaultPatterns.find(p=>next.stock.symbol===`default:${p.id}`);if(!pattern)throw new Error('이 예시의 원본 모양을 확인할 수 없습니다. 기본 패턴을 다시 가져오세요.');next.rawCandles=defaultPatternSeries(pattern,count,tf);next.allCandles=aggregate(next.rawCandles,tf);}
      else {if(!next.rawCandles){const payload=await fetchChart(next.stock.symbol,1000);next.rawCandles=payload.candles;next.preview=!!payload.preview;next.fetchedAt=payload.fetchedAt;}next.allCandles=aggregate(next.rawCandles,tf);}
      if(backtestSession!==session||session.status==='running')return;
      const end=recent?next.allCandles.length-1:next.allCandles.findLastIndex(c=>new Date(c.timestamp)<=new Date(reference.context.at(-1).timestamp));
      if(end-count+1<0)throw new Error(`현재 자료로는 ${timeframeLabel(tf)} ${count}봉을 만들 수 없습니다. 봉 수를 줄이거나 종료일을 변경하세요.`);
      next.selection=[end-count+1,end];next.context=next.allCandles.slice(0,end+1);next.count=count;next.timeframe=tf;next.timeframeLabel=timeframeLabel(tf);next.fromSearch=false;apply(next);
    }catch(error){message(error.message);}finally{controls.querySelectorAll('button,input').forEach(el=>el.disabled=session.status==='running');}
  }
  controls.querySelectorAll('[data-bt-bars]').forEach(el=>el.onclick=()=>period(reference.timeframe,Number(el.dataset.btBars),true));
  controls.querySelectorAll('[data-bt-timeframe]').forEach(el=>el.onclick=()=>{if(el.dataset.btTimeframe!==reference.timeframe)period(el.dataset.btTimeframe,reference.count,true);});
  q('#btApplyBars').onclick=()=>period(reference.timeframe,Number(q('#btBarCount').value),false);
}

function defaultPatternCards() {


  return defaultPatterns.map(pattern => `<article class="preset-card default-pattern-card"><div class="preset-visual ${pattern.visual}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><span class="preset-market">기본 패턴 · 일봉</span><h3>${pattern.name}</h3><p>${pattern.description}</p><footer><span>${pattern.count}봉 · 예시 차트</span><button class="link-button" data-default-pattern="${pattern.id}">패턴 사용 ${icon('arrow_forward')}</button></footer></article>`).join('');


}





function bindDefaultPatterns(host) {


  host.querySelectorAll('[data-default-pattern]').forEach(button => button.addEventListener('click', () => useDefaultPattern(button.dataset.defaultPattern)));


}





function useDefaultPattern(id) {


  const pattern = defaultPatterns.find(item => item.id === id);


  if (!pattern) return;


  state.defaultPattern = pattern;


  state.stock = { symbol: `default:${id}`, name: pattern.name, market: '기본 패턴', currency: '예시값' };


  state.timeframe = '1d';


  state.chartType = 'candlestick';


  state.rawCandles = defaultPatternCandles(pattern);


  state.candles = [...state.rawCandles];


  state.selection = [state.candles.length - pattern.count, state.candles.length - 1];


  state.analysisPayload = { candles: state.rawCandles, fetchedAt: null, preview: false };


  state.colors = { ...defaultChartColors };


  state.searchWeights = { ...pattern.weights };


  state.searchMarket = 'domestic';


  state.searchMinimum = 30;


  state.lastResults = [];


  state.scoredResults = [];


  state.searchRun = null;


  state.patternSnapshot = null;


  openPatternSearch();


}





function openSaved() {


  showFeature('저장된 프리셋','saved');


  const analyses = JSON.parse(storage.getItem('mpl-analyses') || '[]');


  featureView.innerHTML = `<div class="feature-header"><div><span class="section-kicker">SAVED LIBRARY</span><h2>저장된 프리셋</h2><p>종목·주기·선택 구간·기술 도구와 색상을 한 번에 다시 불러옵니다.</p></div><div class="library-summary"><strong>${savedPresets().length + defaultPatterns.length}</strong><span>기본·저장 프리셋</span></div></div><div class="saved-tabs"><button class="selected" data-saved-tab="presets">프리셋 ${savedPresets().length + defaultPatterns.length}</button><button data-saved-tab="analyses">패턴 검색 결과 ${analyses.length}</button></div><div id="savedContent"></div>`;


  const render = type => {


    const isPreset = type === 'presets';


    const presetCount = savedPresets().length + defaultPatterns.length;


    featureView.querySelector('.library-summary strong').textContent = presetCount;


    featureView.querySelector('[data-saved-tab="presets"]').textContent = `프리셋 ${presetCount}`;


    const items = isPreset ? savedPresets() : JSON.parse(storage.getItem('mpl-analyses') || '[]');


    const host = featureView.querySelector('#savedContent');


    host.innerHTML = items.length ? `<div class="saved-grid">${items.map(item => {


      const enabled = Object.entries(item.indicators || {}).filter(([,value])=>value).map(([key])=>({ma5:'단기선',ma20:'중기선',ma60:'장기선',ma120:'초장기선',bollinger:'변동 범위',ichimoku:'균형 구름',volume:'거래량',macd:'추세 강도',rsi:'과열·침체'})[key]).filter(Boolean);


      const colors = { ...defaultChartColors, ...(item.colors || {}) };


      return `<article class="card saved-card"><div class="saved-card-top">${icon(isPreset?'bookmark':'query_stats')}<span>${dateTime(item.createdAt)}</span></div><h3>${escapeHtml(isPreset?item.name:`${item.stock.name} 검색 결과`)}</h3><p><strong>${escapeHtml(item.stock.name)}</strong> · ${escapeHtml(item.stock.symbol)} · ${isPreset?timeframeLabel(item.timeframe):`${item.results.length}개 결과`}</p>${isPreset?`<div class="saved-tool-list">${enabled.slice(0,6).map((name,index)=>`<span><i style="background:${Object.values(colors)[index+2]||colors.ma20}"></i>${name}</span>`).join('')}${enabled.length>6?`<span>+${enabled.length-6}</span>`:''}</div><small class="saved-range">${item.selection?.[1]-item.selection?.[0]+1||'—'}봉 선택 · 색상 설정 포함</small>`:''}<footer><button class="link-button" data-open-saved="${item.id}">불러오기 ${icon('arrow_forward')}</button>${isPreset?`<button class="link-button" data-backtest-saved="${item.id}">과거 검증</button>`:''}<button class="icon-button" data-delete-saved="${item.id}" aria-label="삭제">${icon('delete')}</button></footer></article>`;


    }).join('')}</div>` : `<div class="card empty-state large">${icon('folder_open')}<strong>저장된 ${isPreset?'프리셋':'검색 결과'}이 없습니다.</strong><span>${isPreset?'종목 분석 화면에서 현재 구성을 프리셋으로 저장해 보세요.':'패턴 검색을 실행한 뒤 결과를 저장할 수 있습니다.'}</span><button class="primary-button" id="emptyStart">${icon(isPreset?'candlestick_chart':'travel_explore')} ${isPreset?'종목 분석 시작':'패턴 검색 시작'}</button></div>`;


    if (isPreset) {


      host.insertAdjacentHTML('afterbegin', `<section class="default-pattern-library"><div class="section-heading"><h3>기본 패턴</h3><span>바로 사용할 수 있는 3가지 패턴</span></div><p class="default-pattern-note">패턴 모양을 설명하는 예시 차트입니다. 패턴을 선택하면 유사 종목 검색에 사용할 수 있습니다.</p><div class="saved-grid">${defaultPatternCards()}</div></section><div class="section-heading"><h3>내가 저장한 프리셋</h3><span>${items.length}개</span></div>`);


      bindDefaultPatterns(host);


    }


    host.querySelector('#emptyStart')?.addEventListener('click',()=>isPreset?openAnalysis():prepareThen(openPatternSearch,'패턴 검색','pattern'));


    host.querySelectorAll('[data-delete-saved]').forEach(button=>button.addEventListener('click',()=>{


      const next=items.filter(item=>item.id!==button.dataset.deleteSaved);


      storage.setItem(isPreset?'mpl-presets':'mpl-analyses',JSON.stringify(next));


      syncHomeCollections();render(type);toast('저장 항목을 삭제했습니다.');


    }));


    host.querySelectorAll('[data-backtest-saved]').forEach(button=>button.onclick=()=>openBacktestPatternPicker(items.find(item=>item.id===button.dataset.backtestSaved)));


    filterList(host,'.saved-card,.default-pattern-card',host.firstElementChild,'saved');
    host.querySelectorAll('[data-open-saved]').forEach(button=>button.addEventListener('click',()=>{


      const item=items.find(entry=>entry.id===button.dataset.openSaved);


      if(!isPreset&&(item.accountResult||item.recentResultId))return openRecentResult({...item,id:item.accountResult?item.id:item.recentResultId,type:'pattern'});
      if(isPreset){


        state.timeframe=item.timeframe||'1d';


        state.chartType=item.chartType==='line'?'line':'candlestick';


        state.indicators={...state.indicators,...(item.indicators||{})};


        state.colors={...defaultChartColors,...(item.colors||{})};


        storage.setItem('mpl-chart-colors',JSON.stringify(state.colors));


        openAnalysis(item.stock,item.selection,true,item.rangeDates);


      }else{


        if (item.stock.symbol.startsWith('default:')) {


          useDefaultPattern(item.stock.symbol.slice(8));


          return toast('기본 패턴을 불러왔습니다. 현재 시세로 다시 검색해 주세요.');


        }


        state.stock=item.stock;


        state.lastResults=item.results;openPatternSearch();renderPatternResults();


      }


    }));


  };


  render('presets');


  featureView.querySelectorAll('[data-saved-tab]').forEach(button=>button.addEventListener('click',()=>{


    featureView.querySelectorAll('[data-saved-tab]').forEach(item=>item.classList.remove('selected'));


    button.classList.add('selected');render(button.dataset.savedTab);


  }));


}





function recentTypeMeta(type) {


  return ({ analysis: { label:'차트 분석', icon:'candlestick_chart' }, pattern: { label:'패턴 검색', icon:'travel_explore' }, backtest: { label:'백테스트', icon:'account_tree' } })[type] || { label:'분석', icon:'analytics' };


}





function openRecent() {


  showFeature('최근 분석','recent');


  const render = (filter = 'all') => {


    const all = recentHistory();


    const items = filter === 'all' ? all : all.filter(item=>item.type===filter);


    const counts = ['analysis','pattern','backtest'].map(type=>all.filter(item=>item.type===type).length);


    featureView.innerHTML = `<div class="feature-header"><div><span class="section-kicker">RECENT ACTIVITY</span><h2>최근 분석 기록</h2><p>${cacheCopy('완료된 결과는 계정에 저장해 다시 열 수 있습니다. 예전 기록 중 결과가 없는 항목은 실행 조건만 남아 있습니다.','Completed results can be reopened from your account. Older entries without results contain only their run conditions.')}</p></div>${all.length?`<button class="secondary-button danger-button" id="clearRecent">${icon('delete_sweep')} 기록 모두 지우기</button>`:''}</div><div class="recent-summary-grid">${[['차트 분석',counts[0],'candlestick_chart'],['패턴 검색',counts[1],'travel_explore'],['백테스트',counts[2],'account_tree']].map(([label,count,ico])=>`<article class="card">${icon(ico)}<div><strong>${count}</strong><span>${label}</span></div></article>`).join('')}</div><div class="history-toolbar"><div class="saved-tabs">${[['all','전체'],['analysis','차트 분석'],['pattern','패턴 검색'],['backtest','백테스트']].map(([key,label])=>`<button data-history-filter="${key}" class="${filter===key?'selected':''}">${label}</button>`).join('')}</div><span>${items.length}건</span></div><article class="card history-card">${items.length?`<div class="result-table-wrap"><table class="history-table"><thead><tr><th>활동</th><th>종목</th><th>주기·선택 구간</th><th>결과</th><th>실행 시각</th><th></th></tr></thead><tbody>${items.map(item=>{const meta=recentTypeMeta(item.type);const result=item.type==='pattern'?`${item.resultCount||0}개 유사 종목`:item.type==='backtest'?`${item.caseCount||0}개 과거 사례`:'기술 분석 완료';return `<tr><td><span class="activity-badge type-${item.type}">${icon(meta.icon)} ${meta.label}</span></td><td><strong>${escapeHtml(item.stock.name)}</strong><small>${escapeHtml(item.stock.symbol)} · ${escapeHtml(item.stock.market)}</small></td><td>${timeframeLabel(item.timeframe)}<small>${item.count||item.selection?.[1]-item.selection?.[0]+1||'—'}봉 선택</small></td><td>${result}<small data-recent-cache-state="${item.id}">${recentStorageLabel(item)}</small></td><td>${dateTime(item.createdAt)}</td><td><div class="history-actions"><button class="icon-text-button" data-open-recent="${item.id}">${(item.accountResult||item.cacheState&& !['unavailable','none'].includes(item.cacheState))?cacheCopy('저장 결과 보기','View saved result'):cacheCopy('조건 열기','Open conditions')} ${icon('arrow_forward')}</button>${item.cacheState?`<button class="icon-text-button" data-rerun-recent="${item.id}">${cacheCopy('조건 열기','Open conditions')}</button>`:''}<button class="icon-button" data-delete-recent="${item.id}" aria-label="기록 삭제">${icon('close')}</button></div></td></tr>`}).join('')}</tbody></table></div>`:`<div class="empty-state large">${icon('history')}<strong>표시할 최근 분석이 없습니다.</strong><span>종목 분석이나 패턴 검색을 실행하면 자동으로 기록됩니다.</span></div>`}</article>`;


    filterList(featureView,'.history-table tbody tr',featureView.querySelector('.history-card'),'recent');
    featureView.querySelectorAll('[data-history-filter]').forEach(button=>button.addEventListener('click',()=>render(button.dataset.historyFilter)));


    featureView.querySelector('#clearRecent')?.addEventListener('click',()=>{recentResultCache.clear(resultOwner());analysisRecentId=null;clearTimeout(recentSnapshotTimer);storage.removeItem('mpl-recent');syncHomeCollections();render(filter);toast('최근 분석 기록을 모두 지웠습니다.');});


    featureView.querySelectorAll('[data-delete-recent]').forEach(button=>button.addEventListener('click',()=>{recentResultCache.remove(resultOwner(),button.dataset.deleteRecent);saveRecentHistory(all.filter(item=>item.id!==button.dataset.deleteRecent));syncHomeCollections();render(filter);toast('기록을 삭제했습니다.');}));


    featureView.querySelectorAll('[data-rerun-recent]').forEach(button=>button.onclick=()=>{const item=all.find(r=>r.id===button.dataset.rerunRecent);if(item)openRecentConditions(item);});

    featureView.querySelectorAll('[data-open-recent]').forEach(button=>button.addEventListener('click',()=>{


      const item=all.find(entry=>entry.id===button.dataset.openRecent);if(!item)return;
      if((item.accountResult||item.cacheState&& !['unavailable','none'].includes(item.cacheState)))return openRecentResult(item);


      if(item.stock.symbol.startsWith('default:')) return useDefaultPattern(item.stock.symbol.slice(8));


      state.stock=item.stock;state.timeframe=item.timeframe||'1d';


      if(item.type==='analysis')openAnalysis(item.stock,item.selection);


      else if(item.type==='pattern')prepareThen(openPatternSearch,'패턴 검색','pattern');


      else prepareThen(openBacktest,'백테스트','backtest');


    }));


  };


  render();


}





let haltReport = null, haltError = '', haltLoading = false, haltTimer, haltRequest;


const haltDate = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());


const haltTime = value => new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));


function renderHomeQuality() {


  const current = haltReport?.date === haltDate(), report = current ? haltReport : null;


  document.querySelector('#tradingHaltsTitle').textContent = `당일 거래정지 종목${haltLoading ? ' · 조회 중' : haltError ? ' · 조회 실패' : report ? report.complete ? ` ${report.count}` : ' · 일부 확인' : ' · 조회 전'}`;


  document.querySelector('#tradingHaltsCount').textContent = report ? `${report.complete ? '' : '확인 '}${report.count}건` : '—';


  document.querySelector('#tradingHaltsDescription').textContent = haltError || (report ? `KOSPI·KOSDAQ · ${haltTime(report.fetchedAt)} 조회${report.complete ? '' : ' · 미확인 자료 있음'}` : '국내 KOSPI·KOSDAQ · KRX/NXT 정지 상태를 조회합니다.');


}


let haltCategory = '전체';


const kindHaltsUrl = 'https://kind.krx.co.kr/investwarn/tradinghaltissue.do?method=searchTradingHaltIssueMain';


async function attachHaltReasons(report) {


  let reasons = null, error = '';


  try {


    let response = await fetch('/api/trading-halt-reasons', {cache:'no-store',signal:AbortSignal.timeout(25000)});


    if (response.status===404 && location.hostname==='127.0.0.1' && ['4173','4174'].includes(location.port)) {


      response = await fetch('http://127.0.0.1:4175/api/trading-halt-reasons', {cache:'no-store',signal:AbortSignal.timeout(25000)});


    }


    const payload=await response.json();


    if(!response.ok || !Array.isArray(payload.rows)) throw new Error(payload.error?.message || '공식 사유 조회에 실패했습니다.');


    if(payload.date!==report.date) throw new Error('공식 사유 목록의 기준일이 정지 상태 조회일과 다릅니다.');


    reasons=payload;


  } catch(e) {error=e.message;}


  const key = value => String(value).replace(/\s+/g,'');


  const stocks=report.stocks.map(stock=>{


    const matches=stock.exchanges.includes('KRX') ? reasons?.rows.filter(row=>row.market===stock.market && key(row.name)===key(stock.name))||[] : [];


    const confirmed=matches.length===1;


    return {...stock, reasonCategory:confirmed?matches[0].category:'사유 미확인', reasonText:confirmed?matches[0].reason


      :error?'공식 사유 조회 실패':!stock.exchanges.includes('KRX')?'NXT 정지 사유 미제공':matches.length>1?'동일 시장·종목명에 여러 사유가 있어 확정할 수 없음':'KIND 현재 목록에서 일치하는 사유를 확인하지 못함', reasonConfirmed:confirmed};


  });


  return {...report,stocks,reasonKnownCount:stocks.filter(stock=>stock.reasonConfirmed).length,reasonError:error,reasonFetchedAt:reasons?.fetchedAt};


}


function renderHaltsDetail() {


  if (location.hash !== '#data-quality') return;


  const report = haltReport?.date === haltDate() ? haltReport : null;


  const groups = new Map();


  report?.stocks.forEach(stock=>{const category=stock.reasonCategory||'사유 미확인';groups.set(category,(groups.get(category)||0)+1);});


  if(haltCategory!=='전체'&&!groups.has(haltCategory))haltCategory='전체';


  const stocks=report?.stocks.filter(stock=>haltCategory==='전체'||stock.reasonCategory===haltCategory)||[];


  featureView.innerHTML = `<button class="back-button" id="qualityBack">${icon('arrow_back')} 홈으로</button><article class="card halt-detail"><div class="feature-header"><div><h2>당일 거래정지 종목${report ? ` ${report.count}개${report.complete ? '' : ' · 일부 확인'}` : ''}</h2><p>국내 KOSPI·KOSDAQ · 제공되는 주식 목록 기준</p></div></div><button class="secondary-button" id="refreshHalts" ${haltLoading?'disabled':''}>${haltLoading?'조회 중':'다시 조회'}</button>${haltError ? `<p role="alert">조회 실패: ${escapeHtml(haltError)}</p>` : ''}${report


    ? `<p>${escapeHtml(report.date)} · ${haltTime(report.fetchedAt)} 조회 · 상태 확인 ${report.knownCount} / ${report.scannedCount}종목</p><p>KRX 또는 NXT에서 거래정지로 표시된 종목입니다. 오늘 새로 정지된 종목만을 뜻하지 않습니다.</p><p class="halt-source">공식 사유 확인 ${report.reasonKnownCount??0} / ${report.count}종목 · <a href="${kindHaltsUrl}" target="_blank" rel="noopener noreferrer">KIND 공식 목록 ↗</a>${report.reasonFetchedAt?` · ${haltTime(report.reasonFetchedAt)} 조회`:''}</p>${report.reasonError?`<p role="status">정지 여부는 확인됐지만 사유 조회에 실패했습니다: ${escapeHtml(report.reasonError)}</p>`:''}${report.stocks.length ? `<div class="halt-categories" aria-label="거래정지 사유별 필터">${[['전체',report.count],...groups].map(([category,count])=>`<button type="button" class="secondary-button ${category===haltCategory?'selected':''}" data-halt-category="${escapeHtml(category)}" aria-pressed="${category===haltCategory}">${escapeHtml(category)} <strong>${count}</strong></button>`).join('')}</div><p id="haltFilteredCount">${escapeHtml(haltCategory)} · ${stocks.length}종목</p><div class="table-wrap"><table class="halt-table"><thead><tr><th>종목</th><th>시장 · 정지 거래소</th><th>분류</th><th>공식 사유</th></tr></thead><tbody>${stocks.map(stock => `<tr><td><strong>${escapeHtml(stock.name)}</strong><small>${escapeHtml(stock.symbol)}</small></td><td data-label="시장 · 거래소">${escapeHtml(stock.market)} · ${stock.exchanges.map(escapeHtml).join(' · ')}</td><td data-label="분류"><span class="halt-category-label">${escapeHtml(stock.reasonCategory||'사유 미확인')}</span></td><td data-label="사유">${escapeHtml(stock.reasonText||'사유를 확인하지 못했습니다.')}${stock.reasonConfirmed?'<small>한국거래소 KIND · KRX 정지 사유</small>':''}${stock.reasonConfirmed&&stock.exchanges.includes('NXT')?'<small>NXT 정지 사유는 별도 미확인</small>':''}</td></tr>`).join('')}</tbody></table></div><p class="halt-source">분류는 공식 사유 문구를 기준으로 묶었습니다. 공식 사유가 일치하지 않는 종목은 사유 미확인으로 표시합니다.</p>` : `<p>${report.complete ? '조회한 국내 주식 목록에서 거래정지 종목이 없습니다.' : '확인된 거래정지 종목이 없습니다. 미확인 자료가 있어 전체 0건으로 확정할 수 없습니다.'}</p>`}${!report.complete ? `<details><summary>미확인 자료 · ${report.unknown.length}종목${report.issues.length ? ` / ${report.issues.length}시장 목록 실패` : ''}</summary><ul>${[...report.issues.map(item=>`<li>${escapeHtml(item.market)} · ${escapeHtml(item.reason)}</li>`),...report.unknown.map(item=>`<li>${escapeHtml(item.name)} (${escapeHtml(item.symbol)}) · ${escapeHtml(item.reason)}</li>`)].join('')}</ul></details>` : ''}`


    : `<p>${haltLoading ? '국내 종목의 거래정지 상태와 공식 사유를 확인하고 있습니다.' : '오늘의 거래정지 상태를 확인하지 못했습니다. 다시 조회해 주세요.'}</p>`}</article>`;


  featureView.querySelector('#qualityBack').onclick = showHome;


  featureView.querySelector('#refreshHalts').onclick = loadTradingHalts;


  featureView.querySelectorAll('[data-halt-category]').forEach(button=>button.onclick=()=>{haltCategory=button.dataset.haltCategory;renderHaltsDetail();[...featureView.querySelectorAll('[data-halt-category]')].find(item=>item.dataset.haltCategory===haltCategory)?.focus();});


}


async function loadTradingHalts() {


  if (haltRequest) return haltRequest;


  haltLoading = true; haltError = ''; renderHomeQuality(); renderHaltsDetail();


  haltRequest = (async () => {


    try {


      const response = await fetch('/api/trading-halts', {cache:'no-store'}), payload = await response.json();


      if (!response.ok) throw new Error(payload.error?.message || '거래정지 조회에 실패했습니다.');


      if (payload.date !== haltDate() || !Array.isArray(payload.stocks)) throw new Error('오늘의 거래정지 자료를 확인하지 못했습니다.');


      haltReport = await attachHaltReasons(payload);


    } catch (error) { haltError = error.message; }


    finally {


      haltLoading = false; haltRequest = null; renderHomeQuality(); renderHaltsDetail();


      clearTimeout(haltTimer); haltTimer = setTimeout(loadTradingHalts, haltError || !haltReport?.complete ? 60000 : 600000);


    }


  })();


  return haltRequest;


}


function openDataQuality() {


  showFeature('데이터 품질', 'data-quality'); renderHaltsDetail();


  if (!haltReport || haltReport.date !== haltDate() || Date.now()-Date.parse(haltReport.fetchedAt)>=600000) loadTradingHalts();


}





function syncHomeCollections() {


  renderHomeQuality();


  const presetHost=document.querySelector('#homePresetGrid');


  const recentHost=document.querySelector('#homeRecentBody');


  const presets=savedPresets();const recents=recentHistory();


  if(presetHost) { presetHost.innerHTML=defaultPatternCards(); bindDefaultPatterns(presetHost); }


  if(!recents.length && recentHost) recentHost.innerHTML='<tr><td colspan="6">최근 분석 기록이 없습니다. 종목 분석을 실행하면 여기에 표시됩니다.</td></tr>';


  if(presetHost&&presets.length) presetHost.insertAdjacentHTML('beforeend',presets.slice(0,3).map(item=>`<article class="preset-card home-saved-preset" data-home-preset="${item.id}" tabindex="0"><span class="preset-market">${escapeHtml(item.stock.market)} · ${timeframeLabel(item.timeframe)}</span><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.stock.name)} · ${item.selection?.[1]-item.selection?.[0]+1||'—'}봉 선택</p><div class="mini-color-row">${Object.entries(item.colors||defaultChartColors).slice(2,7).map(([,color])=>`<i style="background:${color}"></i>`).join('')}</div><footer><span>${date(item.createdAt)}</span><span>불러오기</span></footer></article>`).join(''));


  if(recentHost&&recents.length) recentHost.innerHTML=recents.slice(0,3).map(item=>{const meta=recentTypeMeta(item.type);return `<tr data-home-recent="${item.id}"><td><strong>${escapeHtml(item.stock.name)}</strong><small>${escapeHtml(item.stock.symbol)}</small></td><td>${meta.label}</td><td>${timeframeLabel(item.timeframe)} · ${item.count||item.selection?.[1]-item.selection?.[0]+1||'—'}봉</td><td>${item.resultCount??item.caseCount??'완료'}</td><td><span class="table-status done">● 완료</span></td><td>${dateTime(item.createdAt)}</td></tr>`}).join('');


  presetHost?.querySelectorAll('[data-home-preset]').forEach(card=>card.addEventListener('click',()=>{const item=presets.find(entry=>entry.id===card.dataset.homePreset);if(!item)return;state.timeframe=item.timeframe;state.chartType=item.chartType==='line'?'line':'candlestick';state.indicators={...state.indicators,...item.indicators};state.colors={...defaultChartColors,...item.colors};openAnalysis(item.stock,item.selection,true,item.rangeDates);}));


  recentHost?.querySelectorAll('[data-home-recent]').forEach(row=>{const open=()=>{const item=recents.find(r=>r.id===row.dataset.homeRecent);if(item&&(item.accountResult||['device','memory'].includes(item.cacheState)))return openRecentResult(item);openRecent();};row.tabIndex=0;row.setAttribute('role','button');row.addEventListener('click',open);row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});});


}





function openSettings() {


  showFeature('설정','settings');


  const cfg={...settings(),...importance(settings())};


  featureView.innerHTML=`


    <div class="feature-header"><div><span class="section-kicker">PREFERENCES</span><h2>설정</h2><p>화면의 읽기 편한 정도와 분석에 사용하는 기본값을 따로 관리하세요.</p></div></div>


    <div class="preferences-nav" role="tablist" aria-label="설정 분류">


      <button type="button" role="tab" id="displaySettingsTab" aria-controls="displaySettingsPanel" aria-selected="true" tabindex="0" data-settings-tab="display">${icon('text_fields')} 화면·글씨</button>


      <button type="button" role="tab" id="analysisSettingsTab" aria-controls="analysisSettingsPanel" aria-selected="false" tabindex="-1" data-settings-tab="analysis">${icon('tune')} 분석 기준</button>


      <button type="button" role="tab" id="costSettingsTab" aria-controls="costSettingsPanel" aria-selected="false" tabindex="-1" data-settings-tab="cost">${icon('payments')} 백테스트 비용</button>


    </div>


    <section id="displaySettingsPanel" role="tabpanel" aria-labelledby="displaySettingsTab" class="display-settings-grid">


      <article class="card display-options"><h3>글씨 크기</h3><p>크기를 선택하고 미리보기를 확인한 뒤 적용하세요.</p>


        <div role="radiogroup" aria-label="글씨 크기" class="display-size-options">${displaySizes.map(size=>`<label class="display-size-option"><input type="radio" name="displaySize" value="${size.value}" ${size.value===displaySize?'checked':''}><span><strong>${size.label}${size.value===18?'<small class="display-default">기본값</small>':''}</strong><span class="display-size-text" style="font-size:${size.value}px">종목과 분석 결과를 편하게 읽어요.</span></span><small>${size.value}px</small></label>`).join('')}</div>


        <p class="display-guidance">작은 글씨가 불편하다면 <strong>‘아주 크게’ 또는 ‘최대’</strong>를 선택해 보세요.</p>


        <button type="button" class="primary-button" id="applyDisplaySize">이 크기로 적용</button><button type="button" class="secondary-button" id="resetDisplaySize">기본 크기로 되돌리기</button>


        <p class="display-storage-note">현재 브라우저에 저장됩니다. 로그인 여부와 관계없이 이 브라우저에서 유지됩니다.</p><p id="displaySaveStatus" role="status"></p>


      </article>


      <article class="card display-preview-card"><div class="display-preview-heading"><h3>적용 미리보기</h3><span id="displaySizeBadge"></span></div>


        <div class="display-sample" id="displaySample"><h4>삼성전자</h4><p>005930 · KOSPI · 설명용 예시</p><strong class="display-sample-price">72,400원</strong><p class="display-sample-positive">+1,200원 (+1.69%)</p>


          <div class="display-sample-chart"><div><span>74,000</span><span>72,000</span><span>70,000</span></div><svg viewBox="0 0 300 140" role="img" aria-label="설명용 가격 흐름"><path d="M0 10H300M0 70H300M0 130H300" stroke="#e7edf4"/><path d="M0 125L25 105L50 115L75 80L100 92L125 65L150 76L175 42L200 55L225 20L250 32L275 12L300 22" fill="none" stroke="#245ff5" stroke-width="3"/></svg></div>


          <p class="display-sample-legend">━ 종가 · 09.01 – 09.29</p><div class="display-sample-note"><strong>선택 구간 해석</strong><p>가격이 오르며 이동평균선 위에서 움직인 예시 구간입니다. 이후 수익을 보장하지 않습니다.</p></div>


          <label for="displaySampleMemo">분석 메모</label><input id="displaySampleMemo" placeholder="메모를 입력하세요"><button type="button" id="displaySampleAction">유사한 과거 패턴 찾기</button><p id="displaySampleStatus" role="status"></p>


        </div><p class="display-storage-note">본문·표·메뉴·입력칸·버튼·도움말에 함께 적용됩니다. 넓어진 차트와 표는 좌우로 이동해 볼 수 있습니다.</p>


      </article>


    </section>


    <form id="settingsForm" class="preferences-form" novalidate hidden>


      <section role="tabpanel" id="analysisSettingsPanel" aria-labelledby="analysisSettingsTab" hidden><article class="card"><h3>유사도 기본 중요도</h3><p>각 항목을 0~10으로 조절합니다. 합계와 관계없이 자동 환산하며, 0은 비교에서 제외합니다.</p>


      ${[['price','가격 움직임','선택 기간의 상승·하락 흐름 비교'],['volume','거래량 흐름','거래량이 늘고 줄어드는 모습 비교'],['volatility','가격 변동 정도','가격의 흔들림과 변동폭 비교'],['indicator','이동평균선 상태','가격과 이동평균선의 관계 비교']].map(([key,label,description])=>`<label class="preference-field"><span><strong>${label}</strong><small>${toolHelpText(key,description)}</small></span><span class="preference-input"><input aria-label="${label}" type="number" min="0" max="10" step="any" name="${key}" value="${cfg[key]}"><b>/10</b></span></label>`).join('')}


      <div class="settings-total">입력 합계 (자동 환산) <strong id="settingsTotal">${fmt(weightKeys.reduce((sum,key)=>sum+cfg[key],0),2)}</strong></div><button type="button" class="secondary-button" id="resetAnalysisSettings">분석 기준 기본값 불러오기</button></article></section>


      <section role="tabpanel" id="costSettingsPanel" aria-labelledby="costSettingsTab" hidden><article class="card"><h3>백테스트 비용</h3><p>결과 계산에서 차감할 수수료와 체결 비용의 기본값입니다.</p>


      ${[['fee','수수료','한 번의 거래에 드는 비용'],['slippage','슬리피지','한 번의 거래에서 예상 가격과 체결 가격의 차이']].map(([key,label,description])=>`<label class="preference-field"><span><strong>${label}</strong><small>${toolHelpText(key,description)}</small></span><span class="preference-input"><input aria-label="${label}" type="number" min="0" max="5" step="0.01" name="${key}" value="${cfg[key]}"><b>%</b></span></label>`).join('')}


      <button type="button" class="secondary-button" id="resetCostSettings">비용 기본값 불러오기</button></article></section>


      <div class="preferences-actions"><p id="analysisSaveStatus" role="status"></p><button type="submit" class="primary-button">${icon('save')} 분석 설정 저장</button></div>


    </form>`;


  const tabs=[...featureView.querySelectorAll('[data-settings-tab]')];


  const form=featureView.querySelector('#settingsForm');


  const selectTab=tab=>{


    tabs.forEach(button=>{const active=button===tab;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;featureView.querySelector(`#${button.getAttribute('aria-controls')}`).hidden=!active;});


    form.hidden=tab.dataset.settingsTab==='display';


  };


  tabs.forEach((tab,index)=>{tab.onclick=()=>selectTab(tab);tab.onkeydown=event=>{let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();selectTab(tabs[next]);tabs[next].focus();};});


  let draftSize=displaySize;


  const preview=()=>{


    const size=displaySizes.find(item=>item.value===draftSize);


    const sample=featureView.querySelector('#displaySample');sample.style.setProperty('--reading-size',`${draftSize}px`);sample.style.setProperty('--reading-scale',String(draftSize/16));


    featureView.querySelector('#displaySizeBadge').textContent=`${size.label} · ${draftSize}px`;


  };


  const displayStatus=featureView.querySelector('#displaySaveStatus');


  featureView.querySelectorAll('input[name="displaySize"]').forEach(radio=>radio.onchange=()=>{draftSize=Number(radio.value);preview();displayStatus.textContent='미리보기에서 확인한 뒤 적용해 주세요.';});


  const saveDisplay=()=>{


    try { localStorage.setItem(displayKey,String(draftSize));applyDisplaySize(draftSize);displayStatus.textContent=`${displaySizes.find(s=>s.value===draftSize).label} 크기를 저장했습니다.`; }


    catch { displayStatus.textContent='저장하지 못했습니다. 브라우저의 저장소 설정을 확인하고 다시 시도해 주세요.'; }


  };


  featureView.querySelector('#applyDisplaySize').onclick=saveDisplay;


  featureView.querySelector('#resetDisplaySize').onclick=()=>{draftSize=18;featureView.querySelector('input[name="displaySize"][value="18"]').checked=true;preview();saveDisplay();};


  featureView.querySelector('#displaySampleAction').onclick=()=>{featureView.querySelector('#displaySampleStatus').textContent='미리보기입니다. 실제 분석은 종목 분석 화면에서 시작하세요.';};


  preview();


  const feedback=settingsFeedback(form);feedback();
  const update=()=>{feedback();const total=weightKeys.reduce((sum,key)=>sum+Number(form.elements[key].value),0);const el=form.querySelector('#settingsTotal');el.textContent=fmt(total,2);el.classList.toggle('invalid',total===0);};


  form.addEventListener('input',update);


  form.addEventListener('submit',event=>{


    event.preventDefault();const next={...settings(),...Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,Number(value)]))};


    if(!weightKeys.some(key=>next[key]>0))return toast('비교 항목을 하나 이상 선택해 주세요.');


    if(weightKeys.some(key=>!Number.isFinite(next[key])||next[key]<0||next[key]>10)||['fee','slippage'].some(key=>!Number.isFinite(next[key])||next[key]<0||next[key]>5))return toast('입력 범위를 확인해 주세요.');


    try { storage.setItem('mpl-settings',JSON.stringify(next));state.searchWeights=importance(next);form.querySelector('#analysisSaveStatus').textContent=account.user?'분석 설정을 적용했습니다. 계정 저장 상태는 상단 안내를 확인하세요.':'분석 설정을 저장했습니다.';toast('분석 설정을 적용했습니다.'); }


    catch(error){form.querySelector('#analysisSaveStatus').textContent=error.message;}


  });


  const resetDraft=values=>{Object.entries(values).forEach(([key,value])=>form.elements[key].value=value);update();form.querySelector('#analysisSaveStatus').textContent='기본값을 불러왔습니다. 분석 설정 저장을 눌러 적용하세요.';};


  form.querySelector('#resetAnalysisSettings').onclick=()=>resetDraft({price:5,volume:2,volatility:1.5,indicator:1.5});


  form.querySelector('#resetCostSettings').onclick=()=>resetDraft({fee:.15,slippage:.1});


}





function analysisSnapshot(type, result) {


  return { type, stock: structuredClone(state.stock), timeframe: state.timeframe, selection: [...state.selection],


    selectionCount: state.selection[1] - state.selection[0] + 1,


    rangeDates: state.candles.length ? [state.candles[state.selection[0]]?.timestamp, state.candles[state.selection[1]]?.timestamp] : [],


    indicators: structuredClone(state.indicators), colors: structuredClone(state.colors), settings: settings(),


    fetchedAt: state.analysisPayload?.fetchedAt || new Date().toISOString(), preview: !!state.analysisPayload?.preview,


    algorithmVersion: '0.1.0', result: structuredClone(result) };


}





async function savePatternJournal() {


  const snapshot = structuredClone(state.patternSnapshot || analysisSnapshot('pattern', { results: state.lastResults.map(({ candles, ...result }) => result) }));
  try{const createdAt=new Date().toISOString();snapshot.replayRecord={id:createRecordId(),type:'pattern',stock:structuredClone(snapshot.stock),timeframe:snapshot.timeframe,createdAt,accountResult:await encodeAccountResult({schema:1,type:'pattern',createdAt,cacheStamp:createRecordId(),state:patternResultState(),run:structuredClone(state.searchRun),results:structuredClone(state.scoredResults),snapshot:structuredClone(state.patternSnapshot),minimum:state.searchMinimum,status:'complete'})};}catch(error){toast(error.message);return;}


  showJournalForm(featureView, snapshot, snapshot.stock, () => toast('패턴 분석 기록을 저장했습니다.'));


}





async function openMyPage(section = '') {


  const titles = { portfolio: '나의 포트폴리오', watchlist: '관심 종목', 'my-pattern-analysis': '나의 패턴 분석' };


  section = Object.hasOwn(titles, section) ? section : '';


  showFeature(titles[section] || '마이페이지', section || 'mypage');


  if (account.error && !account.data) {


    loading('로그인 상태를 다시 확인하고 있습니다.');


    await initializeAccount();


    // A slow request must not replace a screen the user has since opened.


    if (location.hash !== `#${section || 'mypage'}`) return;


  }


  if (account.error && !account.data) {


    featureView.innerHTML = `<article class="card empty-state large"><h2>로그인 상태를 확인하지 못했습니다.</h2><p>${escapeHtml(account.error.message)}</p><button class="primary-button" id="reloadAccount">다시 확인</button></article>`;


    featureView.querySelector('#reloadAccount').onclick = () => openMyPage(section);


    return;


  }


  if (!account.user) {


    featureView.innerHTML = `<article class="card empty-state large mypage-entry">${icon('person')}<h2>내 차트 연구를 한곳에서</h2><p>로그인 후 관심 종목, 저장한 패턴과 분석 기록을 관리하세요.</p><div class="mypage-entry-actions"><a class="primary-button" href="/login.html">로그인</a><a class="secondary-button" href="/login.html?mode=signup">회원가입</a></div><button class="mypage-entry-home" id="guestHome" type="button">분석 홈으로 ${icon('arrow_forward')}</button></article>`;


    featureView.querySelector('#guestHome').onclick = showHome;


    return;


  }


  if (!account.data) {


    featureView.innerHTML = `<article class="card empty-state large"><h2>계정 자료를 불러오지 못했습니다.</h2><p>${escapeHtml(account.error?.message || '연결을 확인해 주세요.')}</p><button class="primary-button" id="reloadAccount">다시 불러오기</button></article>`;


    featureView.querySelector('#reloadAccount').onclick = () => location.reload(); return;


  }


  if (account.withdrawalPending) {


    featureView.innerHTML = `<article class="card empty-state large"><h2>탈퇴 처리가 아직 완료되지 않았습니다.</h2><p>자료가 다시 저장되지 않도록 계정 이용을 중지했습니다. 탈퇴를 다시 시도해 삭제를 완료해 주세요.</p><button class="danger-button" id="myWithdraw">탈퇴 다시 시도</button></article>`;


    featureView.querySelector('#myWithdraw').onclick = showWithdrawalDialog;


    return;


  }


  const { watchlist, presets, journals } = account.data;


  const cards = (items, kind) => items.length ? `<div class="saved-grid">${items.map(item => `<article class="card saved-card"><div class="saved-card-top">${icon(kind === 'preset' ? 'bookmark' : 'description')}<span>${dateTime(item.createdAt)}</span></div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.stock.name)} · ${escapeHtml(item.stock.symbol)}</p><p>${kind === 'preset' ? `${timeframeLabel(item.timeframe)} · ${item.selection?.[1]-item.selection?.[0]+1 || '—'}봉` : `${item.type === 'pattern' ? '패턴 검색' : '백테스트'} · ${escapeHtml(item.memo || '메모 없음')}`}</p><footer><button class="link-button" data-my-open="${escapeHtml(item.id)}" data-kind="${kind}">${kind === 'preset' ? '불러오기' : '기록 보기'} ${icon('arrow_forward')}</button>${kind==='preset'?`<button class="link-button" data-my-backtest="${escapeHtml(item.id)}">과거 검증</button>`:''}<div><button class="icon-button" data-my-edit="${escapeHtml(item.id)}" data-kind="${kind}" aria-label="${escapeHtml(item.name)} 이름${kind === 'journal' ? '·메모' : ''} 수정">${icon('edit')}</button><button class="icon-button" data-my-delete="${escapeHtml(item.id)}" data-kind="${kind}" aria-label="${escapeHtml(item.name)} 삭제">${icon('delete')}</button></div></footer></article>`).join('')}</div>` : `<div class="card empty-state"><strong>${kind === 'preset' ? '저장한 패턴이 없습니다.' : '아직 저장한 분석 기록이 없습니다.'}</strong><span>${kind === 'preset' ? '종목 분석에서 프리셋을 저장해 보세요.' : '패턴 검색이나 백테스트에서 이름·메모와 함께 기록을 저장하세요.'}</span><button class="link-button" data-my-start>종목 분석 시작 ${icon('arrow_forward')}</button></div>`;


  featureView.innerHTML = `<div class="feature-header"><div><span class="section-kicker">MY RESEARCH</span><h2>${escapeHtml(account.user.name || '연구자')}님의 마이페이지</h2><p>관심 종목에서 시작하고, 내 패턴과 분석을 이어가세요.</p></div><button class="secondary-button" id="mySettings">${icon('settings')} 분석 설정</button></div>


    <article class="card my-account"><div class="my-avatar">${icon('person')}</div><div><strong>${escapeHtml(account.user.name)}</strong><span>${escapeHtml(account.user.loginId||account.user.email)}</span></div><button class="secondary-button" id="myLogout">로그아웃</button></article>


    <div class="my-summary">${[['관심 종목', watchlist.length, 'star'], ['저장한 패턴', presets.length, 'bookmark'], ['나의 패턴 분석', journals.length, 'description']].map(([title,count,symbol]) => `<div>${icon(symbol)}<span>${title}</span><strong>${count}</strong></div>`).join('')}</div>


    ${portfolioSummary()}


    <section class="my-section" id="myWatchlistSection" tabindex="-1"><div class="section-heading"><div><span class="section-kicker">WATCHLIST</span><h3>관심 종목</h3></div><button class="primary-button" id="addWatchlist">${icon('add')} 종목 추가</button></div><div id="watchlistEditor"></div>${watchlist.length ? `<div class="watchlist-grid">${watchlist.map((stock,index) => `<article class="card watchlist-card"><button class="watch-stock" data-watch-open="${index}"><span>${escapeHtml(stock.market)}</span><strong>${escapeHtml(stock.name)}</strong><small>${escapeHtml(stock.symbol)} · ${timeframeLabel(account.data.preferences[stock.symbol]?.timeframe || '1d')}</small><span class="link-button">최신 차트 열기 ${icon('arrow_forward')}</span></button><div class="watch-controls"><button class="icon-button" data-watch-move="${index}" data-direction="-1" ${index === 0 ? 'disabled' : ''} aria-label="${escapeHtml(stock.name)} 앞으로 이동">${icon('arrow_back')}</button><button class="icon-button" data-watch-move="${index}" data-direction="1" ${index === watchlist.length-1 ? 'disabled' : ''} aria-label="${escapeHtml(stock.name)} 뒤로 이동">${icon('arrow_forward')}</button><button class="icon-button" data-watch-delete="${index}" aria-label="${escapeHtml(stock.name)} 관심 종목 삭제">${icon('close')}</button></div></article>`).join('')}</div>` : `<article class="card empty-state">${icon('star_outline')}<strong>자주 분석하는 종목을 추가해 보세요.</strong><span>종목을 누르면 최신 차트에 마지막 주기·지표를 적용합니다.</span></article>`}</section>


    <section class="my-section"><div class="section-heading"><div><span class="section-kicker">MY PATTERNS</span><h3>저장한 패턴</h3></div><button class="link-button" id="mySaved">전체 저장 자료 ${icon('arrow_forward')}</button></div>${cards(presets, 'preset')}</section>


    <section class="my-section" id="myPatternAnalysisSection" tabindex="-1"><div class="section-heading"><div><span class="section-kicker">ANALYSIS JOURNAL</span><h3>나의 패턴 분석</h3></div><button class="link-button" id="myRecent">최근 활동 ${icon('history')}</button></div>${cards(journals, 'journal')}</section>


    <article class="card my-import"><div><h3>기존 브라우저 자료 가져오기</h3><p>${account.data.imported ? '이 브라우저의 자료를 이미 가져왔습니다.' : '기존 프리셋·검색 결과·최근 기록·설정을 현재 계정에 복사합니다. 원본은 유지됩니다.'}</p><small>계정 자료는 서비스의 계정별 저장소에 저장됩니다.</small></div><button class="secondary-button" id="importLegacy" ${account.data.imported ? 'disabled' : ''}>${account.data.imported ? '가져오기 완료' : '자료 가져오기'}</button></article>


    <article class="card my-withdrawal"><div><h3>회원 탈퇴</h3><p>회원 정보와 계정에 저장한 자료를 삭제하고 서비스에서 탈퇴합니다.</p></div><button class="danger-outline-button" id="myWithdraw">회원 탈퇴</button></article>`;


  const mutate = async action => { action(); try { await persist(); openMyPage(section); } catch (error) { toast(error.message); } };


  featureView.querySelector('#mySettings').onclick = openSettings;


  featureView.querySelector('#openPortfolio').onclick = () => { showFeature('나의 포트폴리오', 'portfolio'); openPortfolio(featureView, {


    back: openMyPage, analyze: openAnalysis,


    search: async (query, { signal, market } = {}) => {


      if (!query) return [];


      if (!market) throw new Error('먼저 검색할 시장을 선택해 주세요.');




      const response = await fetch(`/api/stocks?q=${encodeURIComponent(query)}&market=${encodeURIComponent(market)}&limit=20`, { signal, cache: 'no-store' });


      const payload = await response.json();


      if (!response.ok) throw new Error(payload.error?.message || '종목 검색 실패');


      return payload.stocks;


    },


  }); };


  featureView.querySelector('#mySaved').onclick = openSaved;


  featureView.querySelector('#myRecent').onclick = openRecent;


  featureView.querySelector('#myLogout').onclick = () => logout().catch(error => toast(error.message));


  featureView.querySelector('#myWithdraw').onclick = showWithdrawalDialog;


  featureView.querySelector('#importLegacy').onclick = async event => {


    event.currentTarget.disabled = true;


    try { await importLegacy(); syncHomeCollections(); openMyPage(); toast('기존 자료를 계정에 복사했습니다.'); }


    catch (error) { event.target.disabled = false; toast(error.message); }


  };


  featureView.querySelector('#addWatchlist').onclick = watchlistEditor;


  featureView.querySelectorAll('[data-watch-open]').forEach(button => button.onclick = () => openAnalysis(watchlist[Number(button.dataset.watchOpen)]));


  featureView.querySelectorAll('[data-watch-delete]').forEach(button => button.onclick = () => mutate(() => watchlist.splice(Number(button.dataset.watchDelete), 1)));


  featureView.querySelectorAll('[data-watch-move]').forEach(button => button.onclick = () => mutate(() => { const index = Number(button.dataset.watchMove), next = index + Number(button.dataset.direction); [watchlist[index],watchlist[next]] = [watchlist[next],watchlist[index]]; }));


  featureView.querySelectorAll('[data-my-start]').forEach(button => button.onclick = () => openAnalysis());


  featureView.querySelectorAll('[data-my-backtest]').forEach(button=>button.onclick=()=>openBacktestPatternPicker(presets.find(item=>item.id===button.dataset.myBacktest)));


  featureView.querySelectorAll('[data-my-open]').forEach(button => button.onclick = () => {


    const item = (button.dataset.kind === 'preset' ? presets : journals).find(item => item.id === button.dataset.myOpen);


    if (button.dataset.kind === 'journal') return openJournal(item);


    state.timeframe = item.timeframe || '1d'; state.chartType = item.chartType==='line'?'line':'candlestick'; state.indicators = { ...state.indicators, ...item.indicators }; state.colors = { ...defaultChartColors, ...item.colors };


    if (item.settings) storage.setItem('mpl-settings', JSON.stringify(item.settings));


    openAnalysis(item.stock, item.selection, true, item.rangeDates);


  });


  featureView.querySelectorAll('[data-my-delete]').forEach(button => button.onclick = () => {


    if (!confirm('이 저장 항목을 삭제할까요?')) return;


    const field = button.dataset.kind === 'preset' ? 'presets' : 'journals';


    mutate(() => { account.data[field] = account.data[field].filter(item => item.id !== button.dataset.myDelete); });


  });


  featureView.querySelectorAll('[data-my-edit]').forEach(button => button.onclick = () => {


    const item = (button.dataset.kind === 'preset' ? presets : journals).find(item => item.id === button.dataset.myEdit);


    editMyItem(item, button.dataset.kind);


  });


  const watchSection=featureView.querySelector('#myWatchlistSection'),journalSection=featureView.querySelector('#myPatternAnalysisSection');
  filterList(watchSection,'.watchlist-card',watchSection.querySelector('.watchlist-grid'),'watch');
  filterList(journalSection,'.saved-card',journalSection.querySelector('.saved-grid'),'journal');
  if (section === 'portfolio') featureView.querySelector('#openPortfolio').click();


  else if (section) {


    const target = featureView.querySelector(section === 'watchlist' ? '#myWatchlistSection' : '#myPatternAnalysisSection');


    target.focus({ preventScroll: true });


    target.scrollIntoView({ behavior: 'instant', block: 'start' });


  }


}





function watchlistEditor() {


  const host = featureView.querySelector('#watchlistEditor');


  host.innerHTML = `<form class="card watchlist-editor"><label>시장<select data-stock-market aria-label="검색할 시장 선택">${marketOptionsHtml()}</select></label><label>종목명 또는 티커<input name="query" type="search" autocomplete="off" placeholder="예: 삼성전자, AAPL" required></label><button class="secondary-button" type="submit">검색</button><button class="icon-button" type="button" aria-label="종목 추가 닫기">${icon('close')}</button><p role="status"></p><div class="stock-options"></div></form>`;
  syncSearchMarketControls(host);


  const form = host.querySelector('form'); form.querySelector('[type="button"]').onclick = () => host.replaceChildren();
  form.querySelector('[data-stock-market]').addEventListener('change',()=>{form.querySelector('.stock-options').replaceChildren();});


  form.onsubmit = async event => {


    event.preventDefault(); const query = form.elements.query.value.trim(); const market = getSearchMarket();


    const message = form.querySelector('[role="status"]');
    if (!market) { message.textContent = '먼저 검색할 시장을 선택해 주세요.'; return; }
    message.textContent = '종목 검색 중…';


    try {


      let stocks;


      { const response = await fetch(`/api/stocks?q=${encodeURIComponent(query)}&market=${encodeURIComponent(market)}&limit=20`); const payload = await response.json(); if (!response.ok) throw new Error(payload.error?.message || '검색에 실패했습니다.'); stocks = payload.stocks; stocks.unavailable=payload.unavailable||[]; }


      if(!form.isConnected||market!==getSearchMarket()||query!==form.elements.query.value.trim())return;
      message.textContent = (stocks.length ? `${stocks.length}개 종목` : '검색 결과가 없습니다.')+(stocks.unavailable?.length?' 일부 시장을 조회하지 못했습니다. 시장별 검색으로 다시 확인해 주세요.':'');


      const options = form.querySelector('.stock-options'); options.replaceChildren();


      for (const stock of stocks) {


        const button = document.createElement('button'); button.type = 'button'; button.className = 'stock-option';


        button.textContent = `${stock.name} · ${stock.symbol} · ${stock.market}`;


        button.disabled = account.data.watchlist.some(item => item.symbol === stock.symbol);


        button.onclick = async () => {


          button.disabled = true;


          if (!account.data.watchlist.some(item => item.symbol === stock.symbol)) account.data.watchlist.push({ id: createRecordId(), symbol: stock.symbol, name: stock.name, market: stock.market });


          try { await persist(); openMyPage(); } catch (error) { message.textContent = error.message; button.disabled = false; }


        };


        options.append(button);


      }


    } catch (error) { message.textContent = error.message; }


  };


  form.elements.query.focus();


}





function editMyItem(item, kind) {


  const host = document.createElement('form'); host.className = 'card journal-form';


  host.innerHTML = `<h3>${kind === 'preset' ? '패턴 이름 수정' : '분석 이름·메모 수정'}</h3><label>이름<input name="name" required maxlength="100" value="${escapeHtml(item.name)}"></label>${kind === 'journal' ? `<label>메모<textarea name="memo" rows="3" maxlength="4000">${escapeHtml(item.memo)}</textarea></label>` : ''}<p role="status"></p><div class="mypage-actions"><button class="primary-button" type="submit">수정 저장</button><button class="secondary-button" type="button">닫기</button></div>`;


  host.querySelector('[type="button"]').onclick = () => host.remove();


  host.onsubmit = async event => { event.preventDefault(); const name = host.elements.name.value.trim(); if (!name) return; item.name = name; if (kind === 'journal') item.memo = host.elements.memo.value; try { await persist(); openMyPage(); } catch (error) { host.querySelector('[role="status"]').textContent = error.message; } };


  featureView.prepend(host); host.elements.name.focus();


}





function openJournal(item) {


  showFeature('저장한 분석 기록', 'mypage');


  const snapshot = item.snapshot, result = snapshot.result;
  if(snapshot.replayRecord)return openRecentResult({...snapshot.replayRecord,id:'saved-'+item.id}).then(()=>{
    const banner=featureView.querySelector('[data-cached-result]');if(!banner)return;
    const title=document.createElement('h3');title.textContent=item.name;const memo=document.createElement('p');memo.textContent=item.memo||'';banner.firstElementChild.prepend(title);banner.firstElementChild.append(memo);
  });


  const rows = item.type === 'pattern' ? result.results : result.cases;


  featureView.innerHTML = `<button class="back-button" id="backMyPage">${icon('arrow_back')} 마이페이지</button><div class="feature-header"><div><span class="section-kicker">SAVED ANALYSIS</span><h2>${escapeHtml(item.name)}</h2><p>${escapeHtml(item.stock.name)} · ${timeframeLabel(snapshot.timeframe)} · ${snapshot.selectionCount}봉 · ${snapshot.preview ? '데모 데이터' : '시장 데이터'}</p></div><button class="primary-button" id="reanalyze">${icon('refresh')} 최신 데이터로 재분석</button></div><article class="card journal-metadata"><h3>저장 당시 분석 조건</h3><p>데이터 조회 기준: ${escapeHtml(snapshot.fetchedAt)} · 알고리즘 ${escapeHtml(snapshot.algorithmVersion)}</p><p>선택 구간: ${snapshot.rangeDates.map(value => value ? date(value) : '—').join(' – ')}</p><p>가중치: 가격 ${fmt(ratios(importance(snapshot.settings)).price*100,1)}% · 거래량 ${fmt(ratios(importance(snapshot.settings)).volume*100,1)}% · 변동성 ${fmt(ratios(importance(snapshot.settings)).volatility*100,1)}% · 지표 ${fmt(ratios(importance(snapshot.settings)).indicator*100,1)}%</p><p>수수료 ${snapshot.settings.fee}% · 슬리피지 ${snapshot.settings.slippage}%</p><p class="journal-memo">${escapeHtml(item.memo || '메모 없음')}</p><small>저장 당시 결과입니다. 재분석해도 이 기록은 유지됩니다.</small></article><article class="card"><h3>${item.type === 'pattern' ? '패턴 검색 결과' : '백테스트 결과'}</h3>${item.type === 'backtest' ? `<p>${escapeHtml(result.themeName||'기존 기록 · 단일 종목')} · ${result.mode==='forward'?'고정 조건 이후 검증':'과거 사례 탐색'}</p><p>비용 차감 후 평균 ${pct(result.avg)} · 양의 수익 사례 ${result.wins}/${rows.length} · 미래 확률과 구분</p><p>저장 결과는 거래별 관측값입니다. 사례 수익률을 이어 곱한 누적 자산 그래프는 표시하지 않습니다.</p>` : ''}<div class="result-table-wrap"><table><thead><tr>${(item.type === 'pattern' ? ['종목', '종합', '가격', '거래량', '변동성', '지표'] : ['종목·비교 구간', '닮은 정도', '5봉 수익률', '20봉 수익률']).map(label => `<th>${label}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${(item.type === 'pattern' ? [`${escapeHtml(row.name)} (${escapeHtml(row.symbol)})`,fmt(row.total,1),fmt(row.price,1),fmt(row.volume,1),fmt(row.volatility,1),fmt(row.indicator,1)] : [`${escapeHtml(row.name||item.stock.name)} (${escapeHtml(row.symbol||item.stock.symbol)}) · ${row.startDate?date(row.startDate)+' ~ ':''}${date(row.date)}`,fmt(row.similarity,1),pct(row.r5),pct(row.r20)]).map(value => `<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div></article>`;


  featureView.querySelector('#backMyPage').onclick = openMyPage;


  featureView.querySelector('#reanalyze').onclick = async () => {


    state.timeframe = snapshot.timeframe; state.indicators = { ...snapshot.indicators }; state.colors = { ...snapshot.colors };


    storage.setItem('mpl-settings', JSON.stringify(snapshot.settings));


    const savedCount = snapshot.selectionCount;


    await openAnalysis(item.stock, null, false);


    if (!featureView.querySelector('#technicalChart')) return;


    state.selection = [Math.max(0,state.candles.length-savedCount),state.candles.length-1];


    if (item.type === 'pattern') { openPatternSearch(); await runPatternSearch(); } else openBacktest(false,result.targets?{targets:result.targets,themeId:result.themeId,themeIds:result.themeIds,themeName:result.themeName,threshold:result.threshold,mode:result.mode}:null);


  };


}





function renderError(error,retry){featureView.innerHTML=`<div class="card error-state">${icon('cloud_off')}<h2>데이터를 불러오지 못했습니다.</h2><p>${escapeHtml(error.message)}</p><button class="primary-button" id="retryLoad">${icon('refresh')} 다시 시도</button></div>`;featureView.querySelector('#retryLoad').addEventListener('click',retry);}





async function prepareThen(action, title, view) {


  if (state.rawCandles.length) return action();


  if (!state.stock || state.stock.symbol.startsWith('default:')) return openStockSelection(title, view, () => prepareThen(action, title, view));


  showFeature(title, view);


  const revision = viewRevision;


  loading(`${title} 데이터 준비 중`);


  try {


    const payload = await fetchChart(state.stock.symbol);


    if (revision !== viewRevision) return;


    state.rawCandles = payload.candles;


    state.analysisPayload = payload;


    state.candles = candlesForTimeframe();


    state.selection = [Math.max(0,state.candles.length-defaultSelectionCount()),state.candles.length-1];


    action();


  } catch (error) {


    if (revision !== viewRevision) return;


    renderError(error, () => prepareThen(action, title, view));


  }


}





function openFinancial(stock=null) {


  if(stock?.symbol.startsWith('default:'))stock=null;


  if(stock)state.stock=stock;


  showFeature('재무 상태','financial');


  featureView.financialCleanup=mountFinancial(featureView,{stock,onSelect:next=>{if(state.stock?.symbol!==next.symbol){state.rawCandles=[];state.candles=[];state.analysisPayload=null;}state.stock=next;if(location.hash==='#financial')history.replaceState({view:'financial',stock:{name:next.name,symbol:next.symbol,market:next.market}},'',location.href);},onTechnical:next=>openAnalysis(next)});


}





function openTrade(){showFeature('대한민국 수출입','trade');featureView.tradeCleanup=mountTrade(featureView,{onAnalysis:stock=>openAnalysis(stock),onFinancial:stock=>openFinancial(stock)});}

function navigate(view){
  const analysisResult=/^analysis\/results\/([a-zA-Z0-9_-]{1,150})$/.exec(view);if(analysisResult){const entry=recentHistory().find(r=>r.id===analysisResult[1]&&r.type==='analysis');return entry?openRecentResult(entry):openRecent();}
  const focusRoute=parseFocusRoute(view);
  if(focusRoute){
    if(reuseFocusRoute(featureView,focusRoute))return;
    if(focusRoute.id){const journal=focusRoute.id.startsWith('saved-')?account.data?.journals.find(r=>r.id===focusRoute.id.slice(6)&&r.type===focusRoute.kind):null;const entry=journal?.snapshot.replayRecord?{...journal.snapshot.replayRecord,id:focusRoute.id}:recentHistory().find(r=>r.id===focusRoute.id&&r.type===focusRoute.kind)||JSON.parse(storage.getItem('mpl-analyses')||'[]').find(r=>r.id===focusRoute.id);if(entry)return openRecentResult(entry);toast('저장한 실행 결과를 최근 분석에서 선택해 주세요.');return openRecent();}
    if(focusRoute.kind==='pattern'){if(patternJob&&(focusRoute.phase==='results'||patternJob.status==='running'))return openPatternJob(focusRoute.phase);if(state.candles.length)return openPatternSearch(focusRoute.phase);return prepareThen(()=>openPatternSearch(focusRoute.phase),'패턴 검색','pattern');}
    if(backtestSession){showBacktestSession();featureView.focusPages?.show(focusRoute.phase);return;}
    return prepareThen(openBacktest,'백테스트','backtest');
  }



  const aliases = { 'stock-analysis': 'analysis', 'pattern-search': 'pattern', 'saved-analysis': 'saved', 'recent-analysis': 'recent' };


  const target = aliases[view] || view;


  if(target==='home')showHome();


  else if(target==='analysis')openAnalysis();


  else if(target==='financial')openFinancial();
  else if(target==='trade')openTrade();


  else if(target==='pattern'){if(patternJob?.status==='running')openPatternJob('search');else if(state.candles.length)openPatternSearch('search');else prepareThen(openPatternSearch,'패턴 검색','pattern');}


  else if(target==='backtest')backtestSession?showBacktestSession():prepareThen(openBacktest,'백테스트','backtest');


  else if(target==='saved')openSaved();


  else if(target==='recent')openRecent();


  else if(target==='settings')openSettings();


  else if(target==='mypage')openMyPage();


  else if(['portfolio', 'watchlist', 'my-pattern-analysis'].includes(target))openMyPage(target);


  else if(target==='data-quality')openDataQuality();


}





document.querySelectorAll('[data-view]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();navigate(link.dataset.view);}));


window.addEventListener('open-stock-analysis',event=>{openAnalysis(event.detail);});
window.addEventListener('begin-stock-analysis',event=>openStockSelection('종목 분석','analysis',openAnalysis,event.detail||{}));


window.addEventListener('workspace-go',e=>{if(['recent','data-quality'].includes(e.detail))navigate(e.detail)});
window.addEventListener('popstate',restorePage);


document.querySelector('#openSavedLibrary')?.addEventListener('click',()=>openSaved());


document.querySelector('#openRecentHistory')?.addEventListener('click',()=>openRecent());


document.querySelectorAll('[data-app-action="data-quality"]').forEach(button => button.addEventListener('click', openDataQuality));


syncHomeCollections();


queueMicrotask(()=>{const requested=location.hash.slice(1);restorePage();restorePatternSearch(requested);window.mplAnalysisReady=true;window.dispatchEvent(new Event('analysis-ready'));});


if (new URLSearchParams(location.search).get('withdrawn') === '1') {


  toast('회원 탈퇴와 계정 자료 삭제가 완료되었습니다.');


  const url = new URL(location.href); url.searchParams.delete('withdrawn'); history.replaceState(null, '', url);


}


loadTradingHalts();


