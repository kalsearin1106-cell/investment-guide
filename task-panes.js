// Keep the original inputs, result nodes and handlers in their own task.
// A view change only switches the visible panels; it never reruns a query.
const groups={
 pattern:{
  search:[['setup','검색 조건','Conditions'],['period','주기·구간','Period'],['source','기준 차트','Chart']],
  results:[['compare','후보 비교','Compare'],['basis','점수·검색 근거','Scoring']]
 },
 backtest:{
  search:[['setup','검증 조건','Conditions'],['period','주기·가중치','Period & weights'],['source','기준 차트','Chart']],
  results:[['overview','성과 요약','Summary'],['compare','비교 차트','Chart'],['cases','사례 목록','Cases'],['basis','계산 근거','Basis']]
 }
};
const memory=new WeakMap();
export function taskPanes(host,bar,kind){
 const root=kind==='pattern'?host.querySelector('.pattern-easy-workspace'):host.querySelector(':scope>.btv');
 if(!root)return ()=>{};
 const first=root.querySelector(kind==='pattern'?'#runSearch':'#runBacktest');
 const actions=first.closest('.results-actions');
 actions.classList.add('task-run');root.prepend(actions);
 const line=document.createElement('div');line.className='task-rail';
 const tabs=document.createElement('div');tabs.className='task-panes';tabs.setAttribute('role','group');
 line.append(tabs);bar.append(line);
 let phase='',picked='',signature='';
 const current=memory.get(root)||{};
 memory.set(root,current);
 function open(name){
  const changed=picked!==name;
  picked=name;current[phase]=name;host.dataset.taskPane=name;
  for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.pane===name));
  if(changed){
   host.scrollTop=0;
   for(const el of host.querySelectorAll('.task-body,#btOutput,#patternResults,.btv-settings,.btv-reference,.pattern-reference,.pattern-search-controls'))el.scrollTop=0;
   window.dispatchEvent(new Event('resize'));
  }
 }
 function update(next=phase){
  if(!bar.isConnected||!next)return;
  phase=next;
  const pattern=kind==='pattern',results=next==='results';
  const output=host.querySelector(pattern?'#patternResults':'#btOutput');
  const canCompare=!!output?.querySelector(pattern?'.pattern-workbench':'.btv-detail');
  const ready=!!output?.querySelector(pattern?'.pattern-workbench':'.btv-summary');
  const busy=pattern?!!host.querySelector('.pattern-search-live'):!!root.querySelector('#btLoading:not([hidden])');
  const list=groups[kind][next].filter(([id])=>!results||(ready&&!busy&&(canCompare||!['cases','compare'].includes(id))));
  const key=next+list.map(x=>x[0]).join();
  if(key!==signature){
   signature=key;tabs.replaceChildren();
   for(const [id,ko,en] of list){
    const b=document.createElement('button');b.type='button';b.dataset.pane=id;
    b.innerHTML='<span data-locale="ko">'+ko+'</span><span data-locale="en">'+en+'</span>';
    b.onclick=()=>open(id);tabs.append(b);
   }
   const preferred=current[phase];
   open(list.some(x=>x[0]===preferred)?preferred:list[0]?.[0]||'progress');
  }
  line.hidden=!list.length;
 }
 const output=host.querySelector(kind==='pattern'?'#patternResults':'#btOutput');
 const observer=new MutationObserver(()=>{if(!bar.isConnected){observer.disconnect();return}update()});
 observer.observe(output,{childList:true});
 if(kind==='backtest'){
  observer.observe(root.querySelector('#btLoading'),{attributes:true,attributeFilter:['hidden']});
  root.onclick=e=>{if(e.target.closest('[data-bt-case]')&&phase==='results')open('compare')};
 }
 return update;
}
