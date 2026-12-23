// Fast, offline consistency checks on recorded aggregates. No external samples needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {VERSION} from '../src/engine.mjs';
const raw=name=>readFileSync(new URL(name,import.meta.url));
const read=name=>JSON.parse(raw(name+'.json'));
const samples=read('sources'),old=read('v0.1.0'),now=read('v0.2.0'),audit=read('audit');
const build=read('build'),supp=read('supplement'),peer=read('comparison');
assert.equal(now.version,VERSION);assert.equal(build.version,VERSION);assert.equal(read('../package').version,VERSION);
assert.equal(createHash('sha256').update(raw('../dist/PackLens.html')).digest('hex'),build.htmlSha256);
assert.equal(samples.length,70);
assert.equal(new Set(samples.map(s=>s.sha256)).size,70);
assert.equal(new Set(samples.map(s=>s.repo)).size,53);
for(const s of samples){
  assert.match(s.ref,/^[a-f0-9]{40}$/);assert.match(s.sha,/^[a-f0-9]{40}$/);assert.match(s.sha256,/^[a-f0-9]{64}$/);
}
const cohort=(r,pattern)=>samples.filter(s=>pattern.test(s.key)).map(s=>r.results[s.key]);
const count=rows=>rows.filter(r=>r.ok).length;
const main=cohort(now,/^[ABC]/);
assert.equal(main.length,55);assert.equal(count(main),55);
assert.equal(count(cohort(old,/^[ABC]/)),52);
assert.equal(count(cohort(now,/^[AB]/)),37);
assert.equal(count(cohort(now,/^C/)),18);assert.equal(count(cohort(now,/^D/)),14);
assert.equal(now.results.D005.error,'fileMap');
assert.equal(main.filter(r=>r.levels.error>0).length,5);
assert.equal(main.reduce((a,b)=>a+b.coverage[0],0),21);
assert.equal(main.reduce((a,b)=>a+b.coverage[1],0),2403);
assert.equal(old.results.B013.codes.visualServer,1406);
assert.equal(now.results.B013.codes.sharedVisual,11);
assert.deepEqual(audit.counts,{TP:47,FP:0,FN:0,TN:503});
assert.deepEqual(supp.totals,{entries:22,matched:22,before:0,after:21,changedBytes:0});
assert.equal(count(old.pairs),11);assert.equal(count(now.pairs),12);
assert.equal(peer.pairs.length,12);
for(const [i,r] of peer.pairs.entries()){
  const p=now.pairs[i];
  assert.deepEqual([r.a,r.b,r.added,r.removed],[p.a,p.b,p.projects.added,p.projects.removed]);
}
console.log('PackLens '+VERSION+' · HTML digest, recorded aggregates and comparison counts verified.');
