// Controlled re-indexing experiment. No changed packs or extracted JARs are written.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openPack,LIMIT} from '../src/io.mjs';
import {analyze} from '../src/engine.mjs';
import {index,asIndex,row,file} from '../tests/fixtures.mjs';
const directory=process.argv[2];
if(!directory)throw Error('Usage: node validation/supplement.mjs DIRECTORY');
const samples=JSON.parse(readFileSync(new URL('sources.json',import.meta.url)));
const ids=new Set(),results=[],totals={entries:0,matched:0,before:0,after:0,changedBytes:0};
for(const {key,sha256,path} of samples.filter(s=>s.path.endsWith('.mrpack'))){
  const bytes=readFileSync(join(directory,key+'.mrpack'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256);
  const original=file(key+'.mrpack',bytes);
  const p=await openPack(original);
  const rows=[],jars=[],modified=[];
  for(const f of p.overrides){
    if(!/^mods\/[^/]+\.jar$/i.test(f.path))continue;
    const data=await p.archive.read((p.prefix||'')+f.layer+'/'+f.path,LIMIT.jar);
    const i=String(rows.length+1).padStart(7,'0');
    const entry=row('mods/sample'+i+'.jar','P'+i,'V'+i,{},data);
    ids.add(entry.hashes.sha512);
    jars.push(file('renamed'+i+'.jar',data));
    const changed=data.slice();changed[0]^=1;
    modified.push(file('sample'+i+'.jar',changed));rows.push(entry);
  }
  if(!jars.length)continue;
  const projected=asIndex(index(rows,{dependencies:p.index.dependencies}));
  const before=await analyze(projected),after=await analyze(projected,{jars});
  const control=await analyze(projected,{jars:modified});
  const r={entries:rows.length,matched:after.coverage.matchedJars,before:before.coverage.covered,
    after:after.coverage.covered,changedBytes:control.coverage.matchedJars};
  assert.equal(r.before,0);assert.equal(r.changedBytes,0);assert.equal(r.matched,r.entries);
  assert.equal(r.after,(await analyze(original)).coverage.covered);
  for(const k of Object.keys(totals))totals[k]+=r[k];
  results.push({key,...r});
}
console.log(JSON.stringify({archives:results.length,uniqueContents:ids.size,totals,results},null,2));
