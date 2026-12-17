import test from 'node:test';
import assert from 'node:assert/strict';
import {shortDate} from '../pattern-charts.js';
test('pattern labels preserve exchange session dates instead of moving Korea midnight to the previous UTC day',()=>{
  assert.equal(shortDate('2026-10-26T00:00:00.000+09:00'),'2026-10-26');
  assert.equal(shortDate('2026-10-26T13:00:00.000+09:00'),'2026-10-26');
  assert.equal(shortDate('2026-10-26T00:00:00Z'),'2026-10-26');
});
