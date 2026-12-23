// Offline replay. Supply separately acquired, unmodified source files, renamed by sample key.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [directory,source]=process.argv.slice(2);
if(!directory)throw Error('Usage: node validation/replay.mjs DIRECTORY [OTHER_SOURCE_ROOT]');
const {analyze,VERSION}=await import(source?pathToFileURL(join(source,'src/engine.mjs')):new URL('../src/engine.mjs',import.meta.url));
const samples=JSON.parse(readFileSync(new URL('sources.json',import.meta.url)));
const files=new Map(),results={},pairs=[];
for(const {key,path,sha256} of samples){
  const name=key+(path.endsWith('.json')?'.json':'.mrpack');
  const bytes=readFileSync(join(directory,name));
  if(createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('Invalid input '+key);
  const f=new File([bytes],name);files.set(key,f);
  try{
    const r=await analyze(f),codes={},levels={error:0,warn:0,info:0};
    for(const i of r.issues){codes[i.code]=(codes[i.code]||0)+1;levels[i.severity]++}
    const p=r.pack;
    results[key]={ok:true,index:p.files,overrides:p.overrides,mc:p.deps.minecraft||'—',loader:p.loader,
      coverage:[r.coverage.covered,r.coverage.total],levels,codes};
  }catch(err){if(!err.code)throw err;results[key]={ok:false,error:err.code}}
}
for(const [a,b] of [['A004','A003'],['A006','A007'],['A007','A008'],['A008','A009'],['A010','A011'],
  ['A014','A013'],['A015','A016'],['A022','A020'],['A020','A021'],['B006','B007'],['B007','B008'],['C007','C008']]){
  try{
    const r=await analyze(files.get(b),{previous:files.get(a)});
    pairs.push({a,b,ok:true,files:r.changes.counts,projects:r.changes.projects,rules:r.review?.counts});
  }catch(e){if(!e.code)throw e;pairs.push({a,b,ok:false,error:e.code})}
}
process.stdout.write(JSON.stringify({version:VERSION,results,pairs},null,2)+'\n');
