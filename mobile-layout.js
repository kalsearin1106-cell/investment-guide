// Presentation only. Existing controls, calculations, jobs, storage and usage hooks stay in place.
(() => {
  const root=document.documentElement, key='mpl-display-layout';
  let preference=null;
  const requested=new URLSearchParams(location.search).get('layout');
  try { const saved=localStorage.getItem(key);if(requested==='mobile'||requested==='pc'){preference=requested;localStorage.setItem(key,requested)}else if(saved==='mobile'||saved==='pc')preference=saved; } catch {if(requested==='mobile'||requested==='pc')preference=requested;}
  const effective=()=>preference||(innerWidth<=767?'mobile':'pc');
  root.dataset.appLayout=effective();
  const originalMedia=new WeakMap(), panels=new Map(), positions=new Map(), tradeStockPositions=new WeakMap();
  let host, currentView='', scheduled=false, sheetTarget=null, sheetFocus=null, adapterReady=false;
  const staticToggle=document.querySelector('#layoutModeToggle');
  const tr=(ko,en)=>root.lang==='en'?en:ko;
  const tabEnglish={start:'New analysis',saved:'Recent presets',chart:'Chart',status:'Period overview',evidence:'Evidence',conditions:'Conditions',reference:'Reference',results:'Results',progress:'Progress',summary:'Overview',areas:'Evidence',source:'Data basis',overview:'Trade summary',themes:'Categories · countries',stocks:'Related stocks'};
  const icon=name=>`<span class="material-symbols-rounded" aria-hidden="true">${name}</span>`;
  const modeButtons=()=>{
    const mode=effective(),narrow=innerWidth<=767;
    if(mode==='mobile')return `<div class="layout-view-options" role="group" aria-label="화면 보기"><button type="button" data-layout-choice="pc" aria-label="PC 화면으로 전환">${icon('desktop_windows')}<span>PC</span></button></div>`;
    if(narrow)return `<div class="layout-view-options" role="group" aria-label="화면 보기"><button type="button" data-layout-choice="mobile" aria-label="모바일 화면으로 전환">${icon('smartphone')}<span>모바일</span></button></div>`;
    return `<div class="layout-view-options" role="group" aria-label="화면 보기"><button type="button" data-layout-choice="mobile" aria-pressed="false">모바일</button><button type="button" data-layout-choice="pc" aria-pressed="true">PC</button></div>`;
  };

  // Honor an explicit view choice consistently in all existing responsive stylesheets.
  // Preserve each original media query; PC at its native width stays byte-for-byte equivalent.
  function responsiveStyles(){
    const virtualWidth=preference==='mobile'?390:preference==='pc'?1440:null;
    const walk=rules=>{for(const rule of rules){
      if(rule.type===CSSRule.MEDIA_RULE){
        if(!originalMedia.has(rule))originalMedia.set(rule,rule.conditionText);
        const original=originalMedia.get(rule);
        const next=virtualWidth===null?original:original.replace(/\((max|min)-width\s*:\s*([\d.]+)px\)/g,(_,kind,value)=>
          (kind==='max'?virtualWidth<=Number(value):virtualWidth>=Number(value))?'(min-width: 0px)':'(width: 0px)');
        if(rule.conditionText!==next)rule.media.mediaText=next;
      }
      if(rule.cssRules)walk(rule.cssRules);
    }};
    for(const sheet of document.styleSheets){try{walk(sheet.cssRules)}catch{/* Remote font sheets cannot be inspected. */}}
  }
  function setMode(mode,save=true){
    if(mode!=='mobile'&&mode!=='pc')return;
    if(save){try{localStorage.setItem(key,mode)}catch{showStatus('보기를 변경했지만 이 브라우저에 저장하지 못했습니다.');}}
    if(save&&new URLSearchParams(location.search).has('layout')){const url=new URL(location.href);url.searchParams.set('layout',mode);history.replaceState(history.state,'',`${url.pathname}${url.search}${url.hash}`)}
    preference=mode;closeSheet();root.dataset.appLayout=effective();updateStaticToggle();responsiveStyles();sync();
    if(save)import('./usage.js').then(({trackFeatureUsage})=>trackFeatureUsage('display-layout','run')).catch(()=>{});
    window.dispatchEvent(new Event('resize'));
  }
  function updateStaticToggle(){
    if(!staticToggle)return;
    const next=effective()==='mobile'?'pc':'mobile';
    const label=staticToggle.querySelector('[data-layout-mode-label]');
    staticToggle.querySelector('.material-symbols-rounded').textContent=next==='pc'?'desktop_windows':'smartphone';
    if(label)label.textContent=next==='pc'?'PC':'모바일';
    staticToggle.setAttribute('aria-label',next==='pc'?'PC 화면으로 전환':'모바일 화면으로 전환');
    staticToggle.title=next==='pc'?'PC 화면으로 전환':'모바일 화면으로 전환';
  }
  staticToggle?.addEventListener('click',()=>setMode(effective()==='mobile'?'pc':'mobile'));
  updateStaticToggle();
  function showStatus(message){let el=document.querySelector('#layoutViewStatus');if(!el){el=document.createElement('div');el.id='layoutViewStatus';el.className='layout-view-status';el.setAttribute('role','status');document.body.append(el)}el.textContent=message;setTimeout(()=>el.remove(),4000)}
  function identify(){
    if(host.hidden)return 'home';
    if(host.querySelector('#technicalChart'))return 'analysis';
    if(host.querySelector('#referencePreview')||host.querySelector('#patternResults'))return 'pattern';
    if(host.querySelector('#btOutput'))return 'backtest';
    if(host.querySelector('#financialBody'))return 'financial';
    if(host.querySelector('#themes')&&host.querySelector('#detail'))return 'trade';
    return '';
  }
  function configuration(view){if(view==='home'||host.dataset.focusKind===view)return [];return {
    home:[['start','새 분석','.home-start,.status-strip,.market-grid,.workspace-grid'],['saved','최근 프리셋','.lower-grid']],
    analysis:[['chart','차트','.analysis-toolbar,.chart-card'],['status','구간 상태','#technicalInsight'],['evidence','근거·지표','#technicalDetails']],
    pattern:[['conditions','검색 조건','.ml-pattern-summary,.pattern-mode-switch'],['reference','기준 패턴','.pattern-reference'],['results','검색 결과','.results-card,.pattern-search-live']],
    backtest:[['conditions','실행 조건','.btv-reference,.ml-backtest-summary'],['progress','조회 진행','#btLoading,.ml-backtest-progress-note'],['results','검증 결과','#btOutput']],
    financial:[['summary','핵심 요약','.financial-overview-heading,.financial-score-card,.financial-summary,.financial-comparison'],['areas','평가 근거','#financialAreas,.financial-detail-grid,#financialBenchmark'],['source','자료 기준','.financial-source']],
    trade:[['overview','수출입 요약','.kpis,.overview,.trade-availability,#availability,#tradeEasy,#notice,#dataBasis'],['themes','품목·국가','.explore-head,.theme-pane,.trade-country-panel'],['stocks','관련 종목','.detail']]
  }[view]||[]}
  function selectPanel(id,focus=false){
    const old=panels.get(currentView);if(old)positions.set(`${currentView}:${old}`,window.scrollY);
    panels.set(currentView,id);
    if(currentView==='analysis'&&id==='evidence'&&host.querySelector('#technicalDetails')?.hidden)host.querySelector('.analysis-detail-link')?.click();
    sync();
    const bar=currentView==='home'?document.querySelector('#mobileHomeWorkTabs'):host.querySelector('.mobile-work-tabs');
    if(effective()==='mobile'&&bar){const base=bar.getBoundingClientRect().top+window.scrollY-parseFloat(getComputedStyle(root).getPropertyValue('--mobile-header-height')||'64');window.scrollTo({top:positions.get(`${currentView}:${id}`)??Math.max(0,base),behavior:'instant'});}
    if(focus)bar?.querySelector(`[data-mobile-tab="${id}"]`)?.focus({preventScroll:true});
  }
  function openSheet(target,title){
    if(!target||effective()!=='mobile')return;
    closeSheet();sheetTarget=target;sheetFocus=document.activeElement;
    target.classList.add('ml-sheet-target');target.setAttribute('role','dialog');target.setAttribute('aria-modal','true');target.setAttribute('aria-label',title);
    const header=document.createElement('div');header.className='ml-sheet-head';header.innerHTML=`<strong>${title}</strong><button type="button" data-mobile-sheet-close aria-label="패널 닫기">${icon('close')}</button>`;target.prepend(header);
    const backdrop=document.createElement('button');backdrop.className='ml-sheet-backdrop';backdrop.type='button';backdrop.setAttribute('aria-label','패널 닫기');backdrop.dataset.mobileSheetClose='';host.append(backdrop);
    root.classList.add('ml-sheet-open');header.querySelector('button').focus();
  }
  function closeSheet(){
    if(!sheetTarget)return;
    sheetTarget.classList.remove('ml-sheet-target');sheetTarget.removeAttribute('role');sheetTarget.removeAttribute('aria-modal');sheetTarget.removeAttribute('aria-label');sheetTarget.querySelector('.ml-sheet-head')?.remove();
    document.querySelector('.ml-sheet-backdrop')?.remove();root.classList.remove('ml-sheet-open');sheetTarget=null;sheetFocus?.isConnected&&sheetFocus.focus({preventScroll:true});sheetFocus=null;
  }
  function settingsOption(){const target=host.querySelector('#displaySettingsPanel');if(target&&!target.querySelector('.layout-settings-card')){
    const card=document.createElement('article');card.className='card layout-settings-card';card.innerHTML=`<h3>화면 보기</h3><p>처음에는 화면 크기에 맞춰 표시합니다. 모바일 또는 PC를 선택하면 이 브라우저에서 유지됩니다.</p>${modeButtons()}`;target.prepend(card);
  }}
  function patternSummary(){const controls=host.querySelector('.pattern-search-controls');if(!controls)return;
    let summary=host.querySelector('.ml-pattern-summary');if(!summary){summary=document.createElement('article');summary.className='card ml-pattern-summary';controls.parentElement.prepend(summary);}
    const market=host.querySelector('#patternMarket'),universe=host.querySelector('#patternUniverseMode'),minimum=host.querySelector('#minimumLabel');
    const text=[market?.selectedOptions[0]?.textContent,universe?.selectedOptions[0]?.textContent,minimum?.textContent,host.querySelector('#patternPreset')?.textContent].filter(Boolean).join(' · ');
    if(summary.dataset.summary!==text){summary.dataset.summary=text;summary.innerHTML='<h3>현재 검색 조건</h3><p></p><button type="button" class="secondary-button" data-mobile-settings="pattern">조건·중요도 변경</button>';summary.querySelector('p').textContent=text;}
  }
  function backtestSummary(){const settings=host.querySelector('.btv-settings');if(!settings)return;
    let summary=host.querySelector('.ml-backtest-summary');if(!summary){summary=document.createElement('article');summary.className='card ml-backtest-summary';settings.before(summary);summary.innerHTML='<h3>현재 검증 조건</h3><p></p><button type="button" class="secondary-button" data-mobile-action="backtest">대상·검증 방식 변경</button>';}
    const text=[host.querySelector('#btMode')?.selectedOptions[0]?.textContent,host.querySelector('#btSelectedThemes')?.textContent,`최소 유사도 ${host.querySelector('#btThreshold')?.value??'—'}점`,host.querySelector('.btv-cost')?.textContent].filter(Boolean).join(' · ');
    if(summary.querySelector('p').textContent!==text)summary.querySelector('p').textContent=text;
    let note=host.querySelector('.ml-backtest-progress-note');if(!note){note=document.createElement('article');note.className='card ml-backtest-progress-note';host.querySelector('#btLoading').before(note);}
    note.hidden=!host.querySelector('#btLoading')?.hidden;
    const status=host.querySelector('#btProgress')?.textContent||'아직 실행하지 않았습니다.';if(note.textContent!==status)note.textContent=status;
    const output=host.querySelector('#btOutput');if(output&&!output.childElementCount)output.innerHTML='<div class="card ml-backtest-empty">아래 직접 실행 버튼을 누르면 검증 결과가 표시됩니다.</div>';
  }
  function actionbar(view){
    if(host.dataset.focusKind===view){const bar=document.querySelector('#mobileFeatureActions');if(bar)bar.hidden=true;root.classList.remove('has-mobile-actions');return;}
    let bar=document.querySelector('#mobileFeatureActions');if(!bar){bar=document.createElement('div');bar.id='mobileFeatureActions';bar.className='mobile-feature-actions';document.body.append(bar)}
    const cancel=view==='pattern'?host.querySelector('#cancelPatternSearch'):view==='backtest'?host.querySelector('#cancelBacktest'):null;
    const running=cancel&&!cancel.hidden;
    const actions={analysis:[['기술 도구','tools'],['이 구간으로 패턴 검색','goPattern']],pattern:[['검색 조건','pattern'],[running?'검색 중단':'유사 패턴 찾기',running?'cancelPatternSearch':'runSearch']],backtest:[['조건 변경','backtest'],[running?'조회 중지':'직접 실행',running?'cancelBacktest':'runBacktest']],financial:[['종목 검색','financial-search'],['다시 조회','financialRefresh']],trade:[['조회 월','trade-month'],['품목별 테마','trade-themes']]}[view];
    const marker=actions?JSON.stringify(actions):'';if(bar.dataset.actions!==marker+':'+root.lang){bar.dataset.actions=marker+':'+root.lang;bar.innerHTML=actions?actions.map(([label,id],i)=>`<button type="button" class="${i?'primary-button':'secondary-button'}" data-mobile-action="${id}">${root.lang==='en'?({"기술 도구": "Indicators", "이 구간으로 패턴 검색": "Find similar patterns", "검색 조건": "Search conditions", "검색 중단": "Stop search", "유사 패턴 찾기": "Find similar patterns", "조건 변경": "Edit conditions", "조회 중지": "Stop", "직접 실행": "Run backtest", "종목 검색": "Stock search", "다시 조회": "Refresh", "조회 월": "Reporting month", "품목별 테마": "Categories"})[label]||label:label}</button>`).join(''):'';}
    bar.hidden=!actions||effective()!=='mobile';root.classList.toggle('has-mobile-actions',!!actions&&effective()==='mobile');
    if(actions&&effective()==='mobile'){
      const anchor=view==='analysis'?host.querySelector('.analysis-layout'):view==='financial'?(host.querySelector('.mobile-work-tabs')||host.querySelector('#financialBody')):null;
      if(anchor&&anchor.nextElementSibling!==bar)anchor.after(bar);
      else if(!host.contains(bar))host.append(bar);
    }
    if(actions)for(const [,id]of actions){const button=bar.querySelector(`[data-mobile-action="${id}"]`),original=host.querySelector(`#${id}`);if(id==='cancelPatternSearch'&&running){const liveStop=host.querySelector('[data-live-stop]');button.disabled=!liveStop||liveStop.disabled;}else button.disabled=!!original?.disabled||(id==='financialRefresh'&&(!original||original.parentElement.hidden));}
  }
  function sync(){
    if(!host)return;
    if(sheetTarget&&!sheetTarget.isConnected)closeSheet();
    root.dataset.appLayout=effective();root.dataset.layoutForced=preference||'none';root.dataset.layoutViewport=innerWidth<=767?'narrow':'wide';root.dataset.toolbarCompact=String(innerWidth<1320);
    updateStaticToggle();
    const switcher=document.querySelector('.layout-header-switch');
    if(switcher){const signature=`${effective()}:${innerWidth<=767?'narrow':'wide'}`;if(switcher.dataset.mode!==signature){switcher.dataset.mode=signature;switcher.innerHTML=modeButtons();}}
    const next=identify();if(currentView!==next){closeSheet();currentView=next;}
    const focusNav=host.querySelector('.focus-page-head nav');if(focusNav)focusNav.setAttribute('aria-label',host.dataset.focusKind==='pattern'?tr('검색 화면','Search workflow'):tr('검증 화면','Backtest workflow'));
    settingsOption();if(currentView==='pattern')patternSummary();if(currentView==='backtest')backtestSummary();
    if(currentView==='analysis'){const toolbar=host.querySelector('.analysis-toolbar');if(toolbar&&!toolbar.querySelector('[data-mobile-settings=analysis]'))toolbar.insertAdjacentHTML('beforeend','<button type="button" class="secondary-button ml-analysis-options" data-mobile-settings="analysis">분석 옵션</button>');}
    const homeBar=document.querySelector('#mobileHomeWorkTabs');if(homeBar)homeBar.hidden=currentView!=='home';
    const scope=currentView==='home'?host.parentElement:host;
    const config=configuration(currentView);let bar=currentView==='home'?document.querySelector('#mobileHomeWorkTabs'):host.querySelector('.mobile-work-tabs');
    if(config.length){
      if(!bar){bar=document.createElement('div');bar.className='mobile-work-tabs';bar.setAttribute('role','tablist');bar.setAttribute('aria-label','모바일 작업 화면');if(currentView==='home'){bar.id='mobileHomeWorkTabs';scope.prepend(bar)}else{(host.querySelector('#dataBasis')||host.querySelector('.feature-header,.heading'))?.after(bar);if(!bar.isConnected)host.prepend(bar);}}
      const selected=panels.get(currentView)||config[0][0];panels.set(currentView,selected);
      if(bar.dataset.view!==currentView+':'+root.lang){bar.dataset.view=currentView+':'+root.lang;bar.innerHTML=config.map(([id,label])=>`<button type="button" role="tab" data-mobile-tab="${id}" id="mobileTab-${id}" aria-controls="featureView">${root.lang==='en'?(tabEnglish[id]||label):label}</button>`).join('');}
      const context={pattern:()=>host.querySelector('.feature-header>div>p')?.textContent,backtest:()=>host.querySelector('.btv-reference strong')?.textContent,trade:()=>`대한민국 수출입 · ${host.querySelector('#month')?.selectedOptions[0]?.textContent||''}`}[currentView]?.();
      const contextLabel=bar.querySelector('.mobile-work-context');
      if(context){let label=contextLabel;if(!label){label=document.createElement('div');label.className='mobile-work-context';bar.prepend(label)}if(label.textContent!==context)label.textContent=context;}
      else contextLabel?.remove();
      if(currentView==='trade'){
        const stocks=host.querySelector('#relatedStocks');
        if(stocks){let anchor=tradeStockPositions.get(stocks);if(!anchor){anchor=document.createComment('stock section position');stocks.before(anchor);tradeStockPositions.set(stocks,anchor);}if(effective()==='mobile'&&selected==='stocks'){if(stocks.parentElement.firstElementChild!==stocks)stocks.parentElement.prepend(stocks);}else if(anchor.parentElement&&anchor.nextElementSibling!==stocks)anchor.after(stocks);}
      }
      for(const [id,,selector]of config){scope.querySelectorAll(selector).forEach(node=>node.classList.toggle('ml-inactive',id!==selected));const b=bar.querySelector(`[data-mobile-tab="${id}"]`);b.setAttribute('aria-selected',String(id===selected));b.tabIndex=id===selected?0:-1;}
    }else bar?.remove();
    actionbar(currentView);
    document.querySelectorAll('[data-layout-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layoutChoice===effective())));
    const header=document.querySelector('.topbar');if(header){const size=header.getBoundingClientRect().height;root.style.setProperty('--mobile-header-height',`${size}px`);}
    if(bar&&effective()==='mobile')root.style.setProperty('--mobile-tabs-height',`${bar.getBoundingClientRect().height}px`);
  }
  function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;sync()})}
  function start(){if(adapterReady)return;adapterReady=true;host=document.querySelector('#featureView');
    // The existing #layoutModeToggle remains at the same viewport position in both modes.
    responsiveStyles();sync();
    const bottomNav=document.querySelector('.bottom-nav');
    const all=document.createElement('button');all.type='button';all.className='mobile-all-menu';all.innerHTML=icon('menu')+'<span>전체</span>';all.setAttribute('aria-label','전체 메뉴 열기');all.onclick=()=>document.querySelector('.mobile-menu')?.click();bottomNav?.append(all);
    new MutationObserver(schedule).observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled']});
    document.head.addEventListener('load',e=>{if(e.target.matches?.('link[rel=stylesheet]')){responsiveStyles();schedule();}},true);
    window.addEventListener('language-change',schedule);window.addEventListener('language-rendered',schedule);window.addEventListener('focus-page-change',schedule);
    document.addEventListener('click',event=>{if(effective()==='mobile'&&event.target.closest('[data-candidate-index]'))positions.set('pattern:list',window.scrollY);},{capture:true});
    document.addEventListener('click',event=>{
      const mode=event.target.closest('[data-layout-choice]');if(mode){setMode(mode.dataset.layoutChoice);return}
      const tab=event.target.closest('[data-mobile-tab]');if(tab){if(host.dataset.focusKind){host.focusPages?.show(['results','progress'].includes(tab.dataset.mobileTab)?'results':'search',{push:true});}else selectPanel(tab.dataset.mobileTab);return}
      if(event.target.closest('[data-mobile-sheet-close]')){closeSheet();return}
      const condition=event.target.closest('[data-mobile-settings]');if(condition&&host.dataset.focusKind){host.focusPages?.show('search',{push:true});return;}if(condition){if(condition.dataset.mobileSettings==='analysis')openSheet(host.querySelector('.header-actions'),'분석 옵션');else openSheet(host.querySelector('.pattern-search-controls'),'검색 조건·비교 중요도');return}
      if(effective()==='mobile'&&!host.dataset.focusKind&&event.target.closest('#runSearch,#runBacktest')){closeSheet();selectPanel(event.target.closest('#runSearch')?'results':'progress');}
      const action=event.target.closest('[data-mobile-action]');if(action){const id=action.dataset.mobileAction;
        if(host.dataset.focusKind&&['pattern','backtest'].includes(id)){host.focusPages?.show('search',{push:true});return;}
        if(id==='pattern')openSheet(host.querySelector('.pattern-search-controls'),'검색 조건·비교 중요도');
        else if(id==='backtest')openSheet(host.querySelector('.btv-settings'),'백테스트 실행 조건');
        else if(id==='tools'){selectPanel('chart');host.querySelector('#openTools')?.click();}
        else if(id==='financial-search')openSheet(host.querySelector('.financial-search'),'종목 검색');
        else if(id==='trade-month')openSheet(host.querySelector('.month-control'),'조회 월');
        else if(id==='trade-themes')selectPanel('themes');
        else {closeSheet();if(id==='cancelPatternSearch')host.querySelector('[data-live-stop]')?.click();else host.querySelector(`#${id}`)?.click();if(id==='runSearch')selectPanel('results');if(id==='runBacktest')selectPanel('progress');}
      }
      if(effective()==='mobile'&&event.target.closest('.analysis-detail-link')){panels.set('analysis','evidence');schedule();}
      if(effective()==='mobile'&&event.target.closest('#patternListTab')){const position=positions.get('pattern:list');if(position!==undefined)requestAnimationFrame(()=>window.scrollTo({top:position,behavior:'instant'}));}
    });
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&sheetTarget){event.preventDefault();closeSheet();}
      const tab=event.target.closest('[data-mobile-tab]');if(tab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const config=configuration(currentView),i=config.findIndex(x=>x[0]===tab.dataset.mobileTab),n=event.key==='Home'?0:event.key==='End'?config.length-1:(i+(event.key==='ArrowRight'?1:-1)+config.length)%config.length;selectPanel(config[n][0],true);}
      if(event.key==='Tab'&&sheetTarget){const elements=[...sheetTarget.querySelectorAll('button,input,select,summary,a[href]')].filter(el=>!el.disabled&&el.getClientRects().length),first=elements[0],last=elements.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}}
    });
    window.addEventListener('resize',()=>{root.dataset.appLayout=effective();updateStaticToggle();schedule()});
    window.addEventListener('storage',event=>{if(event.key===key){preference=['mobile','pc'].includes(event.newValue)?event.newValue:null;closeSheet();root.dataset.appLayout=effective();responsiveStyles();sync()}});
  }
  function ready(){start();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
