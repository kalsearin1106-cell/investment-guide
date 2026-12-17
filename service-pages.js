const select=document.querySelector('#serviceLanguage');
function applyLanguage(language){
  const lang=language==='en'?'en':'ko';document.documentElement.lang=lang;
  select.value=lang;
  try{localStorage.setItem('mpl-lang',lang);}catch{}
  const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);
  document.title=(location.pathname.includes('guide')?(lang==='en'?'User guide':'사용 가이드'):(lang==='en'?'Overview':'서비스 소개'))+' · 투자 길잡이';
  for(const a of document.querySelectorAll('a[href]')){
    const target=new URL(a.getAttribute('href'),location.href);
    if(target.origin===location.origin&&!a.getAttribute('href').startsWith('#')&&!/\.(pdf|png|svg)$/.test(target.pathname)){
      target.searchParams.set('lang',lang);a.setAttribute('href',target.pathname+target.search+target.hash);
    }
  }
}
select.addEventListener('change',()=>applyLanguage(select.value));
applyLanguage(document.documentElement.lang);
