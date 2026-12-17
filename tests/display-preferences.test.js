import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('saved text size is applied before page setup and invalid preferences retain the agreed default', async () => {
  const source=await readFile(new URL('../display-preferences.js',import.meta.url),'utf8');
  for(const [saved,expected] of [['16',16],['18',18],['22',22],['26',26],['32',32],[null,18],['100',18],['bad',18]]){
    const props=new Map(),root={dataset:{},style:{setProperty:(key,value)=>props.set(key,value)}};
    vm.runInNewContext(source,{URLSearchParams,location:{search:''},innerWidth:1366,document:{documentElement:root},localStorage:{getItem:()=>saved}});
    assert.equal(root.dataset.readingSize,String(expected));
    assert.equal(props.get('--reading-size'),expected+'px');
    assert.equal(props.get('--reading-scale'),String(expected/16));
  }
  const root={dataset:{},style:{setProperty(){}}};
  vm.runInNewContext(source,{URLSearchParams,location:{search:''},innerWidth:1366,document:{documentElement:root},localStorage:{getItem(){throw new Error('blocked')}}});
  assert.equal(root.dataset.readingSize,'18');
});

test('language and explicit layout are established before styles paint, including blocked browser storage',async()=>{
 const source=await readFile(new URL('../display-preferences.js',import.meta.url),'utf8');
 for(const blocked of [false,true]){const root={dataset:{},style:{setProperty(){}}};vm.runInNewContext(source,{URLSearchParams,location:{search:'?lang=en&layout=pc'},innerWidth:390,document:{documentElement:root},localStorage:{getItem(){if(blocked)throw new Error('blocked');return null;}}});assert.equal(root.lang,'en');assert.equal(root.dataset.appLayout,'pc');assert.equal(root.dataset.layoutViewport,'narrow');assert.equal(root.dataset.toolbarCompact,'true');}
});
