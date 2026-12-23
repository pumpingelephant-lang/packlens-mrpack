import {context,LIMIT,clean,fail,isMap,jsonBlob,openPack,sha512} from './io.mjs';
import {SIDES,issueStore,manifest,compare,summarize,effective,cmp} from './manifest.mjs';
import {checkForge,forgeDescriptor} from './forge.mjs';
import {jarInfo,checkFabric} from './fabric.mjs';

export const VERSION='0.2.0';
const idToken=s=>typeof s==='string'&&/^[A-Za-z0-9]{1,64}$/.test(s);
const listOfStrings=x=>Array.isArray(x)&&x.length<=512&&x.every(s=>typeof s==='string'&&s.length<=128);
function indexCatalog(value){
  let records;
  if(Array.isArray(value))records=value;
  else if(isMap(value))records=value.id?[value]:Object.values(value);
  if(!records||records.length>LIMIT.files)fail('catalog');
  const byId=new Map(),byHash=new Map();
  for(const d of records){
    if(!isMap(d)||!idToken(d.id)||!idToken(d.project_id)||!Array.isArray(d.dependencies)||d.dependencies.length>500||
      !listOfStrings(d.loaders)||!listOfStrings(d.game_versions)||byId.has(d.id))fail('catalog');
    for(const r of d.dependencies){
      if(!isMap(r)||!['required','optional','incompatible','embedded'].includes(r.dependency_type)||
        r.project_id!=null&&!idToken(r.project_id)||r.version_id!=null&&!idToken(r.version_id)||
        r.file_name!=null&&(typeof r.file_name!=='string'||r.file_name.length>1024))fail('catalog');
    }
    const hashes=[];
    if(Array.isArray(d.files))for(const f of d.files){
      const h=f?.hashes?.sha512;
      if(typeof h==='string'&&/^[\da-f]{128}$/i.test(h))hashes.push(h.toLowerCase());
    }
    const entry={...d,hashes:new Set(hashes)};
    byId.set(d.id,entry);
    for(const hash of hashes)byHash.set(hash,byHash.has(hash)&&byHash.get(hash)!==entry?null:entry);
  }
  return {byId,byHash};
}
function catalogMap(pack,catalog,emit){
  const map=new Map();
  if(!catalog)return map;
  const {byId,byHash}=indexCatalog(catalog);
  for(const row of pack.rows){
    if(row.layer!=='index')continue;
    const match=byId.get(row.version)||byHash.get(row.hash);
    if(!match)continue;
    if(row.project&&row.project!==match.project_id||row.hash&&match.hashes.size&&!match.hashes.has(row.hash)){
      emit('warn','catalogMismatch',row.path,match.id);continue;
    }
    map.set(row,match);
    row.catalogId=match.id;
    const mc=pack.deps.minecraft;
    if(row.jar&&mc&&match.game_versions.length&&!match.game_versions.includes(mc))emit('warn','catalogMC',row.path,mc+' ↔ '+match.game_versions.slice(0,8).join(', '));
    const loader=pack.loader.replace('-loader','');
    if(row.jar&&loader&&match.loaders.length&&!match.loaders.includes(loader))emit('warn','catalogLoader',row.path,loader+' ↔ '+match.loaders.join(', '));
  }
  if(!map.size)emit('info','catalogUnused');
  return map;
}
function checkCatalog(rows,docs,side,emit){
  const projects=new Map(),versions=new Map(),names=new Map();
  const bucket=(map,k,row)=>{if(!k)return;if(!map.has(k))map.set(k,[]);map.get(k).push(row)};
  let unknown=false;
  for(const r of rows){
    const doc=docs.get(r);
    bucket(projects,doc?.project_id||r.project,r);
    bucket(versions,doc?.id||r.version,r);
    bucket(names,r.path.split('/').pop(),r);
    if(r.jar&&!r.project&&!doc)unknown=true;
  }
  let work=0;
  for(const row of rows){
    const d=docs.get(row);
    if(!d)continue;
    for(const r of d.dependencies){
      if(!['required','incompatible'].includes(r.dependency_type))continue;
      const pid=r.project_id,vid=r.version_id;
      const named=r.file_name?.split('/').pop();
      const primary=pid?projects.get(pid)||[]:[];
      const options=vid?versions.get(vid)||[]:pid?primary:names.get(named)||[];
      if((work+=1+options.length)>200000)fail('budget');
      const found=vid&&pid?options.filter(f=>(docs.get(f)?.project_id||f.project)===pid):options;
      const detail=d.project_id+' → '+([pid,vid].filter(Boolean).join('/')||named||'?');
      const level=row.env[side]==='optional'?'warn':'error';
      if(r.dependency_type==='incompatible'){
        if(found.length)emit(found.some(f=>f.env[side]!=='optional')?level:'warn','catalogConflict',row.path,detail,side);
      }else if(!found.length){
        if(vid&&primary.length)emit('warn','catalogVersion',row.path,detail,side);
        else emit('warn',unknown||!pid&&!vid?'depUnknown':'catalogMissing',row.path,detail,side);
      }else if(row.env[side]!=='optional'&&found.every(f=>f.env[side]==='optional'))emit('warn','optionalDep',row.path,detail,side);
    }
  }
}
async function collectJars(pack,archive,local,ctx,emit,prefix){
  const data=new Map(),wanted=new Map(),cache=new Map();
  const inspect=async(row,bytes)=>{
    try{
      const jar=await jarInfo(bytes,ctx);
      if(jar.partial)emit('warn','partialJar',row.path);
      if(!jar.flavors.length)emit('info','noDescriptor',row.path);
      return jar;
    }catch(e){
      if(['abort','budget'].includes(e.code))throw e;
      emit('warn','jarUnreadable',row.path,e.code||'');return null;
    }
  };
  for(const r of pack.rows){
    if(!r.valid||!r.jar)continue;
    if(r.layer==='index'){
      if(r.hash){if(!wanted.has(r.hash))wanted.set(r.hash,[]);wanted.get(r.hash).push(r)}
    }else if(archive){
      await ctx.tick(r.path);
      try{
        const jar=await inspect(r,await archive.read(prefix+r.layer+'/'+r.path,LIMIT.jar));
        if(jar)data.set(r,jar);
      }catch(e){
        if(['abort','budget'].includes(e.code))throw e;
        emit('warn','jarUnreadable',r.path,e.code||'');
      }
    }
  }
  if(local.length>LIMIT.files)fail('limit');
  const filenames=new Set(pack.rows.filter(r=>r.jar&&r.layer==='index').map(r=>r.path.split('/').pop()));
  for(const jar of local){
    const name=clean(jar.name).split(/[\\/]/).pop();
    await ctx.tick(name);
    if(jar.size>LIMIT.jar){emit('warn','jarLarge',name);continue}
    ctx.guard(jar.size);
    const bytes=new Uint8Array(await jar.arrayBuffer()),hash=await sha512(bytes),targets=wanted.get(hash);
    if(!targets){emit(filenames.has(name)?'warn':'info',filenames.has(name)?'hashMiss':'jarUnused',name);continue}
    if(cache.has(hash))continue;
    const parsed=await inspect(targets[0],bytes);cache.set(hash,parsed);
    if(parsed)for(const r of targets){
      if(r.size!==null&&r.size!==jar.size)emit('warn','sizeMismatch',r.path);
      data.set(r,parsed);
    }
  }
  for(const [r,meta] of data){
    r.flavors=meta.flavors;
    const desc=forgeDescriptor(pack,meta);
    if(desc?.mods.length)r.forge=desc.mods.map(m=>({id:m.id,version:m.version,flavor:desc.flavor}));
    if(meta.mods.length)r.fabric=meta.mods.map(m=>({id:m.id,version:m.version,env:m.env,nested:m.nested}));
  }
  return data;
}
// Only compare rules derived from the same type of archive/index. Current-only
// JAR evidence is not a valid baseline for an old release.
const structural=new Set(['url','multiUrl','mcMissing','loaderMix','badPath','pathDupe','pathCase','badSize',
  'digest','badEnv','noSide','unknownEnv','loaderMissing','emptyPack','overlay','sameJar','visualServer',
  'serverVisual','sharedVisual','dupProject','privateFiles','serverList','wrongIndex','wrappedIndex','emptyVersion','placeholder']);
function mergeSides(issues){
  const paired=new Map(),combined=[];
  for(const item of issues){
    if(item.side){
      const k=JSON.stringify([item.severity,item.code,item.path,item.detail]);
      if(paired.has(k)){paired.get(k).side='both';continue}
      paired.set(k,item);
    }
    combined.push(item);
  }
  return combined;
}
function reviewChanges(current,prior,comparable){
  const key=i=>JSON.stringify([i.code,i.severity,i.path,i.side,i.detail]);
  const old=new Map();
  const counts={introduced:0,carried:0,current:0,cleared:0};
  if(comparable)for(const i of mergeSides(prior))if(structural.has(i.code))old.set(key(i),i);
  for(const i of current){
    i.status='current';
    if(comparable&&structural.has(i.code))i.status=old.delete(key(i))?'carried':'introduced';
    else if(['reuse','sideChange','rename'].includes(i.code))i.status='introduced';
    counts[i.status]++;
  }
  counts.cleared=old.size;
  return {comparable,counts,cleared:[...old.values()]};
}
export function hitsThreshold(report,level='error',onlyNew=false){
  if(level==='never')return false;
  return report.issues.some(i=>(!onlyNew||i.status!=='carried')&&
    (i.severity==='error'||level==='warn'&&i.severity==='warn'));
}
export async function analyze(current,options={}){
  const {previous=null,catalog=null,jars=[],java='',signal,progress}=options;
  if(java&&!/^\d{1,3}(\.\d+){0,3}$/.test(String(java)))fail('java');
  const ctx=context(signal,progress),{emit,issues}=issueStore();
  await ctx.tick(current?.name);
  const opened=await openPack(current,ctx),pack=manifest(opened,emit);
  let prior=null,changes=null;
  const oldStore=issueStore();
  if(previous){
    try{
      await ctx.tick(previous.name);
      prior=manifest(await openPack(previous,ctx),oldStore.emit);
      changes=compare(prior,pack,emit);
    }catch(e){e.slot='previous';throw e}
  }
  let docs;
  try{docs=catalogMap(pack,catalog?await jsonBlob(catalog,16<<20):null,emit)}
  catch(e){e.slot='catalog';throw e}
  const data=await collectJars(pack,opened.archive,Array.from(jars),ctx,emit,opened.prefix||'');
  const coverage={};
  for(const side of SIDES){
    ctx.guard();
    const rows=effective(pack,side),mods=rows.filter(r=>r.jar);
    checkCatalog(rows,docs,side,emit);
    const fabric=checkFabric(pack,mods,data,side,java?String(java):'',emit);
    const forge=checkForge(pack,mods,data,side,emit);
    const covered=mods.filter(r=>docs.has(r)||r.forge?.length||pack.loader==='fabric-loader'&&data.get(r)?.mods.length).length;
    coverage[side]={total:mods.length,covered,fabric,forge,catalog:mods.filter(r=>docs.has(r)).length};
  }
  const mods=pack.rows.filter(r=>r.jar);
  coverage.total=mods.length;
  coverage.covered=mods.filter(r=>docs.has(r)||r.forge?.length||pack.loader==='fabric-loader'&&data.get(r)?.mods.length).length;
  coverage.matchedJars=data.size;
  if(coverage.covered<coverage.total)emit('info','coverage','',coverage.covered+' / '+coverage.total);
  ctx.guard();
  const rank={error:0,warn:1,info:2};
  issues.sort((a,b)=>rank[a.severity]-rank[b.severity]||cmp(a.code,b.code)||cmp(a.path,b.path)||cmp(a.side,b.side));
  const combined=mergeSides(issues);
  const review=prior?reviewChanges(combined,oldStore.issues,changes.comparable&&
    !combined.some(f=>f.code==='truncated')&&!oldStore.issues.some(f=>f.code==='truncated')):null;
  return {tool:'PackLens',version:VERSION,pack:summarize(pack),previous:prior?summarize(prior):null,
    java:java?String(java):'',coverage,issues:combined,changes,review,files:pack.rows};
}
