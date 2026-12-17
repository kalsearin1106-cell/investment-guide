const ok=Number.isFinite;
const fmt=(x,d=2)=>ok(x)?x.toLocaleString('en-US',{maximumFractionDigits:d}):'—';
const pct=x=>ok(x)?(x>0?'+':'')+fmt(x)+'%':'—';
const day=x=>String(x).slice(0,10).replaceAll('-','.');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const urls={ma:'sma',rsi:'RSI',macd:'macd',bollinger:'bollinger-bands'};
const ref=key=>key==='ichimoku'?'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/ichimoku-cloud':key==='volume'?'https://www.schwab.com/learn/story/trading-volume-as-market-indicator':'https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/'+urls[key.startsWith('ma')&&key!=='macd'?'ma':key];
const tone=x=>x>0?'higher':x<0?'lower':'even';
const titles={ma5:'MA 5',ma20:'MA 20',ma60:'MA 60',ma120:'MA 120',bollinger:'볼린저밴드',ichimoku:'일목균형표',volume:'거래량',macd:'MACD',rsi:'RSI'};
const tfNames={'1d':['일봉','Day'],'1w':['주봉','Week'],'1m':['월봉','Month']};

export function describe(m,unit,en=false){
 const t=(ko,eng)=>en?eng:ko,price=x=>ok(x)?fmt(x,unit==='KRW'||unit==='JPY'?0:2):'—';
 const {ma,macd:g,rsi,prevRsi,volume:v,cloud:c,width,band,position,close,five,range:r,channel}=m;
 const priceSide=s=>s>0?t('위','above'):s<0?t('아래','below'):t('일치','level');
 const dir=x=>x>0?t('상승','up'):x<0?t('하락','down'):t('보합','flat');
 const mv=(x)=>x>0?t('상향 교차','crossed up'):t('하향 교차','crossed down');
 const rows={};
 const add=(key,side,short,facts,read,check,limit,formula)=>{rows[key]={key,side,short,facts,read,check,limit,formula}};
 function lack(key,n,reason){
  const note=reason||t(`계산에 필요한 ${n}봉 중 ${m.n}봉이 있습니다. ${Math.max(0,n-m.n)}개가 더 쌓이면 비교할 수 있습니다.`,`Requires ${n} bars. ${m.n} available through the selected end.`);
  add(key,0,t('판단 보류','Unavailable'),[],note,t('더 긴 시세 이력이나 다른 주기를 확인하세요.','Check longer history or another interval.'),t('누락된 수치는 방향 판단에서 제외합니다.','Missing values are excluded.'),'');
 }
 for(const k of [5,20,60,120]){
  const key='ma'+k,a=ma[k],quick=k<=20;
  if(!ok(a.diff)){lack(key,k);continue}
  const note=a.cross?mv(a.cross):priceSide(a.side);
  const relation=a.cross?t(`이번 봉에서 종가가 ${k}봉선을 ${a.cross>0?'위로':'아래로'} 통과했습니다.`,`The close crossed ${a.cross>0?'above':'below'} MA ${k} on this bar.`):
    a.side===0?t('종가와 평균이 같은 지점입니다.','The close equals the average.'):
    t(`종가가 ${k}봉 평균보다 ${fmt(Math.abs(a.diff))}% ${a.side>0?'높습니다':'낮습니다'}.`,`The close is ${fmt(Math.abs(a.diff))}% ${priceSide(a.side)} this average.`);
  const slope=!ok(a.slope)?t('기울기는 평균값이 5봉 전에도 있어야 비교할 수 있습니다.','Five prior observations are needed to compare slopes.'):
    t(`평균선 자체는 5봉 전보다 ${pct(a.slope)} 움직였습니다.`,`The average itself moved ${pct(a.slope)} over five bars.`);
  const opposite=ok(a.slope)&&a.side*Math.sign(a.slope)<0;
  add(key,a.side,pct(a.diff),[[t('종가','Close'),price(close)],[key.toUpperCase(),price(a.now)],[t('5봉간 평균 변화','MA change · 5'),pct(a.slope)]],
   relation+' '+slope,
   opposite?t('가격 위치와 평균선 방향이 엇갈립니다. 다음 종가가 같은 쪽에 남는지와 평균선의 방향을 따로 비교하세요.','Price and slope disagree. Check whether the close stays on this side and whether the slope follows.'):
    t(`다음 봉에서 종가와 새 평균값의 관계를 다시 확인하세요. 현재 기준은 ${price(a.now)}입니다.`,`Compare the next close to the updated average. The current reference is ${price(a.now)}.`),
   quick?t('짧은 평균은 최근 가격에 민감합니다. 횡보 중에는 교차가 반복될 수 있습니다.','Short averages react quickly and may cross repeatedly in a range.'):t('긴 평균은 변화에 늦게 반응합니다. 단기 반등과 장기 추세가 다를 수 있습니다.','Long averages lag. A short bounce can differ from the long trend.'),
   t(`마지막 ${k}개 종가의 합 ÷ ${k}. 이격률은 (종가 ÷ 평균 − 1) × 100입니다. 이번 봉의 위치는 ${note}입니다.`,`Mean of the last ${k} closes. Distance = (close / mean − 1) × 100. Status: ${note}.`));
 }
 if(!g)lack('macd',35);else{
  const state=g.cross?mv(g.cross):g.side===0?t('신호선과 일치','At signal'):t('신호선 '+priceSide(g.side),priceSide(g.side)+' signal');
  const speed=g.gap===0?t('두 선이 만났습니다.','The lines meet.'):g.cross?t('직전 봉과 두 선의 순서가 바뀌었습니다.','The two lines switched order.'):
    Math.abs(g.gap)<Math.abs(g.prior)?t('두 선의 간격이 좁아졌습니다. 기존 방향의 힘이 약해졌습니다.','The gap narrowed. Momentum in that direction eased.'):
    Math.abs(g.gap)>Math.abs(g.prior)?t('두 선이 더 벌어져 단기 움직임이 강해졌습니다.','A wider gap suggests stronger short-term momentum.'):t('직전 봉과 간격이 같습니다.','The gap is unchanged.');
  add('macd',g.side,state,[['MACD',fmt(g.line,3)],[t('신호선','Signal'),fmt(g.signal,3)],[t('직전 → 현재 차이','Gap · prior → now'),fmt(g.prior,3)+' → '+fmt(g.gap,3)]],
   t(`MACD는 0선 ${priceSide(g.line)}에 있고 신호선과의 차이는 ${fmt(g.gap,3)}입니다. `,`MACD is ${priceSide(g.line)} zero. The signal gap is ${fmt(g.gap,3)}. `)+speed,
   g.line*g.gap<0?t('0선과 신호선이 엇갈립니다. 간격이 계속 줄어드는지, 가격도 20봉선을 통과하는지 확인하세요.','Zero-line and signal readings differ. Watch the gap and the close relative to MA 20.'):t('간격이 좁아지면서 신호선을 다시 통과하는지 확인하세요.','Watch for a narrowing gap and a new signal cross.'),
   t('횡보 구간에는 교차가 잦습니다. 이 차트의 막대는 MACD 값이며 선은 신호선입니다.','Crosses can be frequent in a range. Here bars plot MACD itself and the line plots the signal.'),
   t('12봉 지수평균 − 26봉 지수평균. 신호선은 MACD의 9봉 지수평균입니다.','EMA 12 − EMA 26. Signal = 9-bar EMA of MACD.'));
 }
 if(!ok(rsi))lack('rsi',15,m.n>=15?t('누적 상승폭과 하락폭이 모두 0이어서 상대 강도를 계산할 수 없습니다.','No gains or losses to compare.'):null);
 else{
  const zone=rsi>=70?t('과열권','High zone'):rsi<=30?t('침체권','Low zone'):t('중간권','Middle zone');
  const event=ok(prevRsi)&&prevRsi>=70&&rsi<70?t('70 아래로 내려왔습니다.','Moved below 70.'):ok(prevRsi)&&prevRsi<=30&&rsi>30?t('30 위로 돌아왔습니다.','Moved back above 30.'):ok(prevRsi)?t(`직전 봉보다 ${fmt(Math.abs(rsi-prevRsi))}포인트 ${dir(rsi-prevRsi)}했습니다.`,`Change from the prior bar: ${fmt(rsi-prevRsi)} points.`):'';
  add('rsi',0,fmt(rsi,1)+' · '+zone,[['RSI 14',fmt(rsi)],[t('직전 RSI','Previous'),fmt(prevRsi)],[t('비교선','References'),'30 · 50 · 70']],
   t(`${zone}입니다. ${rsi>50?'최근 상승폭의 영향이 더 큽니다.':rsi<50?'최근 하락폭의 영향이 더 큽니다.':'상승폭과 하락폭이 균형을 이룹니다.'} `,zone+'. '+(rsi>50?'Gains outweigh losses. ':rsi<50?'Losses outweigh gains. ':'Gains and losses balance. '))+event,
   t(`${rsi>=70?'70 아래로 돌아올 때 가격도 밀리는지':rsi<=30?'30 위로 회복할 때 저점도 높아지는지':'50을 넘나들 때 종가와 20봉선 관계도 바뀌는지'} 확인하세요.`,rsi>=70?'Watch price as RSI falls below 70.':rsi<=30?'Watch lows as RSI recovers above 30.':'Compare a 50 crossing to the price versus MA 20.'),
   t('강한 추세에서는 극단값이 오래 지속될 수 있습니다. 70·30만으로 반전을 판단하기 어렵습니다.','Extremes can persist. A level alone cannot time a reversal.'),
   t('14봉 상승폭과 하락폭을 와일더 방식으로 평활해 0~100으로 환산합니다.','14-bar Wilder-smoothed gains and losses, scaled to 0–100.'));
 }
 if(!band)lack('bollinger',20);else{
  const location=!ok(position)?t('폭 0','Flat'):position>100?t('상단 밖','Above'):position<0?t('하단 밖','Below'):position>=50?t('중심선 이상','Upper half'):t('중심선 아래','Lower half');
  add('bollinger',0,location,[[t('상단 · 하단','Upper · lower'),price(band.upper)+' · '+price(band.lower)],[t('밴드 안 위치','Position'),ok(position)?fmt(position,1)+'%':'—'],[t('폭 · 5봉간 변화','Width · change'),fmt(width.current)+'% · '+pct(width.change)]],
   t(`종가는 ${location}입니다. `,location+'. ')+(ok(width.change)?t(`5봉 전보다 밴드 폭이 ${fmt(Math.abs(width.change))}% ${width.change>0?'넓어졌습니다':width.change<0?'좁아졌습니다':'변했습니다'}.`,`Width changed ${pct(width.change)} over five bars.`):t('5봉 전과 폭을 비교할 수 없습니다.','No five-bar width comparison.')),
   t('종가가 밴드 밖에 머무는지 안으로 복귀하는지, 그때 거래량이 늘었는지 확인하세요.','Check whether closes stay outside or return inside, and compare volume.'),
   t('폭은 변동성을 나타냅니다. 폭이 넓어지는 것만으로 가격 방향은 알 수 없습니다.','Width describes volatility. Expansion alone gives no direction.'),
   t('20봉 평균 ± 표준편차 2배. 하단을 0%, 상단을 100%로 놓은 위치는 범위를 벗어날 수 있습니다.','MA 20 ± 2 standard deviations. Position runs from 0% at the lower band to 100% at the upper band and may go beyond.'));
 }
 if(!v)lack('volume',25,m.n>=25?t('거래량 누락 또는 비교 구간의 평균이 0입니다.','Missing volume or zero baseline.'):null);else{
  add('volume',0,fmt(v.ratio)+'×',[[t('최근 5봉 평균','Last 5 mean'),fmt(v.recent,0)],[t('앞선 20봉 평균','Prior 20 mean'),fmt(v.base,0)],[t('5봉간 종가 변화','Close · 5 bars'),pct(five)]],
   t(`종가는 5봉 동안 ${pct(five)} 움직였고 거래량은 앞선 20봉 평균의 ${fmt(v.ratio)}배입니다. `,`Price changed ${pct(five)} in five bars. Volume was ${fmt(v.ratio)}× the prior average. `)+(v.ratio>1?t('거래량이 늘었습니다.','Volume increased.'):v.ratio<1?t('거래량이 줄었습니다.','Volume fell.'):t('참여가 비슷합니다.','Participation was flat.')),
   t('한 번의 거래 급증인지 이후 봉에도 거래가 이어졌는지 확인하세요.','Check whether a spike was isolated or persisted.'),
   t('거래량만으로 누가 매수·매도했는지 알 수 없습니다. 미완성 봉은 거래량이 적을 수 있습니다.','Volume cannot identify buyers. Partial bars may understate participation.'),
   t('최근 5봉 평균 거래량 ÷ 그 앞의 20봉 평균 거래량. 두 기간은 겹치지 않습니다.','Mean volume of the last 5 bars divided by the preceding 20, with no overlap.'));
 }
 if(!c)lack('ichimoku',78);else{
  const loc=c.side>0?t('구름 위','Above cloud'):c.side<0?t('구름 아래','Below cloud'):t('구름 안','Inside cloud');
  add('ichimoku',c.side,loc,[[t('구름 위 · 아래','Cloud bounds'),price(c.high)+' · '+price(c.low)],[t('전환선 · 기준선','Conversion · base'),price(c.conversion)+' · '+price(c.base)]],
   t(`종가는 ${loc}에 있고 전환선은 기준선 ${priceSide(c.conversion-c.base)}에 있습니다. `,`Close: ${loc}. Conversion line: ${priceSide(c.conversion-c.base)} base. `)+(c.side*(c.conversion-c.base)<0?t('짧은 흐름과 구름의 방향이 다릅니다.','The short-term reading differs from the cloud.'):!c.side?t('구름 내부여서 방향 판단을 보류합니다.','Direction remains unclear inside the cloud.'):''),
   t('다음 종가가 구름 경계를 건너는지와 전환선·기준선의 순서를 함께 확인하세요.','Compare cloud crossings with conversion and base lines.'),
   t('앞쪽에 그려진 구름도 과거 가격으로 계산합니다. 미래 가격을 보여 주지 않습니다.','The projected cloud uses historical prices.'),
   t('9·26봉 고저 중간값이 전환선·기준선입니다. 두 선의 평균과 52봉 고저 중간값을 26봉 앞으로 이동합니다.','9/26-bar midpoints form the conversion and base lines. Their mean and the 52-bar midpoint are shifted 26 bars forward.'));
 }
 return rows;
}


const stateByHost=new WeakMap();
function render(panel){
 const state=stateByHost.get(panel);if(!state)return;
 const {model,unit,enabled}=state,{primary:m,tf,frames,historical}=model;
 const en=document.documentElement.lang==='en',t=(ko,eng)=>en?eng:ko;
 const label=k=>en?({volume:'Volume',ichimoku:'Ichimoku',bollinger:'Bollinger'}[k]||titles[k]):titles[k];
 const f=k=>tfNames[k][en?1:0],price=x=>fmt(x,unit==='KRW'||unit==='JPY'?0:2);
 const rows=describe(m,unit,en);
 const {ma,range:r,macd:g,channel,volume:v,rsi,trend,priceDir,band,width}=m;
 const trendName=x=>x.n<35?t('자료 부족','Limited'):x.trend>0?t('상승','Rising'):x.trend<0?t('하락','Falling'):t('혼재','Mixed');
 const easing=g&&trend&&(trend*g.side<0||trend*g.change<0);
 const title=!g?t('추세 판단에 필요한 봉이 부족합니다','More history needed'):
  trend>0?(easing?t('상승 흐름 속에서 탄력이 약해졌어요','Uptrend with softer momentum'):t('종가가 상승 중인 20봉선 위에 있어요','Price above a rising average')):
  trend<0?(easing?t('하락 흐름 속에서 낙폭 둔화에 주목하세요','Downtrend with easing pressure'):t('종가가 하락 중인 20봉선 아래에 있어요','Price below a falling average')):
  !priceDir&&m.slope4===0?t('평균선 부근에서 방향이 불분명해요','Unclear direction around MA 20'):t('가격과 추세 지표가 엇갈려요','Price and trend signals differ');
 const side=x=>x>0?t('위','above'):x<0?t('아래','below'):t('같은 위치','level');
 const trendText=ok(ma[20].diff)&&!priceDir?t('종가와 20봉 평균이 같습니다.','Close equals MA 20.'):ok(ma[20].diff)?t(`종가가 20봉 평균보다 ${fmt(Math.abs(ma[20].diff))}% ${priceDir>0?'높습니다':'낮습니다'}.`,`Close vs MA 20: ${pct(ma[20].diff)}.`):t('20봉 평균을 계산할 수 없습니다.','MA 20 unavailable.');
 const maText=!g?t(` 현재 ${m.n}봉으로, 추세 비교에는 35봉이 필요합니다.`,` ${m.n} of 35 bars available.`):
 t(` 평균선은 4봉 전보다 ${m.slope4>0?'올랐고':m.slope4<0?'내렸고':'변화가 없고'} MACD는 0선 ${side(g.line)}에 있습니다.`,` MA 20 is ${m.slope4>0?'rising':m.slope4<0?'falling':'flat'} vs four bars ago. MACD is ${side(g.line)} zero.`);
 const divergence=g&&g.side!==0&&priceDir*g.side<0;
 const flow=divergence?t(`가격은 평균선 ${side(priceDir)}지만 MACD는 신호선 ${side(g.gap)}입니다. 빠른 신호와 가격 위치가 다릅니다.`,`Price is ${side(priceDir)} MA 20 but MACD is ${side(g.gap)} signal.`):
  g?(g.cross?t(`MACD가 이번 봉에서 신호선을 ${g.cross>0?'위로':'아래로'} 통과했습니다.`,`MACD crossed ${side(g.cross)} signal on this bar.`):t(`MACD는 신호선 ${side(g.gap)}입니다. 차이가 ${fmt(g.prior,3)}에서 ${fmt(g.gap,3)}로 바뀌었습니다.`,`MACD is ${side(g.gap)} signal. Gap: ${fmt(g.prior,3)} → ${fmt(g.gap,3)}.`)):rows.macd.read;
 const volText=v?t(`5봉간 가격 ${pct(m.five)} · 최근 5봉 평균 거래량은 앞선 20봉 평균의 ${fmt(v.ratio)}배입니다. ${m.five>0&&v.ratio<1?'가격 상승에 거래량 증가가 동반되지 않았습니다.':m.five<0&&v.ratio>1?'가격이 내리면서 거래량이 늘었습니다.':v.ratio>1?'평균 거래량이 늘었습니다.':v.ratio<1?'평균 거래량이 줄었습니다.':'거래량이 비슷합니다.'}`,`Price ${pct(m.five)} over 5 bars. Mean volume ${fmt(v.ratio)}× the preceding 20 bars.`):rows.volume.read;
 const note=ok(rsi)&&(rsi>=70||rsi<=30)?t(`RSI ${fmt(rsi,1)}로 ${rsi>=70?'과열':'침체'}권입니다. 추세가 강하면 이 상태가 이어질 수 있습니다.`,`RSI ${fmt(rsi,1)}. Extreme momentum can persist.`):ok(width.change)?t(`밴드 폭은 5봉 동안 ${pct(width.change)} 변했습니다. 변동 폭과 가격 방향을 구분하세요.`,`Band width changed ${pct(width.change)} in 5 bars. Volatility does not set direction.`):rows.bollinger.read;
 const stretched=ok(rsi)&&((rsi>=70&&priceDir>0)||(rsi<=30&&priceDir<0));
 const escapedBand=band&&(close>band.upper||close<band.lower);
 const conflict=priceDir!==0&&m.slope4!==0&&priceDir!==m.slope4;
 const focus=!g? t('일봉이나 이력이 더 긴 종목에서 35개 이상 봉을 확인하세요.','Check at least 35 observations on a shorter interval or a longer history.'):
    divergence?t(`종가가 20봉선(${price(ma[20].now)})을 통과하는지, 그 전에 MACD가 신호선을 다시 넘나드는지 보세요. 앞선 탄력 변화가 추세로 이어질지 구분하는 기준입니다.`,'Check whether price crosses MA 20 or MACD recrosses the signal first.'):
    stretched&&escapedBand?t(`종가가 밴드 ${priceDir>0?'상단':'하단'}(${price(priceDir>0?band.upper:band.lower)}) 안으로 돌아올 때 RSI도 ${priceDir>0?'70 아래로 내려오는지':'30 위로 회복하는지'} 확인하세요. 두 값 모두 종가에 반응합니다.`,'Check whether price returns inside the band as RSI leaves its extreme zone. Both use closing prices.'):
    conflict?t('종가가 평균선을 먼저 넘었더라도 평균선의 방향은 늦게 바뀔 수 있습니다. 종가 위치가 유지되는 동안 20봉 평균의 기울기도 달라지는지 보세요.','Watch whether the slope of MA 20 follows the change in price position.'):
    !priceDir?t('종가가 20봉 평균과 일치합니다. 다음 종가가 어느 쪽에 자리 잡는지 확인하세요.','The close equals MA 20. Watch which side the next close settles on.'):
    ma[20].cross?t('종가와 20봉선이 방금 교차했습니다. 다음 봉에서도 같은 쪽인지 보세요.','Close crossed MA 20. Check the next close.'):ma[20].now!=null?t(`다음 종가가 20봉 평균(${price(ma[20].now)}) ${side(priceDir)}에 머무는지, MACD와 신호선의 간격도 같은 방향으로 움직이는지 보세요.`,`Compare the next close with the updated MA 20 (now ${price(ma[20].now)}) and the MACD gap.`):t('주기를 짧게 바꿔 더 많은 봉을 확인하세요.','Try a shorter time interval for more history.');
 const summary=`<div class="read-meta"><b>${f(tf)} · ${historical?t('과거 구간','Past range'):t('선택 종료','Selected end')}</b><span>${day(m.end)} · ${escape(unit)}</span></div>
 <div class="read-lead"><h3>${title}</h3><p>${trendText+maText}</p></div>
 <div class="read-stats">${[[t('구간 등락','Return'),pct(r.change),r.change],[t('최대 낙폭','Drawdown'),r.count>1?pct(r.dd):'—',r.dd],[t('거래량 비율','Volume'),v?fmt(v.ratio)+'×':'—',0]].map(([l,x,d])=>`<span>${l}<b class="${tone(d)}">${x}</b></span>`).join('')}</div>
 <div class="read-links">${[['macd',t('탄력','Momentum'),flow],['volume',t('거래','Volume'),volText],[ok(rsi)&&(rsi>=70||rsi<=30)?'rsi':'bollinger',t('주의','Watch'),note]].map(([key,n,x])=>`<button type="button" data-read="${key}"><b>${n}</b><span>${x}</span><i aria-hidden="true">›</i></button>`).join('')}</div>
 <div class="read-next"><b>${t('다음 봉에서 확인할 점','Next bar')}</b><p>${focus}</p></div>`;
 const enough=Object.values(frames).filter(x=>x.n>=35);
 const coherent=enough.length===3&&trend!==0&&enough.every(x=>x.trend===trend);
 const trendSpread=Object.values(frames).some(x=>x.trend>0)&&Object.values(frames).some(x=>x.trend<0);
 const momentumGap=Object.entries(frames).filter(([,x])=>x.macd&&x.trend*x.macd.side<0).map(([k])=>f(k));
 const compare=`<div class="read-meta"><b>${t('같은 종료일 비교','Same cutoff')}</b><span>${day(m.end)}</span></div>
 <div class="read-time">${Object.entries(frames).map(([k,x])=>`<section class="${k===tf?'current':''}"><header><b>${f(k)} · ${x.n}${t('봉',' bars')}</b><strong class="${tone(x.trend)}">${trendName(x)}</strong></header>
 <dl>${[[t('20봉선 이격','MA 20 gap'),pct(x.ma[20].diff)],['RSI',fmt(x.rsi,1)],['MACD Δ',fmt(x.macd?.gap,2)]].map(([l,v])=>`<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl></section>`).join('')}</div>
 <p>${trendSpread?t('상승과 하락이 함께 보입니다. 단기 반등·조정이 긴 주기의 평균선 방향까지 바꾸는지 확인하세요.','Periods disagree. Watch whether the longer trend follows the shorter move.'):coherent?t('세 주기의 방향이 같습니다. 주봉과 월봉은 같은 일봉을 묶은 값이므로 독립된 세 신호로 보기는 어렵습니다.','All three agree, but they reuse the same daily history.'):enough.length<3?t('35봉 미만인 주기는 추세 판단을 보류합니다. 빈 수치는 계산에 필요한 이력이 부족하거나 비교 기준이 없는 경우입니다.','Trend is withheld below 35 bars. Dashes indicate insufficient history or an undefined comparison.'):t('추세가 명확하지 않은 주기가 있습니다. 20봉선 위아래의 가격 위치와 평균선 방향이 일치하는지 살펴보세요.','Some readings are mixed. Check price position and the slope of MA 20.')}</p>
 ${momentumGap.length?`<div class="read-next"><b>${momentumGap.join(' · ')} · ${t('추세와 탄력이 달라요','Momentum differs')}</b><p>${t('추세는 MACD가 0선 위인지 아래인지로, 탄력은 신호선과의 차이로 봅니다. 두 값의 부호가 반대입니다. 다음 봉에서도 이 차이가 더 벌어지는지 보세요.','Trend uses the MACD sign alongside MA 20. Momentum uses MACD minus signal. The signs differ. Watch the next gap.')}</p></div>`:''}
 <p>${t('종가의 20봉선 대비 위치, 20봉선의 4봉간 방향, MACD 부호가 모두 일치할 때 상승·하락으로 표시합니다.','Trend requires agreement of close vs MA 20, its four-bar slope and MACD sign.')}</p>
 <p>${t('MACD Δ는 MACD에서 신호선을 뺀 값입니다. 표시한 봉 수는 지표 계산에 사용한 전체 이력입니다. 마지막 주·월봉은 해당 날짜까지의 부분 집계일 수 있습니다.','MACD Δ = MACD minus signal. Counts include earlier history. Weekly and monthly bars may be partial.')}</p>`;
 const risk=`<div class="read-meta"><b>${f(tf)} · ${r.count}${t('봉',' bars')}</b><span>${day(r.start)} – ${day(m.end)}</span></div>
 <h3>${t('구간 안에서 얼마나 밀렸나요?','How deep was the decline?')}</h3>
 <p>${r.count===1?t('서로 다른 두 개 이상의 봉을 선택하세요.','Select at least two bars.'):t(`시작 대비 ${pct(r.change)}이지만, 구간 내 종가 기준 최대 낙폭은 ${pct(r.dd)}입니다.`,`Return ${pct(r.change)}. Maximum close-to-close drawdown ${pct(r.dd)}.`)} ${r.from?day(r.from)+' → '+day(r.to):''}</p>
 <p>${t(`최고 종가 ${price(r.peak)}에서 종료 종가까지 ${pct(r.drawdown)}입니다. 봉 안에서 일어난 등락은 제외했습니다.`,`From the peak close of ${price(r.peak)} to the end: ${pct(r.drawdown)}. Intrabar moves are excluded.`)}</p>
 <h3>${t('어디에서 해석이 바뀌나요?','What would change this reading?')}</h3>
 <p>${focus}</p>
 ${channel?`<div class="read-next"><b>${t('직전 20봉 범위','Prior 20-bar range')}</b><p>${price(channel.low)} – ${price(channel.high)} · ${closeLabel(m,t)}</p><p>${t('종료 봉을 제외한 고가·저가입니다. 범위 밖에서 종가가 유지되는지와 거래량 변화를 함께 확인하세요.','High and low exclude this bar. Compare volume if price stays outside.')}</p></div>`:''}
 <p>${t('이동평균선과 MACD는 모두 종가에 영향을 받습니다. 두 신호가 같아도 독립적인 확인 두 번으로 세기 어렵습니다.','Averages and MACD both use closing prices. They are related evidence.')}</p>`;
 const ix=state.view;
 const toolbar=[['flow',t('종합 해석','Reading')],['frames',t('주기 비교','Periods')],['risk',t('낙폭·기준선','Risk')]];
 const selected=rows[ix];
 const body=selected?`<button type="button" data-read="flow" class="read-back">← ${t('종합 해석','Overview')}</button> <b>${label(ix)} · ${f(tf)}</b>
 <div class="read-meta"><b>${day(m.end)}</b><span>${enabled[ix]?t('차트 표시 중','On chart'):t('차트 숨김','Hidden')} · ${escape(unit)}</span></div>
 <h3 class="${tone(selected.side)}">${selected.short}</h3>
 <dl class="read-data">${selected.facts.map(([k,val])=>`<div><dt>${k}</dt><dd>${val}</dd></div>`).join('')}</dl>
 <p>${selected.read}</p><div class="read-next"><b>${t('확인할 변화','Watch for')}</b><p>${selected.check}</p></div><p>${selected.limit}</p>
 ${selected.formula?`<p class="read-rule">${selected.formula}</p>`:''}
 <a href="${ref(ix)}" target="_blank" rel="noopener noreferrer">${label(ix)} · ${t('지표 설명 원문','Reference')} ↗</a>`:({flow:summary,frames:compare,risk})[ix];
 const links=`<div class="read-picker">${Object.keys(rows).map(k=>`<button type="button" data-read="${k}" aria-pressed="${ix===k}">${label(k)}</button>`).join('')}</div>`;
 const slot=panel.querySelector('.read-now');
 slot.innerHTML=`<div data-locale="${en?'en':'ko'}"><nav class="read-nav">${toolbar.map(([k,l])=>`<button type="button" data-read="${k}" aria-pressed="${ix===k}">${l}</button>`).join('')}</nav>${body}<div class="read-group"><b>${t('지표별로 읽기','Read by indicator')}</b>${links}</div></div>`;
 const host=panel.closest('#featureView');
 for(const b of host.querySelectorAll('.read-value')){
   const x=rows[b.dataset.inspect];if(!x)continue;
   b.className='read-value '+tone(x.side);b.textContent=x.short;b.title=label(x.key)+' · '+t('해석 보기','Interpret');b.setAttribute('aria-label',b.title+' '+x.short);
 }
 const chip=host.querySelector('.read-jump');
 if(chip){chip.textContent=f(tf)+' · '+trendName(m)+t(' 해석 ›',' ›');chip.title=title}
}
function closeLabel(m,t){return m.close>m.channel.high?t('상단 돌파','Above'):m.close<m.channel.low?t('하단 이탈','Below'):t('범위 안','Inside')}
let lastSymbol,selectedView='flow';
export function renderReading(panel,model,unit,enabled,symbol){
 if(!model)return;
 if(lastSymbol!==symbol)selectedView='flow';
 lastSymbol=symbol;
 const state={view:selectedView,model,unit,enabled};
 stateByHost.set(panel,state);
 const slot=document.createElement('section');slot.className='read-now';panel.prepend(slot);
 render(panel);
}
export function refreshReading(){const panel=document.querySelector('#technicalInsight');if(panel)render(panel)}
export function readingView(k){
 const panel=document.querySelector('#technicalInsight'),state=stateByHost.get(panel);if(!state)return;
 selectedView=state.view=k;render(panel);
 const pane=panel.closest('[data-ws-pane]');if(pane)pane.scrollTop=0;
}
window.addEventListener('language-rendered',refreshReading);