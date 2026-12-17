import test from 'node:test';import assert from 'node:assert/strict';import{account,rememberChart}from'../account.js';
test('unchanged chart preferences returned in JSONB key order do not enqueue a save or require DOM/network',()=>{
 account.user={id:'own-verification'};account.data={preferences:{'005930':{colors:{ma20:'#3568ff',rise:'#16864a'},indicators:{ma20:true,ma5:true},chartType:'candlestick',timeframe:'1d'}}};
 const previous=account.data.preferences['005930'];assert.doesNotThrow(()=>rememberChart({stock:{symbol:'005930'},timeframe:'1d',chartType:'candlestick',indicators:{ma5:true,ma20:true},colors:{rise:'#16864a',ma20:'#3568ff'}}));assert.equal(account.data.preferences['005930'],previous);
 account.user=null;account.data=null;
});
