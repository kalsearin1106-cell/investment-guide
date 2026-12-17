import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import {mkdtemp,rm}from'node:fs/promises';import{tmpdir}from'node:os';import{join,resolve,sep,basename}from'node:path';
import {createPasswordAuthProvider}from'../password-auth-provider.js';import{createAuthHandler}from'../auth-server.js';import{createAccountHandler}from'../account-server.js';import{policyConfig}from'../consent-server.js';
const nativeId='d77e3378-3f63-4d30-a29b-50f1ca897dca',identity={id:nativeId,email:'test1@accounts.my-finance-supporter.invalid',email_confirmed_at:'2026-10-28T00:00:00Z'};
test('password provider verifies user identity, maps test1 and never returns tokens or trusts metadata roles',async()=>{
 const calls=[];const provider=createPasswordAuthProvider({env:{SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_fixture'},fetcher:async(url,options)=>{calls.push({url:String(url),options});return Response.json(String(url).includes('/token?')?{access_token:'upstream-access-token',expires_in:3600}:{...identity,user_metadata:{isAdmin:true}});}});
 const result=await provider.signIn('test1','fixture-password-not-real');assert.equal(result.user.id,'supabase:'+nativeId);assert.equal(result.user.loginId,'test1');assert.equal(result.user.isAdmin,undefined);assert.equal(result.access_token,undefined);
 assert.equal(JSON.parse(calls[0].options.body).email,'test1@accounts.my-finance-supporter.invalid');assert.equal(calls[1].options.headers.Authorization,'Bearer upstream-access-token');assert.ok(!JSON.stringify(result).includes('upstream-access-token'));
});
test('unconfirmed email, different verified email, MFA and malicious origins fail closed',async()=>{
 for(const change of [{email_confirmed_at:null},{email:'someone@example.com'},{factors:[{status:'verified'}]}]){
  const p=createPasswordAuthProvider({env:{SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'},fetcher:async url=>Response.json(String(url).includes('/token?')?{access_token:'test'}:{...identity,...change})});await assert.rejects(()=>p.signIn('test1','not-real-password'));
 }
 assert.throws(()=>createPasswordAuthProvider({env:{SUPABASE_URL:'http://localhost',SUPABASE_SECRET_KEY:'sb_secret_fixture'}}));
});
test('password-only login completes mandatory consent and private account storage without Google or exposing passwords',async()=>{
 const previous=process.env.GOOGLE_CLIENT_ID;delete process.env.GOOGLE_CLIENT_ID;
 const root=await mkdtemp(join(tmpdir(),'mpl-password-auth-'));assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep)&&basename(root).startsWith('mpl-password-auth-'));
 let signins=0,provisions=0;
 const passwordFor=()=>({canProvision:true,async signIn(id,pw){signins++;if(pw!=='fixture-password')throw Object.assign(new Error('아이디·이메일 또는 비밀번호를 확인해 주세요.'),{status:401});return{user:{id:'supabase:'+nativeId,email:identity.email,name:'test1',provider:'password',loginId:'test1'},expiresAt:Date.now()+3600000};},async provision(){provisions++;return{created:true};}});
 const auth=createAuthHandler({root,storeFor:()=>null,adminFor:async()=>false,passwordFor}),account=createAccountHandler({root,storeFor:()=>null});
 const json=(r,status,p)=>{r.writeHead(status,{'Content-Type':'application/json'});r.end(JSON.stringify(p));};
 const server=http.createServer(async(req,res)=>{const u=new URL(req.url,`http://${req.headers.host}`);if(await auth(req,res,u,json))return;if(await account(req,res,u,json))return;json(res,404,{});});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 try{
  const c=await fetch(origin+'/api/auth/config'),config=await c.json(),cookie=c.headers.get('set-cookie').split(';')[0];assert.equal(config.configured,false);assert.equal(config.passwordConfigured,true);assert.ok(config.csrf);assert.ok(!JSON.stringify(config).includes('sb_secret'));
  const post=(path,body,cookies=cookie,source=origin)=>fetch(origin+path,{method:'POST',headers:{Origin:source,Cookie:cookies,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const login={csrf:config.csrf,identifier:'test1',password:'fixture-password'};assert.equal((await post('/api/auth/password',login,cookie,'https://evil.invalid')).status,403);
  const pending=await post('/api/auth/password',login);assert.equal((await pending.json()).requiresConsent,true);assert.equal((await fetch(origin+'/api/account',{headers:{Cookie:cookie}})).status,401);
  const p=policyConfig(),consent={version:p.version,hash:p.hash,terms:true,privacy:true,transfer:true,adult:true,usage:false};
  const done=await post('/api/auth/complete',{csrf:config.csrf,consent}),body=await done.json();assert.equal(done.status,200);assert.equal(body.user.loginId,'test1');assert.ok(!JSON.stringify(body).includes('fixture-password'));
  const member=done.headers.getSetCookie().find(s=>s.startsWith('mpl_session=')).split(';')[0];const saved=await fetch(origin+'/api/account',{headers:{Cookie:member}});assert.equal(saved.status,200);const stored=await saved.json();assert.equal(stored.user.id,'supabase:'+nativeId);
  assert.equal((await post('/api/auth/demo-setup',{csrf:stored.csrf,loginId:'test1',password:'fixture-password'},member)).status,403);assert.equal(provisions,0);
  const fresh=await fetch(origin+'/api/auth/config',{headers:{Cookie:member}}),logoutCfg=await fresh.json(),challenge=fresh.headers.get('set-cookie').split(';')[0];assert.equal((await post('/api/auth/logout',{csrf:logoutCfg.csrf},member+'; '+challenge)).status,200);
  assert.equal((await fetch(origin+'/api/account',{headers:{Cookie:member}})).status,401);assert.equal(signins,1);
 }finally{await new Promise(r=>server.close(r));await rm(root,{recursive:true,force:true});if(previous===undefined)delete process.env.GOOGLE_CLIENT_ID;else process.env.GOOGLE_CLIENT_ID=previous;}
});

test('demo provision validates alias and password, never resets duplicates and treats deleted identity as idempotent',async()=>{
 const calls=[];let duplicate=false;
 const p=createPasswordAuthProvider({env:{SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_fixture'},fetcher:async(url,options)=>{calls.push({url:String(url),options});if(options.method==='DELETE')return Response.json({}, {status:404});if(duplicate)return Response.json({error:'exists'},{status:422});return Response.json({id:nativeId});}});
 await assert.rejects(()=>p.provision('other','fixture-password'));await assert.rejects(()=>p.provision('test1','short'));assert.equal(calls.length,0);
 assert.deepEqual(await p.provision('test1','fixture-password'),{created:true,loginId:'test1'});assert.equal(calls[0].options.method,'POST');duplicate=true;await assert.rejects(()=>p.provision('test1','fixture-password'),{status:409});assert.ok(calls.every(c=>c.options.method==='POST'));
 await p.removeIdentity('supabase:'+nativeId);assert.equal(calls.at(-1).options.method,'DELETE');
});
