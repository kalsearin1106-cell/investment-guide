import test from 'node:test';
import assert from 'node:assert/strict';
import {publicTarget} from '../tools/live-dev.mjs';
test('local preview forwards only public data paths to a fixed production origin',()=>{
  for(const raw of ['/api/chart?symbol=005930&count=60','https://evil.invalid/api/stocks?q=SAP&market=DE']){
    const target=publicTarget(raw);assert.equal(target.origin,'https://my-finance-supporter.kro.kr');assert.ok(target.search);
  }
  for(const path of ['/api/account','/api/auth/session','/api/auth/config','/api/usage','/admin','/api/admin/users','/api/chart/../account','/.env'])assert.equal(publicTarget(path),null);
});
