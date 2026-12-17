import { createRecordId } from './browser-id.js';
import { trackFeatureUsage } from './usage.js';
import { account, persist, html as esc } from './account.js';
import { createHistoryRecord, compareHistory, HISTORY_LIMIT } from './portfolio-history-model.js';

const amount = n => n === null || n === undefined ? '—' : new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(n);
const won = n => n === null || n === undefined ? '—' : amount(n) + '원';
const signed = n => n === null || n === undefined ? '—' : (n > 0 ? '+' : '') + amount(n);
const time = t => t ? new Date(t).toLocaleString('ko-KR', { timeZone:'Asia/Seoul', hour12:false }) + ' KST' : '미등록';
const shortDate = t => new Date(t).toLocaleDateString('ko-KR', { timeZone:'Asia/Seoul', month:'2-digit', day:'2-digit' });
const label = r => time(r.createdAt) + ' · ' + r.name;
const badge = r => `<span class="ph-badge ${r.valuation.complete ? '' : 'ph-warn'}">${r.valuation.complete ? '평가 완료' : '부분 평가'}</span>`;
const diffClass = n => n === null ? '' : n >= 0 ? 'ph-up' : 'ph-down';

export function openPortfolioHistory(host, { back, currentPortfolio }) {
  trackFeatureUsage('portfolio-history','view');
  host.portfolioHistoryCleanup?.();
  let chartObserver;
  host.portfolioHistoryCleanup = () => chartObserver?.disconnect();
  account.data.portfolioHistory ??= [];
  const records = () => [...account.data.portfolioHistory].sort((a,b) => Date.parse(a.createdAt)-Date.parse(b.createdAt));
  let afterId = records().at(-1)?.id, beforeId = records().at(-2)?.id ?? afterId, filter = 'all', pendingId = null;
  const selected = () => records().find(r => r.id === afterId);
  const old = () => records().find(r => r.id === beforeId);
  const draw = () => {
    chartObserver?.disconnect();
    const all = records(), b = selected(), a = old(), c = b && a ? compareHistory(a,b) : null;
    host.classList.add('portfolio-history');
    host.innerHTML = `<button class="back-button" id="historyBack">← 나의 포트폴리오</button><div class="feature-header"><div><span class="section-kicker">PORTFOLIO HISTORY</span><h2>포트폴리오 변화 기록</h2><p>날짜별 자산 구성을 남기고, 무엇이 달라졌는지 비교하세요.</p></div><div class="mypage-actions"><button class="secondary-button" id="historyDetail" ${b?'':'disabled'}>선택 기록 상세</button><button class="primary-button" id="historySave" ${all.length >= HISTORY_LIMIT ? 'disabled':''}>＋ 현재 자산 기록</button></div></div><p class="ph-storage">${all.length>1?'<button type="button" id="historyRangeAll" class="secondary-button">처음과 최근 비교</button> <button type="button" id="historyRangeLast" class="secondary-button">최근 두 기록 비교</button> ':''}현재 PC에 계정별 저장 · 직접 기록 · 같은 날짜에도 별도 기록 · 최대 ${HISTORY_LIMIT}개 보관</p>
    ${all.length ? `<section class="ph-card ph-comparison"><div><h3>두 기록 비교</h3><small>각 기록의 가격과 환율을 사용합니다. 입출금·보유 수량 변화도 총액에 반영됩니다.</small></div><label>이전 기록<select id="historyBefore">${all.map(r=>`<option value="${esc(r.id)}" ${r.id===beforeId?'selected':''}>${esc(label(r))}</option>`).join('')}</select></label><span class="ph-arrow">→</span><label>비교 기록<select id="historyAfter">${all.map(r=>`<option value="${esc(r.id)}" ${r.id===afterId?'selected':''}>${esc(label(r))}</option>`).join('')}</select></label></section>
    ${!c.complete ? `<div class="ph-warning" role="status"><strong>부분 평가 · 총자산 변화와 비중 비교는 제공하지 않습니다.</strong><br>${[...new Set([...a.valuation.missing,...b.valuation.missing])].map(esc).join(' / ')}</div>` : ''}
    ${account.error ? '<div class="ph-warning">저장되지 않은 변경이 있습니다. 저장 상태 안내에서 재시도하거나 입력 내용을 보존한 뒤 다시 로그인·새로고침해 주세요.</div>' : ''}
    <section class="ph-metrics">${[
      [b.valuation.complete?'비교 기록 총자산':'확인된 자산 소계',won(b.valuation.total),shortDate(b.createdAt)+' · 등록 주식 + 현금'],
      ['이전 기록 대비 자산 변화',c.delta===null?'비교 불가':signed(c.delta)+'원',c.changeRate===null?'자산 증감률 산출 불가':'자산 증감률 '+signed(c.changeRate)+'%'],
      [b.valuation.cash.some(h=>h.value===null)?'확인된 현금 소계':'현금',won(b.valuation.cashTotal),'이전 대비 '+(c.cashDelta===null?'비교 불가':signed(c.cashDelta)+'원')],
      ['적용 환율 · USD/KRW',b.portfolio.fx?won(b.portfolio.fx.rate):'미등록',a.portfolio.fx&&b.portfolio.fx?`${amount(a.portfolio.fx.rate)}원 → ${amount(b.portfolio.fx.rate)}원`:'기록 당시 환율을 유지합니다.']
    ].map(([title,value,note],i)=>`<article class="ph-card ph-metric"><span>${title}${i===0?badge(b):''}</span><strong class="${i===1?diffClass(c.delta):''}">${value}</strong><small>${note}</small></article>`).join('')}</section>
    <div class="ph-workspace"><div class="ph-left"><section class="ph-card"><div class="ph-head"><div><h3>기록별 자산 흐름</h3><small>KRW 기준 · 최근 ${Math.min(all.length,12)}개 기록${all.length>12?' / 총 '+all.length+'개':''}</small></div><span class="ph-selected-value">${shortDate(b.createdAt)} · ${won(b.valuation.total)}${b.valuation.complete?'':' (소계)'}</span></div><div class="ph-chart-scroll" tabindex="0" aria-label="자산 기록 그래프, 좁은 화면에서는 가로로 스크롤할 수 있습니다.">${chart(all.slice(-12),afterId,beforeId)}</div><div class="ph-legend"><span><i class="ph-dot"></i>● 총자산</span><span><i class="ph-dot ph-amber"></i>◆ 부분 평가 · 확인된 자산 소계</span></div><p class="ph-chart-hint">기록 점을 눌러 비교 기록을 선택하세요. 좁은 화면에서는 좌우로 넘겨 보세요. 세로축은 기록 금액 범위에 맞춰 표시합니다.</p><div class="ph-events">${eventCards(all,a,b,c)}</div><div class="ph-info"><strong>자산 변화와 투자 수익은 다릅니다.</strong><p>입출금·거래 기록이 충분하지 않아 투자 수익률을 계산하지 않습니다. 해외 자산은 각 기록의 환율로 환산하며 환율 손익은 별도로 추정하지 않습니다.</p></div></section>
    <section class="ph-card"><div class="ph-head"><div><h3>종목별 변화</h3><small>${esc(shortDate(a.createdAt))} → ${esc(shortDate(b.createdAt))}</small></div><span class="ph-badge ph-blue">원화 환산 기준</span></div><div class="ph-table-scroll"><table class="ph-table"><thead><tr><th>종목 / 자산</th><th>보유 수량</th><th>평가액 변화</th><th>비교 평가액</th><th>비중 변화</th></tr></thead><tbody>${holdingRows(a,b,c)}</tbody></table></div><p class="ph-table-note">비중은 각 기록의 등록 총자산 대비 비율입니다. %p는 두 비중의 차이입니다. 평가액 변화에는 수량·가격·환율이 함께 반영됩니다. 미등록 현금은 포함하지 않으며 가격 누락은 0원으로 대체하지 않습니다.</p><details><summary>기록 당시 가격·환율·현지 통화 평가액 확인</summary>${priceTable(a,b)}<p class="ph-table-note">이전 환율: ${fxText(a)}<br>비교 환율: ${fxText(b)}<br>현지 통화 평가액이며 거래 자료가 없어 현지 통화·원화 손익을 계산하지 않습니다.</p></details></section></div>
    <aside class="ph-right"><section class="ph-card"><div class="ph-head"><h3>저장한 기록</h3><small>${all.length}개 기록</small></div><div class="ph-filters">${[['all','전체'],['complete','평가 완료'],['partial','부분 평가']].map(([key,title])=>`<button type="button" data-history-filter="${key}" aria-pressed="${filter===key}" class="${filter===key?'ph-active':''}">${title}</button>`).join('')}</div><div class="ph-records">${recordCards(all,afterId,beforeId,filter,pendingId)}</div><p class="ph-table-note">현재 가격을 갱신해도 과거 기록의 수량·가격·환율은 바뀌지 않습니다.</p></section><section class="ph-card ph-guide"><h3>이렇게 기록해 보세요</h3><p>입출금이나 보유 수량을 바꾼 날, 짧은 메모와 함께 기록을 남겨 보세요.</p><small>입출금 메모는 기록 사이의 금액을 직접 입력한 자료입니다. 주식 등록·수량 변경 시 현금은 자동으로 바뀌지 않습니다.</small></section></aside></div>` : `<section class="ph-card ph-empty"><span class="material-symbols-rounded" aria-hidden="true">history</span><h3>첫 자산 기록을 남겨 보세요</h3><p>현재 등록한 보유 종목·현금·가격·환율을 저장합니다.<br>두 번째 기록부터 이전 기록과 변화를 비교할 수 있습니다.</p><button class="primary-button" id="historyFirstSave">현재 자산 기록</button></section>`}
    <dialog class="ph-dialog" id="historyDialog" aria-labelledby="historyDialogTitle"></dialog>`;
    host.querySelector('#historyBack').onclick=()=>{chartObserver?.disconnect();host.classList.remove('portfolio-history');back()};
    host.querySelector('#historySave').onclick=saveDialog;
    host.querySelector('#historyFirstSave')?.addEventListener('click',saveDialog);
    host.querySelector('#historyDetail').onclick=detailDialog;
    for(const [id,i] of [['historyRangeAll',0],['historyRangeLast',all.length-2]]){
      const btn=host.querySelector('#'+id);if(btn)btn.onclick=()=>{afterId=all.at(-1).id;beforeId=all[i].id;draw()};
    }
    host.querySelector('#historyAfter')?.addEventListener('change',e=>choose(e.target.value));
    host.querySelector('#historyBefore')?.addEventListener('change',e=>{
      if(all.findIndex(r=>r.id===e.target.value)>all.findIndex(r=>r.id===afterId)){e.target.value=beforeId;alert('이전 기록은 비교 기록보다 앞선 기록을 선택하세요.');return}
      beforeId=e.target.value;draw();
    });
    host.querySelectorAll('[data-history-record]').forEach(button=>button.onclick=()=>choose(button.dataset.historyRecord));
    host.querySelectorAll('[data-history-filter]').forEach(button=>button.onclick=()=>{filter=button.dataset.historyFilter;draw()});
    host.querySelectorAll('[data-history-point]').forEach(point=>{
      point.onclick=()=>choose(point.dataset.historyPoint);
      point.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(point.dataset.historyPoint)}};
    });
    const scroll = host.querySelector('.ph-chart-scroll');
    if (scroll) {
      const centerSelected = () => {
        const point = scroll.querySelector('[data-history-point][aria-pressed="true"]');
        if (!point) return;
        const bounds = point.getBoundingClientRect();
        scroll.scrollLeft += bounds.left + bounds.width / 2 - scroll.getBoundingClientRect().left - scroll.clientWidth / 2;
      };
      chartObserver = new ResizeObserver(centerSelected); chartObserver.observe(scroll); centerSelected();
    }
  };
  const choose = id => {const all=records(),i=all.findIndex(r=>r.id===id);afterId=id;beforeId=all[Math.max(0,i-1)].id;draw()};
  const dialog = content => {const d=host.querySelector('#historyDialog');d.innerHTML=content;d.querySelector('[data-history-close]').onclick=()=>{d.close();draw()};d.showModal();return d};
  function saveDialog() {
    if(records().length>=HISTORY_LIMIT) return;
    const p=currentPortfolio();
    if(!p.holdings.length&&!Object.values(p.cash).some(Boolean)){alert('보유 종목이나 현금을 먼저 등록해 주세요.');return}
    const createdAt=new Date().toISOString(), id=createRecordId();
    const frozen=createHistoryRecord(p,{id,createdAt,name:'새 자산 기록'});
    const d=dialog(`<form id="historySaveForm"><h2 id="historyDialogTitle">현재 자산 기록</h2><p>이 창을 연 시점의 수량·가격·환율을 함께 기록합니다. 가격 갱신은 나의 포트폴리오에서 할 수 있습니다.</p><div class="ph-save-summary"><div>기록 시각<strong>${esc(time(createdAt))}</strong></div><div>${frozen.valuation.complete?'등록 총자산':'확인된 자산 소계'}<strong>${won(frozen.valuation.total)}</strong></div><div>평가 상태<strong>${badge(frozen)}</strong></div><div>적용 환율<strong>${p.fx?won(p.fx.rate):'미등록'}</strong></div></div>${!frozen.valuation.complete?`<div class="ph-warning">${frozen.valuation.missing.map(esc).join(' / ')}<br>부분 평가로 저장되며 총자산 변화와 비중 비교는 제한됩니다.</div>`:''}<label>기록 이름<input name="name" required maxlength="100" value="${esc(shortDate(createdAt))} 자산 기록"></label><label>메모<textarea name="memo" rows="3" maxlength="4000" placeholder="입출금이나 수량 변경의 이유를 남겨 보세요."></textarea></label><div class="ph-cash-inputs"><label>이전 기록 이후 KRW 순입출금<input name="KRW" type="number" step="any" value="0" min="-1000000000000000" max="1000000000000000"></label><label>이전 기록 이후 USD 순입출금<input name="USD" type="number" step="any" value="0" min="-1000000000000000" max="1000000000000000"></label></div><small>입금은 양수, 출금은 음수. 0 또는 빈칸은 기재 금액 없음으로 취급합니다. 이 메모는 현금 잔액을 변경하지 않습니다. 첫 기록의 입출금 메모는 이후 비교 합계에서 제외합니다.</small><p role="status" id="historySaveStatus"></p><footer><button type="button" class="secondary-button" data-history-close>닫기</button><button type="submit" class="primary-button">기록 저장</button></footer></form>`);
    const form=d.querySelector('form');form.onsubmit=async event=>{
      event.preventDefault();const button=form.querySelector('[type="submit"]');button.disabled=true;
      const name=form.elements.name.value.trim();if(!name){button.disabled=false;return}
      const record={...frozen,name,memo:form.elements.memo.value,cashFlow:{KRW:Number(form.elements.KRW.value),USD:Number(form.elements.USD.value)}};
      const index=account.data.portfolioHistory.findIndex(r=>r.id===id);
      if(index<0) account.data.portfolioHistory.push(record);else account.data.portfolioHistory[index]=record;
      pendingId=id;
      try{await persist();if(index<0)trackFeatureUsage('portfolio-history','save');pendingId=null;afterId=id;beforeId=records().at(-2)?.id??id;filter='all';d.close();draw()}
      catch(error){form.querySelector('[role="status"]').textContent=error.message+' · 입력과 당시 자산 자료는 이 탭에 유지됩니다.';button.textContent='저장 재시도'}
      finally{button.disabled=false}
    };
  }
  function detailDialog(){const r=selected();if(!r)return;
    const d=dialog(`<div class="ph-head"><h2 id="historyDialogTitle">기록 상세</h2><button class="secondary-button" data-history-close>닫기</button></div><p>${esc(label(r))} ${badge(r)}</p><div class="ph-save-summary"><div>${r.valuation.complete?'등록 총자산':'확인된 자산 소계'}<strong>${won(r.valuation.total)}</strong></div><div>현금 평가액<strong>${won(r.valuation.cashTotal)}</strong></div></div>${r.valuation.missing.length?`<div class="ph-warning">${r.valuation.missing.map(esc).join(' / ')}</div>`:''}${r.valuation.warnings.length?`<div class="ph-warning">${r.valuation.warnings.map(esc).join(' / ')}</div>`:''}<div class="ph-table-scroll"><table class="ph-table"><thead><tr><th>종목</th><th>수량</th><th>평가 가격 / 기준 시각</th><th>평가액 / 비중</th></tr></thead><tbody>${r.valuation.holdings.map(h=>`<tr><td>${esc(h.name)}<small>${esc(h.symbol)} · ${h.currency}</small></td><td>${amount(h.quantity)}주</td><td>${h.price?amount(h.price.value)+' '+h.currency:'가격 누락'}<small>${esc(time(h.price?.asOf))}</small><small>${h.price?(h.price.source==='manual'?'수동 입력':'조회 가격')+(h.price.failed?' · 갱신 실패 후 이전 가격':''):''}</small></td><td>${won(h.value)}<small>${h.share===null?'—':amount(h.share)+'%'}</small></td></tr>`).join('')}${r.valuation.cash.map(h=>`<tr><td>${h.currency} 현금</td><td>${h.amount===null?'미등록':amount(h.amount)}</td><td>입력 기준<small>${esc(time(h.updatedAt))}</small></td><td>${won(h.value)}<small>${h.share===null?'—':amount(h.share)+'%'}</small></td></tr>`).join('')}</tbody></table></div><p>적용 환율: ${fxText(r)}</p><p class="ph-memo"><b>기록 메모</b><br>${esc(r.memo||'메모 없음')}</p><p>직접 입력한 입출금 메모: KRW ${signed(r.cashFlow.KRW)} / USD ${signed(r.cashFlow.USD)}</p><small>미등록 현금은 포함하지 않습니다. 가격·환율 기준 시각은 기록 시각과 다를 수 있으며 최신 시세를 의미하지 않습니다. 이 기록의 가격·환율은 갱신되지 않습니다.</small><footer><button class="secondary-button danger-button" id="historyDelete">이 기록 삭제</button></footer>`);
    d.querySelector('#historyDelete').onclick=async event=>{
      if(!confirm('이 자산 기록을 삭제할까요? 현재 보유 자산은 유지됩니다.'))return;
      event.currentTarget.disabled=true;const original=account.data.portfolioHistory;account.data.portfolioHistory=original.filter(item=>item.id!==r.id);
      try{await persist();d.close();afterId=records().at(-1)?.id;beforeId=records().at(-2)?.id??afterId;draw()}
      catch(error){account.data.portfolioHistory=original;event.currentTarget.disabled=false;alert(error.message)}
    };
  }
  draw();
}

function fxText(r){const fx=r.portfolio.fx;return fx?`1 USD = ${won(fx.rate)} · 기준일 ${esc(fx.date)} · ${esc(time(fx.asOf||fx.updatedAt))} · ${fx.source==='toss'?'매매기준율':'저장 환율'}`:'미등록'}
function recordCards(all,afterId,beforeId,filter,pendingId){const list=[...all].reverse().filter(r=>filter==='all'||(filter==='complete'?r.valuation.complete:!r.valuation.complete));return list.map(r=>`<button class="ph-record ${r.id===afterId?'ph-record-selected':''}" data-history-record="${esc(r.id)}" aria-pressed="${r.id===afterId}"><span class="ph-record-top"><b>${esc(shortDate(r.createdAt))}</b>${badge(r)}</span><strong>${won(r.valuation.total)}</strong><span class="ph-record-name">${esc(r.name)}</span><small>${esc(r.memo||time(r.createdAt))}</small>${r.id===pendingId&&account.error?'<span class="ph-record-tag">저장 대기 · 재시도 필요</span>':r.id===afterId?'<span class="ph-record-tag">● 비교 기록으로 선택됨</span>':r.id===beforeId?'<span class="ph-record-tag">이전 기록</span>':''}${!r.valuation.complete?'<span class="ph-record-tag ph-partial-tag">확인된 자산 소계</span>':''}</button>`).join('')||'<p class="ph-table-note">해당하는 기록이 없습니다.</p>'}
function eventCards(all,a,b,c){const interval=all.slice(all.findIndex(r=>r.id===a.id)+1,all.findIndex(r=>r.id===b.id)+1),flow=currency=>interval.reduce((sum,r)=>sum+r.cashFlow[currency],0),changes=c.holdings.filter(h=>h.quantityDelta!==0);return `<article><small>↙ 직접 입력한 입출금 메모</small><strong>KRW ${signed(flow('KRW'))} / USD ${signed(flow('USD'))}</strong><small>전체 거래 내역을 의미하지 않습니다.</small></article><article><small>⇄ 수량 변경</small><strong>${changes.length?changes.length+'개 종목 변경':'보유 수량 동일'}</strong><small>${changes.length?changes.map(h=>esc((h.current||h.old).name)+' '+signed(h.quantityDelta)+'주').join(' · '):'두 기록의 보유 수량 비교'}</small></article><article><small>↗ 가격·환율</small><strong>당시 기준으로 비교</strong><small>가격·환율 손익은 분해하지 않습니다.</small></article>`}
function holdingRows(a,b,c){return c.holdings.map(h=>{const item=h.current||h.old;return `<tr><td><strong>${esc(item.name)}</strong><small>${esc(item.symbol)} · ${esc(item.market)} · ${item.currency}</small></td><td>${amount(h.old?.quantity??0)} → ${amount(h.current?.quantity??0)}주<small>${h.quantityDelta?signed(h.quantityDelta)+'주':'변경 없음'}</small></td><td class="${diffClass(h.valueDelta)}">${h.valueDelta===null?'비교 불가':signed(h.valueDelta)+'원'}</td><td>${won(h.current?h.current.value:0)}<small>${!h.current?'보유 종료':h.current.value===null?'평가 자료 누락':''}</small></td><td>${h.shareDelta===null?'—':amount(h.old?.share??0)+' → '+amount(h.current?.share??0)+'%'}<small>${h.shareDelta===null?'비중 비교 불가':signed(h.shareDelta)+'%p'}</small></td></tr>`}).join('')+b.valuation.cash.map(h=>{const av=a.valuation.cash.find(c=>c.currency===h.currency),delta=h.value===null||av.value===null?null:h.value-av.value,valid=c.complete&&a.valuation.total>0&&b.valuation.total>0;return `<tr><td><strong>${h.currency} 현금</strong><small>${h.amount===null?'미등록 · 자산에 포함 안 함':''}</small></td><td>${amount(av.amount)} → ${amount(h.amount)} ${h.currency}</td><td class="${diffClass(delta)}">${delta===null?'비교 불가':signed(delta)+'원'}</td><td>${won(h.value)}</td><td>${valid?amount(av.share)+' → '+amount(h.share)+'%':'—'}<small>${valid?signed(h.share-av.share)+'%p':'비중 비교 불가'}</small></td></tr>`}).join('')}
function priceTable(a,b){const c=compareHistory(a,b);return `<div class="ph-table-scroll"><table class="ph-table"><thead><tr><th>종목</th><th>이전 평가 가격</th><th>비교 평가 가격</th><th>비교 현지 통화 평가액</th></tr></thead><tbody>${c.holdings.map(h=>{const item=h.current||h.old;return `<tr><td>${esc(item.name)}</td>${[h.old,h.current].map(p=>`<td>${!p?'보유 없음':p.price?amount(p.price.value)+' '+p.currency:'가격 누락'}<small>${p?.price?esc(time(p.price.asOf)):''}</small><small>${p?.price?.failed?'갱신 실패 · 이전 가격':''}</small></td>`).join('')}<td>${h.current?amount(h.current.localValue)+' '+item.currency:'보유 없음'}</td></tr>`}).join('')}</tbody></table></div>`}

function chart(records,afterId,beforeId){
  const width=Math.max(680,records.length*110),height=280,left=95,right=width-40,top=45,bottom=220;
  const values=records.map(r=>r.valuation.total),low=Math.min(...values),high=Math.max(...values),padding=Math.max((high-low)*.15,high*.02,1);
  const lower=Math.max(0,low-padding),upper=high+padding,rough=(upper-lower)/4,base=10**Math.floor(Math.log10(rough));
  const step=[1,2,2.5,5,10].find(v=>v>=rough/base)*base;
  const min=Math.floor(lower/step)*step,max=Math.ceil(upper/step)*step,x=i=>records.length===1?(left+right)/2:left+i*(right-left)/(records.length-1),y=v=>bottom-(v-min)/(max-min)*(bottom-top);
  let svg=`<svg class="ph-chart" style="min-width:${width}px" viewBox="0 0 ${width} ${height}" role="group" aria-label="기록별 자산 그래프"><title>부분 평가와 총자산을 구분한 자산 기록</title>`;
  for(let v=min;v<=max+step*.001;v+=step){const yy=y(v);svg+=`<path d="M${left} ${yy}H${right}" stroke="#d9e2ef" stroke-width="1"/><text x="${left-14}" y="${yy+5}" text-anchor="end" class="ph-axis">${amount(v>=10000?v/10000:v)}${v>=10000?'만':'원'}</text>`}
  // Never connect a partial subtotal to a complete total or interpolate through a missing record.
  for(let i=1;i<records.length;i++)if(records[i-1].valuation.complete&&records[i].valuation.complete)svg+=`<path d="M${x(i-1)} ${y(values[i-1])}L${x(i)} ${y(values[i])}" stroke="#245ff5" stroke-width="3.5" fill="none"/>`;
  records.forEach((r,i)=>{const xx=x(i),yy=y(values[i]),active=r.id===afterId,partial=!r.valuation.complete;
    svg+=`<g data-history-point="${esc(r.id)}" tabindex="0" role="button" aria-label="${esc(label(r))} · ${won(values[i])}${partial?' · 부분 평가':''}" aria-pressed="${active}"><title>${esc(label(r))} · ${won(values[i])}${partial?' · 확인된 자산 소계':''}</title><circle cx="${xx}" cy="${yy}" r="22" fill="transparent"/>${active?`<path d="M${xx} ${top-5}V${bottom}" stroke="#b1c7ff" stroke-width="1.5" stroke-dasharray="5 4"/><circle cx="${xx}" cy="${yy}" r="15" fill="#dce7ff"/>`:''}${partial?`<path d="M${xx} ${yy-8}l8 8-8 8-8-8z" fill="#d59735" stroke="white" stroke-width="2"/>`:`<circle cx="${xx}" cy="${yy}" r="${active?8:6}" fill="#245ff5" stroke="white" stroke-width="2.5"/>`}<text x="${xx}" y="${yy-21}" text-anchor="${i===records.length-1?'end':i===0?'start':'middle'}" class="ph-point-label ${partial?'ph-partial-label':''}">${amount(values[i]>=10000?values[i]/10000:values[i])}${values[i]>=10000?'만원':'원'}</text><text x="${xx}" y="250" text-anchor="middle" class="ph-axis">${esc(shortDate(r.createdAt))}</text><text x="${xx}" y="271" text-anchor="middle" class="ph-point-role">${active?'비교 기록':r.id===beforeId?'이전 기록':partial?'부분 평가':''}</text></g>`;
  });return svg+'</svg>';
}
