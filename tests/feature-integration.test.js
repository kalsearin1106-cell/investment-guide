import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { FEATURE_CATALOG, validateFeatureCollections } from '../feature-catalog.js';
import { createAccountHandler } from '../account-server.js';
import { validateUsage } from '../usage-server.js';
import { createCustomerStore } from '../customer-store.js';
import { renderAdditionalSections, renderTrend } from '../admin-model.js';

const catalog = { ...FEATURE_CATALOG, 'future-feature': { title: '새 기능', fields: { score:'진단 점수' } } };
test('one future feature registration supports storage, usage and escaped automatic admin rendering', () => {
  const collections = validateFeatureCollections({'future-feature': [{score:83,memo:'<img src=x onerror=alert(1)>'}]},catalog);
  const event=validateUsage({id:randomUUID(),event:'feature_use',properties:{feature:'future-feature',action:'run',symbol:'AAPL',email:'do not collect'}},catalog);
  assert.deepEqual(event.properties,{feature:'future-feature',action:'run',symbol:'AAPL'});
  assert.equal(validateUsage({id:randomUUID(),event:'page_view',properties:{view:'future-feature'}},catalog).properties.view,'future-feature');
  const html=renderAdditionalSections({features:collections},catalog);
  assert.match(html,/새 기능/); assert.match(html,/진단 점수/);
  assert.ok(!html.includes('<img')); assert.match(html,/&lt;img/);
  assert.throws(()=>validateUsage({id:randomUUID(),event:'feature_use',properties:{feature:'unregistered',action:'run'}}),{status:400});
  assert.throws(()=>validateFeatureCollections({unregistered:{value:1}}),{status:400});
  assert.throws(()=>validateFeatureCollections({portfolio:{access_token:'secret'}}),{status:400});
  assert.throws(()=>validateFeatureCollections({portfolio:JSON.parse('{"__proto__":{"polluted":true}}')}),{status:400});
  assert.throws(()=>validateFeatureCollections({portfolio:{value:Infinity}}),{status:400});
  assert.throws(()=>validateFeatureCollections({portfolio:{text:'x'.repeat(20001)}}),{status:400});
});

test('future feature data survives reload and older clients, is isolated per account, and retains revision protection', async () => {
  const root=await mkdtemp(join(tmpdir(),'finance-feature-'));
  const sessionFor=req=>['a','b'].includes(req.headers.cookie)?{user:{id:'feature-test-'+req.headers.cookie},csrf:'test-csrf'}:null;
  const handler=createAccountHandler({root,sessionFor,storeFor:()=>null,featureCatalog:catalog});
  const server=http.createServer((req,res)=>handler(req,res,new URL(req.url,'http://'+req.headers.host),(r,status,data)=>{r.writeHead(status,{'Content-Type':'application/json'});r.end(JSON.stringify(data));}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const get=async user=>(await fetch(origin+'/api/account',{headers:{Cookie:user}})).json();
  const put=(data,revision)=>fetch(origin+'/api/account',{method:'PUT',headers:{Cookie:'a',Origin:origin,'Content-Type':'application/json','X-CSRF-Token':'test-csrf'},body:JSON.stringify({data,revision})});
  try {
    const initial=await get('a'); initial.data.features={'future-feature':{score:84,observations:[{label:'수익성',value:3}]}};
    assert.equal((await put(initial.data,0)).status,200);
    assert.deepEqual((await get('a')).data.features,initial.data.features);
    assert.deepEqual((await get('b')).data.features,{});
    const old=structuredClone(initial.data);delete old.features;
    assert.equal((await put(old,1)).status,200);
    assert.deepEqual((await get('a')).data.features,initial.data.features);
    assert.equal((await put(old,1)).status,409);
    initial.data.features.unregistered={value:1};
    assert.equal((await put(initial.data,2)).status,400);
    assert.equal((await get('a')).data.features['future-feature'].score,84);
  } finally {await new Promise(resolve=>server.close(resolve));await rm(root,{recursive:true,force:true});}
});

test('customer search sends literal email/ID terms and rejects PostgREST filter injection', async () => {
  let last;
  const store=createCustomerStore({origin:'https://example.supabase.co',key:'sb_secret_test',fetcher:async url=>{last=new URL(url);return new Response('[]');}});
  await store.customers(50,'member_name@example.com');
  assert.equal(last.searchParams.get('offset'),'50');
  assert.equal(last.searchParams.get('or'),'(email.ilike.*member\\_name@example.com*,user_id.ilike.*member\\_name@example.com*)');
  for(const query of ['a),email.neq.x','*','x%','x'.repeat(151)]) assert.throws(()=>store.customers(0,query),{status:400});
  await store.customers();assert.equal(last.searchParams.get('or'),null);
});

test('trend chart displays a finite zero/single-day series and escapes labels', () => {
  for(const daily of [[],[{day:'2026-10-04',visits:0,page_views:0,active_members:0}],[{day:'<script>',visits:2},{day:'2026-10-04',visits:5}]]) {
    const html=renderTrend(daily);assert.ok(!html.includes('NaN'));assert.ok(!html.includes('Infinity'));assert.ok(!html.includes('<script>'));
  }
});
