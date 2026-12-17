import { createRecordId } from './browser-id.js';
import { account, persist } from './account.js';
import { trackFeatureUsage } from './usage.js';
import { emptyPortfolio, evaluatePortfolio, validatePortfolio, addHoldingPurchase } from './portfolio-model.js';
import { openPortfolioHistory } from './portfolio-history.js';
import { getSearchMarket, marketOptionsHtml, syncSearchMarketControls } from './market-search.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
const amount = value => value === null ? '—' : new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(value);
const won = value => value === null ? '—' : `${amount(value)}원`;
const percent = value => value === null ? '—' : `${amount(value)}%`;
const time = value => value ? new Date(value).toLocaleString('ko-KR') : '미등록';
const signed = value => `${value > 0 ? '+' : value < 0 ? '−' : ''}${amount(Math.abs(value))}`;
const gainText = (value, currency) => value === null ? '현재가 조회 후 표시' : `${value > 0 ? '평가이익' : value < 0 ? '평가손실' : '손익 없음'} ${signed(value)}${currency === 'KRW' ? '원' : ' ' + currency}`;
const gainClass = value => value === null || value === 0 ? '' : value > 0 ? 'portfolio-profit' : 'portfolio-loss';
const portfolio = () => account.data.portfolio ??= emptyPortfolio();
let liveFx = null, fxRequest = null, fxTimer = null;
const valuationPortfolio = () => ({ ...portfolio(), fx:liveFx || portfolio().fx });
const priceAttempts = new Map();
async function loadFx(force = false) {
  if (!force && liveFx && Date.now() < Math.min(Date.parse(liveFx.validUntil),Date.parse(liveFx.updatedAt)+60000)) return liveFx;
  if (fxRequest) return fxRequest;
  fxRequest = (async () => {
    const response = await fetch('/api/exchange-rate', {cache:'no-store',signal:AbortSignal.timeout(12000)});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || '환율 조회 실패');
    validatePortfolio({ ...portfolio(), fx:data });
    if (data.source !== 'toss' || data.basis !== 'midRate' || !Number.isFinite(Date.parse(data.asOf)) || !Number.isFinite(Date.parse(data.validUntil))) throw new Error('환율 응답을 확인하지 못했습니다.');
    liveFx = data; return data;
  })();
  try {return await fxRequest;} finally {fxRequest = null;}
}
async function fetchHoldingPrice(item) {
  const response = await fetch(`/api/chart?symbol=${encodeURIComponent(item.symbol)}&count=20`, {cache:'no-store',signal:AbortSignal.timeout(15000)});
  const payload = await response.json(), current = payload.current;
  const value = current?.lastPrice === null || current?.lastPrice === undefined ? NaN : Number(current.lastPrice);
  if (!response.ok || payload.preview || !Number.isFinite(value) || value < 0 || !Number.isFinite(Date.parse(current?.timestamp)) || current.currency !== item.currency || payload.symbol !== item.symbol) throw new Error('가격 조회 실패');
  return {value,source:'chart',asOf:current.timestamp,updatedAt:new Date().toISOString(),failed:false};
}
const colors = ['#2563eb', '#c2410c', '#0f766e', '#7c3aed', '#be185d', '#a16207', '#0369a1', '#4d7c0f', '#4338ca', '#a21caf', '#b91c1c', '#475569'];
const chartColor = index => colors[index] || `hsl(${(index * 137.508) % 360} 65% 36%)`;
const chartLabelColor = index => {
  const color = colors[index];
  if (!color) return '#fff';
  const [r,g,b] = color.slice(1).match(/../g).map(value => {
    const channel = parseInt(value,16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126*r + .7152*g + .0722*b > .179 ? '#172b4d' : '#fff';
};

export function portfolioSummary() {
  const p = valuationPortfolio(), value = evaluatePortfolio(p);
  return `<section class="my-section card portfolio-preview"><div><span class="section-kicker">MY PORTFOLIO</span><h3>나의 포트폴리오</h3><p>${p.holdings.length ? `보유 ${p.holdings.length}종목 · ${value.complete ? '등록 총자산' : '확인된 자산 소계 · 부분 평가'} ${won(value.total)}` : '보유 주식과 현금을 등록하고 자산 구성을 확인하세요.'}</p><small>현재 PC에 계정별 저장 · KRW 기준 · 잔고 직접 입력</small></div><button class="primary-button" id="openPortfolio">포트폴리오 관리</button></section>`;
}

function chart(title, groups, denominator, valid) {
  const rows = Object.entries(groups).map(([label,value]) => [label, typeof value === 'object' ? value.value : value]).sort((a,b) => b[1]-a[1]);
  const ready = valid && denominator > 0;
  let offset = 0;
  const segments = rows.map(([label,value],index) => {
    const share = ready ? value/denominator : 0, start = offset;
    offset += share; if (!ready || value <= 0) return '';
    const angle = (start+share/2)*2*Math.PI-Math.PI/2;
    const from = start*2*Math.PI-Math.PI/2, to = offset*2*Math.PI-Math.PI/2;
    const radius = 108, point = a => `${120+radius*Math.cos(a)} ${120+radius*Math.sin(a)}`;
    const path = share >= 1 - 1e-12 ? 'M 120 12 A 108 108 0 1 1 120 228 A 108 108 0 1 1 120 12 Z' : `M 120 120 L ${point(from)} A 108 108 0 ${share > .5 ? 1 : 0} 1 ${point(to)} Z`;
    const labelRadius = share >= 1 - 1e-12 ? 0 : share < .1 ? 84 : 66;
    return `<path class="portfolio-slice" data-chart-item="${index}" d="${path}" fill="${chartColor(index)}" stroke="${chartColor(index)}" tabindex="0" role="button" aria-label="${esc(label)} · ${won(value)} · ${percent(share*100)}"></path>${share >= .04 ? `<text x="${120+labelRadius*Math.cos(angle)}" y="${120+labelRadius*Math.sin(angle)}" text-anchor="middle" dominant-baseline="middle" class="portfolio-slice-label" style="fill:${chartLabelColor(index)};font-size:${share >= .2 ? 23 : share >= .1 ? 19 : 13}px">${amount(Math.round(share*1000)/10)}%</text>` : ''}`;
  }).join('');
  return `<article class="card portfolio-chart"><h3>${title}</h3><p class="portfolio-chart-hint">금액이 큰 순서 · 원형 조각이나 범례를 선택하세요</p><div class="portfolio-donut ${ready ? '' : 'empty'}"><svg viewBox="0 0 240 240" aria-label="${esc(title)}"><circle cx="120" cy="120" r="108" fill="#e2e8f0"></circle>${segments}</svg><div class="portfolio-chart-center"><small data-chart-caption>${ready ? '합계 · KRW' : valid ? '등록 자산 없음' : '환율 조회 대기'}</small><strong data-chart-total data-total="${esc(won(denominator))}">${ready ? won(denominator) : '—'}</strong><span data-chart-share>${ready ? '100%' : '—'}</span></div></div>${!valid ? '<p>환율이 확인된 후 전체 구성을 표시합니다.</p>' : ''}<div class="portfolio-chart-table"><table><thead><tr><th>구분</th><th>금액</th><th>비중</th></tr></thead><tbody>${rows.map(([label,value],index) => `<tr data-chart-item="${index}" data-label="${esc(label)}" data-amount="${esc(won(value))}" data-share="${esc(percent(ready ? value/denominator*100 : null))}" tabindex="0"><th><span class="portfolio-dot" style="background:${chartColor(index)}"></span>${esc(label)}</th><td>${won(value)}</td><td><strong>${percent(ready ? value/denominator*100 : null)}</strong></td></tr>`).join('')}</tbody></table></div></article>`;
}

function bindCharts(host) {
  host.querySelectorAll('.portfolio-chart').forEach(card => {
    const select = target => {
      const index = target.dataset.chartItem, row = card.querySelector(`tr[data-chart-item="${index}"]`);
      if (!row) return;
      card.querySelectorAll('[data-chart-item]').forEach(item => item.classList.toggle('chart-selected',item.dataset.chartItem === index));
      card.classList.add('chart-active');
      card.querySelector('[data-chart-caption]').textContent = row.dataset.label.includes(' ·') ? row.dataset.label.split(' ·')[0] + ')' : row.dataset.label;
      card.querySelector('[data-chart-total]').textContent = row.dataset.amount;
      card.querySelector('[data-chart-share]').textContent = row.dataset.share;
    };
    card.querySelectorAll('[data-chart-item]').forEach(item => {
      item.onpointerenter = () => select(item); item.onfocus = () => select(item); item.onclick = () => select(item);
      item.onkeydown = event => {if (['Enter',' '].includes(event.key)) {event.preventDefault();select(item);}};
    });
  });
}

export function openPortfolio(host, { back, analyze, search }) {
  host.classList.remove('portfolio-history');
  host.classList.add('portfolio-manager');
  const p = valuationPortfolio(), v = evaluatePortfolio(p);
  host.innerHTML = `<button class="back-button" id="portfolioBack">← 마이페이지</button><div class="feature-header"><div><span class="section-kicker">MY PORTFOLIO</span><h2>나의 포트폴리오</h2><p>직접 등록한 주식과 현금의 구성 · KRW 기준</p></div><div class="mypage-actions"><button class="primary-button" id="addHolding">주식 등록</button><button class="secondary-button" id="editCash">현금 입력</button><button class="secondary-button" id="editFx">환율 새로고침</button></div></div>
    <p class="portfolio-basis">환율: ${p.fx ? `1 USD = ${won(p.fx.rate)} · 적용일 ${esc(p.fx.date)} · ${p.fx.source === 'toss' ? '매매기준율 · 기준 ' + time(p.fx.asOf) : '이전 수동 환율'}` : '자동 조회 중'} · 가격은 종목별 기준 시각을 적용합니다.</p><p id="fxStatus" class="portfolio-basis" role="status"></p><div id="portfolioEditor"></div>
    ${v.missing.length ? `<article class="card portfolio-missing"><strong>부분 평가 · 확인된 자산 소계만 표시합니다.</strong><p>${v.missing.map(esc).join(' / ')}</p><p>등록된 자산만 계산합니다. USD 자산은 환율 조회가 완료되면 원화로 반영합니다.</p></article>` : ''}
    ${v.costBased ? '<p class="portfolio-basis">현재가를 아직 받지 못한 종목은 수량 × 평균 매수가로 즉시 구성에 반영합니다. 매수가 기준 금액이며 평가손익은 현재가 조회 후 표시합니다.</p>' : ''}<p class="portfolio-basis">미등록 현금은 자산에 포함하지 않습니다. 등록한 주식·현금만으로 구성을 계산합니다.</p><div class="portfolio-summary">${[[v.complete ? '등록 총자산' : '확인된 자산 소계', won(v.total)], [v.stocksComplete ? '주식 평가금액' : '확인된 주식 소계', won(v.stockTotal)], [v.cash.every(item => item.value !== null) ? '현금 평가금액 / 전체 비중' : '확인된 현금 소계 / 전체 비중', `${won(v.cashTotal)} / ${percent(v.cashShare)}`], ['미실현 손익 · 원화 참고값', v.gainComplete ? gainText(v.gain, 'KRW') : '현재가 조회 후 표시', v.gainComplete ? gainClass(v.gain) : '']].map(([label,value,tone]) => `<article class="card"><span>${label}</span><strong class="${tone || ''}">${value}</strong></article>`).join('')}</div>
    <details class="workspace-note" id="portfolioReading"><summary>${v.complete&&v.total>0&&v.top?'비중 1위 '+esc(v.top.name)+' · 등록 자산의 '+percent(v.share(v.top.value,v.total)):v.complete&&v.total>0?'주식 보유 내역 없음 · 현금만 등록됨':v.complete?'현금과 주식을 등록하면 자산 비중을 비교합니다.':'평가 자료 부족 · 전체 비중 산출 보류'}</summary><p>${v.complete&&v.total>0?'주식 '+percent(v.share(v.stockTotal,v.total))+' · 현금 '+percent(v.cashShare)+(v.top?' · 상위 '+v.topCount+'개 종목 합계 '+percent(v.topShare):''):'전체 현금과 종목별 평가 가격, 환율을 확인하세요.'} ${v.costBased?'일부 평가금액에 매수가를 사용했습니다.':''} 아래 필터와 무관하게 전체 등록 자산을 기준으로 합니다.</p></details>
    <div class="portfolio-charts">${chart('전체 자산 구성 · 총자산 대비', { '국내 주식':v.regions.domestic, '해외 주식':v.regions.overseas, '현금':v.cashTotal }, v.total, v.complete)}${chart('대표 테마 구성 · 주식 내 비중', v.themes, v.stockTotal, v.stocksComplete)}</div>
    <section class="portfolio-stock-chart">${chart('종목별 구성 · 주식 내 비중', Object.fromEntries(v.holdings.map(item => [`${item.name} (${item.symbol} · ${item.market} · ${item.currency})`,item.value ?? 0])), v.stockTotal, v.stocksComplete)}</section>
    <details class="card portfolio-extra"><summary>국내/해외·통화별 구성 더 보기</summary>
    <div class="portfolio-charts">${chart('국내/해외 구성 · 주식 내 비중', { '국내':v.regions.domestic, '해외':v.regions.overseas }, v.stockTotal, v.stocksComplete)}${chart('통화별 구성 · 현금 포함 총자산 대비', v.currencies, v.total, v.complete)}</div></details>
    <article class="card portfolio-insights"><h3>구성과 집중도</h3><p>${v.top && v.complete && v.total > 0 ? `가장 큰 종목은 ${esc(v.top.name)} (${percent(v.share(v.top.value,v.total))}), 상위 ${v.topCount}개 종목은 전체 등록 자산의 ${percent(v.topShare)}입니다.` : '종목을 등록하면 구성과 집중도를 표시합니다.'}</p><p>${v.stocksComplete && v.stockTotal > 0 ? (() => { const largest = Object.entries(v.themes).sort((a,b) => b[1].value-a[1].value)[0]; return `주식 내 국내 ${percent(v.regions.domestic/v.stockTotal*100)} · 해외 ${percent(v.regions.overseas/v.stockTotal*100)}. 가장 큰 대표 테마는 ${esc(largest[0])} (${percent(largest[1].value/v.stockTotal*100)})입니다.`; })() : '주식 평가 가격·환율을 입력하면 테마와 지역 구성을 확인할 수 있습니다.'}</p><small>표시 통화 구성이며 기업의 전체 환율 위험을 측정하지 않습니다. 손익은 실현손익·배당·수수료·세금·환차손익을 포함하지 않습니다. 표시값은 반올림합니다.</small></article>
    <section class="my-section"><div class="section-heading"><h3>보유 종목 (${p.holdings.length})</h3><button class="secondary-button" id="refreshPrices">조회 가능한 종목 가격 갱신</button></div><p id="priceStatus" role="status"></p><div class="portfolio-filters"><label>지역<select id="regionFilter"><option value="">전체</option><option value="domestic">국내</option><option value="overseas">해외</option></select></label><label>대표 테마<select id="themeFilter"><option value="">전체</option><option value="미분류">미분류</option>${p.themes.map(t => `<option>${esc(t)}</option>`).join('')}</select></label><label>종목·태그 검색<input id="holdingFilter" type="search" placeholder="종목명, 코드, 보조 태그"></label></div><div class="holding-order"><label>정렬 <select id="holdingOrder"><option value="asSaved">등록 순서</option><option value="value">평가금액 큰 순</option><option value="returnRate">수익률 높은 순</option><option value="loss">수익률 낮은 순</option><option value="name">종목명 순</option></select></label><button class="secondary-button" type="button" id="clearHoldingFilters">필터 초기화</button></div><div id="holdingsList"></div></section>
    <section class="my-section card"><div class="section-heading"><h3>대표 테마 관리</h3><button class="secondary-button" id="manageThemes">테마 추가·수정·삭제</button></div><div class="result-table-wrap"><table><thead><tr><th>대표 테마</th><th>국내</th><th>해외</th><th>합계</th><th>주식 내 비중</th></tr></thead><tbody>${Object.entries(v.themes).map(([theme,item]) => `<tr><th>${esc(theme)}</th><td>${won(item.domestic)}</td><td>${won(item.overseas)}</td><td>${won(item.value)}</td><td>${percent(v.share(item.value,v.stockTotal,v.stocksComplete))}</td></tr>`).join('')}</tbody></table></div><p>미지정 종목은 미분류로 집계합니다. 현금은 테마에 포함하지 않습니다.</p><h4>보조 태그 노출 · 주식 내 비중 (중복 가능)</h4><p>${Object.entries(v.tags).map(([tag,value]) => `${esc(tag)} ${percent(v.share(value,v.stockTotal,v.stocksComplete))}`).join(' · ') || '등록된 보조 태그 없음'}</p></section>
    <section class="my-section card"><h3>등록 현금</h3><div class="result-table-wrap"><table><thead><tr><th>통화</th><th>잔액</th><th>원화 평가금액</th><th>입력 시각</th></tr></thead><tbody>${v.cash.map(item => `<tr><th>${item.currency}</th><td>${item.amount === undefined ? '미등록 · 자산에 포함 안 함' : amount(item.amount)}</td><td>${won(item.value)}</td><td>${time(item.updatedAt)}</td></tr>`).join('')}</tbody></table></div><p>현금은 주식 수량 변경에 따라 자동으로 증감하지 않습니다.</p></section><p class="portfolio-basis">계정 자료는 현재 PC에 저장됩니다. 증권앱 자동 연동·다른 PC 동기화는 후속 기능입니다.</p>`;
  const holdingsSection = host.querySelector('#holdingsList').closest('section');
  host.querySelector('.portfolio-summary').after(holdingsSection);
  const details = document.createElement('details'); details.className = 'card portfolio-analysis-details';
  details.innerHTML = '<summary>자산 구성과 분석 보기</summary>';
  const charts = host.querySelector('.portfolio-charts');
  charts.before(details);
  for (const node of [charts, host.querySelector('.portfolio-stock-chart'), host.querySelector('.portfolio-extra'), host.querySelector('.portfolio-insights')]) details.append(node);
  const rerender = () => openPortfolio(host, { back, analyze, search });
  const historyButton = document.createElement('button');
  historyButton.id = 'openPortfolioHistory'; historyButton.className = 'secondary-button'; historyButton.textContent = '변화 기록';
  host.querySelector('.feature-header .mypage-actions').append(historyButton);
  historyButton.onclick = () => {
    clearTimeout(fxTimer);
    openPortfolioHistory(host, { back: rerender, currentPortfolio: () => structuredClone(valuationPortfolio()) });
  };
  bindCharts(host);
  clearTimeout(fxTimer);
  const fxMarker = host.querySelector('#fxStatus');
  const refreshFx = async (force = false) => {
    if (!fxMarker.isConnected) return;
    const preview = new URLSearchParams(location.search).has('preview');
    if (preview) {fxMarker.textContent = '데모 모드 · 환율과 가격은 테스트 값입니다.';return;}
    fxMarker.textContent = '환율 자동 조회 중…';
    try {
      const previous = liveFx;
      await loadFx(force);
      if (!fxMarker.isConnected) return;
      if (previous !== liveFx && !account.error) {portfolio().fx = liveFx;await persist();}
      if (!fxMarker.isConnected) return;
      if (previous !== liveFx && !host.querySelector('#portfolioEditor form')) {rerender();return;}
      fxMarker.textContent = `매매기준율 자동 적용 · 1 USD = ${won(liveFx.rate)} · 기준 ${time(liveFx.asOf)} · 1분마다 갱신`;
    } catch (error) {if (fxMarker.isConnected) fxMarker.textContent = `${error.message} · ${liveFx || portfolio().fx ? '이전 환율을 유지합니다.' : 'USD 자산은 현지통화로 먼저 표시합니다.'}`;}
    finally {if (fxMarker.isConnected) fxTimer = setTimeout(() => refreshFx(),60000);}
  };
  void refreshFx();
  if (v.costBased && !new URLSearchParams(location.search).has('preview')) {
    void (async () => {
      let changed = false;
      for (const item of p.holdings.filter(item => !item.price)) {
        const key = `${item.id}:${item.updatedAt}`;
        if (Date.now()-(priceAttempts.get(key) || 0)<60000) continue;
        priceAttempts.set(key,Date.now());
        try {
          const price = await fetchHoldingPrice(item);
          const current = portfolio().holdings.find(holding => holding.id === item.id);
          if (current && current.updatedAt === item.updatedAt && !current.price) {current.price = price;changed = true;}
        } catch { /* Keep the explicitly labeled cost basis. */ }
      }
      if (changed) {try {if (liveFx) portfolio().fx = liveFx;await persist();if (fxMarker.isConnected && !host.querySelector('#portfolioEditor form')) rerender();} catch (error) {if (fxMarker.isConnected) fxMarker.textContent = error.message;}}
    })();
  }
  host.querySelector('#portfolioBack').onclick = back;
  const editor = host.querySelector('#portfolioEditor');
  const saveForm = (form, update) => {
    form.querySelector('[data-cancel]').onclick = () => editor.replaceChildren();
    form.onsubmit = async event => {
      event.preventDefault(); const button = form.querySelector('[type="submit"]'); button.disabled = true;
      const previous = portfolio(); let draft;
      try { draft = structuredClone(previous); if (liveFx) draft.fx = liveFx; update(draft, form); validatePortfolio(draft); account.data.portfolio = draft; await persist(); trackFeatureUsage('portfolio','save'); rerender(); }
      catch (error) { if (account.data.portfolio === draft) account.data.portfolio = previous; form.querySelector('[data-form-status]').textContent = error.message; button.textContent = '저장 재시도'; }
      finally { button.disabled = false; }
    };
  };
  const formShell = (title, content) => {
    editor.innerHTML = `<form class="card journal-form portfolio-form"><h3>${title}</h3>${content}<p role="status" data-form-status></p><div class="mypage-actions"><button class="primary-button" type="submit">저장</button><button class="secondary-button" type="button" data-cancel>닫기</button></div></form>`;
    editor.scrollIntoView({ behavior: 'smooth', block: 'start' }); return editor.querySelector('form');
  };
  const input = (name, label, value = '', type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  const holdingEditor = (item = {}) => {
    const holdingId = item.id || createRecordId();
    const form = formShell(item.id ? '보유 종목 수정' : '주식 등록', `<div class="portfolio-search"><label>시장<select data-stock-market aria-label="검색할 시장 선택">${marketOptionsHtml({includeGlobal:false})}</select></label><label>지원 종목 검색<input name="stockSearch" type="search" placeholder="종목명 또는 티커"></label><button class="secondary-button" type="button" id="searchPortfolioStock">검색</button><div class="stock-options"></div></div><p>검색에 없는 종목은 아래 정보를 직접 입력하세요. 등록 자체는 시세·차트 지원을 의미하지 않습니다.</p><div class="portfolio-inputs">${input('name','종목명',item.name,'text','required maxlength="100"')}${input('symbol','코드 / 티커',item.symbol,'text','required maxlength="50"')}${input('market','상장 시장',item.market,'text','required maxlength="60" placeholder="KOSPI, NASDAQ 등"')}${input('country','상장 국가',item.country,'text','required maxlength="60"')}<label>상장 지역<select name="region"><option value="domestic" ${item.region === 'domestic' ? 'selected' : ''}>국내</option><option value="overseas" ${item.region === 'overseas' ? 'selected' : ''}>해외</option></select></label><label>거래 통화<select name="currency"><option ${item.currency === 'KRW' ? 'selected' : ''}>KRW</option><option ${item.currency === 'USD' ? 'selected' : ''}>USD</option></select></label>${input('quantity','보유 수량 (소수점 허용)',item.quantity,'number','required min="0.000000000001" step="any"')}${input('averageCost','1주당 평균 매수가 · 거래 통화',item.averageCost,'number','required min="0" step="any"')}${input('price','평가 가격 · 거래 통화 (미입력 가능)',item.price?.value,'number','min="0" step="any"')}<label>대표 테마<select name="theme"><option value="">미분류</option>${p.themes.map(theme => `<option ${item.theme === theme ? 'selected' : ''}>${esc(theme)}</option>`).join('')}</select></label>${input('tags','보조 태그 (쉼표 구분)',item.tags?.join(', '),'text','maxlength="1200"')}</div><label>메모<textarea name="memo" rows="2" maxlength="4000">${esc(item.memo)}</textarea></label><small>평가 가격을 입력·변경하면 수동 가격과 입력 시각을 기록합니다. 평균 매수가 0이면 수익률은 계산하지 않습니다.</small>`);
    syncSearchMarketControls(form);
    const searchInput = form.elements.stockSearch;
    const searchButton = form.querySelector('#searchPortfolioStock');
    const options = form.querySelector('.stock-options');
    const searchMessage = document.createElement('p'); searchMessage.className = 'portfolio-search-status'; searchMessage.setAttribute('role', 'status');
    searchMessage.textContent = '종목명이나 코드를 입력하면 자동으로 검색합니다. Enter 또는 검색 버튼도 사용할 수 있습니다.';
    options.before(searchMessage);
    searchInput.autocomplete = 'off'; searchInput.setAttribute('aria-label', '보유 주식 종목 검색');
    let timer, controller, searchVersion = 0;
    const runSearch = async () => {
      clearTimeout(timer); controller?.abort(); const version = ++searchVersion;
      const query = searchInput.value.trim(); options.replaceChildren();
      const market = form.querySelector('[data-stock-market]').value;
      if (!market) { searchMessage.textContent = '먼저 검색할 시장을 선택해 주세요.'; searchButton.disabled = false; return; }
      if (!query) { searchMessage.textContent = '검색할 종목명 또는 코드를 입력해 주세요.'; searchButton.disabled = false; return; }
      controller = new AbortController();
      searchButton.disabled = true; options.setAttribute('aria-busy', 'true');
      searchMessage.textContent = `“${query}” 검색 중…`;
      try {
        const stocks = await search(query, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]), market });
        if (version !== searchVersion || !form.isConnected) return;
        searchMessage.textContent = stocks.length ? `${stocks.length}개 종목 · 선택하면 종목·시장·국가·통화를 채웁니다.` : `“${query}” 검색 결과가 없습니다. 종목 코드로 다시 검색하거나 아래에서 직접 입력하세요.`;
        for (const stock of stocks) {
          const button = document.createElement('button'); button.type = 'button'; button.className = 'stock-option'; button.textContent = `${stock.name} · ${stock.symbol} · ${stock.market}`;
          button.onclick = () => {
            clearTimeout(timer); controller?.abort(); ++searchVersion;
            const domestic = /KOSPI|KOSDAQ|KRX/.test(stock.market);
            if (form.elements.symbol.value !== stock.symbol || form.elements.market.value !== stock.market) form.elements.price.value = '';
            for (const [key,value] of Object.entries({ name:stock.name, symbol:stock.symbol, market:stock.market, country:stock.country || (domestic ? '대한민국' : '미국'), region:stock.region || (domestic ? 'domestic' : 'overseas'), currency:stock.currency || (domestic ? 'KRW' : 'USD') })) form.elements[key].value = value;
            searchInput.value = stock.name; options.replaceChildren(); searchButton.disabled = false; options.removeAttribute('aria-busy');
            searchMessage.textContent = `${stock.name} (${stock.symbol}) 선택 완료. 보유 수량과 평균 매수가를 입력해 주세요.`;
            form.elements.quantity.focus();
          }; options.append(button);
        }
      } catch (error) {
        if (version !== searchVersion || !form.isConnected) return;
        searchMessage.textContent = error.name === 'TimeoutError' ? '종목 검색 응답이 늦습니다. 검색 버튼으로 다시 시도해 주세요.' : `종목 검색에 실패했습니다: ${error.message}. 검색 버튼으로 재시도하거나 직접 입력할 수 있습니다.`;
      } finally { if (version === searchVersion) { searchButton.disabled = false; options.removeAttribute('aria-busy'); } }
    };
    searchButton.onclick = runSearch;
    form.querySelector('[data-stock-market]').addEventListener('change',()=>void runSearch());
    searchInput.oninput = event => {
      clearTimeout(timer); controller?.abort(); ++searchVersion; options.replaceChildren(); searchButton.disabled = false; options.removeAttribute('aria-busy');
      if (event.isComposing) return;
      searchMessage.textContent = searchInput.value.trim() ? '검색 준비 중…' : '검색할 종목명 또는 코드를 입력해 주세요.';
      if (searchInput.value.trim()) timer = setTimeout(runSearch, 350);
    };
    searchInput.addEventListener('compositionend', () => { clearTimeout(timer); timer = setTimeout(runSearch, 350); });
    searchInput.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === 'Enter') { event.preventDefault(); runSearch(); }
      if (event.key === 'ArrowDown' && options.firstElementChild) { event.preventDefault(); options.firstElementChild.focus(); }
      if (event.key === 'Escape') { clearTimeout(timer); controller?.abort(); ++searchVersion; options.replaceChildren(); searchButton.disabled = false; options.removeAttribute('aria-busy'); searchMessage.textContent = '검색을 닫았습니다. 다시 입력하거나 검색 버튼을 눌러 주세요.'; }
    };
    saveForm(form, (draft, form) => {
      const values = Object.fromEntries(new FormData(form)), now = new Date().toISOString();
      const price = values.price === '' ? null : item.price && Number(values.price) === item.price.value && values.symbol.trim().toUpperCase() === item.symbol && values.market.trim() === item.market && values.currency === item.currency ? item.price : { value:Number(values.price), source:'manual', asOf:now, updatedAt:now, failed:false };
      const holding = { ...(item.purchases ? { purchases: structuredClone(item.purchases) } : {}), id:holdingId, name:values.name.trim(), symbol:values.symbol.trim().toUpperCase(), market:values.market.trim(), country:values.country.trim(), region:values.region, currency:values.currency, quantity:Number(values.quantity), averageCost:Number(values.averageCost), price, theme:values.theme || null, tags:[...new Set(values.tags.split(',').map(t => t.trim()).filter(Boolean))], memo:values.memo, updatedAt:now };
      const index = draft.holdings.findIndex(h => h.id === holding.id); if (index < 0) draft.holdings.push(holding); else draft.holdings[index] = holding;
    });
    searchInput.focus();
  };
  host.querySelector('#addHolding').onclick = () => holdingEditor();
  const purchaseEditor = item => {
    const purchaseId = createRecordId();
    const today = new Date().toLocaleDateString('sv-SE');
    const form = formShell('추가 매수', `<p><strong>${esc(item.name)}</strong> · ${esc(item.symbol)} · ${esc(item.market)} · ${item.currency}</p><p>현재 보유 ${amount(item.quantity)}주 · 평균 매수가 ${amount(item.averageCost)} ${item.currency}</p><div class="portfolio-inputs">${input('purchaseDate','매수일',today,'date','required')}${input('purchaseQuantity','추가 매수 수량 (소수점 허용)','','number','required min="0.000000000001" step="any"')}${input('purchasePrice',`1주당 매수 단가 · ${item.currency}`,'','number','required min="0" step="any"')}</div><p data-purchase-preview role="status">수량과 단가를 입력하면 합산 결과를 표시합니다.</p><small>기존 매수금액과 이번 매수금액을 합산해 평균 매수가를 계산합니다. 현금 잔액은 직접 수정해 주세요. 수수료·세금은 계산에 포함하지 않습니다.</small>`);
    const preview = form.querySelector('[data-purchase-preview]');
    form.oninput = () => {
      try {
        if (!form.elements.purchaseQuantity.value || !form.elements.purchasePrice.value) throw new Error('수량과 단가를 입력하면 합산 결과를 표시합니다.');
        const result = addHoldingPurchase(item, { id:purchaseId, date:form.elements.purchaseDate.value, quantity:Number(form.elements.purchaseQuantity.value), price:Number(form.elements.purchasePrice.value), createdAt:new Date().toISOString() });
        preview.textContent = `추가 매수금액 ${amount(Number(form.elements.purchaseQuantity.value) * Number(form.elements.purchasePrice.value))} ${item.currency} · 합산 ${amount(result.quantity)}주 · 평균 매수가 ${amount(result.averageCost)} ${item.currency}`;
      } catch (error) { preview.textContent = error.message; }
    };
    saveForm(form, (draft, form) => {
      const index = draft.holdings.findIndex(holding => holding.id === item.id);
      if (index < 0) throw new Error('보유 종목을 찾을 수 없습니다. 화면을 새로고침해 주세요.');
      draft.holdings[index] = addHoldingPurchase(draft.holdings[index], { id:purchaseId, date:form.elements.purchaseDate.value, quantity:Number(form.elements.purchaseQuantity.value), price:Number(form.elements.purchasePrice.value), createdAt:new Date().toISOString() });
    });
    form.querySelector('[type="submit"]').textContent = '추가 매수 저장';
    form.elements.purchaseQuantity.focus();
  };
  host.querySelector('#editCash').onclick = () => {
    const form = formShell('현금 입력', `${['KRW','USD'].map(currency => input(currency,`${currency} 현금 (빈칸은 미등록 · 0 입력 가능)`,p.cash[currency]?.amount,'number','min="0" step="any"')).join('')}<p>주식 등록·수정 시 현금은 자동으로 변하지 않습니다.</p>`);
    saveForm(form, (draft,form) => { for (const currency of ['KRW','USD']) { const value = form.elements[currency].value; draft.cash[currency] = value === '' ? null : { amount:Number(value), updatedAt:new Date().toISOString() }; } });
  };
  host.querySelector('#editFx').onclick = () => refreshFx(true);
  host.querySelector('#manageThemes').onclick = () => {
    const form = formShell('대표 테마 관리', `${p.themes.map((theme,index) => `<div class="portfolio-theme-row">${input(`theme${index}`,'테마 이름',theme,'text','maxlength="60"')}<label><input name="delete${index}" type="checkbox"> 삭제</label></div>`).join('')}${input('newTheme','새 테마 이름','','text','maxlength="60"')}<p>삭제한 테마의 보유 종목은 미분류로 이동합니다.</p>`);
    saveForm(form, (draft,form) => {
      const mapping = new Map(p.themes.map((theme,index) => [theme,form.elements[`delete${index}`].checked ? null : form.elements[`theme${index}`].value.trim()]));
      draft.themes = [...mapping.values()].filter(theme => theme !== null); if (form.elements.newTheme.value.trim()) draft.themes.push(form.elements.newTheme.value.trim());
      for (const item of draft.holdings) {
        const original = p.holdings.find(holding => holding.id === item.id);
        if (original?.theme) item.theme = mapping.get(original.theme) ?? null;
      }
    });
  };
  const renderHoldings = () => {
    const region = host.querySelector('#regionFilter').value, theme = host.querySelector('#themeFilter').value, query = host.querySelector('#holdingFilter').value.toLowerCase().trim();
    const rows = v.holdings.filter(item => (!region || item.region === region) && (!theme || (item.theme || '미분류') === theme) && (!query || `${item.name} ${item.symbol} ${item.tags.join(' ')}`.toLowerCase().includes(query)));
    const order=host.querySelector('#holdingOrder').value;
    if(order==='name')rows.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    else if(order!=='asSaved'){
      const key=order==='value'?'value':'returnRate';
      rows.sort((a,b)=>Number.isFinite(a[key])&&Number.isFinite(b[key])?(order==='loss'?1:-1)*(a[key]-b[key]):Number(Number.isFinite(b[key]))-Number(Number.isFinite(a[key])));
    }
    const subtotal = rows.reduce((sum,item) => sum + (item.value ?? 0),0), complete = rows.every(item => item.value !== null);
    const list = host.querySelector('#holdingsList');
    list.innerHTML = `<p>${rows.length}개 종목 · ${complete ? '필터 주식 평가금액' : '확인된 필터 주식 소계'} ${won(subtotal)} · 전체 자산 요약은 유지됩니다.</p><div class="portfolio-holdings">${rows.map(item => `<article class="card portfolio-holding"><div class="section-heading"><div><h3>${esc(item.name)}</h3><small>${esc(item.symbol)} · ${esc(item.market)} · ${esc(item.country)} · ${item.region === 'domestic' ? '국내' : '해외'} · ${item.currency}</small></div></div><div class="portfolio-labels"><span>${esc(item.theme || '미분류')}</span>${item.tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</div><dl><div><dt>수량 / 평균 매수가</dt><dd>${amount(item.quantity)}주 / ${amount(item.averageCost)} ${item.currency}</dd></div><div><dt>평가금액 / 전체 비중</dt><dd>${(item.value === null ? amount(item.localValue) + ' ' + item.currency + ' · 환율 조회 대기' : won(item.value))} / ${percent(item.value === null ? null : v.share(item.value,v.total))}</dd></div><div><dt>미실현 손익 / 수익률</dt><dd class="${gainClass(item.localGain)}">${gainText(item.localGain,item.currency)}${item.returnRate === null ? '' : ` / ${signed(item.returnRate)}%`}</dd></div></dl><details><summary>가격·메모·매수 내역</summary><p>평가 가격: ${item.price ? `${amount(item.price.value)} ${item.currency}` : `${amount(item.averageCost)} ${item.currency} · 매수가 기준`} · 필터 내 비중 ${percent(item.value === null ? null : v.share(item.value,subtotal,complete))}</p><p>${item.price ? `${item.price.source === 'manual' ? '수동 가격' : '조회 가격 (최신 이용 가능한 가격)'} · 기준 ${time(item.price.asOf)} · 갱신 ${time(item.price.updatedAt)}${item.price.failed ? ' · 갱신 실패, 이전 가격 유지' : ''}${Date.now() - Date.parse(item.price.asOf) > 86400000 ? ' · 1일 이상 지난 가격' : ''}` : '현재가 조회 전 · 매수가 기준'}</p><p>잔고 입력 ${time(item.updatedAt)}</p><p class="journal-memo">${esc(item.memo || '메모 없음')}</p>${item.purchases?.length ? `<div class="portfolio-purchases"><h4>추가 매수 내역 (${item.purchases.length})</h4><small>기존 등록 잔고 이후의 추가 매수입니다. 잔고를 직접 수정한 경우 현재 수량과 다를 수 있습니다.</small>${[...item.purchases].sort((a,b) => b.date.localeCompare(a.date)).map(buy => `<p><time>${esc(buy.date)}</time><span>${amount(buy.quantity)}주 × ${amount(buy.price)} ${item.currency}</span></p>`).join('')}</div>` : ''}</details><div class="mypage-actions"><button class="primary-button" data-holding-add="${esc(item.id)}">추가 매수</button><button class="secondary-button" data-holding-edit="${esc(item.id)}">수정</button><button class="secondary-button" data-holding-delete="${esc(item.id)}">삭제</button><button class="link-button" data-holding-analyze="${esc(item.id)}">종목 분석</button></div></article>`).join('') || '<article class="card empty-state"><strong>보유 종목이 없습니다.</strong><p>주식 등록 버튼으로 보유 잔고를 입력하세요.</p></article>'}</div>`;
    list.querySelectorAll('[data-holding-add]').forEach(button => button.onclick = () => purchaseEditor(p.holdings.find(item => item.id === button.dataset.holdingAdd)));
    list.querySelectorAll('[data-holding-edit]').forEach(button => button.onclick = () => holdingEditor(p.holdings.find(item => item.id === button.dataset.holdingEdit)));
    list.querySelectorAll('[data-holding-analyze]').forEach(button => button.onclick = () => analyze(p.holdings.find(item => item.id === button.dataset.holdingAnalyze)));
    list.querySelectorAll('[data-holding-delete]').forEach(button => button.onclick = async () => { if (!confirm('이 보유 종목을 삭제할까요? 현금 잔액은 유지됩니다.')) return; account.data.portfolio.holdings = portfolio().holdings.filter(item => item.id !== button.dataset.holdingDelete); try { await persist(); rerender(); } catch (error) { host.querySelector('#priceStatus').textContent = error.message; } });
  };
  host.querySelector('#holdingOrder').onchange=renderHoldings;
  host.querySelector('#clearHoldingFilters').onclick=()=>{
    for(const id of ['regionFilter','themeFilter','holdingFilter'])host.querySelector('#'+id).value='';
    host.querySelector('#holdingOrder').value='asSaved';renderHoldings();
  };
  for (const id of ['regionFilter','themeFilter','holdingFilter']) host.querySelector(`#${id}`).oninput = renderHoldings;
  renderHoldings();
  host.querySelector('#refreshPrices').onclick = async event => {
    const button = event.currentTarget, message = host.querySelector('#priceStatus'); button.disabled = true;
    if (new URLSearchParams(location.search).has('preview')) { message.textContent = '데모 모드에서는 실제 보유 자산에 데모 가격을 적용하지 않습니다. 수동 가격을 입력해 주세요.'; button.disabled = false; return; }
    // Collect prices separately so a concurrent edit cannot overwrite a newer balance.
    const updates = new Map(); let failed = 0;
    for (const item of p.holdings) {
      message.textContent = `${item.name} 가격 조회 중…`;
      try {
        const response = await fetch(`/api/chart?symbol=${encodeURIComponent(item.symbol)}&count=20`, { cache:'no-store', signal:AbortSignal.timeout(15000) });
        const payload = await response.json(); if (!response.ok || payload.preview) throw new Error('조회 실패');
        const latest = payload.current;
        const price = latest?.lastPrice === null || latest?.lastPrice === undefined ? NaN : Number(latest.lastPrice);
        if (!Number.isFinite(price) || price < 0 || !Number.isFinite(Date.parse(latest?.timestamp)) || latest.currency !== item.currency || payload.symbol !== item.symbol) throw new Error('가격·통화 확인 불가');
        updates.set(item.id, { value:price, source:'chart', asOf:latest.timestamp, updatedAt:new Date().toISOString(), failed:false });
      } catch { failed++; updates.set(item.id, null); }
    }
    for (const item of portfolio().holdings) {
      const original = p.holdings.find(h => h.id === item.id);
      if (!original || item.updatedAt !== original.updatedAt) continue;
      const price = updates.get(item.id); if (price) item.price = price; else if (item.price) item.price.failed = true;
    }
    try { await persist(); if (host.querySelector('#refreshPrices')) { rerender(); host.querySelector('#priceStatus').textContent = `가격 조회 완료 · 실패 ${failed}종목 (이전 가격 유지 또는 수동 입력 필요)`; } }
    catch (error) { message.textContent = error.message; }
    finally { button.disabled = false; }
  };
}
