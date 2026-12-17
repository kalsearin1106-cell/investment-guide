import test from 'node:test';
import assert from 'node:assert/strict';

test('home submit starts the analysis route with its market/query, including an empty search', async () => {
  const keys=['document','window','localStorage'];
  const saved=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const doc=new EventTarget();doc.documentElement={lang:'ko'};
  const win=new EventTarget();
  const form=new EventTarget();
  const market=Object.assign(new EventTarget(),{value:'',innerHTML:'',options:['UNIFIED','KOSPI','DAX'].map(value=>({value}))});
  const input=Object.assign(new EventTarget(),{value:''});
  const status={textContent:''};
  form.querySelector=selector=>{
    if(selector==='#homeStartMarket')return market;
    if(selector==='input[type="search"]')return input;
    throw new Error('Home must not use a second, hidden analysis form: '+selector);
  };
  doc.querySelector=selector=>{
    if(selector==='#homeStartForm')return form;
    if(selector==='#homeStartStatus')return status;
    throw new Error('Home must not open a separate stock-selection modal: '+selector);
  };
  doc.querySelectorAll=()=>[market];
  const requests=[];
  win.addEventListener('begin-stock-analysis',event=>requests.push(event.detail));
  const globals={document:doc,window:win,localStorage:{getItem:()=>null}};
  try{
    for(const key of keys)Object.defineProperty(globalThis,key,{configurable:true,value:globals[key]});
    await import('../home-start.js');
    for(const [marketValue,query] of [['KOSPI',' 삼성전자 '],['DAX','SAP.DE'],['','']]){
      market.value=marketValue;input.value=query;
      const submit=new Event('submit',{cancelable:true});
      form.dispatchEvent(submit);
      assert.equal(submit.defaultPrevented,true);
      assert.deepEqual(requests.at(-1),{market:marketValue,query:query.trim(),autoOpenSingle:true});
    }
    assert.equal(requests.length,3);
    assert.equal(status.textContent,'분석 화면을 준비하고 있습니다.');
    win.mplAnalysisReady=true;win.dispatchEvent(new Event('analysis-ready'));
    assert.equal(requests.length,4);
    assert.deepEqual(requests.at(-1),{market:'',query:'',autoOpenSingle:true});
    win.dispatchEvent(new Event('analysis-ready'));assert.equal(requests.length,4,'readiness must not replay the request twice');
    market.value='DAX';input.value='SAP.DE';form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.equal(requests.length,5,'an initialized application receives one event per submit');
  }finally{
    for(const key of keys){const descriptor=saved.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
