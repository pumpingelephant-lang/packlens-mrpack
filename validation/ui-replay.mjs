// Compare exported JSON from the built page in a Node DOM harness to the source engine.
import {ui} from '../tests/ui-harness.mjs';
import {analyze} from '../src/engine.mjs';
import {errorText} from '../src/report.mjs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const directory=process.argv[2];
if(!directory)throw Error('Usage: node validation/ui-replay.mjs DIRECTORY');
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',import.meta.url)));
const samples=read('sources'),record=read('v0.2.0'),files={};
for(const {key,path,sha256} of samples){
  const name=key+(path.endsWith('.json')?'.json':'.mrpack');
  const bytes=readFileSync(join(directory,name));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256);
  files[key]=new File([bytes],name);
}
let exported=0,rejected=0;
const {get,click,select,pick,wait}=ui();
const cases=[...samples.map(s=>({b:s.key})),...record.pairs];
for(const {a,b} of cases){
  click('clear');
  select('language',['en','de','zh'][(exported+rejected)%3]);
  pick('currentFile',files[b]);if(a)pick('previousFile',files[a]);
  click('scan');await wait();
  if(!record.results[b].ok){
    assert(get('result').hidden);
    assert(get('scanError').textContent.includes(errorText({code:record.results[b].error},get('language').value)));
    rejected++;continue;
  }
  assert(!get('result').hidden,b);
  const expected=await analyze(files[b],{previous:files[a]});
  click('filesBtn');
  if(a){click('diffBtn');click('issuesBtn');select('phase','introduced')}
  click('openExport');select('mode','json');
  const output=JSON.parse(get('preview').value);
  assert(JSON.stringify(output)===JSON.stringify(expected),'Bundle parity failure '+b);
  select('mode','summary');assert(get('preview').value.includes('PackLens'));
  get('exportDialog').close();exported++;
}
console.log(JSON.stringify({environment:'node-vm-dom',singleInputs:samples.length,pairs:record.pairs.length,
  matchingExports:exported,matchingRejections:rejected},null,2));
