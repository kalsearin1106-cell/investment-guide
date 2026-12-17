import test from 'node:test';
import assert from 'node:assert/strict';
import {createExchangeRateProvider} from '../exchange-rate.js';
const base = Date.parse('2026-09-30T00:00:00Z');
const response = () => ({baseCurrency:'USD',quoteCurrency:'KRW',midRate:'1400',rate:'1405',validFrom:new Date(base).toISOString(),validUntil:new Date(base+60000).toISOString()});
test('토스 매매기준율 방향·숫자·유효 시각과 1분 캐시·동시 호출을 검증한다',async () => {
  let calls = 0, clock = base;
  const provider = createExchangeRateProvider(async path => {assert.equal(path,'/api/v1/exchange-rate?baseCurrency=USD&quoteCurrency=KRW');calls++;return {...response(),validFrom:new Date(clock).toISOString(),validUntil:new Date(clock+60000).toISOString()};},{now:() => clock});
  const [a,b] = await Promise.all([provider(),provider()]);assert.equal(calls,1);assert.equal(a.rate,1400);assert.equal(a.source,'toss');assert.deepEqual(a,b);
  clock += 59000;await provider();assert.equal(calls,1);clock += 1001;await provider();assert.equal(calls,2);
});
test('잘못된 방향·금액·만료 환율과 호출 실패를 재시도할 수 있다',async () => {
  for (const override of [{midRate:'NaN'},{midRate:'0'},{baseCurrency:'KRW'},{validUntil:new Date(base-1).toISOString()},{validFrom:'invalid'}]) {
    const provider = createExchangeRateProvider(async () => ({...response(),...override}),{now:() => base});await assert.rejects(provider());
  }
  let fails = true;const provider = createExchangeRateProvider(async () => {if(fails)throw new Error('offline');return response();},{now:() => base});
  await assert.rejects(provider());fails=false;assert.equal((await provider()).rate,1400);
});
