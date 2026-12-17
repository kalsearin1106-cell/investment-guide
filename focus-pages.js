import {taskPanes} from './task-panes.js';
// Layout and navigation only. Original inputs, jobs and result renderers stay mounted.
const pair=(ko,en)=>`<span data-locale="ko">${ko}</span><span data-locale="en">${en}</span>`;
export function parseFocusRoute(view){const m=/^(pattern|backtest)\/(search|results)(?:\/([a-zA-Z0-9_-]{1,150}))?$/.exec(view);return m?{kind:m[1],phase:m[2],id:m[3]||null}:null;}
export function mountFocusPages(host,{kind,phase='search',hasResult=()=>false,recordId=()=>null,stock='',onPhase=()=>{}}){
 host.querySelector(':scope>.focus-page-head')?.remove();host.dataset.focusKind=kind;
 const bar=document.createElement('header');bar.className='focus-page-head';
 const title=document.createElement('div');const h=document.createElement('h2'),meta=document.createElement('p');meta.textContent=typeof stock==='function'?'':stock;title.append(h,meta);
 const actions=document.createElement('nav');actions.setAttribute('aria-label',kind==='pattern'?'검색 화면':'검증 화면');
 const setup=document.createElement('button'),result=document.createElement('button');for(const b of [setup,result]){b.type='button';b.className='secondary-button';actions.append(b)}
 setup.innerHTML=pair('조건 수정','Edit conditions');result.innerHTML=pair('결과 보기','View results');bar.append(title,actions);host.prepend(bar);
 const updatePanels=taskPanes(host,bar,kind);
 const api={kind,phase:'',refresh(){if(typeof stock==='function')meta.textContent=stock(api.phase)},show(next,{push=false,url=true}={}){
  if(next==='results'&&!hasResult())next='search';const moved=api.phase!==next;api.phase=next;host.dataset.focusView=next;if(typeof stock==='function')meta.textContent=stock(next);
  setup.setAttribute('aria-current',String(next==='search'));result.setAttribute('aria-current',String(next==='results'));result.disabled=!hasResult();
  h.innerHTML=kind==='pattern'?(next==='search'?pair('패턴 검색 조건','Pattern search conditions'):pair('패턴 검색 결과','Pattern results')):(next==='search'?pair('백테스트 실행 조건','Backtest conditions'):pair('백테스트 결과','Backtest results'));
  if(url){const id=next==='results'?recordId():null;if(id)host.dataset.focusResultId=id;const hash=`#${kind}/${next}${id?'/'+encodeURIComponent(id):''}`;if(location.hash!==hash)history[push?'pushState':'replaceState'](history.state,'',hash);}
  if(moved)host.scrollTop=0;if(moved&&!host.hidden)window.scrollTo({top:0,behavior:'instant'});
  host.querySelectorAll('.ml-inactive').forEach(n=>n.classList.remove('ml-inactive'));onPhase(next);updatePanels(next);window.dispatchEvent(new Event('focus-page-change'));window.dispatchEvent(new Event('resize'));
 }};
 setup.onclick=()=>{api.show('search',{push:true});window.scrollTo({top:0,behavior:'instant'});};result.onclick=()=>{api.show('results',{push:true});window.scrollTo({top:0,behavior:'instant'});};host.focusPages=api;api.show(phase);return api;
}
export function reuseFocusRoute(host,route){if(!host.hidden&&host.dataset.focusKind===route.kind&&host.querySelector(':scope>.focus-page-head')&&(!route.id||host.dataset.focusResultId===route.id)){host.focusPages.show(route.phase,{url:false});return true;}return false;}
