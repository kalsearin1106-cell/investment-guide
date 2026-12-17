import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile} from 'node:fs/promises';
test('production refuses the sample-data switch before listening',async()=>{
  await assert.rejects(promisify(execFile)(process.execPath,['server.js'],{cwd:new URL('..',import.meta.url),env:{...process.env,NODE_ENV:'production',LOCAL_SAMPLE_DATA:'1'},timeout:10000}),e=>e.code===1&&e.stderr.includes('운영 환경에서는 예시 데이터를 사용할 수 없습니다.'));
});
test('production frontend never substitutes bundled sample stocks on lookup failure',async()=>{
  for(const file of ['app.js','market-search.js'])assert.doesNotMatch(await readFile(new URL('../'+file,import.meta.url),'utf8'),/LOCAL_STOCK_SAMPLES|findLocalStockSamples/);
});
