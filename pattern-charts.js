const escape = value => String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const format = value => new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2}).format(value);
export const shortDate = value => typeof value==='string'&&/^\d{4}-\d{2}-\d{2}/.test(value)?value.slice(0,10):new Date(value).toISOString().slice(0,10);
const path = (values,x,y) => values.reduce((p,v,i)=>Number.isFinite(v)?p+`${p?'L':'M'}${x(i)} ${y(v)} `:p,'');

const knownDate = value => typeof value==='string' && value.trim() && Number.isFinite(Date.parse(value)) ? shortDate(value) : null;
const queryTime = value => knownDate(value) ? new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(value))+' KST' : '확인 불가';
export function patternDataInfo(payload, candles, timeframe, example=false) {
  const last=candles?.at(-1);
  // The provider does not always report candle completion. Never infer it from the query date.
  const incomplete=typeof payload?.includesIncompleteBar==='boolean' ? payload.includesIncompleteBar : timeframe==='1d' && typeof last?.isClosed==='boolean' ? !last.isClosed : null;
  return {lastBar:last?.timestamp??null,fetchedAt:payload?.fetchedAt??null,preview:!!payload?.preview,example:!!example,incomplete};
}
function dataPanel(item,count) {
  if(!item.dataInfo)return '';
  const info=item.dataInfo,range=item.context.slice(-count);
  return `<div class="pv-data-info"><dl><dt>검색 선택 구간</dt><dd>${escape(knownDate(range[0]?.timestamp)||'확인 불가')} ~ ${escape(knownDate(range.at(-1)?.timestamp)||'확인 불가')}</dd><dt>자료 마지막 봉</dt><dd>${escape(knownDate(info.lastBar)||'확인 불가')}</dd><dt>조회 시각</dt><dd>${escape(queryTime(info.fetchedAt))}</dd></dl><div class="pv-data-status"><span class="${info.incomplete===true?'ongoing':''}">${info.incomplete===true?'진행 중인 봉 포함':info.incomplete===false?'완료된 봉만 포함':'봉 완료 여부 확인 불가'}</span><span>${info.example?'기본 패턴 · 합성 예시':info.preview?'데모 자료':'조회 시세'}</span></div></div>`;
}
function dataNotice(series) {
  if(series.length<2 || !series.some(s=>s.dataInfo))return '';
  const dates=series.map(s=>knownDate(s.dataInfo?.lastBar));
  const messages=[];
  if(series.some(s=>s.dataInfo?.example))messages.push('기본 패턴은 모양을 설명하는 합성 예시이며, 실제 시장의 기준일과 비교하지 않습니다.');
  else if(dates.some(d=>!d))messages.push('일부 자료의 마지막 봉 날짜를 확인할 수 없습니다. 조회 시각으로 대체하지 않습니다.');
  else if(new Set(dates).size>1)messages.push(`마지막 봉 날짜가 다릅니다 · 기준 ${dates[0]} / 후보 ${dates[1]}. 시장 거래일·시간대 차이 또는 자료 반영 시점을 확인해 주세요.`);
  else messages.push(`자료 마지막 봉 날짜 ${dates[0]} · 두 자료 동일`);
  if(series.some(s=>s.dataInfo?.incomplete===true))messages.push('진행 중인 봉이 포함되어 가격·거래량과 비교 점수가 달라질 수 있습니다.');
  if(series.some(s=>s.dataInfo?.preview))messages.push('데모 자료가 포함되어 있습니다. 실제 시장의 최신 시세와 구분해 주세요.');
  return `<div class="pv-data-notice" role="status">${messages.map(escape).join('<br>')}</div>`;
}

// Each context ends at the compared interval's end; indicators retain preceding candles.
export function mountPatternCharts(host, {series, count, calculate, colors, timeframe, editable, onRange, preserveView=false}) {
  host._patternResizeObserver?.disconnect();
  const inspectOpen=host.querySelector('.pv-inspect')?.open||false;
  const remembered=host.dataset.patternChartMode;
  const savedView=preserveView&&host._patternChartView?.count===count?host._patternChartView:null;
  let bars=savedView?Math.min(count,Math.max(20,savedView.bars)):count,start=savedView?Math.max(0,Math.min(savedView.start,count-bars)):0,mode=['overlay','candles','line'].includes(remembered)&&!(series.length===1&&remembered==='overlay')?remembered:'candles',hover=-1,flowFocus=null;
  const toggles={ma:true,bb:true,volume:true,macd:true,...host._patternChartToggles};
  const cache=series.map(item=>{const d=calculate(item.context);return {...d,upper:d.bollinger.map(b=>b?.upper??null),lower:d.bollinger.map(b=>b?.lower??null),hist:d.macd.map((v,i)=>v-d.signal[i])}});
  host.classList.add('pattern-v');
  host.innerHTML=`<div class="pv-toolbar"><div class="pv-tools"><button data-mode="candles" class="selected">캔들·지표 비교</button><button data-mode="line">모양 비교</button><button data-mode="overlay" ${series.length===1?'hidden':''}>가격 흐름만 겹치기</button>${[['ma','MA20·MA60'],['bb','볼린저 밴드'],['volume','거래량'],['macd','MACD']].map(([k,l])=>`<label><input type="checkbox" data-toggle="${k}" ${toggles[k]?'checked':''}> ${l}</label>`).join('')}</div><div class="pv-tools"><button data-zoom="out" aria-label="동시 축소">−</button><strong data-bars>${count}봉</strong><button data-zoom="in" aria-label="동시 확대">＋</button><label>구간 이동 <input type="range" data-pan min="0" max="0" value="0" aria-label="차트 구간 이동"></label><button data-reset>초기화</button></div></div><p class="pv-hint">${series.length>1?'두 차트의 확대·이동·십자선이 함께 움직입니다.':'차트에 마우스를 올리거나 터치하면 시세를 확인합니다.'} 실제 가격 축은 종목마다 다릅니다. 모양 비교는 시작점을 100으로 맞춥니다.</p>${editable?`<details class="pv-date-selection"><summary>날짜로 직접 구간 선택</summary><div class="pv-range"><label>시작일 <input type="date" data-from></label><label>종료일 <input type="date" data-to></label><button data-apply-range>검색 구간 변경</button><small>20~120봉 · 구간 변경 시 재검색 필요</small></div></details>`:''}<div class="pv-charts ${series.length===1?'pv-single':''}">${series.map((s,i)=>`<section class="pv-card"><div class="pv-head"><div><h3>${escape(s.name)}</h3><small data-range="${i}"></small></div><b class="pv-badge">${i?'후보':'기준'}</b></div><div class="pv-legend"><span>MA20</span><span>MA60</span><span>볼린저 밴드 (20, 2)</span></div><div class="pv-chart" data-chart="${i}"></div><div class="pv-foot" data-foot="${i}"></div></section>`).join('')}</div>`;
  host.querySelector('.pv-charts').insertAdjacentHTML('beforebegin','<section class="pv-flow-overview" hidden></section>');
  host.querySelector('.pv-charts').insertAdjacentHTML('afterend','<details class="pv-inspect"><summary>봉별 가격·지표 값 확인</summary><div class="pv-shared-readout" aria-live="polite"></div></details>');host.querySelector('.pv-inspect').open=inspectOpen;
  const q=s=>host.querySelector(s);
  const qa=s=>[...host.querySelectorAll(s)];
  host.insertAdjacentHTML('afterbegin',dataNotice(series));
  qa('.pv-card').forEach((card,i)=>card.querySelector('.pv-head').insertAdjacentHTML('afterend','<details class="pv-data-details"><summary>기간·자료 확인</summary><p>'+shortDate(series[i].context.at(-count).timestamp)+' ~ '+shortDate(series[i].context.at(-1).timestamp)+'</p>'+dataPanel(series[i],count)+'</details>'));
  if(series.some(s=>s.dataInfo))host.insertAdjacentHTML('beforeend','<details class="pv-data-explanation"><summary>자료·구간 안내 보기</summary><p>검색 선택 구간은 비교에 사용한 범위입니다. 차트를 확대·이동해도 선택 구간과 자료 마지막 봉은 유지됩니다. 자료 조회 시각은 자료를 가져온 시각이며 마지막 봉 날짜와 다릅니다. 봉 완료 정보가 없으면 완료 여부를 추정하지 않습니다.</p></details>');
  function draw(which) {
    const item=series[which],ds=item.context,d=cache[which],offset=ds.length-count+start,seg=ds.slice(offset,offset+bars);
    const W=Math.max(96,q(`[data-chart="${which}"]`).clientWidth),L=8,R=W-(W<280?8:72),T=26,H=W<260?150:W<500?180:220,step=(R-L)/bars,x=i=>L+step*(i+.5),indexed=mode==='line',base=ds[ds.length-count].close;
    let lo=Math.min(...seg.map(c=>indexed?c.close/base*100:c.low)),hi=Math.max(...seg.map(c=>indexed?c.close/base*100:c.high));
    if(!indexed){let extra=[];if(toggles.bb)extra.push(...d.upper.slice(offset,offset+bars),...d.lower.slice(offset,offset+bars));if(toggles.ma)extra.push(...d.ma20.slice(offset,offset+bars),...d.ma60.slice(offset,offset+bars));extra=extra.filter(Number.isFinite);lo=Math.min(lo,...extra);hi=Math.max(hi,...extra)}
    const pad=(hi-lo)*.1||Math.abs(hi)*.01||1;lo-=pad;hi+=pad;
    const y=v=>T+(hi-v)/(hi-lo)*H,height=T+H+44+(toggles.volume?74:0)+(toggles.macd?76:0);
    let svg=`<svg viewBox="0 0 ${W} ${height}" role="img" aria-label="${escape(item.name)} ${indexed?'모양 비교':'캔들·거래량·지표'} 차트"><rect width="${W}" height="${height}" fill="white"/>`;
    for(let k=0;k<=5;k++){let yy=T+H*k/5,v=hi-(hi-lo)*k/5;svg+=`<path d="M${L} ${yy} H${R}" stroke="#e7edf4"/>${W>=280?`<text x="${R+8}" y="${yy+4}" font-size="13" fill="#6d7b91">${indexed?v.toFixed(1):new Intl.NumberFormat('ko-KR',{notation:Math.abs(v)>=100000?'compact':'standard',maximumFractionDigits:Math.abs(v)>=100?0:2}).format(v)}</text>`:''}`}
    if(W>=280)svg+=`<text x="${R+8}" y="16" font-size="11" fill="#6d7b91">${indexed?'시작점 100':escape(item.currency||'가격')}</text>`;
    const ticks=W<230?0:W<500?2:3;
    for(let k=0;k<ticks;k++){const i=Math.round(k*(bars-1)/(ticks-1)),xx=x(i);svg+=`<path d="M${xx} ${T} V${T+H}" stroke="#edf1f7"/><text x="${xx}" y="${T+H+24}" text-anchor="${k===0?'start':k===ticks-1?'end':'middle'}" font-size="12" fill="#6d7b91">${shortDate(seg[i].timestamp).slice(2)}</text>`}
    if(indexed)svg+=`<path d="${path(seg.map(c=>c.close/base*100),x,y)}" fill="none" stroke="${which?'#089d92':'#235bef'}" stroke-width="3"/>`;
    else {
      if(toggles.bb){const u=d.upper.slice(offset,offset+bars),l=d.lower.slice(offset,offset+bars),valid=u.map((v,i)=>Number.isFinite(v)&&Number.isFinite(l[i])?i:null).filter(i=>i!==null);if(valid.length){const area=valid.map((i,k)=>`${k?'L':'M'}${x(i)} ${y(u[i])}`).join(' ')+valid.reverse().map(i=>`L${x(i)} ${y(l[i])}`).join(' ')+'Z';svg+=`<path d="${area}" fill="${colors.bollinger}" opacity=".08"/>`;}svg+=`<path d="${path(u,x,y)}" fill="none" stroke="${colors.bollinger}"/><path d="${path(l,x,y)}" fill="none" stroke="${colors.bollinger}"/>`;}
      if(toggles.ma)for(const [key,color] of [['ma20',colors.ma20],['ma60',colors.ma60]])svg+=`<path d="${path(d[key].slice(offset,offset+bars),x,y)}" fill="none" stroke="${color}" stroke-width="1.8"/>`;
      seg.forEach((c,i)=>{const color=c.close>=c.open?colors.rise:colors.fall,bw=step*.67;svg+=`<path d="M${x(i)} ${y(c.high)} V${y(c.low)}" stroke="${color}" stroke-width="1.4"/><rect x="${x(i)-bw/2}" y="${Math.min(y(c.open),y(c.close))}" width="${bw}" height="${Math.max(1.7,Math.abs(y(c.open)-y(c.close)))}" fill="${color}"/>`;});
    }
    let top=T+H+47;
    if(toggles.volume){const max=Math.max(...seg.map(c=>c.volume||0),1)*1.1,vtop=top+12,vh=40;svg+=`<text x="18" y="${top}" font-size="12" fill="#687990">거래량</text><path d="M${L} ${vtop+vh} H${R}" stroke="#dfe5ee"/>`;seg.forEach((c,i)=>{const h=(c.volume||0)/max*vh;svg+=`<rect x="${x(i)-step*.33}" y="${vtop+vh-h}" width="${step*.66}" height="${h}" fill="${c.close>=c.open?colors.volumeRise:colors.volumeFall}"/>`;});if(W>=280)svg+=`<text x="${R+8}" y="${vtop+8}" font-size="11" fill="#687990">${format(max/1e6)}M</text><text x="${R+8}" y="${vtop+vh}" font-size="11" fill="#687990">0</text>`;top+=74;}
    if(toggles.macd){const m=d.macd.slice(offset,offset+bars),sig=d.signal.slice(offset,offset+bars),hist=d.hist.slice(offset,offset+bars),max=Math.max(...m.map(Math.abs),...sig.map(Math.abs),...hist.map(Math.abs),1)*1.2,my=v=>top+36-v/max*23;svg+=`<text x="18" y="${top}" font-size="12" fill="#687990">${W<280?'MACD':'MACD (12,26,9)'}</text><path d="M${L} ${my(0)} H${R}" stroke="#dfe5ee"/>`;hist.forEach((v,i)=>svg+=`<rect x="${x(i)-step*.32}" y="${Math.min(my(0),my(v))}" width="${step*.64}" height="${Math.max(1,Math.abs(my(v)-my(0)))}" fill="${v>=0?colors.volumeRise:colors.volumeFall}"/>`);svg+=`<path d="${path(m,x,my)}" fill="none" stroke="${colors.macd}" stroke-width="1.6"/><path d="${path(sig,x,my)}" fill="none" stroke="#df8b36" stroke-width="1.6"/><text x="${R+8}" y="${my(0)}" font-size="11" fill="#687990">${W>=280?'0':''}</text>`;}
    svg+=`<g class="pv-cross" visibility="hidden"><path d="M0 26 V${height-10}" stroke="#526c88" stroke-dasharray="4 4"/><circle r="4" fill="#235bef"/></g></svg><div class="pv-tip"></div>`;
    const el=q(`[data-chart="${which}"]`);el.innerHTML=svg;
    q(`[data-range="${which}"]`).textContent=`${timeframe} · ${bars}봉${W>=280?' · '+shortDate(seg[0].timestamp)+' ~ '+shortDate(seg.at(-1).timestamp):''}`;q(`[data-range="${which}"]`).title=`${shortDate(seg[0].timestamp)} ~ ${shortDate(seg.at(-1).timestamp)}`;
    q(`[data-foot="${which}"]`).innerHTML=`구간 등락 <b>${format((seg.at(-1).close/seg[0].close-1)*100)}%</b>${toggles.ma&&offset<59?' <small>초반 MA60 준비 데이터 부족</small>':''}`;
    el.onpointermove=e=>{const box=el.querySelector('svg').getBoundingClientRect(),xx=(e.clientX-box.left)/box.width*W;hover=Math.max(0,Math.min(bars-1,Math.floor((xx-L)/step)));showHover();};
    el.onpointerleave=()=>{hover=-1;showHover();};
    el.onpointerdown=e=>{el.onpointermove(e);if(e.pointerType==='touch')q('.pv-inspect').open=true;};
    el.querySelector('svg').tabIndex=0;el.querySelector('svg').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();hover=Math.max(0,Math.min(bars-1,e.key==='Home'?0:e.key==='End'?bars-1:(hover<0?bars-1:hover)+(e.key==='ArrowLeft'?-1:1)));showHover();q('.pv-inspect').open=true;}};
    el.onwheel=e=>{if(e.ctrlKey){e.preventDefault();zoom(e.deltaY>0?10:-10);}};
    el._y=y;el._base=base;el._L=L;el._step=step;
  }
  function readTechnical(position){
    q('.pv-inspect summary').textContent=`${start+position+1}번째 봉 · 가격·지표 값 확인`;
    q('.pv-shared-readout').innerHTML=series.map((item,j)=>{const i=item.context.length-count+start+position,c=item.context[i],d=cache[j];return `<section><strong>${escape(item.name)}</strong><small>${shortDate(c.timestamp)} · ${escape(item.currency||'가격')}</small><dl>${[['시가',c.open],['고가',c.high],['저가',c.low],['종가',c.close],['거래량',c.volume],['MA20',d.ma20[i]],['MA60',d.ma60[i]],['BB 상단',d.upper[i]],['BB 하단',d.lower[i]],['MACD',d.macd[i]]].map(([label,value])=>`<dt>${label}</dt><dd>${Number.isFinite(value)?format(value):'준비 자료 부족'}</dd>`).join('')}</dl></section>`;}).join('');
  }
  function showHover(){if(hover>=0||!q('.pv-shared-readout').children.length)readTechnical(hover<0?bars-1:hover);series.forEach((item,which)=>{const el=q(`[data-chart="${which}"]`),g=el.querySelector('.pv-cross'),tip=el.querySelector('.pv-tip');if(hover<0){g.setAttribute('visibility','hidden');tip.style.display='none';return;}const i=item.context.length-count+start+hover,c=item.context[i],xx=el._L+el._step*(hover+.5);g.setAttribute('visibility','visible');g.querySelector('path').setAttribute('transform',`translate(${xx} 0)`);g.querySelector('circle').setAttribute('cx',xx);g.querySelector('circle').setAttribute('cy',el._y(mode==='line'?c.close/el._base*100:c.close));tip.style.display='none';tip.innerHTML=`<strong>${shortDate(c.timestamp)} · ${start+hover+1}번째 봉</strong><dl>${[['시가',c.open],['고가',c.high],['저가',c.low],['종가',c.close],['거래량',c.volume]].map(([k,v])=>`<dt>${k}</dt><dd>${format(v)}</dd>`).join('')}</dl>`;});}
  function drawOverview(){
    const el=q('.pv-flow-overview'),W=Math.max(180,el.clientWidth),L=16,R=W-62,T=24,H=W<500?160:230;
    const values=series.map(item=>{const selected=item.context.slice(-count);return selected.slice(start,start+bars).map(c=>c.close/selected[0].close*100);});
    let lo=Math.min(...values.flat()),hi=Math.max(...values.flat()),pad=(hi-lo)*.12||1;lo-=pad;hi+=pad;
    const x=i=>L+i/(bars-1||1)*(R-L),y=v=>T+(hi-v)/(hi-lo)*H,colors=['#6e98ff','#f4b75b'];
    let svg=`<svg viewBox="0 0 ${W} ${H+70}" role="img" aria-label="기준과 후보의 상대 가격 흐름 · 각 선택 구간 시작 종가 100"><rect width="${W}" height="${H+70}" fill="var(--surface,#fff)"/>`;
    for(let k=0;k<4;k++){const v=hi-(hi-lo)*k/3,yy=y(v);svg+=`<path d="M${L} ${yy}H${R}" stroke="var(--border)"/><text x="${R+8}" y="${yy+4}" font-size="12" fill="var(--secondary)">${v.toFixed(1)}</text>`;}
    if(lo<=100&&hi>=100)svg+=`<path d="M${L} ${y(100)}H${R}" stroke="var(--secondary)" stroke-dasharray="4 4"/>`;
    values.forEach((v,i)=>svg+=`<path d="${path(v,x,y)}" fill="none" stroke="${colors[i%2]}" data-flow-series="${i}" stroke-width="2.8" ${i?'stroke-dasharray="7 4"':''}/>`);
    const ticks=W<500?2:3;for(let k=0;k<ticks;k++){const i=Math.round(k*(bars-1)/(ticks-1));svg+=`<text x="${x(i)}" y="${T+H+25}" text-anchor="${k===0?'start':k===ticks-1?'end':'middle'}" font-size="12" fill="var(--secondary)">${start+i+1}봉</text>`;}
    svg+=`<g class="pv-flow-cross" visibility="hidden"><path d="M0 ${T}V${T+H}" stroke="var(--secondary)" stroke-dasharray="3 3"/></g>`;
    el.innerHTML=`<div class="pv-flow-legend">${series.map((item,i)=>`<button type="button" data-flow-focus="${i}" aria-pressed="${flowFocus===i}" aria-label="${escape(item.name)} 흐름 강조"><i style="background:${colors[i%2]}"></i><strong>${i?'후보':'기준'} · ${escape(item.name)}</strong><small>${shortDate(item.context.at(-count).timestamp)} ~ ${shortDate(item.context.at(-1).timestamp)}</small></button>`).join('')}</div>${svg}</svg><div class="pv-flow-values" role="status" aria-live="polite"></div><details class="pv-flow-periods"><summary><span data-locale="ko">비교 기간·자료</span><span data-locale="en">Comparison periods and data</span></summary>${series.map(item=>`<p><b>${escape(item.name)}</b> ${shortDate(item.context.at(-count).timestamp)} ~ ${shortDate(item.context.at(-1).timestamp)}</p>`).join('')}</details><p class="pv-flow-focus-help">종목명을 누르면 해당 선을 강조합니다. 다시 누르면 두 선을 함께 봅니다.</p><p>각 선택 구간의 첫 종가를 100으로 맞췄습니다. 같은 순서의 봉을 비교하며, 실제 가격·날짜가 같은 것은 아닙니다.</p>`;
    const plot=el.querySelector('svg');plot.tabIndex=0;plot.setAttribute('aria-label','기준·후보 흐름 비교 · 좌우 방향키로 봉별 값 확인');
    let selected=bars-1;
    function emphasize(){el.querySelectorAll('[data-flow-series]').forEach(line=>{const active=flowFocus===null||Number(line.dataset.flowSeries)===flowFocus;line.style.opacity=active?'1':'.2';line.style.strokeWidth=flowFocus===Number(line.dataset.flowSeries)?'3.8':'2.8';});el.querySelectorAll('[data-flow-focus]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.flowFocus)===flowFocus)));}
    el.querySelectorAll('[data-flow-focus]').forEach(button=>button.onclick=()=>{const i=Number(button.dataset.flowFocus);flowFocus=flowFocus===i?null:i;emphasize();});emphasize();
    function read(i){selected=Math.max(0,Math.min(bars-1,i));const cross=el.querySelector('.pv-flow-cross');cross.setAttribute('visibility','visible');cross.setAttribute('transform',`translate(${x(selected)} 0)`);
      el.querySelector('.pv-flow-values').innerHTML=`<strong>${start+selected+1}번째 봉</strong>${series.map((item,j)=>{const c=item.context[item.context.length-count+start+selected],value=values[j][selected];return `<span><i style="background:${colors[j%2]}"></i><b>${escape(item.name)}</b><small>${shortDate(c.timestamp)}</small><span>지수 ${value.toFixed(1)} · 종가 ${format(c.close)} ${escape(item.currency||'')}</span></span>`;}).join('')}`;
    }
    plot.onpointermove=e=>{const rect=plot.getBoundingClientRect();read(Math.round(((e.clientX-rect.left)/rect.width*W-L)/(R-L)*(bars-1)));};
    plot.onpointerleave=()=>el.querySelector('.pv-flow-cross').setAttribute('visibility','hidden');
    plot.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();read(e.key==='Home'?0:e.key==='End'?bars-1:selected+(e.key==='ArrowLeft'?-1:1));}};
    read(selected);
  }
  function render(){if(preserveView)host._patternChartView={count,bars,start};qa('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===mode));const together=mode==='overlay';qa('[data-toggle]').forEach(el=>el.closest('label').hidden=together);qa('[data-zoom]').forEach(el=>el.hidden=together);q('[data-reset]').hidden=together;q('[data-pan]').closest('label').hidden=together||bars===count;q('.pv-hint').textContent=together?'기준과 후보의 전체 흐름을 함께 비교합니다. 파란 실선은 기준, 노란 점선은 후보입니다.':series.length>1?'두 차트의 확대·이동·십자선이 함께 움직입니다. 캔들 비교의 가격 축은 종목마다 다릅니다.':'차트에 마우스를 올리거나 터치하면 시세를 확인합니다.';q('.pv-inspect').hidden=together;q('.pv-flow-overview').hidden=!together;q('.pv-charts').hidden=together;if(together)drawOverview();series.forEach((_,i)=>draw(i));q('[data-bars]').textContent=bars+'봉';q('[data-pan]').max=count-bars;q('[data-pan]').value=start;q('[data-pan]').disabled=bars===count;q('[data-zoom="in"]').disabled=bars<=20;q('[data-zoom="out"]').disabled=bars>=count;qa('.pv-legend').forEach(el=>el.hidden=mode==='line'||(!toggles.ma&&!toggles.bb));showHover();}
  function zoom(delta){bars=Math.max(20,Math.min(count,bars+delta));start=Math.min(start,count-bars);hover=-1;render();}
  qa('[data-toggle]').forEach(el=>el.onchange=()=>{toggles[el.dataset.toggle]=el.checked;host._patternChartToggles={...toggles};render();});
  qa('[data-mode]').forEach(el=>el.onclick=()=>{mode=el.dataset.mode;host.dataset.patternChartMode=mode;if(mode==='overlay'){bars=count;start=0;}qa('[data-mode]').forEach(b=>b.classList.toggle('selected',b===el));render();});
  q('[data-zoom="in"]').onclick=()=>zoom(-10);q('[data-zoom="out"]').onclick=()=>zoom(10);q('[data-pan]').oninput=e=>{start=Number(e.target.value);hover=-1;render();};q('[data-reset]').onclick=()=>{bars=count;start=0;hover=-1;render();};
  if(editable){q('[data-from]').value=shortDate(series[0].context.at(-count).timestamp);q('[data-to]').value=shortDate(series[0].context.at(-1).timestamp);q('[data-apply-range]').onclick=()=>onRange(q('[data-from]').value,q('[data-to]').value);}
  const resize=new ResizeObserver(()=>{if(!host.isConnected||host._patternResizeObserver!==resize||!q('.pv-charts')){resize.disconnect();return;}render();});host._patternResizeObserver=resize;resize.observe(host);
  render();
}
