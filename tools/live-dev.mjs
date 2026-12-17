// Local-only preview: real public production GET data, never credentials or writes.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';
const PUBLIC=new Set(['/api/status','/api/market-summary','/api/global-markets','/api/stocks','/api/chart','/api/exchange-rate','/api/trading-halts','/api/trading-halt-reasons','/api/financials','/api/financials/scoring','/api/trade/overview','/api/trade/themes','/api/trade/countries']);
export function publicTarget(raw){const u=new URL(raw,'http://127.0.0.1');return PUBLIC.has(u.pathname)?new URL(u.pathname+u.search,'https://my-finance-supporter.kro.kr'):null;}
export function start(){
  const port=Number(process.env.PREVIEW_PORT||4292),childPort=Number(process.env.PREVIEW_APP_PORT||4392);
  if(!Number.isInteger(port)||!Number.isInteger(childPort)||port===childPort||port<1024||port>65535||childPort<1024||childPort>65535)throw new Error('Choose distinct local ports between 1024 and 65535.');
  const root=fileURLToPath(new URL('../',import.meta.url));
  const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(childPort),BIND_HOST:'127.0.0.1'},stdio:['ignore','pipe','inherit'],windowsHide:true});
  const local='http://127.0.0.1:'+childPort;
  const cache=new Map(),pending=new Map();
  async function realData(target){
    const key=target.href,hit=cache.get(key);if(hit&&hit.expires>Date.now())return hit;
    if(pending.has(key))return pending.get(key);
    const request=(async()=>{
      const r=await fetch(target,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(90000)});
      const result={status:r.status,body:Buffer.from(await r.arrayBuffer()),type:r.headers.get('content-type')||'application/json',retry:r.headers.get('retry-after')};
      if(r.ok){if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(key,{...result,expires:Date.now()+60000});}return result;
    })();pending.set(key,request);try{return await request;}finally{pending.delete(key);}
  }
  const server=http.createServer(async(req,res)=>{
    try{
      if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)) {res.writeHead(403);return res.end('Loopback host required.');}
      if(req.headers.origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin)){res.writeHead(403);return res.end('Cross-origin access denied.');}
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'content-type':'application/json',Allow:'GET, HEAD'});return res.end(JSON.stringify({error:'Read-only local preview. Account writes and login are disabled.'}));}
      const target=publicTarget(req.url);
      if(target){const r=await realData(target);res.writeHead(r.status,{'content-type':r.type,'cache-control':'no-store',...(r.retry?{'retry-after':r.retry}:{})});return res.end(req.method==='HEAD'?undefined:r.body);}
      const path=new URL(req.url,local);const r=await fetch(local+path.pathname+path.search,{redirect:'manual',signal:AbortSignal.timeout(15000)});
      const headers={'content-type':r.headers.get('content-type')||'text/plain','cache-control':'no-store'};
      if(r.headers.has('location'))headers.location=r.headers.get('location');res.writeHead(r.status,headers);res.end(req.method==='HEAD'?undefined:Buffer.from(await r.arrayBuffer()));
    }catch{res.writeHead(502,{'content-type':'application/json'});res.end(JSON.stringify({error:'Preview connection failed. Check the terminal and retry.'}));}
  });
  let ready=false;child.stdout.on('data',()=>{if(ready)return;ready=true;server.listen(port,'127.0.0.1',()=>console.log('Real-data local preview: http://127.0.0.1:'+port+'/welcome'));});
  child.on('exit',code=>{server.close();if(code)process.exitCode=code;});
  const stop=()=>{server.close();child.kill();};process.on('SIGINT',stop);process.on('SIGTERM',stop);server.on('error',error=>{console.error(error.message);child.kill();process.exitCode=1;});
  return {server,child};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)start();
