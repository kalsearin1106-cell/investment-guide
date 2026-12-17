import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequestBudget} from '../request-budget.js';
test('minute and Korea-day budgets count failed attempts and expire at their boundaries',()=>{
  let time=Date.parse('2026-10-27T14:58:00Z');
  const b=createRequestBudget({maxPerMinute:2,maxPerDay:3,now:()=>time});
  b.reserve();b.reserve();assert.throws(()=>b.reserve(),{status:429,retryAfter:60});
  time+=60000;b.reserve();assert.throws(()=>b.reserve(),{status:429,retryAfter:60});
  time+=60000;b.reserve(); // midnight in Korea resets daily budget
});
test('shared cooldown rejects without consuming a new call',()=>{
  let time=0;const b=createRequestBudget({maxPerMinute:1,now:()=>time});
  b.cooldown(10);assert.throws(()=>b.reserve(),{status:429,retryAfter:10});
  time=10000;b.reserve();
});
