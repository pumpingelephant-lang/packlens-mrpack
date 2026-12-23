import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {archive,asIndex,asPack,file,fjar,index,row,serialize} from './fixtures.mjs';
import {analyze,hitsThreshold} from '../src/engine.mjs';
import {reportText} from '../src/report.mjs';
import {mavenMatch,readForgeToml} from '../src/forge.mjs';
const find=(r,code)=>r.issues.find(i=>i.code===code);
const zip=(items)=>file('test.mrpack',archive(items));
const old=()=>asIndex(index([row('resourcepacks/hud.zip')]));
const neo=(files=[],extras={})=>asPack(index(files,{dependencies:{minecraft:'1.21.1',neoforge:'21.1.72'}}),extras);
const mod=(name='demo',version='1.0')=>'[[mods]]\nmodId="'+name+'"\nversion="'+version+'"\n';
const dep=(id,kind='required',range='[1,2)',side='BOTH')=>'[[dependencies.demo]]\nmodId="'+id+'"\ntype="'+kind+'"\nversionRange="'+range+'"\nside="'+side+'"\n';
const jar=(content,more={})=>archive({'META-INF/neoforge.mods.toml':content,...more});
const modPack=(rules,extras={},files=[])=>neo(files,{'overrides/mods/main.jar':jar(mod()+rules),...extras});
test('single wrapper is diagnosed and embedded metadata still read',async()=>{
  const r=await analyze(zip({'outer/modrinth.index.json':serialize(index()),'outer/overrides/mods/ok.jar':fjar('good')}));
  assert.equal(find(r,'wrappedIndex').severity,'error');
  assert.equal(r.coverage.covered,1);assert.equal(r.files[0].path,'mods/ok.jar');
});
test('wrappers with siblings or competing indexes are not guessed',async()=>{
  const wrapped={'outer/modrinth.index.json':serialize(index())};
  for(const other of ['elsewhere.txt','another/modrinth.index.json','manifest.json'])
    await assert.rejects(analyze(zip({...wrapped,[other]:serialize(index())})),{code:'root'});
});
test('only unequivocal Modrinth-shaped manifest.json is diagnosed',async()=>{
  const r=await analyze(zip({'manifest.json':serialize(index())}));
  assert.equal(find(r,'wrongIndex').severity,'error');
  for(const p of [{manifestType:'minecraftModpack',files:[]},index([],{manifestType:'other'}),{files:[]}]){
    await assert.rejects(analyze(zip({'manifest.json':serialize(p)})),{code:'root'});
  }
});
test('a valid root is preferred to a stray alternate index',async()=>{
  const r=await analyze(asPack(index(),{'manifest.json':'ignored','foo/modrinth.index.json':'ignored'}));
  assert.equal(r.pack.layout,'standard');assert(!find(r,'wrongIndex'));
});
test('empty versions preserve independent findings, invalid types are rejected',async()=>{
  for(const versionId of ['   ',undefined]){
    const r=await analyze(asIndex(index([],{versionId})));
    assert.equal(find(r,'emptyVersion').severity,'error');assert(find(r,'emptyPack'));
  }
  await assert.rejects(analyze(asIndex(index([],{versionId:3}))),{code:'schema'});
  await assert.rejects(analyze(asIndex(index({}))),{code:'fileMap'});
});
test('unsubstituted template variables in both header and path',async()=>{
  const r=await analyze(asIndex(index([row('mods/{{build}}.jar')],{versionId:'$'+'{release}'})));
  assert.equal(r.issues.filter(i=>i.code==='placeholder').length,2);
});
test('logs and server lists have distinct grouped path-only findings',async()=>{
  const r=await analyze(asPack(index(),{'overrides/logs/one':'HIDDEN','overrides/logs/two':'HIDDEN',
    'client-overrides/servers.dat':'HIDDEN','overrides/config/logs/ok':'HIDDEN'}));
  assert.equal(find(r,'privateFiles').detail,'2');assert.equal(find(r,'serverList').severity,'info');
  assert(!JSON.stringify(r).includes('HIDDEN'));
});
test('unpacked visual folders collapse without losing files',async()=>{
  const entries=Object.fromEntries(Array.from({length:1406},(_,i)=>['overrides/resourcepacks/theme'+i%11+'/'+i,'abc']));
  const r=await analyze(asPack(index(),entries));
  assert.equal(r.files.length,1406);assert.equal(r.issues.filter(i=>i.code==='sharedVisual').length,11);
  assert(!r.issues.some(i=>i.severity!=='info'));
});
test('differentiate explicit server, server overrides, client overrides and optional',async()=>{
  const r=await analyze(asPack(index([row('shaderpacks/a.zip'),row('resourcepacks/b.zip','Dmod0002','Dver0002',{server:'optional'})]),
    {'server-overrides/resourcepacks/c.zip':'abc','client-overrides/shaderpacks/d.zip':'hello'}));
  assert.equal(find(r,'serverVisual').severity,'warn');assert.equal(find(r,'visualServer').path,'shaderpacks/a.zip');
  assert.equal(r.issues.filter(i=>/visual/i.test(i.code)).length,2);
});
test('a carried structural warning is the only suppressed type',async()=>{
  const r=await analyze(old(),{previous:old()});
  assert.equal(find(r,'visualServer').status,'carried');
  assert(hitsThreshold(r,'warn'));assert(!hitsThreshold(r,'warn',true));
  assert(!hitsThreshold(r,'never',false));assert.equal(r.review.counts.cleared,0);
});
test('a new or changed finding remains actionable, no longer seen is separate',async()=>{
  const r=await analyze(asIndex(index([row('shaderpacks/sun.zip')])),{previous:old()});
  assert.equal(find(r,'visualServer').status,'introduced');
  assert.equal(r.review.cleared[0].path,'resourcepacks/hud.zip');assert(hitsThreshold(r,'warn',true));
});
test('missing evidence cannot be suppressed by comparing different sources',async()=>{
  const r=await analyze(asPack(index([row('resourcepacks/hud.zip')])),{previous:old()});
  assert(!r.review.comparable);assert.equal(find(r,'visualServer').status,'current');
  assert.equal(r.review.counts.cleared,0);assert(hitsThreshold(r,'warn',true));
});
test('same file, only server side changes',async()=>{
  const r=await analyze(asIndex(index([row('mods/x.jar')])),{previous:asIndex(index([row('mods/x.jar','Dmod0001','Dver0001',{server:'unsupported'})]))});
  assert.equal(find(r,'sideChange').status,'introduced');assert.equal(find(r,'sideChange').side,'server');
  assert.equal(r.changes.projects.added+r.changes.projects.removed,0);
});
test('summary omits all input text and details in all languages',async()=>{
  const r=await analyze(asIndex(index([row('resourcepacks/TESTSECRET.zip')],{versionId:'TESTSECRET',name:'TESTSECRET'})),{previous:old()});
  for(const lang of ['en','zh','de']){
    const s=reportText(r,lang,'summary');
    assert.match(s,/PackLens/);assert(!/TESTSECRET|Copper Vale|hud.zip|Dmod0001|issue_/.test(s));
    assert.match(reportText(r,lang,'report'),/TESTSECRET/);
  }
});
test('numeric single intervals, inclusivity and exact ranges',()=>{
  for(const [version,range,ok] of [['1.20.1','[1.20,1.21)',true],['1.21','[1.20,1.21)',false],
    ['2','(2,)',false],['2.1','(,2.1]',true],['2.1.0','[2.1]',true],['0.8','[1,)',false]])
    assert.equal(mavenMatch(version,range),ok);
});
test('non-numeric, union, reversed and bare soft ranges stay uncertain',()=>{
  for(const [v,r] of [['2-beta','[1,3)'],['1','(,1],[3,)'],['1','[3,1)'],['1','1.1'],['','[1,2)']])
    assert.equal(mavenMatch(v,r),null);
});
test('Forge TOML accepts comments, quoted owners and mandatory booleans, ignores multiline prose',()=>{
  const raw=mod()+'description="""\n[[mods]]\nmodId="fake"\n"""\n[[dependencies."demo"]]\nmodId="base" # comment\nmandatory=true\n';
  const d=readForgeToml(raw,'forge');assert(!d.partial);assert.equal(d.mods.length,1);
  assert.deepEqual(d.mods[0].rules,[{id:'base',range:'*',kind:'required',side:'both'}]);
});
test('duplicate fields and incomplete TOML are partial',()=>{
  assert(readForgeToml(mod()+'modId="other"','forge').partial);
  assert(readForgeToml(mod()+'description="""','neoforge').partial);
  assert(readForgeToml(mod()+dep('base','unknown'),'neoforge').partial);
});
test('Forge descriptor uses implementation version and loader constraint',async()=>{
  const raw=mod('demo','$'+'{file.jarVersion}')+'[[dependencies.demo]]\nmodId="forge"\nmandatory=true\nversionRange="[48,)"';
  const r=await analyze(asPack(index([],{dependencies:{minecraft:'1.20.1',forge:'47.3.0'}}),{
    'overrides/mods/test.jar':archive({'META-INF/mods.toml':raw,'META-INF/MANIFEST.MF':'Implementation-Version: 1.1.5\r\n'})}));
  assert.equal(r.files[0].forge[0].version,'1.1.5');assert.equal(find(r,'forgeRange').severity,'error');
  assert.equal(r.coverage.client.forge,1);
});
test('NeoForge checks required dependencies only on declared side',async()=>{
  const r=await analyze(modPack(dep('absent','required','*','SERVER')+dep('optionalmod','optional')));
  assert.equal(find(r,'forgeMissing').side,'server');assert.equal(find(r,'forgeMissing').severity,'error');
  assert.equal(r.issues.filter(i=>i.code==='forgeMissing').length,1);
});
test('unknown external JAR prevents definite missing dependency',async()=>{
  const r=await analyze(modPack(dep('absent'),{},[row('mods/external.jar')]));
  assert(find(r,'depUnknown'));assert(!find(r,'forgeMissing'));assert.equal(r.coverage.covered,1);
});
test('JarJar metadata gives an explicit partial result',async()=>{
  const r=await analyze(neo([],{'overrides/mods/a.jar':jar(mod()+dep('nested'),{'META-INF/jarjar/metadata.json':'{}'})}));
  assert(find(r,'forgePartial'));assert(find(r,'depUnknown'));assert(!find(r,'forgeMissing'));
});
test('present incompatible version on both sides stays current-only',async()=>{
  const make=()=>modPack(dep('addon','incompatible'),{'overrides/mods/other.jar':jar(mod('addon'))});
  const r=await analyze(make(),{previous:make()});
  assert.equal(find(r,'forgeConflict').side,'both');assert.equal(find(r,'forgeConflict').status,'current');
  assert(hitsThreshold(r,'error',true));
});
test('two providers for a Forge-family ID are reported',async()=>{
  const r=await analyze(modPack('',{'overrides/mods/other.jar':jar(mod())}));
  assert.equal(find(r,'forgeDuplicate').severity,'error');
});
test('local SHA-512 match adds a NeoForge descriptor, same-name mismatches do not',async()=>{
  const bytes=jar(mod()),pack=neo([row('mods/neo.jar','Dmod0001','Dver0001',{},bytes)]);
  const bad=await analyze(pack,{jars:[file('neo.jar',jar(mod('other')))]});
  assert.equal(bad.coverage.covered,0);assert(find(bad,'hashMiss'));
  const good=await analyze(pack,{jars:[file('renamed.jar',bytes)]});
  assert.equal(good.coverage.covered,1);assert.equal(good.files[0].forge[0].id,'demo');
});
test('CLI summary and --only-new require a real baseline for suppression',()=>{
  const cli=(...args)=>spawnSync(process.execPath,['cli.mjs','examples/CopperVale-1.3.mrpack',...args],
    {cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8'});
  assert.equal(cli('--only-new').status,2);
  const r=cli('--previous','examples/CopperVale-1.3.mrpack','--format','summary','--only-new','--fail-on','warn');
  assert.equal(r.status,0,r.stdout+r.stderr);assert(!r.stdout.includes('Copper Vale'));
  assert.equal(cli('--fail-on','warn').status,1);
});
