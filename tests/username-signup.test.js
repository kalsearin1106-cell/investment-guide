import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import{mkdtemp,rm}from'node:fs/promises';import{tmpdir}from'node:os';import{join,resolve,sep}from'node:path';
import{createAuthHandler}from'../auth-server.js';import{createAccountHandler}from'../account-server.js';import{policyConfig}from'../consent-server.js';import{createPasswordAuthProvider}from'../password-auth-provider.js';
const id='supabase:ffbf3c85-1513-4987-9058-434c74ba4fe3';
async function fixture({failStore=false}={}){
 const root=await mkdtemp(join(tmpdir(),'mpl-signup-'));assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep));const created=[];let deletions=0;
 const provider={canRegister:true,canProvision:false,async register(identifier,password){created.push(identifier);return{user:{id,email:identifier+'@accounts.my-finance-supporter.invalid',name:identifier,loginId:identifier,provider:'password'},expiresAt:Date.now()+3600000};},async removeIdentity(){deletions++;}};
 const store=failStore?{async register(){throw Error('isolated storage failure');},async withdraw(){}}:null;
 const auth=createAuthHandler({root,storeFor:()=>store,adminFor:async()=>false,passwordFor:()=>provider}),account=createAccountHandler({root,storeFor:()=>null});
 const json=(r,status,data)=>{r.writeHead(status,{'Content-Type':'application/json'});r.end(JSON.stringify(data));};
 const server=http.createServer(async(req,res)=>{const u=new URL(req.url,`http://${req.headers.host}`);if(await auth(req,res,u,json))return;if(await account(req,res,u,json))return;json(res,404,{});});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 const c=await fetch(origin+'/api/auth/config'),cfg=await c.json(),cookie=c.headers.get('set-cookie').split(';')[0],p=policyConfig();const consent={version:p.version,hash:p.hash,terms:true,privacy:true,transfer:true,adult:true,usage:false};
 return{origin,cfg,cookie,consent,created,get deletions(){return deletions;},post:(path,data,source=origin)=>fetch(origin+path,{method:'POST',headers:{Origin:source,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({csrf:cfg.csrf,...data})}),async close(){await new Promise(r=>server.close(r));await rm(root,{recursive:true,force:true});}};
}
test('username registration checks origin and required consent before creating identity, then opens a private account session',async()=>{
 const f=await fixture();try{assert.equal(f.cfg.usernameSignupConfigured,true);assert.equal((await f.post('/api/auth/register',{identifier:'test1',password:'fixture-password'},'https://evil.invalid')).status,403);assert.equal((await f.post('/api/auth/register',{identifier:'test1',password:'fixture-password'})).status,400);assert.equal(f.created.length,0);
 const result=await f.post('/api/auth/register',{identifier:'test1',password:'fixture-password',mode:'signup',consent:f.consent});assert.equal(result.status,200);const body=await result.json();assert.equal(body.user.loginId,'test1');assert.equal(body.user.usageConsent,false);assert.ok(!JSON.stringify(body).includes('fixture-password'));const session=result.headers.getSetCookie().find(c=>c.startsWith('mpl_session=')).split(';')[0];const a=await fetch(f.origin+'/api/account',{headers:{Cookie:session}});assert.equal(a.status,200);assert.equal((await a.json()).user.id,id);assert.equal(f.deletions,0);
 }finally{await f.close();}
});
test('a failed signup cleans only its new identity and invalidates its challenge so complete cannot recreate a deleted identity',async()=>{
 const f=await fixture({failStore:true});try{const r=await f.post('/api/auth/register',{identifier:'test1',password:'fixture-password',mode:'signup',consent:f.consent});assert.equal(r.status,503);assert.equal(f.deletions,1);assert.equal((await f.post('/api/auth/complete',{consent:f.consent})).status,403);}finally{await f.close();}
});
test('public signup canonicalizes the ID, cannot request roles, validates passwords, and preserves duplicate accounts',async()=>{
 const calls=[];let duplicate=false;const native=id.slice(9);
 const p=createPasswordAuthProvider({env:{SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test'},fetcher:async(url,options)=>{calls.push({url:String(url),options});return duplicate?Response.json({error:'exists'},{status:422}):Response.json({id:native,email:'alice@accounts.my-finance-supporter.invalid',email_confirmed_at:'2026-10-28T00:00:00Z'});}});
 await assert.rejects(()=>p.register('email@example.com','fixture-password'));await assert.rejects(()=>p.register('alice','short'));assert.equal(calls.length,0);
 const u=await p.register('Alice','fixture-password');assert.equal(u.user.loginId,'alice');assert.equal(u.user.isAdmin,undefined);const sent=JSON.parse(calls[0].options.body);assert.equal(sent.email,'alice@accounts.my-finance-supporter.invalid');assert.equal(sent.email_confirm,true);assert.deepEqual(sent.user_metadata,{display_name:'alice'});
 duplicate=true;await assert.rejects(()=>p.register('alice','fixture-password'),{status:409});assert.ok(calls.every(c=>c.options.method==='POST'));
});

test('withdrawal removes only the native identity after account deletion, while upstream failure remains retryable',async()=>{
 const calls=[];let fail=false;const {createCustomerStore}=await import('../customer-store.js');
 const store=createCustomerStore({origin:'https://fixture.supabase.co',key:'sb_secret_test',fetcher:async(url,options)=>{calls.push({url:String(url),method:options.method});if(String(url).includes('/auth/')&&fail)return Response.json({error:'fixture'},{status:503});return Response.json([]);}});
 await store.withdraw('existing-google-id');assert.equal(calls.length,1);await store.withdraw(id);assert.ok(calls.at(-1).url.endsWith('/auth/v1/admin/users/'+id.slice(9)));assert.equal(calls.at(-1).method,'DELETE');fail=true;await assert.rejects(()=>store.withdraw(id));
});
