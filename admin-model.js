import { FEATURE_CATALOG, ACCOUNT_SECTION_LABELS, featureTitle, sectionTitle } from './feature-catalog.js';

export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
export const number = value => Number(value || 0).toLocaleString('ko-KR');
const core = new Set(['watchlist','analyses','presets','journals','recent','portfolio','portfolioHistory','settings','imported','features']);
const fieldLabels = { name:'이름',symbol:'종목 코드',market:'시장',memo:'메모',createdAt:'작성 시각',updatedAt:'수정 시각',timeframe:'차트 주기',quantity:'수량',currency:'통화' };
const isObject = value => value !== null && typeof value === 'object';
const cell = value => isObject(value) ? JSON.stringify(value) : value === null ? '미등록' : typeof value === 'boolean' ? (value ? '예' : '아니요') : value;

export function renderStoredValue(value, labels = {}) {
  const label = key => labels[key] || fieldLabels[key] || key;
  let body;
  if (Array.isArray(value) && value.length && value.every(isObject) && value.every(item=>!Array.isArray(item))) {
    const fields = [...new Set(value.flatMap(item => Object.keys(item)))].slice(0,20);
    body = '<div class="table-scroll"><table><thead><tr>'+fields.map(key=>`<th>${esc(label(key))}</th>`).join('')+'</tr></thead><tbody>'
      +value.slice(0,100).map(item=>'<tr>'+fields.map(key=>`<td class="data-cell">${esc(cell(item[key]) ?? '—')}</td>`).join('')+'</tr>').join('')+'</tbody></table></div>';
    if (value.length>100 || new Set(value.flatMap(Object.keys)).size>20) body += '<p class="hint">미리보기는 최대 100행·20항목입니다. 전체 자료는 아래에서 확인할 수 있습니다.</p>';
  } else if (isObject(value) && !Array.isArray(value)) {
    body = Object.keys(value).length ? '<dl class="data-fields">'+Object.entries(value).map(([key,item])=>`<div><dt>${esc(label(key))}</dt><dd>${esc(cell(item))}</dd></div>`).join('')+'</dl>' : '<p class="empty">저장된 자료가 없습니다.</p>';
  } else body = Array.isArray(value) && !value.length ? '<p class="empty">저장된 자료가 없습니다.</p>' : `<pre>${esc(JSON.stringify(value,null,2))}</pre>`;
  return body + `<details class="raw-data"><summary>전체 자료 보기</summary><pre>${esc(JSON.stringify(value,null,2))}</pre></details>`;
}

export function renderAdditionalSections(data, catalog = FEATURE_CATALOG) {
  const extra = Object.entries(data).filter(([key])=>!core.has(key)).map(([key,value])=>
    `<details class="member-section"><summary>${esc(ACCOUNT_SECTION_LABELS[key] || key)}</summary>${renderStoredValue(value)}</details>`);
  if (data.features && typeof data.features === 'object' && !Array.isArray(data.features)) {
    for (const [id,value] of Object.entries(data.features)) extra.push(`<details class="member-section" data-feature="${esc(id)}"><summary>${esc(featureTitle(id,catalog))}</summary>${renderStoredValue(value,catalog[id]?.fields || {})}</details>`);
  }
  return extra.join('');
}

export function renderBars(rows, { label = row=>row.label, value = row=>row.value, unit = '명', empty = '아직 집계된 자료가 없습니다.' } = {}) {
  if (!rows.length) return `<p class="empty">${esc(empty)}</p>`;
  const max = Math.max(1,...rows.map(row=>Number(value(row))||0));
  return rows.map(row=>`<div class="bar-row"><span class="bar-label">${esc(label(row))}</span><div class="bar-track" aria-hidden="true"><span style="width:${Math.max(0,Math.min(100,(Number(value(row))||0)/max*100))}%"></span></div><strong>${number(value(row))}<small>${esc(unit)}</small></strong></div>`).join('');
}

export function renderTrend(daily, metric = 'visits') {
  if (!['visits','page_views','active_members','guest_visits'].includes(metric)) metric = 'visits';
  if (!daily.length) return '<p class="empty">아직 이용 기록이 없습니다.</p>';
  const labels = { visits:'방문',page_views:'화면 조회',active_members:'활동 회원',guest_visits:'비회원 방문' };
  const width=760,height=220,left=46,top=22,right=24,bottom=35;
  const plotW=width-left-right,plotH=height-top-bottom;
  const maximum=Math.max(1,...daily.map(row=>Number(row[metric])||0));
  const max=Math.max(2,Math.ceil(maximum/2)*2);
  const x=index=>left+(daily.length===1?plotW/2:index/(daily.length-1)*plotW);
  const y=value=>top+plotH-(Number(value)||0)/max*plotH;
  const grid=[0,.5,1].map(ratio=>`<line x1="${left}" y1="${y(max*ratio)}" x2="${width-right}" y2="${y(max*ratio)}" class="grid-line"/><text x="${left-10}" y="${y(max*ratio)+4}" text-anchor="end">${number(max*ratio)}</text>`).join('');
  const points=daily.map((row,index)=>`${x(index)},${y(row[metric])}`).join(' ');
  const selected=[...new Set([0,Math.floor((daily.length-1)/2),daily.length-1])];
  const ticks=selected.map(index=>`<text x="${x(index)}" y="${height-10}" text-anchor="middle">${esc(String(daily[index].day).slice(5))}</text>`).join('');
  const dots=daily.map((row,index)=>`<circle cx="${x(index)}" cy="${y(row[metric])}" r="${daily.length>35?2:3}" class="trend-point"><title>${esc(row.day)} · ${esc(labels[metric])} ${number(row[metric])}</title></circle>`).join('');
  return `<svg class="trend-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="일별 ${esc(labels[metric])} 추이">${grid}<polyline points="${points}" class="trend-line"/>${dots}${ticks}</svg><p class="hint chart-note">${esc(daily[0].day)} ~ ${esc(daily.at(-1).day)} · 한국 시간 기준 · 날짜별 수치는 아래 표에서 확인할 수 있습니다.</p>`;
}

export const featureBars = (rows, metric) => renderBars(rows, {
  label: row=>featureTitle(row.feature), value: row=>row[metric], unit: metric==='members'?'명':metric==='guest_visits'?'방문':'회',
  empty:'선택한 기간에 기록된 기능 이용이 없습니다.',
});
export const dataBars = rows => renderBars(rows, { label: row=>sectionTitle(row.section), value: row=>row.members, empty:'아직 회원이 저장한 자료가 없습니다.' });
