export const RESULT_LIMITS=Object.freeze({rawBytes:32*1024*1024,compressedBytes:1024*1024,totalBytes:3*1024*1024,items:40});
const bytesToBase64=bytes=>{let text='';for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(text);};
const base64ToBytes=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
const hash=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
export function validateAccountResult(envelope,{type,stockSymbol}={}){
 if(!envelope||envelope.codec!=='gzip-json-v1'||envelope.schema!==1||!['analysis','pattern','backtest'].includes(envelope.type)||type&&envelope.type!==type||stockSymbol&&envelope.stockSymbol!==stockSymbol)throw new Error('저장 결과의 형식과 종목을 확인해 주세요.');
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(envelope.stamp)||!Number.isFinite(Date.parse(envelope.savedAt))||typeof envelope.data!=='string'||envelope.data.length>Math.ceil(RESULT_LIMITS.compressedBytes/3)*4||envelope.data.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(envelope.data)||!/^[a-f0-9]{64}$/.test(envelope.sha256))throw new Error('저장 결과의 무결성 정보를 확인해 주세요.');
 const compressedBytes=envelope.data.length*3/4-(envelope.data.endsWith('==')?2:envelope.data.endsWith('=')?1:0);
 if(!Number.isInteger(envelope.rawBytes)||envelope.rawBytes<1||envelope.rawBytes>RESULT_LIMITS.rawBytes||compressedBytes!==envelope.compressedBytes)throw new Error('저장 결과의 크기를 확인해 주세요.');
 return envelope;
}
export async function encodeAccountResult(payload){
 const raw=new TextEncoder().encode(JSON.stringify(payload));if(raw.length>RESULT_LIMITS.rawBytes)throw new Error('결과가 계정 보관 용량을 초과해 저장하지 못했습니다. 이 화면의 결과는 유지됩니다.');
 const compressed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 if(compressed.length>RESULT_LIMITS.compressedBytes)throw new Error('결과가 계정 자동 보관 한도를 초과했습니다.');
 const envelope={schema:1,codec:'gzip-json-v1',type:payload.type,stockSymbol:payload.state?.stock?.symbol||payload.reference?.stock?.symbol,stamp:payload.cacheStamp,savedAt:new Date().toISOString(),rawBytes:raw.length,compressedBytes:compressed.length,sha256:await hash(raw),data:bytesToBase64(compressed)};
 return validateAccountResult(envelope);
}
export async function decodeAccountResult(envelope,expected){
 validateAccountResult(envelope,expected);const reader=new Blob([base64ToBytes(envelope.data)]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();const chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>RESULT_LIMITS.rawBytes||size>envelope.rawBytes)throw new Error('저장 결과의 압축 해제 한도를 초과했습니다.');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const raw=new Uint8Array(size);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.length;}
 if(size!==envelope.rawBytes||await hash(raw)!==envelope.sha256)throw new Error('저장 결과가 손상되어 읽지 못했습니다. 다시 실행해 주세요.');
 const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 if(payload.schema!==1||payload.type!==envelope.type||payload.cacheStamp!==envelope.stamp||(payload.state?.stock?.symbol||payload.reference?.stock?.symbol)!==envelope.stockSymbol)throw new Error('저장된 실행 조건과 결과가 일치하지 않습니다.');
 return payload;
}
export function fitAccountResults(recent,{maxBytes=RESULT_LIMITS.totalBytes,maxItems=RESULT_LIMITS.items}={}){
 let bytes=0,count=0;const removed=[];
 const items=recent.map(item=>{if(!item.accountResult)return item;const size=JSON.stringify(item.accountResult).length;
  if(count<maxItems&&bytes+size<=maxBytes){bytes+=size;count++;return item;}
  removed.push(item.id);const next={...item,cacheState:'none'};delete next.accountResult;return next;
 });
 return {items,removed,bytes};
}
