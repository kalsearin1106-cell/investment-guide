// Temporary member data and injected sessions; production admin/account/usage handlers and UI.
import http from 'node:http';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createAccountHandler } from '../account-server.js';
import { createUsageHandler } from '../usage-server.js';
import { accountFilename } from '../account-lifecycle.js';
import { FEATURE_CATALOG } from '../feature-catalog.js';
delete process.env.PUBLIC_ORIGIN;
const root=await mkdtemp(join(tmpdir(),'finance-admin-browser-'));
const files=new URL('../',import.meta.url);
const catalog={...FEATURE_CATALOG,'future-feature':{title:'새 기능 (검증용)',fields:{score:'진단 점수',notes:'분석 메모'}}};
const profiles=[
  {user_id:'admin-fixture',email:'owner@example.com',joined_at:'2026-09-01T00:00:00Z',last_login_at:'2026-10-04T09:00:00Z'},
  {user_id:'member-fixture',email:'member@example.com',joined_at:'2026-10-01T00:00:00Z',last_login_at:'2026-10-04T08:00:00Z'},
];
const sessions={admin:{user:{id:'admin-fixture',email:'owner@example.com',isAdmin:true,usageConsent:true},csrf:'fixture-csrf'},member:{user:{id:'member-fixture',email:'member@example.com',isAdmin:false,usageConsent:true},csrf:'fixture-csrf'},noConsent:{user:{id:'member-fixture',email:'member@example.com',usageConsent:false},csrf:'fixture-csrf'}};
const sessionFor=req=>sessions[(req.headers.cookie||'').match(/(?:^|;\s*)fixture_session=([^;]+)/)?.[1]] || null;
const adminFor=async user=>user.id==='admin-fixture';
const seed={watchlist:[{id:'apple',symbol:'AAPL',name:'Apple',market:'NASDAQ'}],presets:[],analyses:[],recent:[],journals:[],settings:{},colors:{},preferences:{},imported:false,portfolio:{version:1,holdings:[],cash:{KRW:null,USD:null},themes:[],fx:null},portfolioHistory:[],features:{'future-feature':{score:82,notes:'저장 자료 자동 표시'}}};
await writeFile(accountFilename('member-fixture',root),JSON.stringify({revision:0,data:seed}));
const events=[];
const store={
  event:async event=>{events.push(event);return true},
  deleteGuestVisit:async visit=>{for(let i=events.length-1;i>=0;i--)if(events[i].user_id===null && events[i].visit_id===visit)events.splice(i,1)},
  customers:async(offset,q='')=>profiles.filter(p=>!q || p.email.toLowerCase().includes(q.toLowerCase()) || p.user_id.includes(q)).slice(offset,offset+50),
  customer:async id=>{const profile=profiles.find(p=>p.user_id===id);if(!profile)return null;let account=null;try{account=JSON.parse(await readFile(accountFilename(id,root),'utf8'));account.updated_at='2026-10-04T09:00:00Z';}catch{}return {profile,account}},
  summary:async (days,audience='all')=>({days,audience,
    audienceStats:[{audience:'member',visits:8,page_views:32,runs:12},{audience:'guest',visits:3,page_views:9,runs:2}],members:2,newMembers:1,activeMembers:1,visits:audience==='guest'?3:8,pageViews:audience==='guest'?9:32,savedMembers:1,
    daily:Array.from({length:days},(_,i)=>({day:new Date(Date.UTC(2026,9,4-(days-1)+i)).toISOString().slice(0,10),visits:i%5,page_views:(i%5)*3,active_members:i%3?1:0,guest_visits:i%2})),
    events:[{event_name:'page_view',count:32},{event_name:'analysis',count:12},{event_name:'feature_use',count:events.length}],popularStocks:[{symbol:'AAPL',count:9},{symbol:'005930',count:3}],
    featureUsage:[{feature:'analysis',views:14,runs:12,saves:0,members:1},{feature:'portfolio',views:10,runs:0,saves:3,members:1},{feature:'future-feature',views:4,runs:events.filter(e=>e.event_name==='feature_use' && e.properties.feature==='portfolio' && e.properties.action==='run').length,saves:1,members:1}],
    dataStats:[{section:'watchlist',members:1,items:1},{section:'features.future-feature',members:1,items:1}] }),
};
const accountHandler=createAccountHandler({root,sessionFor,storeFor:()=>null,featureCatalog:catalog});
const usageHandler=createUsageHandler({sessionFor,storeFor:()=>store,adminFor,featureCatalog:catalog});
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value))};
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://'+req.headers.host);
    if(url.pathname==='/test/reset'){events.length=0;await writeFile(accountFilename('member-fixture',root),JSON.stringify({revision:0,data:seed}));return json(res,200,{})}
    if(url.pathname==='/test/state')return json(res,200,{events});
    if(url.pathname==='/test/shutdown'){json(res,200,{});setImmediate(async()=>{server.closeAllConnections();server.close();await rm(root,{recursive:true,force:true});});return}
    if(url.pathname==='/guest.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<html><head><meta charset=utf-8><meta name=viewport content=width=device-width,initial-scale=1></head><body><main><h1>비회원 분석</h1></main><script type=module>import {initializeAccount} from "/account.js";import {trackUsage} from "/usage.js";await initializeAccount();trackUsage("page_view",{view:"home"});</script></body></html>');return;}
    if(url.pathname==='/api/auth/session')return json(res,200,{user:sessionFor(req)?.user || null});
    if(await accountHandler(req,res,url,json))return;
    if(await usageHandler(req,res,url,json))return;
    if(url.pathname==='/admin.html'){
      if(!sessionFor(req)){res.writeHead(302,{Location:'/login.html?next=%2Fadmin.html'});res.end();return}
      if(!await adminFor(sessionFor(req).user))return json(res,403,{});
    }
    const filename=url.pathname.slice(1);
    if(!/^[a-z0-9-]+\.(html|js|css)$/.test(filename))return json(res,404,{});
    let body=await readFile(new URL(filename,files));
    if(filename==='feature-catalog.js')body=body.toString().replace('export const FEATURE_CATALOG = Object.freeze({', 'export const FEATURE_CATALOG = Object.freeze({"future-feature":'+JSON.stringify(catalog['future-feature'])+',');
    res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'application/javascript','.css':'text/css'}[extname(filename)]});res.end(body);
  }catch(error){json(res,error.status||500,{error:{message:error.message}})}
});
server.listen(0,'127.0.0.1',()=>console.log(JSON.stringify({origin:'http://127.0.0.1:'+server.address().port})));
