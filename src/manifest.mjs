import {LIMIT,clean,fail,isMap,safePath} from './io.mjs';
export const SIDES=['client','server'];
export const LOADERS=['fabric-loader','quilt-loader','forge','neoforge'];
export const envLevels=['required','optional','unsupported'];
export const cmp=(a,b)=>a<b?-1:a>b?1:0;
const textOK=(x,n=256)=>typeof x==='string' && !!x.trim() && x.length<=n;
const normPath=p=>p.normalize('NFC').toLowerCase();
const layerSide={overrides:'*','client-overrides':'client','server-overrides':'server'};
const isJar=p=>/^mods\/[^/]+\.jar$/i.test(p);
export function summarize(p){
  return {name:p.name,version:p.version,deps:p.deps,loader:p.loader,files:p.files,overrides:p.overrides,projects:p.projects,source:p.source,layout:p.layout};
}
export function issueStore(){
  const issues=[],seen=new Set();
  function emit(severity,code,path='',detail='',side=''){
    const item={severity,code,path:clean(path).slice(0,1050),detail:clean(detail).slice(0,900),side};
    const key=JSON.stringify(item);
    if(seen.has(key))return;
    if(issues.length>=12000){
      if(issues.length===12000)issues.push({severity:'warn',code:'truncated',path:'',detail:'',side:''});
      return;
    }
    seen.add(key);issues.push(item);
  }
  return {issues,emit};
}
function identity(f,path,emit){
  const urls=Array.isArray(f.downloads)?f.downloads:[],refs=new Map(),projects=new Set();
  let bad=!urls.length;
  if(urls.length>128)fail('limit');
  for(const s of urls){
    if(!textOK(s,4096)||!/^https:\/\//i.test(s)||/[\s\\]/.test(s)){bad=true;continue}
    try{
      const url=new URL(s);
      if(!url.host||url.username||url.password||url.protocol!=='https:'){bad=true;continue}
      const m=url.host==='cdn.modrinth.com'&&/^\/data\/([A-Za-z0-9]+)\/versions\/([A-Za-z0-9.+_%~-]{1,200})\/[^/]+$/.exec(url.pathname);
      if(m){projects.add(m[1]);refs.set(m[1]+'/'+m[2],m[2])}
    }catch{bad=true}
  }
  if(bad)emit('error','url',path);
  if(refs.size>1)emit('warn','multiUrl',path,[...refs.keys()].join(', '));
  return {project:projects.size===1?[...projects][0]:'',version:refs.size===1?[...refs.values()][0]:''};
}
export function manifest(opened,emit=()=>{}){
  const {index:p,overrides=[],archive}=opened;
  if(isMap(p)&&isMap(p.files))fail('fileMap');
  if(!isMap(p)||!Array.isArray(p.files)||!isMap(p.dependencies)||p.versionId!==undefined&&typeof p.versionId!=='string'||p.versionId?.length>256||!textOK(p.name,512))fail('schema');
  if(p.formatVersion!==1||p.game!=='minecraft')fail('format');
  if(p.files.length>LIMIT.files||Object.keys(p.dependencies).length>100)fail('limit');
  const layout=opened.layout||(archive?'standard':'json');
  if(layout==='wrappedIndex'||layout==='wrongIndex')emit('error',layout);
  if(!p.versionId?.trim())emit('error','emptyVersion');
  const pairs=Object.entries(p.dependencies).sort(([a],[b])=>cmp(a,b));
  if(!pairs.every(([k,v])=>/^[A-Za-z0-9._-]{1,80}$/.test(k)&&textOK(v)))fail('schema');
  const deps=Object.fromEntries(pairs.map(([k,v])=>[k,clean(v)])),loaders=LOADERS.filter(k=>Object.hasOwn(deps,k));
  const loader=loaders.length===1?loaders[0]:'';
  const placeholder=/\$\{[^{}]{1,90}\}|\{\{[^{}]{1,90}\}\}/;
  if([p.name,p.versionId,...Object.values(deps)].some(v=>placeholder.test(v)))emit('error','placeholder');
  if(!deps.minecraft)emit('error','mcMissing');
  if(loaders.length>1)emit('error','loaderMix','',loaders.join(' + '));
  const rows=[],projects=new Set(),paths=new Map();
  let needsLoader=false,missingSide=0;
  for(const [n,f] of p.files.entries()){
    if(!isMap(f)||!textOK(f.path,1024))fail('entry',String(n+1));
    const path=clean(f.path),key=normPath(path),jar=isJar(path);
    const valid=safePath(f.path);
    if(placeholder.test(path))emit('error','placeholder',path);
    if(!valid)emit('error','badPath',path);
    if(jar)needsLoader=true;
    if(paths.has(key))emit(paths.get(key)===path?'error':'warn',paths.get(key)===path?'pathDupe':'pathCase',path,paths.get(key));
    else paths.set(key,path);
    const {project,version}=identity(f,path,emit);
    if(project)projects.add(project);
    const size=Number.isSafeInteger(f.fileSize)&&f.fileSize>=0?f.fileSize:null;
    if(size===null)emit('error','badSize',path);
    const hash=typeof f.hashes?.sha512==='string'&&/^[a-f0-9]{128}$/i.test(f.hashes.sha512)?f.hashes.sha512.toLowerCase():'';
    const sha1=typeof f.hashes?.sha1==='string'&&/^[a-f0-9]{40}$/i.test(f.hashes.sha1)?f.hashes.sha1.toLowerCase():'';
    if(!hash||!sha1)emit('error','digest',path,[!hash?'SHA-512':'',!sha1?'SHA-1':''].filter(Boolean).join(', '));
    const env={};
    if(f.env===undefined)missingSide++;
    for(const side of SIDES){
      const level=f.env?.[side];
      if(f.env!==undefined&&!envLevels.includes(level))emit('error','badEnv',path,side);
      env[side]=envLevels.includes(level)?level:'unknown';
    }
    if(SIDES.every(k=>env[k]==='unsupported'))emit('error','noSide',path);
    rows.push({path,layer:'index',jar,valid,hash,sha1,size,project,version,env});
  }
  if(missingSide)emit('info','unknownEnv','',String(missingSide));
  if(!archive)emit('info','noArchive');
  for(const v of overrides){
    const side=layerSide[v.layer],env={client:side==='server'?'unsupported':'required',server:side==='client'?'unsupported':'required'};
    const jar=isJar(v.path);
    if(jar)needsLoader=true;
    rows.push({path:v.path,layer:v.layer,valid:true,jar,hash:'crc32-'+v.crc.toString(16).padStart(8,'0'),sha1:'',size:v.size,project:'',version:'',env});
  }
  if(needsLoader&&!loaders.length)emit('warn','loaderMissing');
  if(!rows.length)emit('warn','emptyPack');
  // Path-only triage. Never open logs, worlds, screenshots or server lists.
  const personal=new Map();
  for(const r of rows){
    if(!r.valid)continue;
    const first=r.path.toLowerCase().split('/')[0];
    const code=['logs','crash-reports','screenshots','saves','backups','replay_recordings','usercache.json'].includes(first)?
      'privateFiles':['servers.dat','servers.dat_old'].includes(first)?'serverList':null;
    if(!code)continue;
    const k=r.layer+'/'+first;
    if(!personal.has(k))personal.set(k,{code,n:0});
    personal.get(k).n++;
  }
  for(const [k,v] of personal)emit(v.code==='serverList'?'info':'warn',v.code,k,String(v.n));
  const out={name:clean(p.name),version:clean(p.versionId),layout,deps,loader,files:p.files.length,overrides:overrides.length,
    projects:projects.size,source:archive?'mrpack':'json',rows};
  for(const side of SIDES)inspectSide(out,side,emit);
  return out;
}
export function effective(pack,side,emit=()=>{}){
  const map=new Map();
  for(const layer of ['index','overrides',side+'-overrides']){
    for(const row of pack.rows){
      if(row.layer!==layer||!row.valid||row.env[side]==='unsupported')continue;
      const prior=map.get(row.path);
      if(prior&&row.layer!==prior.layer)emit('info','overlay',row.path,prior.layer+' → '+row.layer,side);
      map.set(row.path,row);
    }
  }
  return [...map.values()];
}
function inspectSide(pack,side,emit){
  const ids=new Map(),content=new Map(),names=new Map(),visual=new Map();
  for(const r of effective(pack,side,emit)){
    const k=normPath(r.path);
    if(names.has(k)&&names.get(k)!==r.path)emit('warn','pathCase',r.path,names.get(k),side);
    names.set(k,r.path);
    if(r.jar&&r.hash&&r.layer==='index'){
      if(content.has(r.hash))emit('warn','sameJar',r.path,content.get(r.hash),side);
      else content.set(r.hash,r.path);
    }
    if(r.project){
      if(!ids.has(r.project))ids.set(r.project,[]);
      ids.get(r.project).push(r);
    }
    if(side==='server'&&r.env.server==='required'&&/^(shaderpacks|resourcepacks)\//i.test(r.path)){
      const group=r.path.split('/').slice(0,2).join('/'),key=r.layer+'/'+group;
      if(!visual.has(key))visual.set(key,{layer:r.layer,group,n:0});
      visual.get(key).n++;
    }
  }
  for(const {layer,group,n} of visual.values()){
    const path=layer==='index'?group:layer+'/'+group;
    const detail=n>1?'× '+n:'';
    if(layer==='overrides')emit('info','sharedVisual',path,detail,side);
    else if(layer==='server-overrides')emit('warn','serverVisual',path,detail,side);
    else emit('warn','visualServer',path,detail,side);
  }
  for(const [id,rs] of ids)if(rs.length>1)emit('warn','dupProject',rs[0].path,id+' · '+rs.slice(1,8).map(r=>r.path).join(' + '),side);
}
const compact=r=>({path:r.path,project:r.project,version:r.version,layer:r.layer,size:r.size,env:r.env,hash:r.hash,sha1:r.sha1});
export function compare(before,after,emit=()=>{}){
  const deps=[],files=[],counts={add:0,remove:0,change:0,same:0};
  const a=new Set(before.rows.map(r=>r.project).filter(Boolean)),b=new Set(after.rows.map(r=>r.project).filter(Boolean));
  const common=[...a].filter(x=>b.has(x)).length;
  const comparable=before.source===after.source;
  if(!comparable)emit('info','differentSources');
  for(const key of new Set([...Object.keys(before.deps),...Object.keys(after.deps)])){
    const old=Object.hasOwn(before.deps,key)?before.deps[key]:'',next=Object.hasOwn(after.deps,key)?after.deps[key]:'';
    if(old!==next)deps.push({key,before:old,after:next});
  }
  const include=r=>comparable||r.layer==='index';
  const left=new Set(before.rows.filter(include)),right=new Set(after.rows.filter(include));
  function record(x,y){
    const fields=[];
    if(x.path!==y.path)fields.push('path');
    if(x.version!==y.version||x.project!==y.project)fields.push('version');
    if(x.hash!==y.hash||x.sha1!==y.sha1||x.size!==y.size)fields.push('content');
    for(const k of SIDES)if(x.env[k]!==y.env[k]){
      fields.push(k);
      emit('info','sideChange',y.path,x.env[k]+' → '+y.env[k],k);
    }
    left.delete(x);right.delete(y);
    if(fields.length){counts.change++;files.push({type:'change',fields,before:compact(x),after:compact(y)})}
    else counts.same++;
  }
  // Resolve stable paths first. Never arbitrarily pair two many-to-many project groups.
  function match(by){
    function unique(set){
      const m=new Map();
      for(const r of set){const k=by(r);if(k)m.set(k,m.has(k)?null:r)}
      return m;
    }
    const old=unique(left),next=unique(right);
    for(const [k,x] of old){
      const y=next.get(k);
      if(x&&y&&(!x.project||!y.project||x.project===y.project))record(x,y);
    }
  }
  // Pair exact duplicates deterministically before looking for renames.
  const identityKey=r=>JSON.stringify(compact(r)),buckets=new Map();
  for(const r of left){
    const k=identityKey(r);
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push(r);
  }
  for(const r of right){
    const x=buckets.get(identityKey(r))?.pop();
    if(x)record(x,r);
  }
  match(r=>r.layer+'/'+r.path);
  match(r=>r.layer==='index'&&r.hash);
  match(r=>r.project);
  for(const r of left){counts.remove++;files.push({type:'remove',before:compact(r),after:null,fields:[]})}
  for(const r of right){counts.add++;files.push({type:'add',before:null,after:compact(r),fields:[]})}
  files.sort((x,y)=>cmp((x.after||x.before).path,(y.after||y.before).path));
  if(before.name!==after.name)emit('info','rename','',before.name+' → '+after.name);
  if(before.version.trim()&&before.version===after.version&&(files.length||deps.length))emit('warn','reuse','',after.version);
  return {deps,files,counts,comparable,projects:{common,added:b.size-common,removed:a.size-common}};
}
