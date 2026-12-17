// 9/26/52 periods. Span A/B are displayed 26 bars ahead; the lagging close 26 behind.
// Formula reference: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/ichimoku-cloud
const valid=n=>typeof n==='number'&&Number.isFinite(n);
function mid(candles,period){return candles.map((_,i)=>{
 if(i<period-1)return null;
 const bars=candles.slice(i-period+1,i+1);
 if(bars.some(c=>!valid(c.high)||!valid(c.low)||c.high<c.low))return null;
 return (Math.max(...bars.map(c=>c.high))+Math.min(...bars.map(c=>c.low)))/2;
});}
export function calculateIchimoku(candles){
 const conversion=mid(candles,9),base=mid(candles,26),rawA=conversion.map((v,i)=>valid(v)&&valid(base[i])?(v+base[i])/2:null),rawB=mid(candles,52);
 const spanA=candles.map((_,i)=>i>=26?rawA[i-26]:null),spanB=candles.map((_,i)=>i>=26?rawB[i-26]:null);
 const lagging=candles.map((_,i)=>valid(candles[i+26]?.close)?candles[i+26].close:null);
 return {conversion,base,spanA,spanB,lagging};
}
export function interpretIchimoku(candles){
 const values=calculateIchimoku(candles),i=candles.length-1,close=candles[i]?.close;
 const definition={ko:'일목균형표는 가격의 큰 추세와 반등·조정이 막히거나 지지받을 수 있는 영역을 함께 살피는 지표입니다. 구름은 과거 고가·저가로 계산한 두 선 사이의 영역입니다.',en:'Ichimoku combines a trend reading with potential support and resistance. Its cloud is the area between two lines calculated from past highs and lows.'};
 const ready=valid(close)&&valid(values.spanA[i])&&valid(values.spanB[i])&&valid(values.conversion[i])&&valid(values.base[i]);
 if(!ready){const ko=definition.ko+' 선택 종료일까지 유효한 봉이 78개 이상 필요해, 이 구간의 추세와 구름의 지지·저항은 아직 판단하지 않습니다.',en=definition.en+' At least 78 valid bars through the selected end are needed, so no cloud trend or support/resistance reading is available yet.';return {ready:false,position:'unknown',tone:'neutral',ko,en,paragraphs:{ko:[definition.ko,ko.slice(definition.ko.length+1)],en:[definition.en,en.slice(definition.en.length+1)]}};}
 const upper=Math.max(values.spanA[i],values.spanB[i]),lower=Math.min(values.spanA[i],values.spanB[i]);
 const position=close>upper?'above':close<lower?'below':'inside';
 const conversionRelation=values.conversion[i]>values.base[i]?'above':values.conversion[i]<values.base[i]?'below':'equal';
 const trend={above:['상승 추세 우세','Upward trend bias'],below:['하락 추세 우세','Downward trend bias'],inside:['추세 판단 유보','Unclear trend']}[position];
 const reading={
  above:['선택 종료 종가가 구름 위라 큰 흐름은 상승 쪽으로 해석합니다. 조정 시 구름 영역이 하락을 받아주는 지지 후보입니다.','The ending close is above the cloud, suggesting an upward trend bias. The cloud is potential support on a pullback.'],
  below:['선택 종료 종가가 구름 아래라 큰 흐름은 하락 쪽으로 해석합니다. 반등하더라도 위에 있는 구름 영역에서 상승이 막힐 수 있어 저항 후보로 봅니다.','The ending close is below the cloud, suggesting a downward trend bias. On a rebound, the cloud overhead is potential resistance.'],
  inside:['선택 종료 종가가 구름 안이라 상승·하락 중 어느 쪽이 우세한지 불명확합니다. 구름 안의 움직임만으로 추세 전환을 단정하기 어렵습니다.','The ending close is inside the cloud, so neither direction is clear. Movement within the cloud alone does not establish a trend reversal.']
 }[position];
 const momentum={
  above:['전환선이 기준선보다 높아 단기 가격 중심은 중기보다 강합니다.','The conversion line is above the base line, indicating stronger short-term price momentum.'],
  below:['전환선이 기준선보다 낮아 단기 가격 중심도 약합니다.','The conversion line is below the base line, indicating weaker short-term price momentum.'],
  equal:['전환선과 기준선이 같아 두 선에서 단기 방향의 우위를 읽기는 어렵습니다.','The conversion and base lines are level, giving no directional edge from their relationship.']
 }[conversionRelation];
 let synthesis;
 if(position==='below'&&conversionRelation==='above')synthesis=['단기 회복 신호가 큰 하락 흐름과 엇갈립니다. 반등만으로 상승 전환이라 보기보다, 종가가 구름을 회복하고 기준선 위에 머무는지 확인할 구간입니다.','Short-term recovery conflicts with the broader downward bias. A rebound alone is not a reversal; watch whether closes reclaim the cloud and hold above the base line.'];
 else if(position==='above'&&conversionRelation==='below')synthesis=['큰 상승 흐름 속 단기 약화 신호입니다. 종가가 기준선과 구름 지지 후보를 지키는지 확인할 구간입니다.','Short-term weakness conflicts with the broader upward bias. Watch whether closes hold the base line and potential cloud support.'];
 else if(position==='above')synthesis=['조정 후 구름 위를 유지하는지, 구름 아래로 이탈하며 이 해석이 약해지는지 함께 확인합니다.','Watch whether pullbacks hold above the cloud or a break below weakens this reading.'];
 else if(position==='below')synthesis=['구름을 회복하기 전까지는 반등과 추세 전환을 구분해서 해석합니다.','Distinguish a rebound from a trend reversal until the cloud is reclaimed.'];
 else synthesis=['종가가 구름 위나 아래로 벗어난 뒤 그 방향을 유지하는지, 전환선·기준선도 같은 방향을 가리키는지 확인합니다.','Watch for closes leaving the cloud and holding that side, with the conversion/base relationship supporting the same direction.'];
 const limit=['과거 가격을 뒤따르는 지표여서 횡보장에서는 신호가 자주 뒤집힐 수 있습니다. 지지·저항은 확정 가격이나 매수·매도 지시가 아닙니다.','This indicator lags price and can whipsaw in sideways markets. Potential support/resistance is not a guaranteed level or a buy/sell instruction.'];
 const paragraphs={ko:[definition.ko,reading[0]+' '+momentum[0]+' '+synthesis[0],limit[0]],en:[definition.en,reading[1]+' '+momentum[1]+' '+synthesis[1],limit[1]]};
 return {ready:true,position,conversionRelation,tone:position==='above'?'positive':position==='below'?'negative':'neutral',upper,lower,conversion:values.conversion[i],base:values.base[i],headline:{ko:trend[0],en:trend[1]},paragraphs,ko:paragraphs.ko.join(' '),en:paragraphs.en.join(' ')};
}
