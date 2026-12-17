import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { createUsageHandler } from '../usage-server.js';
import { createCustomerStore } from '../customer-store.js';
import { ANONYMOUS_USAGE_VERSION } from '../anonymous-usage-policy.js';

test('anonymous consent records null identity, isolates visit cookies and preserves member refusal', async t => {
  let session=null;
  const events=[],removed=[];
  const handler=createUsageHandler({sessionFor:()=>session,storeFor:()=>({event:async(e,opts)=>{events.push({e,opts});return true;},deleteGuestVisit:async id=>removed.push(id)})});
  const server=http.createServer((req,res)=>handler(req,res,new URL(req.url,`http://${req.headers.host}`),(r,code,data)=>{r.writeHead(code,{'Content-Type':'application/json'});r.end(JSON.stringify(data))}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  const origin=`http://127.0.0.1:${server.address().port}`;
  const send=(headers={},body={id:randomUUID(),event:'analysis',properties:{symbol:'AAPL',email:'discard@example.com',user_id:'victim'}},method='POST')=>fetch(origin+'/api/usage',{method,headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  assert.deepEqual(await (await send()).json(),{recorded:false});
  assert.deepEqual(await (await send({'X-Anonymous-Usage-Consent':'old'})).json(),{recorded:false});
  const memberVisit=randomUUID();
  const first=await send({'X-Anonymous-Usage-Consent':ANONYMOUS_USAGE_VERSION,Cookie:'mpl_visit='+memberVisit});
  assert.deepEqual(await first.json(),{recorded:true});
  const cookie=first.headers.get('set-cookie').split(';')[0];assert.match(cookie,/^mpl_guest_visit=/);
  assert.notEqual(events[0].e.visit_id,memberVisit);
  assert.equal(events[0].e.user_id,null);assert.deepEqual(events[0].e.properties,{symbol:'AAPL'});
  assert.equal(events[0].opts.anonymousConsent,ANONYMOUS_USAGE_VERSION);
  await send({'X-Anonymous-Usage-Consent':ANONYMOUS_USAGE_VERSION,Cookie:cookie});
  assert.equal(events[1].e.visit_id,events[0].e.visit_id);
  session={user:{id:'member',usageConsent:false}};
  assert.deepEqual(await (await send({'X-Anonymous-Usage-Consent':ANONYMOUS_USAGE_VERSION,Cookie:cookie})).json(),{recorded:false});
  assert.equal(events.length,2);
  const cleared=await send({Cookie:cookie},{},'DELETE');assert.deepEqual(await cleared.json(),{cleared:true});
  assert.deepEqual(removed,[events[0].e.visit_id]);assert.match(cleared.headers.get('set-cookie'),/Max-Age=0/);
  session=null;
  assert.equal((await send({Origin:'https://attacker.example','X-Anonymous-Usage-Consent':ANONYMOUS_USAGE_VERSION})).status,403);
  assert.equal((await send({'X-Anonymous-Usage-Consent':ANONYMOUS_USAGE_VERSION},{id:randomUUID(),event:'unknown'})).status,400);
});

test('registered operator usage is discarded before it reaches the store',async t=>{
  const events=[];
  const handler=createUsageHandler({
    sessionFor:()=>({user:{id:'operator',email:'owner@example.com',usageConsent:true}}),
    adminFor:async user=>user.email==='owner@example.com',
    storeFor:()=>({event:async event=>{events.push(event);return true;}}),
  });
  const server=http.createServer((req,res)=>handler(req,res,new URL(req.url,`http://${req.headers.host}`),(r,code,data)=>{r.writeHead(code,{'Content-Type':'application/json'});r.end(JSON.stringify(data))}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  const origin=`http://127.0.0.1:${server.address().port}`;
  const response=await fetch(origin+'/api/usage',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({id:randomUUID(),event:'page_view',properties:{view:'home'}})});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{recorded:false});
  assert.deepEqual(events,[]);
  assert.equal(response.headers.get('set-cookie'),null);
});

test('guest store requires explicit server opt-in and deletes only null-user visit records',async()=>{
  const calls=[];
  const store=createCustomerStore({origin:'https://example.supabase.co',key:'sb_secret_test',fetcher:async(url,opts)=>{calls.push({url:new URL(url),opts});return new Response(null,{status:204});}});
  const event={event_id:randomUUID(),visit_id:randomUUID(),user_id:null,event_name:'page_view',properties:{view:'home'}};
  assert.equal(await store.event(event),false);assert.equal(calls.length,0);
  assert.equal(await store.event(event,{anonymousConsent:ANONYMOUS_USAGE_VERSION}),true);
  assert.equal(JSON.parse(calls[0].opts.body).user_id,null);
  await store.deleteGuestVisit(event.visit_id);
  assert.equal(calls[1].opts.method,'DELETE');assert.equal(calls[1].url.searchParams.get('user_id'),'is.null');
  assert.equal(calls[1].url.searchParams.get('visit_id'),'eq.'+event.visit_id);
  await store.summary(7,'guest');assert.deepEqual(JSON.parse(calls[2].opts.body),{p_days:7,p_audience:'guest'});
});
