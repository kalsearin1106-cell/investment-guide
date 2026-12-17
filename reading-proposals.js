// Three visual proposals share a conditional explanation of existing historical inputs. No score/probability changes.
// Price/volume interpretation reference: https://www.schwab.com/learn/story/trading-volume-as-market-indicator
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pair=(ko,en)=>({ko,en});
const loc=v=>`<span data-locale="ko">${esc(v.ko)}</span><span data-locale="en">${esc(v.en)}</span>`;
const valid=n=>typeof n==='number'&&Number.isFinite(n);
const pct=n=>valid(n)?`${n>0?'+':''}${n.toFixed(1)}%`:'—';
export function readingModel({count,rangeReturn,averageGap,averageChange,gap,priorGap,bandChange,ichimoku,ready,headline,context=[]}){
 const bars=context.slice(-25),volumes=bars.map(c=>c.volume);
 const volumeReady=bars.length===25&&volumes.every(n=>valid(n)&&n>=0)&&volumes.slice(0,20).some(n=>n>0);
 const volumeRatio=volumeReady?(volumes.slice(20).reduce((a,b)=>a+b,0)/5)/(volumes.slice(0,20).reduce((a,b)=>a+b,0)/20):null;
 const before=context.at(-6)?.close,last=context.at(-1)?.close;
 const recentReturn=valid(before)&&before>0&&valid(last)?(last/before-1)*100:null;
 const rising=valid(recentReturn)&&recentReturn>0,falling=valid(recentReturn)&&recentReturn<0;
 const weakTrend=(valid(averageChange)&&averageChange<0)||ichimoku?.ready&&ichimoku.position==='below';
 let title,meaning,check;const facts=[];
 const recoveryCheck=pair(`종가가 20일 평균 위에 머물고 평균선이 상승으로 돌아서는지${ichimoku?.ready&&ichimoku.position==='below'?', 일목 구름도 회복하는지':''}를 거래 증가와 함께 확인합니다. 평균선을 다시 밑돌면 회복 해석은 약해집니다.`,`Look for closes holding above the 20-day average, the average turning up${ichimoku?.ready&&ichimoku.position==='below'?', and price reclaiming the cloud':''}, together with higher volume. A renewed break below the average weakens the recovery reading.`);
 if(!ready){
  title=pair('결론을 낼 자료가 아직 부족합니다','Not enough evidence for a conclusion');
  meaning=pair('추세와 거래 참여를 함께 판단하기 어려워 상승·하락 쪽 결론을 보류합니다.','A trend/participation reading is not available, so no directional conclusion is drawn.');
  check=pair('선택 종료일까지의 유효한 일봉이 더 쌓이면 다시 확인합니다.','Review once more valid daily history through the selected end is available.');
 }else if(rising&&volumeReady&&volumeRatio<1){
  title=weakTrend?pair('반등은 나왔지만, 추세 회복은 아직 확인되지 않았습니다','A rebound is visible; trend recovery is not yet confirmed'):pair('가격은 올랐지만, 거래 참여가 뒷받침하지 못했습니다','Price rose without stronger trading participation');
  meaning=pair(`거래가 줄어든 상승이라, 상승이 이어진다고 볼 근거는 아직 약합니다.${weakTrend?' 중기 추세의 약화 근거도 남아 있어 반등과 추세 회복을 구분해야 합니다.':' 거래 감소만으로 곧 하락한다고 단정할 수는 없습니다.'}`,`The rise lacks stronger volume confirmation, so evidence for sustained gains remains limited.${weakTrend?' Broader weakness also remains; distinguish a rebound from trend recovery.':' Lower volume alone does not establish an impending decline.'}`);
  check=recoveryCheck;
 }else if(rising&&volumeReady&&volumeRatio>1){
  title=weakTrend?pair('반등에 거래는 실렸지만, 큰 흐름의 회복은 더 확인해야 합니다','Volume supports the rebound; broader recovery still needs confirmation'):pair('가격 상승과 거래 증가가 같은 방향을 뒷받침합니다','Price gains and increased volume support the same move');
  meaning=pair(weakTrend?'거래가 늘어 단기 반등의 근거는 보강됐지만 중기 약화 신호까지 해소된 것은 아닙니다.':'가격만 오를 때보다 거래 참여 측면의 뒷받침이 있습니다. 다만 이 움직임이 이어질지는 아직 확정할 수 없습니다.',weakTrend?'Higher volume reinforces the short-term rebound, but broader weakness has not been resolved.':'Participation offers confirmation beyond the price gain alone, without establishing that the move will persist.');
  check=recoveryCheck;
 }else if(falling&&volumeReady&&volumeRatio>1){
  title=pair('거래가 늘어난 하락이라, 약세를 가볍게 보기 어렵습니다','A decline on increased volume deserves attention');
  meaning=pair('가격 하락에 거래 참여 증가가 동반됐습니다. 단순한 거래 부진으로 가격이 밀린 경우보다 하락 움직임의 근거가 더 있습니다.','More trading activity accompanied the price decline, reinforcing the observed downward move rather than a low-participation drift.');
  check=recoveryCheck;
 }else if(falling&&volumeReady&&volumeRatio<1){
  title=pair('하락 흐름이 남아 있으며, 거래 감소만으로 반등을 기대하기 어렵습니다','The decline remains; lower volume alone is not a rebound signal');
  meaning=pair('하락에 실린 거래는 줄었지만 같은 5거래일 기준 종가는 아직 낮습니다. 거래 감소를 하락 종료의 증거로 읽지는 않습니다.','Participation in the decline eased, but price has not recovered over the same five-day interval. Lower volume does not establish that the decline has ended.');
  check=recoveryCheck;
 }else{
  title=valid(averageGap)&&valid(averageChange)&&averageGap*averageChange<0?pair('가격 위치와 중기 추세가 엇갈려, 방향 확정은 이릅니다','Price position and the broader slope conflict'):valid(averageGap)&&averageGap>0&&gap>0?pair('회복 쪽 신호가 있지만, 지속 여부를 더 확인해야 합니다','Recovery signals are present; persistence needs confirmation'):valid(averageGap)&&averageGap<0&&gap<0?pair('약세 근거가 남아 있어, 회복으로 읽기는 이릅니다','Weakness remains; a recovery reading is premature'):pair('신호가 모이지 않아, 한쪽 방향을 결론내리기 어렵습니다','Evidence does not establish one clear direction');
  meaning=pair(valid(averageGap)&&valid(averageChange)&&averageGap>0&&averageChange<0?'가격이 평균선 위에 있어도 평균선 자체는 내려가는 중입니다. 이 둘이 같은 방향을 보이기 전까지는 상승 추세 회복을 단정하기 어렵습니다.':'가격 위치와 추세 신호를 함께 봤을 때의 해석입니다. 서로 다른 근거가 같은 방향으로 모이는지 확인해야 합니다.',valid(averageGap)&&valid(averageChange)&&averageGap>0&&averageChange<0?'Price above a falling average does not by itself establish an upward trend recovery. Watch for alignment.':'This reading combines price position with trend signals; watch for those observations to align.');
  check=recoveryCheck;
 }
 if(ready&&valid(recentReturn)&&volumeReady)facts.push(pair(`최근 5거래일 종가 ${pct(recentReturn)} · 최근 5일 평균 거래량은 직전 20일의 ${volumeRatio.toFixed(2)}배입니다.`,`Close over five trading days ${pct(recentReturn)}; mean volume over those five days is ${volumeRatio.toFixed(2)}× the preceding 20-day mean.`));
 else if(ready)facts.push(pair('거래량 비교 자료가 부족하거나 가격·거래량 조합이 뚜렷하지 않습니다.','Volume comparison is unavailable or the price/volume combination is not distinct.'));
 if(ready&&valid(averageChange))facts.push(pair(`20일 평균선은 4거래일 전보다 ${averageChange>0?'높습니다':averageChange<0?'낮습니다':'같습니다'}.${ichimoku?.ready?ichimoku.position==='below'?' 종가는 일목 구름 아래라 중기 약화 근거가 남아 있습니다.':ichimoku.position==='above'?' 일목 구름은 조정 시 지지 후보입니다.':' 종가는 일목 구름 안이라 추세가 불명확합니다.':''}`,`The 20-day average is ${averageChange>0?'higher':averageChange<0?'lower':'unchanged'} than four trading days earlier.${ichimoku?.ready?ichimoku.position==='below'?' Price below the cloud adds broader weakness evidence.':ichimoku.position==='above'?' The cloud is potential support on a pullback.':' Price inside the cloud leaves the trend unclear.':''}`));
 if(!facts.length)facts.push(pair('결론을 뒷받침할 자료가 부족합니다.','Not enough data for supporting evidence.'));
 return {title,meaning,facts,check,metrics:[{label:pair(`${count}봉 수익률`,`${count}-bar return`),value:pct(rangeReturn),note:pair('선택 구간 전체','Entire selected period')},{label:pair('20일 평균 대비','Vs. 20-day average'),value:pct(averageGap),note:pair('선택 종료 종가','Selected ending close')},{label:pair('변동 폭 변화','Change in band width'),value:pct(bandChange),note:pair('5거래일 전 대비','Vs. five trading days earlier')}]};
}
export function readingProposals(input){
 const m=readingModel(input),facts=m.facts.map(f=>`<li>${loc(f)}</li>`).join('');
 return `<section id="analysisEasy" class="reading-proposal" data-reading-proposal="brief"><div class="reading-proposal-picker"${input.compareLayouts?'':' hidden'} role="group" aria-label="요약 시안 선택">${[['compact','1 · 압축형','1 · Compact'],['brief','2 · 브리핑형','2 · Briefing'],['cards','3 · 카드형','3 · Cards']].map(([key,ko,en])=>`<button type="button" data-reading-choice="${key}" aria-pressed="${key==='brief'}">${loc(pair(ko,en))}</button>`).join('')}</div><div class="reading-summary"><div class="reading-heading"><span class="reading-eyebrow">${loc(pair('선택 구간 한눈에','Selected period at a glance'))}</span><h3>${loc(m.title)}</h3></div><div class="reading-metrics">${m.metrics.map(x=>`<div><span>${loc(x.label)}</span><strong>${esc(x.value)}</strong><small>${loc(x.note)}</small></div>`).join('')}</div><div class="reading-sections"><section class="reading-current"><h4>${loc(pair('이 결론의 의미','What this conclusion means'))}</h4><p>${loc(m.meaning)}</p></section><details class="reading-reasons"><summary>${loc(pair('근거와 다음 확인점','Evidence and what to watch'))}</summary><section class="reading-evidence"><h4>${loc(pair('왜 이렇게 봤나요?','Why this reading?'))}</h4><ul>${facts}</ul></section><section class="reading-next"><h4>${loc(pair('해석이 바뀔 조건','What would change the reading'))}</h4><p>${loc(m.check)}</p></section></details></div><p class="reading-footnote">${loc(pair('선택 종료일 기준 · 미래 방향을 보장하지 않습니다. 지표 설명은 근거·지표 카드에서 확인하세요.','As of the selected end · no guarantee of future direction. Indicator definitions remain in the evidence cards.'))}</p></div></section>`;
}
