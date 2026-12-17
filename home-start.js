import { initSearchMarketControls, marketOptionsHtml } from './market-search.js';

(() => {
  const form = document.querySelector('#homeStartForm');
  if (!form) return;
  const market = form.querySelector('#homeStartMarket');
  const input = form.querySelector('input[type="search"]');
  const status = document.querySelector('#homeStartStatus');
  let pending=null;
  const begin=detail=>window.dispatchEvent(new CustomEvent('begin-stock-analysis',{detail}));
  window.addEventListener('analysis-ready',()=>{
    if(!pending)return;
    const detail=pending;pending=null;status.textContent='';begin(detail);
  });
  form.parentElement?.querySelector('.home-examples')?.addEventListener('click',event=>{
    const code=event.target.closest('[data-sample]')?.dataset.sample;
    if(!code)return;
    market.value='UNIFIED';market.dispatchEvent(new Event('change',{bubbles:true}));input.value=code;form.requestSubmit();
  });
  market.innerHTML = marketOptionsHtml();
  initSearchMarketControls();
  market.addEventListener('change', () => { status.textContent = ''; });
  input.addEventListener('input', () => { status.textContent = ''; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = input.value.trim();
    const detail={query,market:market.value,autoOpenSingle:true};
    if(!window.mplAnalysisReady){pending=detail;status.textContent='분석 화면을 준비하고 있습니다.';}
    begin(detail);
  });
})();
