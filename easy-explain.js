// "쉽게 말하면" layer: plain-language sentences written from numbers already on screen.
// Every builder returns an array of lines (or null when the data is not ready) and never gives advice.
const finite = value => Number.isFinite(value);
const abs1 = value => Math.abs(value).toFixed(1);
const NOTE = '이 설명은 화면의 숫자로 자동 작성됩니다. 투자 조언이 아닙니다.';
const NOTE_EN = 'This summary is generated from the values shown. It is not investment advice.';
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const paired = (ko, en) => Object.assign(ko, { english: en });

// Lines may mark emphasis with **text**.
export function easyCard(lines, { id = '', note = NOTE } = {}) {
  if (!lines?.length) return '';
  const bold = line => escape(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return `<section class="easy-card"${id ? ` id="${id}"` : ''} aria-label="쉬운 설명"><h3><span lang="ko" data-locale="ko">쉽게 말하면</span><span lang="en" data-locale="en">In plain English</span></h3><div class="easy-card-pairs">${lines.map((line, index) => `<div class="easy-card-pair"><p lang="ko" data-locale="ko">${bold(line)}</p>${lines.english?.[index] ? `<p lang="en" class="easy-card-en" data-locale="en">${bold(lines.english[index])}</p>` : ''}</div>`).join('')}</div><small lang="ko" data-locale="ko">${escape(note)}</small><small lang="en" class="easy-card-en" data-locale="en">${escape(NOTE_EN)}</small></section>`;
}

export function easyTrade({ overview, themes, monthNumber }) {
  const totals = overview?.totals;
  if (overview?.status !== 'ready' || !finite(totals?.export) || !finite(overview.exportYoY)) return null;
  const up = overview.exportYoY >= 0;
  const lines = [`${monthNumber}월 수출은 작년 같은 달보다 **${abs1(overview.exportYoY)}% ${up ? '늘었어요' : '줄었어요'}.**`];
  const english = [`Exports in ${monthNumber} were **${up ? 'up' : 'down'} ${abs1(overview.exportYoY)}% year over year.**`];
  const ready = (themes?.themes || []).filter(t => t.status === 'ready' && finite(t.export) && finite(t.exportYoY) && t.exportYoY > -100);
  const change = totals.export - totals.export / (1 + overview.exportYoY / 100);
  const names = { semi: '반도체', auto: '자동차', ship: '조선', beauty: '화장품', chemical: '석유화학', battery: '이차전지' };
  const contributions = ready.map(t => ({ t, delta: t.export - t.export / (1 + t.exportYoY / 100) })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const lead = contributions[0];
  if (lead && change !== 0 && lead.delta / change > 0.5) {
    const name = names[lead.t.id] || lead.t.id;
    lines.push(`${up ? '늘어난' : '줄어든'} 몫의 대부분은 ${name}(${(lead.t.export / 1e8).toFixed(1)}억$, ${lead.t.exportYoY >= 0 ? '+' : '−'}${abs1(lead.t.exportYoY)}%)입니다.`);
    const nameEn = { semi: 'semiconductors', auto: 'automobiles', ship: 'shipbuilding', beauty: 'cosmetics', chemical: 'petrochemicals', battery: 'batteries' }[lead.t.id] || name;
    english.push(`Most of the ${up ? 'increase' : 'decline'} came from ${nameEn} ($${(lead.t.export / 1e9).toFixed(1)}B, ${lead.t.exportYoY >= 0 ? '+' : '−'}${abs1(lead.t.exportYoY)}% year over year).`);
  }
  const top = [...ready].sort((a, b) => b.export - a.export)[0];
  const share = top && totals.export > 0 ? top.export / totals.export * 100 : null;
  if (share !== null && share >= 25) {
    lines.push(`${names[top.id] || top.id} 한 품목이 전체 수출의 약 ${Math.round(share)}%를 차지해, 이 품목의 경기에 따라 전체 숫자가 크게 흔들릴 수 있는 구조예요.`);
    const nameEn = { semi: 'Semiconductors', auto: 'Automobiles', ship: 'Shipbuilding', beauty: 'Cosmetics', chemical: 'Petrochemicals', battery: 'Batteries' }[top.id] || top.id;
    english.push(`${nameEn} alone accounts for about ${Math.round(share)}% of exports, so its cycle can move the overall figure substantially.`);
  }
  lines.push('수출이 늘었다고 개별 기업 실적이 같이 늘었다는 뜻은 아니에요.');
  english.push('Rising exports do not necessarily mean that every related company’s results are improving.');
  return paired(lines, english);
}

export function easyFinancial({ areas, revenueChange, margin }) {
  const scored = (areas || []).filter(a => finite(a.score));
  if (!scored.length) return null;
  const phrase = { 안정성: '빚에 비해 가진 것이 많아요.', 현금흐름: '영업으로 돈이 잘 들어와요.', 수익성: '이익을 꾸준히 내는 편이에요.', 성장성: '성장 속도도 빨라요.' };
  const strong = scored.filter(a => a.score >= 80 && phrase[a.name]);
  const lines = [];
  const english = [];
  const phraseEn = { 안정성: 'It has more assets than debt.', 현금흐름: 'Operations are bringing in cash.', 수익성: 'It tends to generate steady profits.', 성장성: 'Its growth is also accelerating.' };
  if (strong.length) { lines.push(strong.map(a => phrase[a.name]).join(' ')); english.push(strong.map(a => phraseEn[a.name]).join(' ')); }
  else { lines.push('네 영역 중 뚜렷하게 강한 영역은 아직 없어요.'); english.push('None of the four areas stands out as clearly strong yet.'); }
  const facts = [];
  const factsEn = [];
  if (finite(revenueChange)) { facts.push(`작년보다 매출은 **${abs1(revenueChange)}% ${revenueChange >= 0 ? '늘었습니다' : '줄었습니다'}.**`); factsEn.push(`Revenue was **${revenueChange >= 0 ? 'up' : 'down'} ${abs1(revenueChange)}% year over year.**`); }
  if (finite(margin)) { facts.push(`영업이익률은 ${margin.toFixed(1)}%입니다.`); factsEn.push(`Operating margin was ${margin.toFixed(1)}%.`); }
  if (facts.length) { lines.push(facts.join(' ')); english.push(factsEn.join(' ')); }
  const weak = [...scored].sort((a, b) => a.score - b.score)[0];
  if (scored.length > 1) {
    const areaEn = { 안정성: 'Stability', 현금흐름: 'Cash flow', 수익성: 'Profitability', 성장성: 'Growth' }[weak.name] || weak.name;
    if (weak.score >= 70) { lines.push(`${weak.name} 점수가 네 영역 중 가장 낮지만, 그래도 ${Math.round(weak.score)}점입니다.`); english.push(`${areaEn} is the lowest-scoring area, though it still scores ${Math.round(weak.score)} out of 100.`); }
    else if (weak.score >= 50) { lines.push(`${weak.name} 점수(${Math.round(weak.score)}점)가 가장 낮아 함께 살펴보면 좋아요.`); english.push(`${areaEn} has the lowest score (${Math.round(weak.score)}), so it may be worth a closer look.`); }
    else { lines.push(`${weak.name} 점수가 ${Math.round(weak.score)}점으로 낮아 점검이 필요해요.`); english.push(`${areaEn} scores ${Math.round(weak.score)}, which is a weaker area to review.`); }
  }
  return paired(lines, english);
}

export function easyAnalysis({ count, rangeReturn, averageGap, gap, priorGap, bandChange }) {
  if (!finite(rangeReturn) || !count) return null;
  const rose = rangeReturn >= 0;
  let first = `고른 ${count}봉 동안 **${abs1(rangeReturn)}% ${rose ? '올랐고' : '내렸고'}**`;
  first += finite(averageGap) ? `, 지금 가격은 최근 20일 평균보다 ${abs1(averageGap)}% ${averageGap >= 0 ? '높습니다' : '낮습니다'}.` : '.';
  const lines = [first];
  const english = [`Over the ${count} selected bars, price **${rose ? 'rose' : 'fell'} ${abs1(rangeReturn)}%**${finite(averageGap) ? ` and is now ${abs1(averageGap)}% ${averageGap >= 0 ? 'above' : 'below'} its 20-day average.` : '.'}`];
  if (finite(gap) && finite(priorGap) && gap !== 0) {
    const stronger = Math.abs(gap) > Math.abs(priorGap);
    lines.push(`${gap > 0 ? '오르는' : '내려가는'} 힘은 며칠 전보다 ${stronger ? '더 커졌어요' : '조금 약해졌어요'}.`);
    english.push(`The ${gap > 0 ? 'upward' : 'downward'} move has ${stronger ? 'strengthened' : 'eased'} compared with a few days ago.`);
  }
  if (finite(bandChange) && bandChange !== 0) { lines.push(bandChange > 0 ? '가격 흔들림이 5일 전보다 커져서 판단에 더 조심이 필요합니다.' : '가격 흔들림이 5일 전보다 줄었어요.'); english.push(bandChange > 0 ? 'Price swings have widened over the past five days, so the reading is less stable.' : 'Price swings have narrowed over the past five days.'); }
  lines.push('선택 구간의 관찰이며 앞으로의 방향을 예측하지 않습니다.');
  english.push('This describes the selected period; it does not predict what comes next.');
  return paired(lines, english);
}

export function easyBacktest({ summary, market, net, scope }) {
  if (!summary?.count) return null;
  const mean = `${summary.mean >= 0 ? '+' : '−'}${abs1(summary.mean)}%`;
  const compared = finite(market?.difference) && market.count > 0;
  const gapWord = !compared ? '' : Math.abs(market.difference) < 0.5 ? '같은 기간 시장과 큰 차이가 없었습니다.' : market.difference > 0 ? '같은 기간 시장보다 높았습니다.' : '같은 기간 시장보다 오히려 조금 낮았습니다.';
  const lines = [`${scope ? scope + '의 ' : ''}과거에서 닮은 구간 **${summary.count}건**을 찾았어요. ${net ? '비용을 빼고 나면' : '비용을 빼기 전'} 평균 **${mean}**${gapWord ? '로, ' + gapWord : '였습니다.'}`];
  const english = [`Found **${summary.count} similar historical periods**${scope ? ' in the selected universe' : ''}. The average was **${mean} ${net ? 'after' : 'before'} costs**${compared ? (Math.abs(market.difference) < 0.5 ? ', with little difference from the market over the same period.' : market.difference > 0 ? ', above the market over the same period.' : ', below the market over the same period.') : '.'}`];
  if (finite(summary.lossRate) && summary.lossRate >= 30) { lines.push(`${summary.lossRate >= 45 && summary.lossRate <= 55 ? '절반 가까이' : '전체의'}(${Math.round(summary.lossRate)}%)는 손실이었어요.`); english.push(`${Math.round(summary.lossRate)}% of the cases ended in a loss.`); }
  if (summary.count < 20) { lines.push('사례가 20건 미만이라 참고만 해 주세요.'); english.push('There are fewer than 20 cases, so treat this as a limited sample.'); }
  lines.push(compared && market.difference < 0 ? '이 패턴이 나왔다고 해서 남보다 나은 결과를 기대하기는 어렵다는 뜻입니다.' : '과거 사례의 결과이며 앞으로를 보장하지 않습니다.');
  english.push(compared && market.difference < 0 ? 'This pattern did not outperform the market in the comparison.' : 'These are historical results and do not guarantee future outcomes.');
  return paired(lines, english);
}

export function easyPatternSearch({ scored, passed, minimum }) {
  if (!scored) return null;
  return passed
    ? paired([`선택한 구간과 닮은 종목 **${passed}개**를 찾았어요. (비교 ${scored}개 중, 유사도 ${minimum}점 이상)`, '유사도는 모양이 닮은 정도일 뿐, 이후 수익을 뜻하지 않아요.'], [`Found **${passed} stocks** similar to the selected period (at least ${minimum}/100 across ${scored} comparisons).`, 'Similarity measures how closely the patterns look; it does not indicate future returns.'])
    : paired([`비교한 ${scored}개 중 유사도 ${minimum}점을 넘는 종목이 없었어요.`, '유사도 기준을 낮추면 닮은 정도가 낮은 후보도 볼 수 있어요.'], [`None of the ${scored} stocks scored above the ${minimum}/100 similarity threshold.`, 'Lowering the threshold may show less similar candidates.']);
}
