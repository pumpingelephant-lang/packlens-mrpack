import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {archive,asIndex,asPack,packBytes,asCatalog,examples,file,index,row,version,serialize,fjar} from './fixtures.mjs';
import {analyze} from '../src/engine.mjs';
import {zipIndex,crc32,openPack,safePath,context,LIMIT} from '../src/io.mjs';
import {satisfies} from '../src/fabric.mjs';
import {reportText,errorText,issueCounts} from '../src/report.mjs';
import {tr,words,locales} from '../src/strings.mjs';
import {manifest,compare,issueStore} from '../src/manifest.mjs';

const has=(r,code,side)=>r.issues.some(i=>i.code===code&&(side==null||i.side===side));
const files=Object.fromEntries(Object.entries(examples()).map(([k,b])=>[k,file(k,b)]));
const current=files['CopperVale-1.3.mrpack'],previous=files['CopperVale-1.2.mrpack'];
const opts={previous,catalog:files['versions.json'],jars:[files['vale-compass-2.0.jar']]};
const modSet=(...jars)=>asPack(index(),Object.fromEntries(jars.map((j,i)=>['overrides/mods/a'+i+'.jar',j])));
const expectFailure=(promise,code)=>assert.rejects(promise,e=>e.code===code);
test('real ZIP input, shared example, baseline, catalog, hash-bound local JAR',async()=>{
  const r=await analyze(current,opts);
  assert.deepEqual(issueCounts(r),{error:1,warn:4,info:2});
  assert.deepEqual(r.changes.counts,{same:2,change:2,remove:1,add:4});
  assert.deepEqual(r.changes.projects,{common:2,added:1,removed:1});
  assert.equal(r.coverage.covered,5);
  assert(has(r,'rangeFail','client'));assert(!has(r,'rangeFail','server'));
  assert(has(r,'dupProject','both'));assert(has(r,'sideChange','server'));
  assert(has(r,'overlay','server'));assert(has(r,'visualServer','server'));
  assert(has(r,'depUnknown'));assert(has(r,'catalogMC'));
});
test('clean example has active Fabric checks, no findings',async()=>{
  const r=await analyze(files['QuietRidge.mrpack']);
  assert.deepEqual(r.issues,[]);assert.equal(r.coverage.client.fabric,2);assert.equal(r.coverage.server.fabric,2);
});
test('CRC32 matches known vector',()=>assert.equal(crc32(Buffer.from('123456789')),0xcbf43926));
for(const method of [0,8])for(const descriptor of [false,true])test('ZIP method '+method+' descriptor '+descriptor+' and Unicode',async()=>{
  const z=asPack(index(),{'overrides/配置/测试.json':'{}'},{method,descriptor,comment:'test ZIP'});
  const parsed=await openPack(z);
  assert.equal(parsed.overrides[0].path,'配置/测试.json');
  assert.equal((await parsed.archive.read('overrides/配置/测试.json')).length,2);
});
test('non-ZIP, wrong root and duplicate central directory names rejected',async()=>{
  await expectFailure(analyze(file('p.zip',Buffer.from('notzip'))),'zip');
  await expectFailure(analyze(file('f.zip',archive({'manifest.json':'{}'}))),'root');
  await expectFailure(analyze(file('p.zip',archive([['same','a'],['same','b']]))),'dupeZip');
});
test('encrypted or unsupported ZIP data rejected',async()=>{
  for(const mode of ['encrypt','method','split','large']){
    const buf=packBytes(index()),central=buf.readUInt32LE(buf.length-6);
    if(mode==='encrypt')buf.writeUInt16LE(1,central+8);
    if(mode==='method')buf.writeUInt16LE(9,central+10);
    if(mode==='split')buf.writeUInt16LE(1,buf.length-18);
    if(mode==='large')buf.writeUInt32LE(0xffffffff,buf.length-6);
    await expectFailure(analyze(file('x.zip',buf)),'ziptype');
  }
});
test('bad CRC, declared length too small and oversize index',async()=>{
  for(const [field,value,code] of [[16,42,'corrupt'],[24,2,'corrupt'],[24,LIMIT.index+1,'limit']]){
    const buf=packBytes(index()),central=buf.readUInt32LE(buf.length-6);
    buf.writeUInt32LE(value,central+field);await expectFailure(analyze(file('e.zip',buf)),code);
  }
});
test('traversal, absolute paths, bidi controls and trailing dots are not read',async()=>{
  for(const p of ['../foo','C:/test','/etc','a\\\\b','a/../b','a//b','a/./b','a/dir.','a/du\u202e']){
    assert.equal(safePath(p),false,p);
    await expectFailure(zipIndex(file('bad.zip',archive({[p]:'x'}))),'path');
  }
  assert(safePath('mods/a+b_1.2.jar'));
  assert(has(await analyze(asIndex(index([row('../x')]))),'badPath'));
});
test('read budget and cancellation',async()=>{
  const c=context();assert.throws(()=>c.guard(LIMIT.work+1),{code:'budget'});
  const ctrl=new AbortController();ctrl.abort();await expectFailure(analyze(current,{signal:ctrl.signal}),'abort');
});
test('validates the pack contract and reports the input slot',async()=>{
  for(const [f,code] of [[asIndex(index([],{game:'other'})),'format'],[asIndex(index([{}])),'entry'],[asIndex(index([],{formatVersion:2})),'format'],[asIndex({}),'schema'],[file('a.json','{'),'json'],[file('a.json',''),'empty'],[file('a.json',new Uint8Array([255,254])),'utf8']])await expectFailure(analyze(f),code);
  await assert.rejects(analyze(current,{previous:asIndex({})}),{slot:'previous',code:'schema'});
  await assert.rejects(analyze(current,{catalog:asCatalog({bad:'no'})}),{slot:'catalog',code:'catalog'});
  await expectFailure(analyze(current,{java:'bad'}),'java');
});
test('bad HTTPS, hash and size do not crash the rest of a report',async()=>{
  const r=await analyze(asIndex(index([{path:'mods/bad.jar',downloads:['http://x/bad file'],hashes:{},fileSize:-1,env:{client:'on'}}])));
  for(const k of ['url','badEnv','digest','badSize','noArchive','coverage'])assert(has(r,k),k);
});
test('manual location privacy and readable Unicode',async()=>{
  const x=row('mods/安全.jar');x.downloads=['https://example.org/assets?token=PRIVATE_VALUE'];
  const r=await analyze(asIndex(index([x],{name:'<tag> \u0060 injection\n# title'})));
  for(const kind of ['json','report','log']){
    const text=reportText(r,'zh',kind);assert(!text.includes('PRIVATE_VALUE'));assert(!text.includes('\n# title'));
  }
  assert(reportText(r,'zh','report').includes('安全.jar'));
});
test('different CDN mirrors and legacy version strings',async()=>{
  const files=[row('mods/a.jar','aBCd','1.0.0'),row('mods/b.jar','Abcd','1.1%2B1.19')];
  files.push({...row('mods/c.jar'),downloads:files.map(x=>x.downloads[0])});
  const r=await analyze(asIndex(index(files)));assert.equal(r.pack.projects,2);
  assert(!has(r,'dupProject'));assert(has(r,'multiUrl'));
});
test('environment-aware duplicates do not merge independent sides',async()=>{
  const a=row('mods/a.jar','dupe','v1',{server:'unsupported'});
  const b=row('mods/b.jar','dupe','v2',{client:'unsupported'});
  const r=await analyze(asIndex(index([a,b])));assert(!has(r,'dupProject'));
  b.env.client='required';assert(has(await analyze(asIndex(index([a,b]))),'dupProject','client'));
});
test('same path, filename case and identical content',async()=>{
  const a=row('mods/a.jar'),b=row('mods/A.jar','modB');b.hashes=a.hashes;
  const r=await analyze(asIndex(index([a,b,a])));
  for(const k of ['pathCase','pathDupe','sameJar'])assert(has(r,k),k);
});
test('no sides and malformed loader set',async()=>{
  const r=await analyze(asIndex(index([row('mods/x.jar','id1','vv',{server:'unsupported',client:'unsupported'})],{dependencies:{forge:'1',neoforge:'1'}})));
  assert(has(r,'mcMissing'));assert(has(r,'loaderMix'));assert(has(r,'noSide'));
});
test('absent environment is visible, not proof of dedicated-server support',async()=>{
  const x=row('shaderpacks/sky.zip');delete x.env;
  const r=await analyze(asIndex(index([x])));assert(has(r,'unknownEnv'));assert(!has(r,'visualServer'));
});
test('diff aligns unique IDs and hashes and distinguishes real additions',async()=>{
  const a=row('mods/a1.jar','idA','v1'),b=row('mods/a2.jar','idA','v2');
  const c=row('mods/c.jar','idC','v3');c.downloads=['https://example.org/other'];
  const old=asIndex(index([a,c])),now=asIndex(index([b,{...c,path:'mods/c2.jar'},row('info.txt')]));
  const r=await analyze(now,{previous:old});assert.equal(r.changes.counts.change,2);assert.equal(r.changes.counts.add,1);assert(has(r,'reuse'));
});
test('file order alone does not create a new version warning',async()=>{
  const a=row('mods/a.jar','A1'),b=row('mods/b.jar','B1');
  const r=await analyze(asIndex(index([a,b])),{previous:asIndex(index([b,a]))});
  assert.equal(r.changes.files.length,0);assert(!has(r,'reuse'));
});
test('mixed raw and packed formats compare only declared files',async()=>{
  const r=await analyze(files['QuietRidge.mrpack'],{previous:asIndex(index())});
  assert(has(r,'differentSources'));assert.equal(r.changes.files.length,0);
});
test('override layering replaces base JAR on the server only',async()=>{
  const p=asPack(index(),{'overrides/mods/base.jar':fjar('test_base','1.0'),'server-overrides/mods/base.jar':fjar('test_base','2.0'),
    'overrides/mods/test.jar':fjar('test_requires','1',{depends:{test_base:'>=2'}})});
  const r=await analyze(p);assert(has(r,'overlay','server'));assert(has(r,'rangeFail','client'));assert(!has(r,'modId'));
});
test('required vs recommended vs incompatible Fabric dependencies',async()=>{
  const p=modSet(fjar('test_main','1',{depends:{test_missing:'*'},breaks:{test_bar:'1.x'},conflicts:{test_bar:'*'},recommends:{test_suggest:'*'}}),fjar('test_bar','1.3'));
  const r=await analyze(p);
  for(const code of ['depMissing','break','conflict','recommend'])assert(has(r,code),code);
});
test('unknown JARs downgrade missing dependency to unverified',async()=>{
  const p=asPack(index([row('mods/unread.jar')]),{'overrides/mods/main.jar':fjar('test_main','1',{depends:{test_lib:'*'}})});
  const r=await analyze(p);assert(has(r,'depUnknown'));assert(!has(r,'depMissing'));
});
test('Fabric nested JAR provides an alias, no missing dependency',async()=>{
  const nested=fjar('actual_lib','2.3.3',{provides:['test_alias']});
  const p=modSet(fjar('test_main','1',{depends:{test_alias:'>=2'},jars:[{file:'lib.jar'}]},{'lib.jar':nested}));
  const r=await analyze(p);assert.equal(r.issues.length,0);assert.equal(r.files[0].fabric.length,2);
});
test('partial nested lib handled without reporting confirmed absence',async()=>{
  const p=modSet(fjar('test_main','1',{depends:{test_alias:'>=2'},jars:[{file:'missing.jar'}]}));
  const r=await analyze(p);assert(has(r,'partialJar'));assert(has(r,'depUnknown'));assert(!has(r,'depMissing'));
});
test('two top-level Fabric descriptors with same id',async()=>{
  const r=await analyze(modSet(fjar('sample_id'),fjar('sample_id','2')));assert(has(r,'modId','both'));
});
test('Java is optional, server-only mod, loader mismatch',async()=>{
  const p=modSet(fjar('sample_id','1.0',{environment:'server',depends:{java:'>=21',fabricloader:'>=0.18.0'}}));
  const r=await analyze(p);assert(has(r,'javaUnknown','server'));assert(has(r,'rangeFail','server'));assert(has(r,'jarSide','client'));
  const x=await analyze(p,{java:'17'});assert(x.issues.some(i=>i.code==='rangeFail'&&i.detail.includes('java')));
  const other=await analyze(modSet(archive({'META-INF/neoforge.mods.toml':'# sample'})));assert(has(other,'jarLoader'));
});
test('JAR hash matching accepts a rename and rejects same-name drift',async()=>{
  const bytes=fjar('local_test','1.2'),f=row('mods/test.jar','testP','testV',{},bytes);
  const r=await analyze(asIndex(index([f])),{jars:[file('renamed.jar',bytes)]});
  assert.equal(r.coverage.covered,1);
  const bad=await analyze(asIndex(index([f])),{jars:[file('test.jar',fjar('not_matching'))]});
  assert(has(bad,'hashMiss'));assert.equal(bad.coverage.covered,0);
});
test('optional provider and invalid nested descriptor',async()=>{
  const bytes=fjar('local_test'),a=row('mods/opt.jar','p1','v1',{client:'optional'},bytes);
  const r=await analyze(asPack(index([a]),{'overrides/mods/needs.jar':fjar('test_mod','1',{depends:{local_test:'*'}})}),{jars:[file('opt.jar',bytes)]});
  assert(has(r,'optionalDep','client'));
  assert(has(await analyze(modSet(archive({'fabric.mod.json':'{}'}))),'jarUnreadable'));
});
test('version records handle required, incompatible, embedded and optional',async()=>{
  const a=row('mods/f.jar','p1','v1'),b=row('mods/g.jar','p2','v2');
  const d=version(a,{loaders:['forge'],dependencies:[
    {dependency_type:'required',project_id:'p2',version_id:'v3'},
    {dependency_type:'required',project_id:'missing'},
    {dependency_type:'incompatible',project_id:'p2'},
    {dependency_type:'embedded',project_id:'embedded'},
    {dependency_type:'optional',project_id:'extra'}]});
  const r=await analyze(asPack(index([a,b])),{catalog:asCatalog(d)});
  for(const k of ['catalogLoader','catalogVersion','catalogMissing','catalogConflict'])assert(has(r,k),k);
  assert(!r.issues.some(i=>i.detail.includes('embedded')||i.detail.includes('extra')));
});
test('catalog exact hash match and cross-project mismatch',async()=>{
  const a=row('mods/f.jar','p1','v1'),catalog=asCatalog({[a.hashes.sha512]:version(a)});
  const b={...a,downloads:['https://example.com/f.jar']};
  assert.equal((await analyze(asIndex(index([b])),{catalog})).coverage.covered,1);
  const c={...a,hashes:row('new').hashes};
  const r=await analyze(asIndex(index([c])),{catalog});assert(has(r,'catalogMismatch'));assert.equal(r.coverage.covered,0);
});
test('unknown API keys and invalid version conditions stay conservative',async()=>{
  const pack=index([],{dependencies:{minecraft:'1.21.1',future:'1'}});
  assert.equal((await analyze(asIndex(pack))).pack.deps.future,'1');
  const r=await analyze(modSet(fjar('test_alpha','1',{depends:{minecraft:'>=snapshot'}})));
  assert(has(r,'range'));assert(!has(r,'rangeFail'));
});
for(const [actual,range,expected] of [
 ['1.20.1','>=1.20 <1.21',true],['1.21','1.20.x',false],['1.20.5','1.20.*',true],['1.20','1.20.0',true],
 ['1.20.2-pre.1','>=1.20.2',false],['1.20.2-rc.10','>1.20.2-rc.2',true],['0.9.1','^0.1.2',true],
 ['1.30.1','~1.29',false],['1.4.2+build.9','=1.4.2',true],['foo','foo',true],['foo','>=bar',null],
 ['2.1.5',['1.x','2.1.x'],true],['1.21.1','>=1.22 <=1.25',false],['1.0','>=1.0 || >=2.0',null],
 ['1.0.0','*',true],['1.0.1','>=1.0.1-',true],['0.15.3','~0.15.1',true]
])test('range '+actual+' against '+JSON.stringify(range),()=>assert.equal(satisfies(actual,range),expected));
test('all issue, error and page keys have complete translations',()=>{
  const page=readFileSync(new URL('../dist/PackLens.html',import.meta.url),'utf8');
  for(const m of page.matchAll(/data-(?:t|aria)="([^"]+)"/g))assert(words[m[1]],m[1]);
  for(const m of page.matchAll(/fail\('([a-zA-Z]+)'/g))assert(words['err_'+m[1]],m[1]);
  for(const m of page.matchAll(/emit\('(?:warn|error|info)','([a-zA-Z]+)'/g))assert(words['issue_'+m[1]],m[1]);
  for(const lang of locales)for(const key of Object.keys(words))assert(tr(lang,key).trim());
  assert(errorText({code:'nonexistent'},'zh').includes('读取'));
});
test('Markdown and JSON exports are independent of locale and fully serializable',async()=>{
  const r=await analyze(current,opts);
  for(const lang of locales){
    const report=reportText(r,lang,'report'),log=reportText(r,lang,'log');
    assert(!report.includes('issue_'));assert(report.includes('rangeFail'));assert(!log.includes('rangeFail'));
    assert(log.includes('garden.jar'));assert.deepEqual(JSON.parse(reportText(r,lang,'json')),r);
  }
});
test('5,000-file boundary with reordered index',()=>{
  const rows=Array.from({length:5000},(_,i)=>row('mods/mod-'+i+'.jar','p'+i,'v'+i));
  const a=manifest({index:index(rows)}),b=manifest({index:index(rows.slice().reverse())});
  assert.equal(compare(a,b).counts.same,5000);
  assert.throws(()=>manifest({index:index([...rows,rows[0]])}),{code:'limit'});
  const s=issueStore();s.emit('info','coverage');s.emit('info','coverage');assert.equal(s.issues.length,1);
});
test('CLI self-contained, exit codes and JSON stdout',()=>{
  function run(...args){return spawnSync(process.execPath,['cli.mjs',...args],{cwd:new URL('../',import.meta.url),encoding:'utf8'})}
  assert.equal(run('examples/QuietRidge.mrpack').status,0);
  assert.equal(run('--not-an-option').status,2);
  assert.equal(run('nonexistent.json').status,2);
  const args=['examples/CopperVale-1.3.mrpack','--previous','examples/CopperVale-1.2.mrpack','--jar','examples/vale-compass-2.0.jar','--catalog','examples/versions.json','--format','json'];
  const r=run(...args);assert.equal(r.status,1);assert.equal(JSON.parse(r.stdout).coverage.covered,5);
  assert.equal(run(...args,'--fail-on','never').status,0);
  assert.equal(run('examples/CopperVale-1.3.mrpack','--fail-on','warn').status,1);
});
test('a duplicated destination in identical packs remains a finding without a spurious release change',async()=>{
  const f=row('mods/test.jar');
  const pack=asIndex(index([f,f]));
  const r=await analyze(pack,{previous:pack});
  assert(has(r,'pathDupe'));assert(!has(r,'reuse'));assert.equal(r.changes.counts.same,2);
});
test('folder input matches local JARs and ignores non-JARs',()=>{
  const r=spawnSync(process.execPath,['cli.mjs','examples/CopperVale-1.3.mrpack','--mods-dir','examples','--format','json'],{cwd:new URL('../',import.meta.url),encoding:'utf8'});
  assert.equal(r.status,1);
  const obj=JSON.parse(r.stdout);
  assert.equal(obj.coverage.covered,3);assert(has(obj,'rangeFail'));assert(!has(obj,'jarUnused'));
});
test('raw manifest with two dependencies named like prototype properties stays plain data',async()=>{
  const p=index([],{dependencies:JSON.parse('{"minecraft":"1.21.1","__proto__":"test","constructor":"1"}')});
  const r=await analyze(asIndex(p),{previous:asIndex(index())});
  assert.equal(r.pack.deps.__proto__,'test');
  assert.equal({}.test,undefined);assert(r.changes.deps.some(d=>d.key==='constructor'));
});
