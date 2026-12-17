// Before paint: show only the selected language, even when module loading is delayed.
(()=>{let saved;try{saved=localStorage.getItem('mpl-lang');}catch{}const query=new URLSearchParams(location.search).get('lang');document.documentElement.lang=(query||saved)==='en'?'en':'ko';})();
