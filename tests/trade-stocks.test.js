import test from 'node:test';
import assert from 'node:assert/strict';
import {TRADE_THEMES,TRADE_STOCK_TYPES,relatedStockEntries} from '../trade-catalog.js';

test('curated company mapping has unique codes within each theme and source metadata',()=>{
 for(const theme of TRADE_THEMES){
  assert.ok(theme.stocks.length>=6);
  assert.equal(new Set(theme.stocks.map(s=>s[1])).size,theme.stocks.length);
  for(const s of theme.stocks){assert.match(s[1],/^\d{6}$/);assert.ok(TRADE_STOCK_TYPES.includes(s[4].category));assert.equal(new URL(s[4].sourceUrl).protocol,'https:');assert.equal(s[4].checkedAt,'2026-10-04');}
 }
});
test('mixed view covers different roles and preserves original stock action indices across pages',()=>{
 for(const theme of TRADE_THEMES){
  const mixed=relatedStockEntries(theme);
  const types=new Set(theme.stocks.map(s=>s[4].category));
  assert.equal(new Set(mixed.slice(0,4).map(e=>e.stock[4].category)).size,types.size);
  assert.equal(mixed.length,theme.stocks.length);
  for(const e of mixed)assert.equal(theme.stocks[e.index],e.stock);
  assert.equal(new Set(mixed.slice(0,6).concat(mixed.slice(6,12)).map(e=>e.index)).size,theme.stocks.length);
 }
});
test('company name, code and business search compose with type filters without searching evidence URLs',()=>{
 const semi=TRADE_THEMES[0];
 assert.deepEqual(relatedStockEntries(semi,{query:' 357780 '}).map(e=>e.stock[0]),['솔브레인']);
 assert.deepEqual(relatedStockEntries(semi,{query:'솔브레인',type:'장비'}),[]);
 assert.ok(relatedStockEntries(semi,{type:'장비'}).every(e=>e.stock[4].category==='장비'));
 assert.equal(relatedStockEntries(semi,{query:'https'}).length,0);
 assert.equal(relatedStockEntries(semi,{query:'없는기업'}).length,0);
});
