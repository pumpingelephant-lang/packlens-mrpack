import test from 'node:test';
import assert from 'node:assert/strict';
import {ui,html,js} from './ui-harness.mjs';
import {serialize,asIndex,index,row,file,examples} from './fixtures.mjs';
import {versionIDs,importVersions} from '../src/catalog-helper.mjs';
import {analyze} from '../src/engine.mjs';
test('bundle contains no resource imports or network client',()=>{
  assert(!/src\s*=\s*"(?:https?:)?\/\//.test(html));
  assert(!/\bfetch\(|\bXMLHttpRequest\b|\.innerHTML\b|\.outerHTML\b|localStorage|eval\(/.test(js));
  assert(html.includes("connect-src 'none'"));
  assert(!js.includes('/*SAMPLES*/'));
});
test('demo in compiled HTML, filters, language switch, tabs, export and reset',async()=>{
  const {get,click,select,wait,window}=ui();
  assert(get('result').hidden);click('scan');assert(!get('scanError').hidden);
  click('demo');await wait();
  assert.equal(get('scanError').textContent,'');assert(!get('result').hidden);
  assert.match(get('packTitle').textContent,/Copper Vale/);
  assert.match(get('list').textContent,/vale_base/);
  select('category','error');assert.match(get('range').textContent,/1–1 \/ 1/);
  select('side','server');assert.match(get('list').textContent,/没有符合/);
  click('filterReset');select('language','de');assert.match(get('list').textContent,/Installierte Version/);
  select('language','en');click('diffBtn');assert.match(get('list').textContent,/garden.jar/);
  click('filesBtn');select('search','cart.jar','input');assert.match(get('list').textContent,/vale_cart/);
  click('openExport');assert(get('exportDialog').open);select('mode','log');assert.match(get('preview').value,/Changelog/);
  select('mode','json');assert.equal(JSON.parse(get('preview').value).files.length,8);
  click('printBtn');assert.match(get('printBody').textContent,/Copper Vale/);
  window.emit('afterprint');click('clear');assert(get('result').hidden);assert.equal(get('preview').value,'');
  click('theme');click('helpOpen');assert(get('guide').open);click('helpClose');assert(!get('guide').open);
});
test('file selection, raw-index flow, swap and removal invalidate results',async()=>{
  const {get,click,pick,wait}=ui();
  const old=asIndex(index([],{versionId:'old'}));
  pick('currentFile',asIndex(index([row('mods/test.jar')])));pick('previousFile',old);
  click('scan');await wait();assert(!get('result').hidden);assert.match(get('packTitle').textContent,/1\.3\.0/);
  click('swap');assert(get('result').hidden);click('scan');await wait();
  assert.match(get('packTitle').textContent,/old/);
  click('previousRemove');assert(get('result').hidden);
  click('scan');await wait();click('diffBtn');assert.match(get('list').textContent,/添加对照/);
  click('openExport');assert(get('logOpt').disabled);
});
test('drag and drop, pagination, cancellation and malformed file feedback',async()=>{
  const {get,click,pick,wait}=ui();
  const x=asIndex(index(Array.from({length:90},(_,i)=>row('mods/file-'+i+'.jar','q'+i,'v'+i))));
  get('currentDrop').emit('drop',{dataTransfer:{files:[x]}});
  click('scan');click('cancel');await new Promise(r=>setTimeout(r,50));assert(get('result').hidden);
  click('scan');await wait();click('filesBtn');assert.equal(get('range').textContent,'1–36 / 90');
  click('nextPage');assert.equal(get('range').textContent,'37–72 / 90');click('prevPage');
  pick('currentFile',file('bad.json','{'));click('scan');await wait();
  assert(get('result').hidden);assert.match(get('scanError').textContent,/JSON/);
});
test('manual example inputs and demo produce the same structured report',async()=>{
  const {get,click,pick,wait,select}=ui();
  const [previous,now,catalog,jar]=Object.entries(examples()).map(x=>file(...x));
  pick('currentFile',now);pick('previousFile',previous);pick('jars',jar);pick('catalog',catalog);
  click('scan');await wait();click('openExport');select('mode','json');
  const direct=await analyze(now,{previous,catalog,jars:[jar]});
  assert.deepEqual(JSON.parse(get('preview').value),direct);
});
test('offline version ID preview only accepts public-format identifiers',async()=>{
  const pack=asIndex(index([row('a','Item0001','Vers0001'),row('b','Item0002','1.2.4'),row('c','Item0003','Vers0001')]));
  assert.deepEqual(await versionIDs(pack),['Vers0001']);
});
test('optional metadata helper uses batches, strips URLs, verifies IDs (mock only)',async()=>{
  const ids=Array.from({length:42},(_,n)=>String(n).padStart(8,'0'));let calls=0,pauses=0;
  const records=await importVersions(ids,async(url,opts)=>{
    calls++;assert.equal(url.origin,'https://api.modrinth.com');assert.equal(url.pathname,'/v2/versions');
    assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');assert(opts.headers['User-Agent'].includes('PackLens'));
    const vs=JSON.parse(url.searchParams.get('ids'));assert(vs.length<=40);
    return new Response(serialize([...vs,'ignored'].map(id=>({id,project_id:'DemoMod1',loaders:['fabric'],game_versions:['1.21.1'],files:[{url:'PRIVATE',hashes:{sha512:'a'.repeat(128)}}],dependencies:[]}))));
  },async()=>{pauses++});
  assert.equal(calls,2);assert.equal(pauses,1);assert.equal(records.length,42);
  assert(!serialize(records).includes('PRIVATE'));
  await assert.rejects(importVersions(['INVALID URL']),/Invalid/);
  await assert.rejects(importVersions(ids,async()=>new Response(null,{status:429})),/429/);
});

test('summary, carried and cleared filters in the compiled app',async()=>{
  const {get,pick,click,wait,select}=ui();
  const path='resourcepacks/PRIVATE_THEME.zip';
  pick('previousFile',asIndex(index([row(path),row('shaderpacks/OLD_THEME.zip','Item0002','Vers0002')])));
  pick('currentFile',asIndex(index([row(path)])));
  click('scan');await wait();assert(!get('deltaBar').hidden);
  select('phase','carried');assert.match(get('list').textContent,/PRIVATE_THEME/);
  select('phase','cleared');assert.match(get('list').textContent,/OLD_THEME/);
  assert(!get('list').textContent.includes('PRIVATE_THEME'));
  click('openExport');select('mode','summary');
  assert.match(get('preview').value,/PackLens/);assert(!/THEME|Copper Vale/.test(get('preview').value));
});
test('folder event reads direct JARs only',async()=>{
  const {get,pick,click,wait,select}=ui();
  const f=examples(),name='vale-compass-2.0.jar';
  const extra=(name,data,rel)=>Object.assign(file(name,data),{webkitRelativePath:rel});
  pick('currentFile',file('CopperVale-1.3.mrpack',f['CopperVale-1.3.mrpack']));
  pick('folder',extra(name,f[name],'mods/'+name),extra('alien.jar','ignored','mods/sub/alien.jar'),extra('other.txt','ignored','mods/other.txt'));
  click('scan');await wait();click('openExport');select('mode','json');
  const r=JSON.parse(get('preview').value);
  assert.equal(r.coverage.matchedJars,3);
  assert(!/alien.jar|other.txt/.test(get('preview').value));
});
