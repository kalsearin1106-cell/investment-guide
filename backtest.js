import { marketOptionsHtml, syncSearchMarketControls } from './market-search.js';
import { themePresets, themeFor, evaluatePatterns, completedCandles, caseReturn, summarizeCases, benchmarkFor, compareMarket, themeStocks } from './backtest-model.js';
import { ratios, weightKeys, weightLabels } from './pattern-model.js';
import { easyCard, easyBacktest } from './easy-explain.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=v=>Number.isFinite(v)?`${v>=0?'+':''}${v.toFixed(2)}%`:'—';
const day=v=>v?String(v).slice(0,10).replaceAll('-','.'): '—';
const path=(v,x,y)=>v.map((a,i)=>`${i?'L':'M'}${x(i)},${y(a)}`).join(' ');
const klass=v=>v>=0?'up':'down';
const forwardLocks=new Map();

export function mountBacktest(host, options) {
  const {reference,fetchChart,aggregate,mountComparison,onSave,onRecent,searchRun,searchResults=[],fee,slippage}=options;
  const base=reference.context.slice(-reference.count),baseStart=base[0].timestamp,baseEnd=base.at(-1).timestamp;
  const inferred=themeFor(reference.stock),preset=themePresets.find(t=>t.id===searchRun?.themeId)||inferred;
  let themeId=searchRun?.themeId||preset?.id||'custom',themeName=searchRun?.themeName||preset?.name||'직접 구성';
  let targets=structuredClone(searchRun?.targets||preset?.stocks||[reference.stock,...searchResults.map(({symbol,name,market})=>({symbol,name,market}))]);
  let themeIds=Array.isArray(searchRun?.themeIds)?searchRun.themeIds.filter(id=>themePresets.some(t=>t.id===id)):themePresets.some(t=>t.id===themeId)?[themeId]:[];
  let pickerRegion=themePresets.find(t=>t.id===themeIds[0])?.region||(/^\d{6}$/.test(reference.stock.symbol)?'kr':'us'),pickerCategory=themePresets.find(t=>t.id===themeIds[0])?.category||'theme';
  let marketScope=searchRun?.themeId==='market'&&['domestic','overseas'].includes(searchRun?.marketScope)&&themeIds.length===0?searchRun.marketScope:null,universeInfo=null;
  if(marketScope){themeId='market';themeName=marketScope==='domestic'?'국내 시장 전체':'미국 시장 전체';pickerRegion=marketScope==='domestic'?'kr':'us';pickerCategory='market';}
  let searchTopCount=searchRun?.searchTopCount||null;
  const lockKey=JSON.stringify([reference.stock.symbol,reference.timeframe,baseStart,baseEnd]);
  let result=null,selected=0,compared=null,horizon=20,filter='all',visibleLimit=8,locked=forwardLocks.get(lockKey)||null,busy=false,net=true,stage='validation';
  const benchmarkCache=new Map();
  const initialTargets=structuredClone(targets),cache=new Map(searchResults.map(r=>[r.symbol,{...r,candles:r.candles}]));
  cache.set(reference.stock.symbol,{...reference.stock,candles:reference.allCandles,historyLoaded:true,preview:reference.preview,fetchedAt:reference.fetchedAt});
  const q=s=>host.querySelector(s),qa=s=>[...host.querySelectorAll(s)];
  let loading={phase:0,done:0,total:null,failed:0,cases:null};
  function paintLoading(message){
    const panel=q('#btLoading'),known=loading.total!==null;
    panel.hidden=false;
    panel.querySelector('h3').textContent=['과거 자료를 확인하고 있어요','닮은 패턴과 이후 움직임을 분석하고 있어요','같은 기간 시장과 비교하고 있어요'][loading.phase];
    panel.querySelector('.btv-loading-message').textContent=message;
    panel.querySelector('.pattern-live-count').innerHTML=`<strong>${known?loading.done:'—'} <small>/ ${known?loading.total+' 종목':'검색 대상 확인 중'}</small></strong><span>${known?(loading.total?loading.done/loading.total*100:0).toFixed(0)+'%':'준비 중'}</span>`;
    const track=panel.querySelector('[role=progressbar]');track.hidden=!known;
    track.setAttribute('aria-valuemax',loading.total||1);track.setAttribute('aria-valuenow',loading.done);track.firstElementChild.style.width=(loading.total?loading.done/loading.total*100:0)+'%';
    panel.querySelector('.pattern-live-stats').innerHTML=`<div><small>자료 확인 완료</small><strong>${Math.max(0,loading.done-loading.failed)}<small> 종목</small></strong></div><div><small>조회 실패·미조회</small><strong>${loading.failed}<small> 종목</small></strong></div><div><small>발견한 사례</small><strong>${loading.cases??'—'}<small> 건</small></strong></div>`;
    panel.querySelectorAll('[data-bt-phase]').forEach((el,i)=>{el.classList.toggle('active',i===loading.phase);el.classList.toggle('done',i<loading.phase);el.setAttribute('aria-current',i===loading.phase?'step':'false');});
  }
  const progress=(message,status='running')=>{q('#btProgress').textContent=message;if(status==='running'&&busy)paintLoading(message);else if(status!=='running')q('#btLoading').hidden=true;options.onStatus?.({status,message});};
  host.classList.add('btv');
  host.innerHTML=`<div class="feature-header"><div><span class="section-kicker">THEME PATTERN RESEARCH</span><h2>선택한 패턴 · 검색 대상에서 과거 검증</h2><p>어떤 구간을 비교했는지, 그 뒤 주가가 어떻게 움직였는지 확인합니다.</p></div><button class="secondary-button" id="backToPattern">패턴 검색으로</button></div>
  <section class="card btv-reference"><div><h3>내가 선택한 기준 패턴</h3><strong>${esc(reference.stock.name)} · ${reference.example?'모양 예시':esc(reference.stock.symbol)}</strong><p>${day(baseStart)} ~ ${day(baseEnd)} · ${esc(reference.timeframeLabel)} ${reference.count}봉</p><p>${reference.fromSearch?'검색 당시의 구간과 비교 중요도를 그대로 이어받았습니다.':'현재 차트에서 선택한 구간과 비교 중요도로 시작합니다.'}</p><small>${weightKeys.map(k=>`${weightLabels[k]} ${(ratios(reference.weights)[k]*100).toFixed(1)}%`).join(' / ')}</small><p class="btv-data">${reference.example?'합성 모양 예시 · 실제 종목의 과거 구간 아님':reference.preview?'데모 시세 · 실제 성과 아님':'조회한 시세'} · 조회 기준 ${esc(reference.fetchedAt||'미확인')}</p></div><div id="btReference"></div></section>
  <section class="card btv-settings"><h3>비교할 검색 대상과 검증 방식</h3><div class="btv-theme-picker"><label>지역<select id="btRegion"><option value="kr">국내</option><option value="us">미국 상장</option></select></label><label>분류<select id="btCategory"><option value="theme">테마</option><option value="sector">업종</option><option value="market">시장 전체</option></select></label><label>검색 대상 선택<select id="btTheme"></select></label></div><div id="btSelectedThemes" class="btv-selected-themes" aria-label="선택한 검색 대상"></div><p id="btThemeNotice" class="btv-muted" role="status"></p><details class="btv-composition"><summary>구성 종목과 출처 보기</summary><div id="btThemeSource" class="btv-muted"></div><div id="btMembers" class="btv-member-list"></div><p id="btCompositionHelp" class="btv-muted">공개 ETF 구성 자료 중 조회 대상 주식만 사용합니다. 목록 기준일은 시세 기준일과 다르며, 현재 구성 종목으로 과거를 조회합니다. 테마 전체나 과거 편입 목록을 보장하지 않습니다.</p></details>
  <details id="btCustomSettings" class="btv-custom-settings"><summary>직접 구성 · 종목 추가</summary><form id="btAddForm" class="btv-add"><label>검색 범위<select data-stock-market aria-label="검색 범위">${marketOptionsHtml({includeGlobal:false})}</select></label><label>대상 종목 추가<input id="btStockQuery" placeholder="종목명 또는 코드·티커" required maxlength="50"></label><button class="secondary-button">종목 검색</button><button type="button" class="secondary-button" id="btClearCustom">직접 구성 초기화</button><span id="btAddStatus" role="status"></span><div id="btStockOptions"></div></form></details>
  <div class="btv-inputs btv-validation-inputs"><label>확인 방식<select id="btMode"><option value="explore">과거 유사 사례 탐색</option><option value="forward">고정 조건 · 이후 기간 검증</option></select></label><label>최소 닮은 정도 (0~100)<input type="number" id="btThreshold" min="0" max="100" step="1" value="${searchRun?.threshold??searchRun?.minimum??70}"></label></div><div id="btModeHelp" class="btv-help"></div>
  <div class="btv-cost">왕복 비용: 수수료 ${fee}% × 2 + 슬리피지 ${slippage}% × 2 = ${(2*(fee+slippage)).toFixed(2)}% <span>비용은 분석 설정에서 변경합니다. 세금·배당·환전 비용은 포함하지 않습니다.</span></div>
  <div class="results-actions"><button class="primary-button" id="runBacktest">백테스트 실행</button><button type="button" class="secondary-button" id="cancelBacktest" hidden>조회 중지</button><span id="btProgress" role="status">실행 전 · 최대 1,000개 일봉을 동일 주기로 집계합니다.</span></div></section><section id="btLoading" class="card pattern-search-status btv-loading" hidden aria-label="백테스트 검색 진행"><div class="pattern-live-heading"><h3></h3><span>검색 중</span></div><ol class="btv-loading-steps"><li data-bt-phase="0">1 · 자료 조회</li><li data-bt-phase="1">2 · 패턴 분석</li><li data-bt-phase="2">3 · 시장 비교</li></ol><div class="pattern-live-count"></div><div class="pattern-live-track" role="progressbar" aria-label="과거 자료 조회 진행률" aria-valuemin="0"><span></span></div><p class="btv-loading-message" role="status" aria-live="polite"></p><div class="pattern-live-stats"></div><div class="pattern-live-footer"><p>앱 내 다른 화면에서도 검색이 계속돼요. 완료되면 상단 알림으로 알려드려요.</p><button type="button" id="btLoadingStop" class="secondary-button">검색 중단</button></div></section><div id="btOutput"></div>`;
  q('.btv-theme-picker').insertAdjacentHTML('afterend',`<div id="btUniverseControls" class="pattern-universe-controls" hidden><label>시장 검색 범위<select id="btUniverseMode"><option value="all">전체 종목</option><option value="cap">시가총액 상위 종목</option></select></label><div id="btCapControls"><label for="btTopCount">검색할 상위 종목 수</label><input id="btTopCount" type="number" min="1" max="5000" step="1" value="${searchTopCount||100}"><span>개</span><div class="pattern-cap-presets">${[50,100,300,500].map(n=>`<button type="button" class="secondary-button" data-bt-cap="${n}">${n}개</button>`).join('')}</div><small>시가총액을 확인할 수 있는 지원 활성 보통주에서 선택합니다.</small></div></div>`);
  q('#btUniverseMode').value=searchTopCount?'cap':'all';
  function capChange(){searchTopCount=q('#btUniverseMode').value==='cap'?Number(q('#btTopCount').value):null;universeInfo=null;if(marketScope)themeName=(marketScope==='domestic'?'국내 시장':'미국 시장')+(searchTopCount?' · 시총 상위 '+searchTopCount+'개':' 전체');targetControls();markStale();}
  q('#btUniverseMode').onchange=capChange;q('#btTopCount').oninput=capChange;
  qa('[data-bt-cap]').forEach(b=>b.onclick=()=>{q('#btTopCount').value=b.dataset.btCap;capChange();});
  q('#backToPattern').onclick=options.onBack;
  const importButton=document.createElement('button');importButton.id='btImportPattern';importButton.className='secondary-button';importButton.textContent='패턴 가져오기';
  q('.btv-reference > div').append(importButton);
  importButton.onclick=()=>busy?progress('진행 중인 조회를 먼저 완료하거나 중지해 주세요.'):options.onImport?.();
  q('#btRegion').value=pickerRegion;q('#btCategory').value=pickerCategory;q('#btMode').value=searchRun?.mode||'explore';
  const modeHelp=()=>{const forward=q('#btMode').value==='forward';q('#btModeHelp').textContent=forward?
    '기준 패턴 종료 이후를 시간순으로 확인합니다. 닮은 구간 다음 봉 시가에 진입하고 20번째 봉 종가에 청산합니다. 이후 기간을 앞 70% 검증·뒤 30% 최종 테스트로 나눠 동일한 조건을 적용합니다. 종목별 동시 보유는 1건입니다.':
    '선택한 패턴보다 앞선 과거에서 닮은 구간을 찾고, 그 종료 종가 대비 5봉·20봉 움직임을 확인합니다. 실제 매수·매도 전략 성과와 구분합니다.';
    q('#runBacktest').textContent=forward?'조건을 고정하고 이후 기간 검증':'이 조건으로 과거 확인';};
  function pickerOptions(){
    const filtered=themePresets.filter(t=>t.region===pickerRegion&&t.category===pickerCategory);
    q('#btTheme').innerHTML=(pickerCategory==='market'?`<option value="market">${pickerRegion==='kr'?'국내 시장 전체 (KOSPI·KOSDAQ)':'미국 시장 전체 (NYSE·NASDAQ·AMEX)'}</option>`:'')+'<option value="">목록에서 선택해 추가</option>'+filtered.map(t=>`<option value="${t.id}">${esc(t.name.replace(/ · (국내|미국)$/,''))}</option>`).join('')+'<option value="custom">직접 구성 / 검색 대상</option>';
  }
  function targetControls(){
    q('#btUniverseControls').hidden=!marketScope;q('#btCapControls').hidden=!searchTopCount&&q('#btUniverseMode').value==='all';
    targets=[...new Map(targets.map(stock=>[stock.symbol,stock])).values()];
    q('#btSelectedThemes').innerHTML=themeIds.length?themeIds.map(id=>{const t=themePresets.find(t=>t.id===id);return `<span><b>${esc(t.name)}</b><button type="button" data-bt-remove-theme="${id}" aria-label="${esc(t.name)} 제외">×</button></span>`}).join(''):`<span><b>${esc(themeName)}</b></span>`;
    qa('[data-bt-remove-theme]').forEach(b=>b.onclick=()=>{themeIds=themeIds.filter(id=>id!==b.dataset.btRemoveTheme);applyThemeSelection();markStale();});
    q('#btThemeNotice').textContent=marketScope?`선택한 시장${searchTopCount?"의 시가총액 상위 "+searchTopCount+"개":" 전체"} 목록을 실행 시 조회합니다. 100종목 제한 없이 순서대로 확인하며, 조회 중지할 수 있습니다.${universeInfo?.preview?' · 데모 후보 목록':universeInfo?' · 전체 목록 확인':''}`:themeIds.length?`선택한 목록의 구성 종목을 자동으로 사용합니다. 중복 종목은 한 번만 조회합니다. · 최대 100종목`:'직접 구성한 종목을 사용합니다. 아래 펼치기에서 종목을 추가하거나 초기화할 수 있습니다.';
    q('#btThemeSource').innerHTML=marketScope?`<p>${esc(themeName)} · ${targets.length}종목<br>출처: ${universeInfo?.preview?'데모 후보 목록':'현재 상장 종목 목록'}${universeInfo?.fetchedAt?' · 조회 기준 '+esc(universeInfo.fetchedAt)+(universeInfo.capSelection?' · '+esc(universeInfo.capSelection.source)+' · 공급자 기준일 미제공 · 시총 미확인 '+universeInfo.capSelection.missingCount+'개':''):' · 실행 시 갱신'}</p>`:themeIds.length?themeIds.map(id=>{const t=themePresets.find(t=>t.id===id);return `<p><b>${esc(t.name)}</b> · ${t.stocks.length}종목<br>출처: <a href="${esc(t.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t.sourceName)}</a> · 구성 기준 ${esc(t.sourceDate)}<br>${esc(t.filterNote||'현금·ETF·파생상품 제외')}</p>`}).join(''):'<p>직접 구성 / 검색 대상 · 공개 테마 구성 기준과 구분합니다.</p>';
    q('#btMembers').innerHTML=targets.map(stock=>`<span>${esc(stock.name)} <small>${esc(stock.symbol)} · ${esc(stock.market)}</small>${themeIds.length||marketScope?'':`<button type="button" data-bt-remove-stock="${esc(stock.symbol)}" aria-label="${esc(stock.name)} 제외">×</button>`}</span>`).join('')||'<p>추가한 종목이 없습니다.</p>';
    qa('[data-bt-remove-stock]').forEach(b=>b.onclick=()=>{targets=targets.filter(t=>t.symbol!==b.dataset.btRemoveStock);targetControls();markStale();});
    q('#btCustomSettings').hidden=themeIds.length>0||!!marketScope;
    q('#btCompositionHelp').textContent=marketScope?'현재 상장된 종목으로 과거를 조회합니다. 과거 상장 종목이나 상장폐지 종목까지 포함한 목록은 아닙니다.':'공개 ETF 구성 자료 중 조회 대상 주식만 사용합니다. 목록 기준일은 시세 기준일과 다르며, 현재 구성 종목으로 과거를 조회합니다. 테마 전체나 과거 편입 목록을 보장하지 않습니다.';
  }
  function applyThemeSelection(){
    marketScope=null;universeInfo=null;
    const groups=themeIds.map(id=>themePresets.find(t=>t.id===id));
    themeId=groups.length===1?groups[0].id:groups.length?'combined':'custom';
    themeName=groups.length?groups.map(t=>t.name).join(' + '):'직접 구성';targets=themeStocks(themeIds);targetControls();
  }
  function markStale(){if(result){q('#btProgress').textContent='조건 변경 · 아래는 이전 실행 결과입니다. 새 조건으로 다시 실행하세요.';q('#btOutput').classList.add('btv-stale');} }
  function selectMarket(){marketScope=pickerRegion==='kr'?'domestic':'overseas';themeIds=[];themeId='market';themeName=(marketScope==='domestic'?'국내 시장':'미국 시장')+(searchTopCount?' · 시총 상위 '+searchTopCount+'개':' 전체');targets=[];universeInfo=null;targetControls();markStale();}
  q('#btRegion').onchange=()=>{pickerRegion=q('#btRegion').value;pickerOptions();if(pickerCategory==='market')selectMarket();};
  q('#btCategory').onchange=()=>{pickerCategory=q('#btCategory').value;pickerOptions();if(pickerCategory==='market')selectMarket();};
  q('#btTheme').onchange=()=>{
    const id=q('#btTheme').value;if(!id)return;
    if(id==='market'){selectMarket();return;}
    if(id==='custom'){marketScope=null;universeInfo=null;themeIds=[];themeId='custom';themeName='직접 구성';targets=structuredClone(initialTargets);targetControls();}
    else if(!themeIds.includes(id)){
      const next=[...themeIds,id];if(themeStocks(next).length>100){q('#btThemeNotice').textContent='중복 제거 후 100종목을 초과합니다. 선택한 테마를 하나 제외한 뒤 추가해 주세요.';q('#btTheme').value='';return;}
      themeIds=next;applyThemeSelection();
    }
    q('#btTheme').value='';markStale();
  };
  q('#btMode').onchange=()=>{modeHelp();markStale()};q('#btThreshold').oninput=markStale;
  syncSearchMarketControls(host);
  q('#btAddForm [data-stock-market]').addEventListener('change',()=>q('#btStockOptions').replaceChildren());
  q('#btAddForm').onsubmit=async e=>{e.preventDefault();const message=q('#btAddStatus'),query=q('#btStockQuery').value.trim();if(!query||busy)return;const market=q('#btAddForm [data-stock-market]').value;message.textContent='종목 검색 중…';try{const stocks=await options.searchStocks(query,market);if(!host.isConnected||q('#btAddForm [data-stock-market]').value!==market||q('#btStockQuery').value.trim()!==query)return;message.textContent=stocks.length?`${stocks.length}개 종목`:'검색 결과가 없습니다.';q('#btStockOptions').innerHTML=stocks.map((s,i)=>`<button type="button" class="secondary-button" data-bt-add="${i}">${esc(s.name)} · ${esc(s.symbol)} · ${esc(s.market)}</button>`).join('');qa('[data-bt-add]').forEach(b=>b.onclick=()=>{const stock=stocks[Number(b.dataset.btAdd)];if(!targets.some(s=>s.symbol===stock.symbol))targets.push(stock);themeIds=[];themeId='custom';themeName='직접 구성';targetControls();q('#btStockOptions').replaceChildren();message.textContent=`${stock.name} 추가됨`;markStale();});}catch(e){message.textContent=e.message;}};
  q('#btClearCustom').onclick=()=>{targets=[];themeIds=[];themeId='custom';themeName='직접 구성';targetControls();markStale();};
  q('#cancelBacktest').onclick=()=>{
    if(!busy)return;
    options.claimRun();busy=false;
    qa('.btv-settings input,.btv-settings select,.btv-settings button,#runBacktest').forEach(e=>e.disabled=false);
    q('#cancelBacktest').hidden=true;
    progress('조회를 중지했습니다. 이전 실행 결과는 유지합니다.','cancelled');
  };
  q('#btLoadingStop').onclick=()=>q('#cancelBacktest').click();
  pickerOptions();targetControls();modeHelp();
  mountComparison(q('#btReference'),[{name:reference.stock.name,context:reference.context,currency:reference.stock.currency||(/^\d+$/.test(reference.stock.symbol)?'KRW':'USD')}],reference.count);

  q('#runBacktest').onclick=async()=>{
    if(busy)return;
    const threshold=Number(q('#btThreshold').value);if(!q('#btThreshold').checkValidity()||q('#btThreshold').value===''){q('#btThreshold').reportValidity();return;}
    let chosen=structuredClone(targets);
    if(!marketScope&&!chosen.length){q('#btProgress').textContent='대상 종목을 하나 이상 선택하세요.';return;}
    if(!marketScope&&chosen.length>100){q('#btProgress').textContent='한 번에 최대 100종목까지 확인할 수 있습니다.';return;}
    if(marketScope&&q('#btUniverseMode').value==='cap'&&(!Number.isInteger(searchTopCount)||searchTopCount<1||searchTopCount>5000)){progress('시가총액 상위 종목 수는 1~5000 범위의 정수로 입력하세요.','idle');return;}
    const mode=q('#btMode').value;let signature;
    busy=true;qa('.btv-settings input,.btv-settings select,.btv-settings button,#runBacktest').forEach(e=>e.disabled=true);
    q('#cancelBacktest').disabled=false;q('#cancelBacktest').hidden=false;
    const token=options.claimRun();let consecutiveLimits=0;
    loading={phase:0,done:0,total:marketScope?null:chosen.length,failed:0,cases:null};progress('검색을 준비하고 있어요');
    try {
      if(marketScope){
        progress(`${themeName} · 종목 목록 조회 중`);
        const universe=await options.fetchUniverse(marketScope,searchTopCount);
        if(!options.isRunCurrent(token))return;
        if(!universe.preview&&!universe.complete)throw new Error('시장 전체 종목 목록을 확인하지 못했습니다. 연결 상태를 확인한 뒤 다시 실행하세요.');
        universeInfo=universe;targets=structuredClone(universe.stocks);chosen=structuredClone(targets);targetControls();
        if(!chosen.length)throw new Error('선택한 시장의 검색 대상 종목이 없습니다.');
      }
      signature=JSON.stringify({reference,threshold,fee,slippage,targets:chosen.map(s=>s.symbol)});
      if(mode==='forward' && locked && locked!==signature)throw new Error('이미 최종 테스트를 확인한 조건입니다. 조건을 바꿔 같은 기간을 재검증할 수 없습니다. 패턴 검색에서 새 기준 구간을 선택하세요.');
      const t=themePresets.find(t=>t.id===themeId);
      const config={mode,threshold,searchTopCount:marketScope?searchTopCount:null,capSelection:universeInfo?.capSelection||null,themeId,themeIds:[...themeIds],themeName,marketScope,universeComplete:universeInfo?.complete,universePreview:universeInfo?.preview,universeSources:themeIds.map(id=>{const t=themePresets.find(t=>t.id===id);return {id,name:t.sourceName,url:t.sourceUrl,date:t.sourceDate,region:t.region,category:t.category};}),targets:structuredClone(chosen),universeSource:marketScope?{name:universeInfo?.preview?'데모 후보 목록':'상장 종목 목록',url:'/api/stocks?universe=1&market='+encodeURIComponent(marketScope==='domestic'?'KOSPI,KOSDAQ':'NYSE,NASDAQ,AMEX'),date:universeInfo?.fetchedAt}:t?{name:t.sourceName,url:t.sourceUrl,date:t.sourceDate}:null},datasets=[],excluded=[];
      loading.total=chosen.length;
      for(let i=0;i<chosen.length;i++){
        if(!options.isRunCurrent(token))return;
        const stock=chosen[i];progress(`${i+1} / ${chosen.length} · ${stock.name} 과거 자료 확인 중`);
        try {let payload=cache.get(stock.symbol);if(!payload||(!payload.historyLoaded&&payload.candles.length<reference.allCandles.length)){const raw=await fetchChart(stock.symbol,1000);payload={...raw,historyLoaded:true,candles:aggregate(raw.candles,reference.timeframe)};cache.set(stock.symbol,payload);}
          const candles=payload.preview?payload.candles:completedCandles(payload.candles,stock,reference.timeframe);
          datasets.push({...stock,candles,preview:!!payload.preview,fetchedAt:payload.fetchedAt});consecutiveLimits=0;
        }catch(e){const limited=e.status===429||e.code==='rate-limit-exceeded';excluded.push({...stock,reason:limited?'API 호출 한도 초과 · 잠시 후 다시 실행':e.message});consecutiveLimits=limited?consecutiveLimits+1:0;if(consecutiveLimits>=1){excluded.push(...chosen.slice(i+1).map(stock=>({...stock,reason:'API 호출 한도 초과로 미조회 · 잠시 후 다시 실행'})));break;}}
        if(!options.isRunCurrent(token))return;
        loading.done=datasets.length+excluded.length;loading.failed=excluded.length;progress(`${stock.name} 과거 자료 확인 완료`);
      }
      if(!options.isRunCurrent(token))return;
      loading.done=datasets.length+excluded.length;loading.failed=excluded.length;loading.phase=1;progress('닮은 구간과 5봉·20봉 수익률을 계산하고 있어요');
      await new Promise(resolve=>setTimeout(resolve,0));
      if(!options.isRunCurrent(token))return;
      const nextResult={...evaluatePatterns({baseContext:reference.context,count:reference.count,weights:reference.weights,datasets,mode,threshold,fee,slippage}),...config,excluded,reference:{stock:reference.stock,count:reference.count,startDate:baseStart,endDate:baseEnd,timeframe:reference.timeframe,weights:reference.weights},fromSearch:reference.fromSearch};
      loading.cases=nextResult.cases.length;loading.phase=2;progress(`${loading.cases}개 사례 · 시장 비교 자료 준비 중`);
      nextResult.benchmarks=[];
      const benchmarkSpecs=[...new Map(nextResult.cases.map(benchmarkFor).filter(Boolean).map(b=>[b.symbol,b])).values()];
      for(const spec of benchmarkSpecs){
        if(!options.isRunCurrent(token))return;
        if(consecutiveLimits>=1){nextResult.benchmarks.push({...spec,reason:'API 호출 한도 초과로 시장 자료 미조회'});continue;}
        progress(`${spec.name} · 같은 기간 비교 자료 확인 중`);
        try {
          let payload=benchmarkCache.get(spec.symbol);
          if(!payload){const raw=await fetchChart(spec.symbol,1000);payload={...raw,candles:aggregate(raw.candles,reference.timeframe)};benchmarkCache.set(spec.symbol,payload);}
          nextResult.benchmarks.push({...spec,preview:!!payload.preview,fetchedAt:payload.fetchedAt,candles:payload.preview?payload.candles:completedCandles(payload.candles,spec,reference.timeframe)});
        }catch(e){nextResult.benchmarks.push({...spec,reason:e.status===429?'시장 API 호출 한도 초과':e.message});if(e.status===429)consecutiveLimits++;}
      }
      if(!options.isRunCurrent(token))return;
      result=nextResult;
      if(mode==='forward')result.lockSignature=signature;
      if(mode==='forward'&&result.cases.some(c=>c.stage==='final')){locked=signature;forwardLocks.set(lockKey,signature);}
      selected=0;compared=null;horizon=20;net=true;stage='validation';filter='all';visibleLimit=8;q('#btOutput').classList.remove('btv-stale');progress(`${datasets.length}종목 확인 · ${result.cases.length}개 사례 · 조회 실패 ${excluded.length}종목`,'completed');
      renderResults();onRecent(result);
    }catch(e){if(options.isRunCurrent(token))progress(e.message,'error');}
    finally{if(options.isRunCurrent(token)){busy=false;qa('.btv-settings input,.btv-settings select,.btv-settings button,#runBacktest').forEach(e=>e.disabled=false);q('#cancelBacktest').hidden=true;}}
  };
  function renderResults(){
    const output=q('#btOutput'),forward=result.mode==='forward';
    output.innerHTML=`<div class="btv-run-info"><b>${esc(result.themeName)} · ${forward?'고정 조건 이후 검증':'과거 유사 사례 탐색'}</b><p>실행 당시 대상 ${result.targets.length}종목 · 최소 닮은 정도 ${result.threshold}점</p><p>${result.universePreview||result.preview?'데모 시세 포함 · 실제 시장의 검증 성과가 아닙니다.':'조회 시세 · 진행 중인 봉은 제외했습니다.'}</p></div>
    <section class="card btv-summary"><div class="btv-summary-top"><div><h3>백테스트 결과 요약</h3><p>${forward?'고정 조건 · 이후 기간 검증':'과거 유사 사례 탐색 · 중복 제거 후 전체 사례'}</p></div><div class="btv-summary-controls"><div><span>결과 기간</span><div class="btv-segments"><button data-bt-horizon="5">5봉 뒤</button><button class="selected" data-bt-horizon="20">20봉 뒤</button></div></div><div><span>수익률 기준</span><div class="btv-segments"><button data-bt-net="0">비용 차감 전</button><button class="selected" data-bt-net="1">비용 차감 후</button></div></div></div></div>
    ${forward?'<div class="btv-stage-tabs btv-segments"><button class="selected" data-bt-stage="validation">검증 구간</button><button data-bt-stage="final">최종 테스트 구간</button></div>':''}
    <p id="btSummaryBasis" class="btv-summary-basis"></p><div id="btSummaryMetrics" class="btv-summary-metrics"></div><div class="btv-summary-insight" id="btSummaryInsight"></div><p class="btv-summary-note">사례별 단순 평균입니다. 포트폴리오 누적 수익률이나 미래 상승 확률을 뜻하지 않습니다.</p></section>
    <div class="btv-summary-grid"><section class="card"><h3>수익률은 어떻게 나뉘었나요?</h3><p class="btv-summary-basis" id="btDistributionBasis"></p><div id="btDistribution"></div><div class="btv-distribution-footer" id="btDistributionFooter"></div></section><section class="card"><h3>같은 기간 시장과 비교</h3><p class="btv-summary-basis" id="btMarketBasis"></p><div id="btMarketComparison"></div><p class="btv-summary-note">사례마다 동일 관측 날짜와 진입 기준을 적용합니다. 비용 차감 후에는 양쪽에 같은 왕복 비용을 적용합니다. 배당·세금 제외. 시장 자료가 없는 사례는 양쪽 평균에서 함께 제외합니다.</p><details class="btv-market-exclusions"><summary id="btMarketExcludedTitle"></summary><ul id="btMarketExcluded"></ul></details></section></div>
    ${forward?forwardSummary(result):''}
    ${result.cases.length?`<section class="card btv-main"><div class="section-heading"><div><h3 id="btFutureTitle"></h3><p id="btChartContext"></p></div></div><div class="btv-result-toolbar"><label>차트로 볼 사례<select id="btCasePicker"></select></label><label>겹쳐 비교할 사례<select id="btComparePicker"></select></label><label><input type="checkbox" id="btShowAll"> 이후 수익률 · 다른 사례도 옅게 겹쳐 보기</label></div><div class="btv-plain-result"><div><span id="btResultSubject"></span><strong id="btResultValue"></strong><p id="btResultExplanation"></p></div><div class="btv-start-note"><b>점선 = ${forward?'진입 시가':'패턴 종료일 종가'}</b><span>위는 상승, 아래는 하락입니다. 현재 선택한 비용 기준으로 표시합니다.</span></div></div><div id="btChartLegend" class="btv-chart-legend"></div><div id="btFutureChart"></div><p id="btChartReadout" class="btv-readout" role="status"></p></section>
    <div class="section-heading btv-case-heading"><div><h3>어느 종목의 어떤 구간인가?</h3><p>카드를 선택하면 해당 사례의 움직임과 패턴 비교가 함께 바뀝니다.</p></div><div class="btv-segments"><button data-bt-filter="all" class="selected">전체</button><button data-bt-filter="up">상승</button><button data-bt-filter="down">손실</button><button data-bt-filter="flat">보합</button></div></div><div class="btv-case-grid" id="btCases"></div><section class="card btv-detail"><h3 id="btDetailTitle"></h3><p id="btSelectedExplanation"></p><div id="btPatternComparison"></div></section>`:
    `<section class="card empty-state"><strong>조건을 통과한 사례가 없습니다.</strong><span>${forward?'선택 구간 이후에 진입부터 청산까지 완성된 데이터가 필요합니다. 앞선 기준 구간을 선택하고 자료 부족 사유를 확인하세요.':'최소 닮은 정도와 아래 자료 부족·제외 사유를 확인하세요.'}</span></section>`}
    <details class="card btv-meta"><summary>계산 기준 · 자료 부족과 제외 사유</summary><p>종목별 최대 1,000개 일봉을 조회한 범위의 결과입니다. 상장 이전·거래 정지·상장 폐지 종목의 전체 이력을 보장하지 않으며 현재 대상 목록을 사용합니다. 배당·세금은 포함하지 않은 가격수익률입니다.</p><p>${forward?'기준 구간 종료 후의 날짜를 70%/30%로 나눠 같은 조건을 고정 적용했습니다. 검증에서 최종 테스트 경계를 넘는 거래는 제외합니다. 여러 종목의 동시 거래를 하나의 자산 곡선으로 합산하지 않습니다.':'각 사례의 이후 20봉이 기준 패턴 시작보다 최소 반 패턴 길이 이상 앞에 있는 경우만 사용합니다. 같은 종목에서 패턴이 절반 이상 겹치는 사례는 제거합니다. 이 조회는 미래 예측 정확도나 워크포워드 전략 성과가 아닙니다.'}</p><p>왕복 수수료·슬리피지 합계 ${pct(result.cost)}. 탐색은 패턴 종료 종가, 이후 검증은 다음 봉 진입 시가를 기준으로 합니다. 요약·분포·개별 사례 차트는 상단에서 선택한 기간과 비용 기준을 함께 적용합니다. 비용 후 차트는 각 관측 수익률에서 왕복 비용을 차감하며 시작점은 0%로 표시합니다.</p><p>${weightKeys.map(k=>`${weightLabels[k]} ${(ratios(result.weights)[k]*100).toFixed(1)}%`).join(' / ')} · 닮은 정도는 상승 확률이 아닙니다. 확률 보정은 수행하지 않습니다.</p><ul>${result.reports.map(r=>`<li>${esc(r.name)} (${esc(r.symbol)}) · ${r.bars}봉 · 비교 ${r.scanned}구간 · 자료 부족 ${r.invalid} · 평가 미완성/기간 경계 ${r.incomplete} · 중복 ${r.overlap} · 개수 제한 ${r.limited}${r.reason?' · '+esc(r.reason):''} · 조회 ${esc(r.fetchedAt||'미확인')}</li>`).join('')}${result.excluded.map(r=>`<li>${esc(r.name)} (${esc(r.symbol)}) · 조회 실패: ${esc(r.reason)}</li>`).join('')}</ul></details>
    <div class="results-actions"><button class="secondary-button" id="exportBacktest" ${result.cases.length?'':'disabled'}>CSV 내보내기</button><button class="secondary-button" id="saveBacktestJournal" ${result.cases.length?'':'disabled'}>분석 기록 저장</button></div>`;
    {
      const options=document.createElement('details');options.className='btv-summary-options';options.innerHTML='<summary><span data-locale="ko">기간·비용·계산 기준</span><span data-locale="en">Period, costs and calculation basis</span></summary><p id="btSummaryFullBasis"></p><p id="btFullInterpretation"></p><div id="btSummaryMedian"></div><div id="btSummaryNotes"></div>';
      for(const node of [q('.btv-run-info'),q('.btv-summary-controls'),q('.btv-summary-top>div>p'),q('.btv-summary-note')])if(node)options.append(node);
      q('.btv-summary').append(options);
    }
    if(result.cases.length){
      const extra=document.createElement('details');extra.className='btv-case-extra';extra.innerHTML='<summary><span data-locale="ko">사례 설명·겹쳐 비교</span><span data-locale="en">Case details and comparison</span></summary>';
      for(const node of [q('#btChartContext'),q('#btResultExplanation'),q('.btv-start-note'),q('#btChartLegend'),q('#btComparePicker').closest('label'),q('#btShowAll').closest('label')])if(node)extra.append(node);
      q('.btv-main').append(extra);
    }
    const tools=output.querySelector(':scope>.results-actions');tools.classList.add('task-save');output.prepend(tools);
    if(forward)tools.prepend(q('.btv-stage-tabs'));
    q('#exportBacktest').onclick=()=>exportCsv(result);
    if(result.cases.length){
      const detail=q('.btv-detail');q('.btv-summary').after(detail);
      const toolbar=document.createElement('div');toolbar.className='btv-result-toolbar';const picker=q('#btCasePicker').closest('label').cloneNode(true);picker.querySelector('select').id='btDetailCasePicker';toolbar.append(picker);detail.prepend(toolbar);
    }
    q('#saveBacktestJournal').onclick=()=>onSave(structuredClone({...result,summaryView:{horizon,net,stage:result.mode==='forward'?stage:'explore'}}),reference);
    const future=q('.btv-main'),detail=q('.btv-detail');
    if(future&&detail){
      q('#btDetailCasePicker').closest('.btv-result-toolbar').classList.add('btv-duplicate-case-picker');
      const toolbar=future.querySelector('.btv-result-toolbar'),outcome=future.querySelector('.btv-plain-result');detail.prepend(toolbar,outcome);
      const returns=document.createElement('details');returns.className='btv-after-return';returns.innerHTML='<summary><span data-locale="ko">이 사례의 이후 수익률 자세히 보기</span><span data-locale="en">Inspect subsequent returns for this case</span></summary>';detail.append(returns);returns.append(future);future.classList.remove('card');returns.addEventListener('toggle',()=>{if(returns.open)drawSelected();});
    }
    q('#btOutput').dataset.empty=String(!result.cases.length);
    if(!result.cases.length){const grid=q('.btv-summary-grid');const extra=document.createElement('details');extra.className='btv-empty-details card';extra.innerHTML='<summary><span data-locale="ko">수익률·시장 비교 세부 · 계산 가능한 사례 없음</span><span data-locale="en">Return and benchmark details · no eligible cases</span></summary>';grid.before(extra);extra.append(grid);}
    if(q('.btv-meta'))q('.btv-meta').open=true;
    drawSummary();
    qa('[data-bt-net]').forEach(b=>b.onclick=()=>{net=b.dataset.btNet==='1';qa('[data-bt-net]').forEach(t=>t.classList.toggle('selected',t===b));refreshView();});
    qa('[data-bt-stage]').forEach(b=>b.onclick=()=>{stage=b.dataset.btStage;compared=null;visibleLimit=8;qa('[data-bt-stage]').forEach(t=>t.classList.toggle('selected',t===b));refreshView();});
    qa('[data-bt-horizon]').forEach(b=>b.onclick=()=>{horizon=Number(b.dataset.btHorizon);qa('[data-bt-horizon]').forEach(t=>t.classList.toggle('selected',t===b));refreshView();});
    qa('[data-bt-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.btFilter;visibleLimit=8;qa('[data-bt-filter]').forEach(t=>t.classList.toggle('selected',t===b));refreshView();});
    if(!result.cases.length)return;
    q('#btCasePicker').onchange=e=>{selected=Number(e.target.value);filter='all';qa('[data-bt-filter]').forEach(t=>t.classList.toggle('selected',t.dataset.btFilter==='all'));drawCases();drawSelected();};q('#btShowAll').onchange=drawSelected;q('#btComparePicker').onchange=e=>{compared=e.target.value===''?null:Number(e.target.value);drawSelected();};
    q('#btDetailCasePicker').onchange=q('#btCasePicker').onchange;
    refreshView();
  }
  function stageRows(){return result.cases.map((c,i)=>({c,i})).filter(({c})=>result.mode!=='forward'||c.stage===stage);}
  function visibleRows(){return stageRows().filter(({c})=>filter==='all'||(filter==='up'?caseReturn(c,horizon,net)>0:filter==='down'?caseReturn(c,horizon,net)<0:caseReturn(c,horizon,net)===0));}
  function ensureSelection(){const rows=visibleRows();if(!rows.some(r=>r.i===selected))selected=rows[0]?.i??-1;}
  function refreshView(){
    for(const [key,value] of [['stage',stage],['horizon',String(horizon)],['net',net?'1':'0']]){
      qa('[data-bt-'+key+']').forEach(b=>{
        const active=b.getAttribute('data-bt-'+key)===value;
        b.classList.toggle('selected',active);
        b.setAttribute('aria-pressed',String(active));
      });
    }
    drawSummary();if(!result.cases.length)return;ensureSelection();drawCases();drawSelected();}
  function drawSummary(){
    const rows=stageRows().map(r=>r.c),s=summarizeCases(rows,horizon,net),m=compareMarket(rows,result.benchmarks||[],horizon,net,result.mode,result.cost);
    const basis=`${reference.timeframeLabel} ${horizon}개 뒤 · ${result.mode==='forward'?'다음 봉 시가 진입':'패턴 종료 종가'} 기준 · ${net?'왕복 비용 '+pct(result.cost)+' 차감 후':'비용 차감 전'}`;
    q('#btSummaryBasis').innerHTML=`<span data-locale="ko">${result.mode==='forward'?(stage==='final'?'최종 테스트':'이후 검증'):'과거 사례'} · ${reference.timeframeLabel} ${horizon}봉 뒤 · ${net?'왕복 '+Number(result.cost??0).toFixed(2)+'%p 차감':'비용 전'}</span><span data-locale="en">${result.mode==='forward'?(stage==='final'?'Final test':'Forward validation'):'Historical cases'} · ${horizon} bars · ${net?Number(result.cost??0).toFixed(2)+' pp cost deducted':'before costs'}</span>`;
    q('#btSummaryFullBasis').textContent=basis;
    q('#btSummaryMetrics').innerHTML=[['유효 사례',`${s.count}건`,`${s.stocks}개 종목 · 수익률 자료 부족 ${s.excluded}건`,''],['평균 수익률',pct(s.mean),'사례별 수익률의 단순 평균',Number.isFinite(s.mean)&&s.mean!==0?klass(s.mean):''],['중앙값',pct(s.median),'정렬했을 때 가운데 값',Number.isFinite(s.median)?klass(s.median):''],['손실 사례 비율',s.lossRate===null?'—':s.lossRate.toFixed(1)+'%',`${s.losses} / ${s.count}건 · 0% 미만`,s.losses>0?'down':'']].map(([l,v,t,k])=>`<div><span>${l}</span><strong class="${k}">${v}</strong><small>${t}</small></div>`).join('');
    const metricRows=[...q('#btSummaryMetrics').children];q('#btSummaryMedian').replaceChildren(metricRows[2]);q('#btSummaryNotes').replaceChildren(...metricRows.map(row=>{const p=document.createElement('p');p.textContent=row.querySelector('span').textContent+': '+row.querySelector('small').textContent;return p;}));
    const sample=s.count===0?'계산 가능한 사례가 없습니다. 아래 자료 부족·제외 사유를 확인하세요.':s.count===1?'단일 사례 결과입니다. 전체적인 경향으로 해석하기 어렵습니다.':s.count<20?'사례가 20건 미만입니다. 관측 결과만 확인하세요. 20건은 표시 안내 기준이며 통계적 신뢰도 판정이 아닙니다.':'';
    {const host=q('#btSummaryMetrics');let easy=q('#btEasy');if(!easy){easy=document.createElement('details');easy.id='btEasy';q('.btv-summary-options').append(easy);}easy.innerHTML='<summary><span data-locale="ko">결과 쉽게 읽기</span><span data-locale="en">Read the result</span></summary>'+easyCard(easyBacktest({summary:s,market:m,net,scope:result.themeName||''}));}
    q('#btFullInterpretation').textContent=s.count?`평균 수익률은 ${pct(s.mean)}이고, ${s.count}건 중 ${s.losses}건은 손실이었습니다. ${s.count>1&&s.mean>s.median+.01?'평균이 중앙값보다 높아 일부 높은 수익률 사례의 영향을 받았습니다. ':''}${sample}`:sample;
    const loss=s.count?s.losses+' / '+s.count:'—';
    const sensitivity=s.count>1?(s.mean*s.count-s.values.at(-1))/(s.count-1):null;
    const meaning=s.count<2?sample:(s.count<20?'소수 사례 · ':'')+('중앙값 '+pct(s.median)+' · 손실 '+loss+'건. 최고 수익 1건을 빼면 평균 '+pct(sensitivity)+'입니다.');
    const meaningEn=s.count<2?(s.count===0?'No valid cases. See the exclusion details.':'Only one observation.'):(s.count<20?'Small sample · ':'')+('Median '+pct(s.median)+' · losses '+loss+'. Mean without the best case '+pct(sensitivity)+'.');
    q('#btSummaryInsight').innerHTML=`<span data-locale="ko">${meaning}</span><span data-locale="en">${meaningEn}</span>`;
    q('#btDistributionBasis').textContent=`${reference.timeframeLabel} ${horizon}개 뒤 · ${net?'비용 차감 후':'비용 차감 전'} · ${s.count}건`;
    const edges=[-Infinity,-5,0,5,10,Infinity],labels=['−5% 미만','−5 ~ 0%','0 ~ 5%','5 ~ 10%','10% 이상'],counts=labels.map((_,i)=>s.values.filter(v=>v>=edges[i]&&v<edges[i+1]).length),max=Math.max(1,...counts);
    q('#btDistribution').innerHTML=s.count?`<div class="btv-distribution-bars" role="img" aria-label="${esc(labels.map((l,i)=>l+' '+counts[i]+'건').join(', '))}">${counts.map((c,i)=>`<div class="btv-distribution-row"><span>${labels[i]}</span><div class="btv-distribution-track"><i class="${i<2?'down':'up'}" style="width:${c/max*100}%"></i></div><strong>${c}건</strong></div>`).join('')}</div>`:'<p class="btv-summary-note">분포를 계산할 사례가 없습니다.</p>';
    q('#btDistributionFooter').innerHTML=`<span class="down">손실 ${s.losses}건</span><span>보합 ${s.flat}건</span><span class="up">상승 ${s.wins}건</span><div>최저 ${pct(s.min)} <span>최고 ${pct(s.max)}</span></div>`;
    q('#btMarketBasis').textContent=`비교 가능한 사례 ${m.count} / ${m.total}건 · ${m.names.join(' / ')||'비교 자료 없음'}`;
    q('#btMarketComparison').innerHTML=m.count?`<div class="btv-benchmark-row"><span>비교 가능한 유사 사례 평균</span><strong class="${klass(m.stockMean)}">${pct(m.stockMean)}</strong></div><div class="btv-benchmark-row"><span>같은 기간 시장 평균</span><strong class="${klass(m.marketMean)}">${pct(m.marketMean)}</strong></div><div class="btv-benchmark-difference"><span>시장 대비 평균 차이</span><strong>${m.difference>=0?'+':''}${m.difference.toFixed(2)}%p</strong></div>`:'<p class="btv-summary-note">동일 기간 비교 불가 · 아래 제외 사유를 확인하세요.</p>';
    q('#btMarketExcludedTitle').textContent=`비교에서 제외한 ${m.excluded.length}건의 사유`;
    const reasons=new Map();m.excluded.forEach(r=>reasons.set(r.reason,(reasons.get(r.reason)||0)+1));q('#btMarketExcluded').innerHTML=[...reasons].map(([reason,n])=>`<li>${esc(reason)} · ${n}건</li>`).join('')||'<li>제외한 사례가 없습니다.</li>';
  }
  function drawCases(){const eligible=visibleRows();const shown=eligible.slice(0,visibleLimit);if(!shown.some(item=>item.i===selected)){const chosen=eligible.find(item=>item.i===selected);if(chosen)shown.unshift(chosen);}q('#btCases').innerHTML=shown.map(({c,i})=>`<button class="btv-case ${i===selected?'selected':''}" data-bt-case="${i}" aria-pressed="${i===selected}"><b>${esc(c.name)} · 과거 유사 구간</b><small>${esc(c.symbol)} · ${esc(c.market)} · ${esc(result.themeName)}${c.stage==='explore'?'':c.stage==='final'?' · 최종 테스트':' · 검증'}</small><div><span>비교한 과거 패턴 · ${reference.count}봉</span><b>${day(c.startDate)} ~ ${day(c.date)}</b><small>마지막 날짜 = 패턴 종료일</small></div><div><span>내가 선택한 패턴과 닮은 정도</span><b>${c.similarity.toFixed(1)} / 100</b><small>상승 확률과 다름</small></div><div class="btv-outcome"><span>${result.mode==='forward'?'다음 봉 시가 진입 후':'이 패턴이 끝난 뒤'} ${horizon}봉 수익률</span><strong class="${klass(caseReturn(c,horizon,net))}">${pct(caseReturn(c,horizon,net))}</strong><small>${net?'비용 차감 후':'비용 차감 전'} · 왕복 비용 ${pct(result.cost)}</small><small>관측: ${day(c.futureDates[1])} ~ ${day(c.futureDates[horizon])}</small></div></button>`).join('')||'<p>해당 조건의 사례가 없습니다.</p>';if(eligible.length>visibleLimit){const more=document.createElement('button');more.id='btMoreCases';more.className='secondary-button btv-more';more.textContent=`사례 더 보기 (${Math.min(visibleLimit,eligible.length)} / ${eligible.length}개)`;more.onclick=()=>{visibleLimit+=8;drawCases()};q('#btCases').append(more);}qa('[data-bt-case]').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.btCase);drawCases();drawSelected();});}
  function drawSelected(){const c=result.cases[selected];
    q('.btv-main').hidden=!c;q('.btv-detail').hidden=!c;if(!c)return;
    const forward=result.mode==='forward',value=caseReturn(c,horizon,net);
    q('#btFutureTitle').textContent=`${c.name} · 이 패턴 뒤에 어떻게 됐을까?`;q('#btChartContext').textContent=`${c.name} (${c.symbol}) · ${day(c.date)}에 끝난 ${reference.timeframeLabel} 패턴 · ${c.stage==='final'?'최종 테스트':c.stage==='validation'?'이후 검증':'과거 사례'}`;
    q('#btResultSubject').textContent=`${c.name} · ${horizon}봉 뒤`;q('#btResultValue').textContent=`${pct(value)} ${value>0?'상승':value<0?'하락':'변화 없음'}`;q('#btResultValue').className=klass(value);
    q('#btResultExplanation').textContent=forward?`${day(c.entryDate)} 다음 봉 시가에 진입 → ${day(c.futureDates[horizon])} 종가 기준. ${net?'비용 차감 후':'비용 차감 전'} · 왕복 비용 ${pct(result.cost)}.`:`${day(c.date)} 패턴 종료 종가 → ${day(c.futureDates[horizon])} 종가의 변화입니다. ${net?'비용 차감 후':'비용 차감 전'} · 왕복 비용 ${pct(result.cost)}.`;
    q('#btCasePicker').innerHTML=stageRows().map(({c,i})=>`<option value="${i}" ${i===selected?'selected':''}>${esc(c.name)} · ${day(c.date)} 패턴 종료</option>`).join('');
    q('#btDetailCasePicker').innerHTML=q('#btCasePicker').innerHTML;
    const alternatives=stageRows().filter(({i})=>i!==selected);
    if(!alternatives.some(({i})=>i===compared))compared=null;
    q('#btComparePicker').innerHTML='<option value="">비교 안 함</option>'+alternatives.map(({c,i})=>`<option value="${i}" ${i===compared?'selected':''}>${esc(c.name)} · ${day(c.date)} 패턴 종료</option>`).join('');
    q('#btComparePicker').disabled=!alternatives.length;
    const comparison=compared===null?null:result.cases[compared];
    const curve=item=>(forward?item.tradeCurve.map((v,i)=>i===0?0:v+result.cost):item.curve).map((v,i)=>i===0?0:v-(net?result.cost:0));
    const values=curve(c);
    const series=q('#btShowAll').checked?stageRows().filter(({c:item})=>item!==c&&item!==comparison).map(({c:item})=>({values:curve(item).slice(0,horizon+1),color:'#bac6d5',width:1.5})):[];
    if(comparison)series.push({values:curve(comparison).slice(0,horizon+1),color:'#8b5cf6',width:4,dashed:true});
    series.push({values:values.slice(0,horizon+1),color:value>=0?'#087f73':'#cf435c',width:5});
    q('#btChartLegend').innerHTML=[{item:c,color:value>=0?'#087f73':'#cf435c'},...(comparison?[{item:comparison,color:'#8b5cf6'}]:[])].map(({item,color})=>`<span><i style="background:${color}"></i><b>${esc(item.name)}</b> · ${day(item.date)} · ${pct(caseReturn(item,horizon,net))}</span>`).join('');
    lineChart(q('#btFutureChart'),series,{title:(forward?'진입 시가 대비':'패턴 종료 종가 대비')+` · ${net?'비용 차감 후':'비용 차감 전'} 수익률`,unit:'%',horizon,large:true,ticks:(horizon===20?[0,5,10,15,20]:[0,1,2,3,4,5]).map(i=>[i,i===0?(forward?'진입':'패턴 종료일'):`${i}봉 뒤`]),onHover:i=>q('#btChartReadout').textContent=`${c.name} · ${i}봉 뒤 (${day(c.futureDates[i])}) · ${pct(values[i])}`+(comparison?` / ${comparison.name} · ${day(comparison.futureDates[i])} · ${pct(curve(comparison)[i])}`:'')});
    q('#btChartReadout').textContent=`굵은 실선은 ${c.name}의 선택한 사례입니다.${comparison?` 보라색 점선은 ${comparison.name} · ${day(comparison.date)} 사례입니다. 두 사례의 시작점을 0%로 맞췄습니다.`:''} 5봉·20봉은 ${reference.timeframeLabel} ${5}개·${20}개 뒤를 뜻합니다.`;
    q('#btDetailTitle').textContent=`${c.name}의 어느 과거 구간과 비교했나요?`;q('#btSelectedExplanation').textContent=`${reference.stock.name} ${day(baseStart)} ~ ${day(baseEnd)}와 ${c.name} ${day(c.startDate)} ~ ${day(c.date)}의 동일 ${reference.count}봉을 비교했습니다.`;
    mountComparison(q('#btPatternComparison'),[{name:`기준 · ${reference.stock.name}`,context:reference.context,currency:/^\d+$/.test(reference.stock.symbol)?'KRW':'USD'},{name:`과거 · ${c.name}`,context:c.context,currency:/^\d+$/.test(c.symbol)?'KRW':'USD'}],reference.count);
  }
  host.backtestAbort?.abort();host.backtestAbort=new AbortController();window.addEventListener('resize',()=>{if(result?.cases.length&&q('#btFutureChart')&&host.classList.contains('btv'))drawSelected();},{signal:host.backtestAbort.signal});
  return {run:()=>q('#runBacktest').click(),cancel:()=>q('#cancelBacktest').click(),restore:saved=>{
    result=structuredClone(saved);horizon=result.summaryView?.horizon||20;net=result.summaryView?.net??true;stage=result.summaryView?.stage||'validation';selected=0;compared=null;
    if(result.mode==='forward'&&result.cases.some(c=>c.stage==='final')){locked=result.lockSignature||'restored-final-read-only';forwardLocks.set(lockKey,locked);}
    q('#btMode').value=result.mode;q('#btThreshold').value=result.threshold;q('#btProgress').textContent='저장된 실행 결과 · 다시 조회하지 않았습니다.';
    renderResults();
  },getConfig:()=>({marketScope,searchTopCount:marketScope?searchTopCount:null,themeId,themeIds:[...themeIds],themeName,targets:structuredClone(targets),threshold:Number(q('#btThreshold').value),mode:q('#btMode').value,fee,slippage})};
}

function forwardSummary(result){const b=result.boundaries;return `<section class="card btv-forward"><h3>고정 조건 · 검증과 최종 테스트</h3><p>기준 패턴 종료 ${day(b.referenceEnd)} · 검증 ${day(b.validationStart)} ~ 최종 테스트 시작 전 · 최종 테스트 ${day(b.finalStart)} ~ ${day(b.finalEnd)}</p><p>검증 ${result.cases.filter(c=>c.stage==='validation').length}건 · 최종 테스트 ${result.cases.filter(c=>c.stage==='final').length}건. 상단 구간 버튼으로 요약·분포·개별 사례를 전환합니다.</p><p>최종 테스트를 확인한 조건은 변경해 재평가하지 않습니다. 여러 종목의 거래를 포트폴리오 자산 곡선으로 합산하지 않습니다.</p></section>`;}
export function lineChart(host,series,{title,unit='%',ticks=[],horizon,large=false,onHover}={}){
  const mobile=large&&host.clientWidth<650,W=mobile?Math.max(320,host.clientWidth):large?1250:580,H=mobile?270:large?420:235,L=mobile?72:large?95:55,R=mobile?W-75:large?1100:555,T=large?65:35,B=mobile?205:large?345:190,values=series.flatMap(s=>s.values),n=series.at(-1).values.length;
  let min=Math.min(...values),max=Math.max(...values),step=large?Math.max(5,Math.ceil((max-min)/25)*5):Math.max(.5,(max-min+2)/4);
  if(large){min=Math.min(-step,Math.floor((min-1)/step)*step);max=Math.max(step,Math.ceil((max+1)/step)*step);}else{min-=1;max+=1;}
  const x=i=>L+i/(n-1||1)*(R-L),y=v=>T+(max-v)/(max-min||1)*(B-T);
  // Reserve a separate, wrapping caption row; annotations cannot collide with the title.
  let svg=`<p class="btv-chart-caption" style="margin:0 0 8px;line-height:1.5;color:var(--secondary,#62758c)">${esc(title)}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">`;
  const levels=large?Array.from({length:Math.round((max-min)/step)+1},(_,i)=>min+i*step):Array.from({length:5},(_,i)=>min+(max-min)*i/4);
  levels.forEach(v=>svg+=`<path d="M${L} ${y(v)} H${R}" stroke="${Math.abs(v)<1e-9?'#61748c':'#e5ebf3'}" ${Math.abs(v)<1e-9?'stroke-dasharray="7 5" stroke-width="2"':''}/><text x="${L-12}" y="${y(v)+5}" text-anchor="end" font-size="${large?16:12}" fill="#71839a">${unit==='%'?(v>0?'+':'')+v.toFixed(large?0:1)+'%':v.toFixed(0)}</text>`);
  if(mobile)ticks=ticks.filter(([i])=>i===0||i===Math.floor((n-1)/2)||i===n-1);
  ticks.forEach(([i,label])=>svg+=`<text x="${x(i)}" y="${B+32}" text-anchor="middle" font-size="${mobile?12:large?15:11}" fill="#5e738b">${esc(label)}</text>`);
  series.forEach(s=>svg+=`<path d="${path(s.values,x,y)}" fill="none" stroke="${s.color}" stroke-width="${s.width||3}" stroke-linecap="round" ${s.dashed?'stroke-dasharray="8 5"':''}/>`);
  if(large){const s=series.at(-1);[0,...(horizon===20?[5]:[]),n-1].forEach(i=>{svg+=`<circle cx="${x(i)}" cy="${y(s.values[i])}" r="6" fill="${s.color}" stroke="white" stroke-width="2"/>`;if(i)svg+=`<text data-bt-annotation="${i}" x="${i===n-1?x(i)+12:x(i)}" y="${i===n-1?y(s.values[i])+5:y(s.values[i])-17}" text-anchor="${i===n-1?'start':'middle'}" font-size="${mobile?13:18}" font-weight="bold" fill="${s.color}">${pct(s.values[i])}</text>`;});}
  svg+='<path class="btv-crosshair" d="" stroke="#8093aa" stroke-dasharray="4 4"/></svg>';host.innerHTML=svg;
  // Use rendered glyph bounds so larger text and long values remain within the chart.
  for(const label of host.querySelectorAll('[data-bt-annotation]')){
    let box=label.getBBox();
    if(box.x+box.width>W-6){label.setAttribute('text-anchor','end');label.setAttribute('x',String(Math.max(6,x(Number(label.dataset.btAnnotation))-12)));box=label.getBBox();}
    if(box.x<6){label.setAttribute('text-anchor','start');label.setAttribute('x','6');box=label.getBBox();}
    if(box.y<6)label.setAttribute('y',String(Number(label.getAttribute('y'))+6-box.y));
  }
  if(onHover){const el=host.querySelector('svg');el.onpointermove=e=>{const r=el.getBoundingClientRect(),i=Math.max(0,Math.min(n-1,Math.round(((e.clientX-r.left)/r.width*W-L)/(R-L)*(n-1))));host.querySelector('.btv-crosshair').setAttribute('d',`M${x(i)} ${T} V${B}`);onHover(i)};el.onpointerleave=()=>host.querySelector('.btv-crosshair').setAttribute('d','');}
}
export function serializableResult(result){return {...result,cases:result.cases.map(({context,...c})=>c)};}
function exportCsv(result){const fields=['종목','코드','시장','테마','확인방식','단계','패턴시작','패턴종료','유사도','진입일','청산일','5봉수익률','20봉수익률','5봉비용후','20봉비용후','왕복비용','데모','조회기준','알고리즘','목록출처','목록기준일'];const cell=v=>`"${String(v??'').replaceAll('"','""').replace(/^[=+\-@]/,m=>typeof v==='number'?m:"'"+m)}"`;const rows=result.cases.map(c=>[c.name,c.symbol,c.market,result.themeName,result.mode,c.stage,c.startDate,c.date,c.similarity,c.entryDate,c.exitDate,c.r5,c.r20,c.net5,c.net20,result.cost,c.preview,c.fetchedAt,result.algorithmVersion,(result.universeSources?.map(s=>s.url).join(' | ')||result.universeSource?.url),(result.universeSources?.map(s=>s.date).join(' | ')||result.universeSource?.date)]);const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+[fields,...rows].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=`theme-pattern-${result.reference.stock.symbol}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

