// Presentation only: all rows and chart data come from the completed search.
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pair=(ko,en)=>`<span data-locale="ko">${escape(ko)}</span><span data-locale="en">${escape(en)}</span>`;
export function mountPatternWorkbench(host,rows){
 const splitPage=!!host.closest('[data-focus-kind=pattern]');
 const root=document.documentElement,bar=host.querySelector('.pattern-candidate-bar'),select=host.querySelector('#patternCandidate');
 const workspace=document.createElement('section');workspace.className='pattern-results-workspace pattern-workbench';workspace.setAttribute('aria-label','차트 비교 작업공간');
 workspace.innerHTML=`<header class="workbench-head"><h3>${pair('차트 비교','Chart comparison')} <small>${rows.length}</small></h3><button type="button" class="secondary-button" data-workbench-list aria-expanded="true">${pair('종목 목록 접기','Hide stock list')}</button><button type="button" class="secondary-button" data-workbench-close>${pair('비교창 닫기','Close comparison')}</button></header><section class="pattern-candidate-list"><div class="pattern-list-heading"><h3>${pair('비교 결과','Results')}</h3><span>${rows.length}</span></div><label><span class="sr-only">${pair('후보 목록에서 찾기','Filter candidates')}</span><input type="search" data-workbench-filter maxlength="60" placeholder="목록에서 종목 찾기"></label><div class="pattern-candidate-scroll"></div><button type="button" class="secondary-button" data-workbench-more>${pair('후보 더 보기','Show more candidates')}</button></section><section class="pattern-candidate-detail"><div class="workbench-detail-scroll"></div></section><dialog class="workbench-sheet"><header><h3>${pair('비교할 종목','Select a candidate')}</h3><button type="button" class="secondary-button" data-sheet-close>${pair('닫기','Close')}</button></header></dialog>`;
 const side=workspace.querySelector('.pattern-candidate-list'),detail=workspace.querySelector('.pattern-candidate-detail'),scroll=workspace.querySelector('.workbench-detail-scroll'),sheet=workspace.querySelector('dialog');
 const anchor=document.createComment('candidate list position');side.before(anchor);host.insertBefore(workspace,bar);detail.prepend(bar);
 for(const [id,icon,ko,en]of [['previousCandidate','←','이전','Previous'],['nextCandidate','→','다음','Next']]){const button=bar.querySelector('#'+id);button.classList.add('workbench-arrow');button.innerHTML='<span class="workbench-desktop-label">'+pair(icon+' '+ko,icon+' '+en)+'</span><span class="workbench-mobile-icon" aria-hidden="true">'+icon+'</span>';button.setAttribute('aria-label',root.lang==='en'?en+' candidate':ko+' 후보');}
 const openList=document.createElement('button');openList.type='button';openList.className='secondary-button workbench-mobile-list';openList.innerHTML=pair('후보 목록','Candidates');bar.append(openList);
 const info=document.createElement('details');info.className='workbench-info';info.innerHTML=`<summary>${pair('유사도 해석·검색 조건','Similarity and search conditions')}</summary>`;
 const weights=bar.querySelector(':scope>span');if(weights)info.append(weights);
 for(const node of [host.querySelector('#easyResultSummary'),host.querySelector('#patternScoreEvidence')])if(node)info.append(node);
 scroll.append(info,host.querySelector('#patternComparison'));const actions=host.querySelector('.results-actions');if(actions)scroll.append(actions);
 const launch=document.createElement('button');launch.type='button';launch.className='secondary-button workbench-launch';launch.innerHTML=pair('차트 비교 크게 보기','Expand chart comparison');workspace.before(launch);
 let limit=50,query='',focused=false,previousPageY=0,lastSelected=-1,closed=false,pendingOpen=!splitPage;
 const mobile=()=>root.dataset.appLayout==='mobile'||innerWidth<768;
 function position(){
  const small=mobile();workspace.dataset.mobile=String(small);
  if(small){if(side.parentElement!==sheet)sheet.append(side);}else{if(sheet.open)sheet.close();if(side.parentElement!==workspace)anchor.after(side);}
  const sidebar=document.querySelector('.sidebar'),sb=sidebar?.getBoundingClientRect(),topbar=document.querySelector('.topbar')?.getBoundingClientRect(),bottom=document.querySelector('.bottom-nav');
  const left=!small&&sidebar?.checkVisibility()&&sb.right>0?Math.max(8,sb.right+8):8;
  workspace.style.setProperty('--workbench-left',left+'px');workspace.style.setProperty('--workbench-top',Math.max(8,(topbar?.bottom||0)+8)+'px');
  workspace.style.setProperty('--workbench-bottom',(small&&bottom?.checkVisibility()?Math.max(8,innerHeight-bottom.getBoundingClientRect().top+8):8)+'px');
  side.querySelector('input').placeholder=root.lang==='en'?'Filter candidates':'목록에서 종목 찾기';sheet.setAttribute('aria-label',root.lang==='en'?'Select a comparison candidate':'비교할 후보 종목 선택');for(const option of workspace.querySelectorAll('.workbench-mode-select option')){const value=root.lang==='en'?option.dataset.en:option.dataset.ko;if(option.textContent!==value)option.textContent=value;}
 }
 function open(){if(focused)return;pendingOpen=false;focused=true;previousPageY=scrollY;position();workspace.classList.add('pattern-workbench-focus');root.classList.add('pattern-workbench-open');launch.hidden=true;workspace.querySelector('[data-workbench-close]').innerHTML=pair('비교창 닫기','Close comparison');}
 function close(restore=true){if(sheet.open)sheet.close();focused=false;workspace.classList.remove('pattern-workbench-focus');if(!document.querySelector('.pattern-workbench-focus'))root.classList.remove('pattern-workbench-open');launch.hidden=false;workspace.querySelector('[data-workbench-close]').innerHTML=pair('크게 보기','Expand');if(restore)window.scrollTo({top:previousPageY,behavior:'instant'});}
 function update(){
  const chosen=Number(select.value);openList.innerHTML=pair('후보','Candidate')+' <strong>'+escape(rows[chosen]?.name)+'</strong><span>'+(Number.isFinite(rows[chosen]?.total)?rows[chosen].total.toFixed(1):'—')+'</span>';openList.setAttribute('aria-label',(root.lang==='en'?'Choose a candidate: ':'후보 선택: ')+(rows[chosen]?.name||''));const y=side.querySelector('.pattern-candidate-scroll').scrollTop;
  if(chosen!==lastSelected&&query&&!`${rows[chosen]?.name} ${rows[chosen]?.symbol}`.toLowerCase().includes(query.toLowerCase())){query='';side.querySelector('input').value='';}
  lastSelected=chosen;
  const matches=rows.map((r,i)=>({r,i})).filter(({r})=>!query||`${r.name} ${r.symbol}`.toLowerCase().includes(query.toLowerCase()));
  side.querySelector('.pattern-list-heading>span').textContent=query?matches.length+'/'+rows.length:String(rows.length);
  const selectedPosition=matches.findIndex(x=>x.i===chosen);if(selectedPosition>=limit)limit=selectedPosition+1;
  const list=side.querySelector('.pattern-candidate-scroll');list.innerHTML=matches.slice(0,limit).map(({r,i})=>`<button type="button" class="pattern-candidate-row ${i===chosen?'is-selected':''}" data-candidate-index="${i}" aria-pressed="${i===chosen}"><span class="pattern-candidate-rank">${i+1}</span><span class="pattern-candidate-name"><strong>${escape(r.name)}</strong><small>${escape(r.symbol)} · ${escape(r.market||'')}</small></span><span class="pattern-candidate-score">${Number.isFinite(r.total)?r.total.toFixed(1):'—'}<small>${pair('점 /100','/100')}</small></span></button>`).join('');
  if(!matches.length)list.innerHTML=`<p>${pair('일치하는 후보가 없습니다.','No matching candidates.')}</p>`;
  list.querySelectorAll('[data-candidate-index]').forEach(button=>button.onclick=event=>{const keyboard=event.detail===0;select.value=button.dataset.candidateIndex;select.dispatchEvent(new Event('change'));if(sheet.open){sheet.close();openList.focus({preventScroll:true});}else if(keyboard)list.querySelector(`[data-candidate-index="${select.value}"]`)?.focus({preventScroll:true});});
  list.scrollTop=y;side.querySelector('[data-workbench-more]').hidden=limit>=matches.length;
 }
 side.querySelector('input').oninput=event=>{query=event.target.value;limit=50;update();};side.querySelector('[data-workbench-more]').onclick=()=>{limit+=50;update();};
 workspace.querySelector('[data-workbench-list]').onclick=event=>{const hide=workspace.dataset.listHidden!=='true';workspace.dataset.listHidden=String(hide);event.currentTarget.setAttribute('aria-expanded',String(!hide));event.currentTarget.innerHTML=hide?pair('종목 목록 열기','Show stock list'):pair('종목 목록 접기','Hide stock list');};
 workspace.querySelector('[data-workbench-close]').onclick=()=>{pendingOpen=false;focused?close():open();};launch.onclick=open;openList.onclick=()=>{position();sheet.showModal();};workspace.querySelector('[data-sheet-close]').onclick=()=>sheet.close();
 sheet.addEventListener('close',()=>{if(openList.isConnected&&mobile())openList.focus({preventScroll:true});});
 const resized=()=>position();window.addEventListener('resize',resized,{passive:true});
 const language=new MutationObserver(position);language.observe(root,{attributes:true,attributeFilter:['data-app-layout','lang']});
 const bounds=new ResizeObserver(position);for(const node of [document.querySelector('.sidebar'),document.querySelector('.topbar')])if(node)bounds.observe(node);
 const unavailable=()=>workspace.closest('[hidden]')||!workspace.checkVisibility();
 const lifecycle=new MutationObserver(()=>{
  if(!workspace.isConnected){close(false);closed=true;language.disconnect();bounds.disconnect();lifecycle.disconnect();window.removeEventListener('resize',resized);}
  else if(focused&&unavailable()){pendingOpen=true;close(false);}
  else if(pendingOpen&&!unavailable())open();
 });lifecycle.observe(document.querySelector('main'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','data-focus-view']});
 if(splitPage){scroll.append(info);const actions=host.closest('#featureView')?.querySelector('.focus-page-head nav');if(actions){actions.querySelector('[data-focus-expand]')?.remove();const button=document.createElement('button');button.type='button';button.className='secondary-button';button.dataset.focusExpand='';button.innerHTML='<span class="material-symbols-rounded" aria-hidden="true">fullscreen</span><span class="sr-only">'+pair('크게 보기','Expand')+'</span>';button.setAttribute('aria-label',root.lang==='en'?'Expand chart comparison':'차트 비교 크게 보기');button.onclick=()=>workspace.querySelector('[data-workbench-close]').click();actions.append(button);}}
 update();if(splitPage){workspace.querySelector('[data-workbench-close]').innerHTML=pair('크게 보기','Expand');const edit=document.createElement('button');edit.type='button';edit.className='secondary-button';edit.dataset.focusEdit='';edit.innerHTML=pair('검색 조건','Search conditions');edit.onclick=()=>host.closest('#featureView').focusPages?.show('search',{push:true});workspace.querySelector('.workbench-head').append(edit);}else open();
 return ()=>{if(!closed)update();};
}
export function compactPatternComparison(host){
 if(!host.closest('.pattern-workbench'))return;
 const tools=host.querySelector('.pv-tools');if(!tools)return;
 const modeControl=document.createElement('label');modeControl.className='workbench-mode-control';const modeSelect=document.createElement('select');modeSelect.className='workbench-mode-select';modeSelect.setAttribute('aria-label',document.documentElement.lang==='en'?'Chart view':'차트 보기 방식');
 for(const [value,ko,en]of [['candles','캔들·지표','Candles & indicators'],['line','모양 비교','Compare shapes'],['overlay','가격 흐름 겹침','Overlay price flow']]){const option=document.createElement('option');option.value=value;option.dataset.ko=ko;option.dataset.en=en;option.textContent=document.documentElement.lang==='en'?en:ko;modeSelect.append(option);}
 modeSelect.value=host.dataset.patternChartMode||'candles';modeSelect.onchange=()=>host.querySelector('[data-mode="'+modeSelect.value+'"]').click();modeControl.append(modeSelect);tools.prepend(modeControl);host._workbenchModeController?.abort();const modeController=new AbortController();host._workbenchModeController=modeController;host.addEventListener('click',event=>{const button=event.target.closest('[data-mode]');if(button)modeSelect.value=button.dataset.mode;},{signal:modeController.signal});
 const options=document.createElement('details');options.className='workbench-chart-options';options.innerHTML=`<summary>${pair('지표 설정','Indicators')}</summary><div></div>`;
 tools.querySelectorAll(':scope>label:not(.workbench-mode-control)').forEach(label=>options.querySelector('div').append(label));tools.append(options);
 const guide=document.createElement('details');guide.className='workbench-chart-guide';guide.innerHTML=`<summary>${pair('차트 보는 법','How to read the charts')}</summary>`;const hint=host.querySelector('.pv-hint');if(hint)guide.append(hint);guide.insertAdjacentHTML('beforeend',`<p>${pair('겹쳐보기에서 종목명을 누르면 해당 선을 강조합니다. 기간과 가격 기준은 종목별로 확인하세요.','In overlay view, select a stock name to highlight its line. Check each stock’s dates and price basis.')}</p>`);host.append(guide);
}
