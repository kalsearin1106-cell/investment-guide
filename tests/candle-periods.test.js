import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateCandles,sessionCalendarDate} from '../candle-periods.js';
const bar=(date,value)=>({timestamp:date+'T00:00:00+09:00',open:value,high:value+2,low:value-1,close:value+1,volume:10});
test('Korea Monday belongs to the same weekly bar as Tuesday through Friday',()=>{
  const rows=[bar('2026-10-05',10),bar('2026-10-06',12),bar('2026-10-09',15),bar('2026-10-12',20)];
  const out=aggregateCandles(rows,'1w');assert.equal(out.length,2);
  assert.deepEqual(out[0],{timestamp:rows[2].timestamp,open:10,high:17,low:9,close:16,volume:30});
  assert.equal(out[1].open,20);
});
test('the first Korea trading day of a month is not included in the previous month',()=>{
  const out=aggregateCandles([bar('2026-09-30',10),bar('2026-10-01',20),bar('2026-10-02',30)],'1m');
  assert.equal(out.length,2);assert.equal(out[0].close,11);assert.equal(out[1].open,20);assert.equal(out[1].close,31);
});
test('daily data remain unchanged and axis dates preserve the exchange label',()=>{
  const rows=[bar('2026-10-26',100)];assert.equal(aggregateCandles(rows,'1d'),rows);
  assert.equal(sessionCalendarDate(rows[0].timestamp).toISOString().slice(0,10),'2026-10-26');
});
