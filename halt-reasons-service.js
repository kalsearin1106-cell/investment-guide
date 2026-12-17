// Read-only local companion for already running app servers that cannot be restarted.
import http from 'node:http';
import { createHaltReasonsProvider } from './halt-reasons.js';
const reasons = createHaltReasonsProvider();
http.createServer(async (request,response) => {
  const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
  if (['http://127.0.0.1:4173','http://127.0.0.1:4174'].includes(request.headers.origin)) headers['access-control-allow-origin'] = request.headers.origin;
  headers.vary = 'Origin';
  try {
    if (request.method !== 'GET' || request.url !== '/api/trading-halt-reasons') {response.writeHead(404,headers);response.end('{}');return;}
    const payload = await reasons();
    response.writeHead(200,headers);response.end(JSON.stringify(payload));
  } catch(error) {
    // Headers are sent only after a successful lookup so failures remain retryable.
    if (!response.headersSent) response.writeHead(502,headers);
    response.end(JSON.stringify({error:{message:error.message}}));
  }
}).listen(4175,'127.0.0.1',()=>console.log('Trading halt reasons: http://127.0.0.1:4175'));
