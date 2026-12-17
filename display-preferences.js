// Apply the existing browser preference before the first stylesheet paints.
(() => {
  const sizes=[16,18,22,26,32];
  let size=18;
  try {
    const saved=Number(localStorage.getItem('mpl-display-font-size'));
    if(sizes.includes(saved))size=saved;
  } catch {}
  const root=document.documentElement;
  let layout=null,lang='ko';
  const requested=new URLSearchParams(location.search);
  layout=requested.get('layout');lang=requested.get('lang')||'ko';
  try{layout ||= localStorage.getItem('mpl-display-layout');if(!requested.has('lang'))lang=localStorage.getItem('mpl-lang')||'ko';}catch{}
  root.dataset.appLayout=['mobile','pc'].includes(layout)?layout:(innerWidth<=767?'mobile':'pc');
  root.dataset.toolbarCompact=String(innerWidth<1320);root.dataset.layoutForced=['mobile','pc'].includes(layout)?layout:'none';root.dataset.layoutViewport=innerWidth<=767?'narrow':'wide';root.lang=lang==='en'?'en':'ko';
  root.dataset.readingSize=String(size);
  root.style.setProperty('--reading-size',size+'px');
  root.style.setProperty('--reading-scale',String(size/16));
})();
