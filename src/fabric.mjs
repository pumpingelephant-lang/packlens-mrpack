import {clean,fail,isMap,parseJSON,safePath,LIMIT,zipIndex} from './io.mjs';
import {readForgeJar,forgeDescriptor} from './forge.mjs';
import {cmp} from './manifest.mjs';

// A three-valued matcher. Unknown ranges must not be reported as hard failures.
function parts(version){
  const m=/^(\d+(?:\.\d+)*)(?:-([a-zA-Z0-9.-]*))?(?:\+[^ ]+)?$/.exec(version);
  if(!m)return null;
  const a=m[1].split('.').map(Number);
  if(a.some(n=>!Number.isSafeInteger(n)))return null;
  return [a,m[2]===undefined?null:m[2].split('.')];
}
function order(a,b){
  for(let i=0;i<Math.max(a[0].length,b[0].length);i++){
    const c=cmp(a[0][i]||0,b[0][i]||0);if(c)return c;
  }
  const x=a[1],y=b[1];
  if(x===null||y===null)return cmp(x===null,y===null);
  for(let i=0;i<Math.min(x.length,y.length);i++){
    const u=x[i],v=y[i];
    if(u===v)continue;
    if(!u||!v)return cmp(!!u,!!v);
    const an=/^\d+$/.test(u),bn=/^\d+$/.test(v);
    if(an!==bn)return an?-1:1;
    const r=an?cmp(BigInt(u),BigInt(v)):cmp(u,v);
    if(r)return r;
  }
  return cmp(x.length,y.length);
}
function tokenMatch(ver,t){
  if(t==='*')return true;
  const hit=/^(>=|<=|>|<|=|~|\^)?([^<>=~^|,! ]+)$/.exec(t);
  if(!hit)return null;
  const [,op,v]=hit,a=parts(ver),wild=/^(\d+(?:\.\d+)*)\.[xX*]$/.exec(v);
  if(wild){
    if(!a||(op&&op!=='='))return null;
    return wild[1].split('.').every((n,i)=>(a[0][i]||0)===Number(n));
  }
  if(/[*]|\.[xX](?:\.|$)/.test(v))return null;
  const b=parts(v);
  if(!a||!b)return !op||op==='='?ver===v:null;
  const c=order(a,b);
  if(!op||op==='=')return c===0;
  if(op==='>')return c>0;
  if(op==='<')return c<0;
  if(op==='>=')return c>=0;
  if(op==='<=')return c<=0;
  if(op==='^'||op==='~')return c>=0&&a[0][0]===b[0][0]&&(op==='^'||(a[0][1]||0)===(b[0][1]||0));
  return null;
}
export function either(values){
  return values.includes(true)?true:values.includes(null)?null:false;
}
export function satisfies(ver,range){
  if(typeof ver!=='string'||!ver||ver.length>256)return null;
  if(Array.isArray(range)){
    if(!range.length||range.length>64||!range.every(s=>typeof s==='string'))return null;
    return either(range.map(r=>satisfies(ver,r)));
  }
  if(typeof range!=='string'||!range.trim()||range.length>512||/[|,!()]/.test(range))return null;
  const matches=range.trim().split(/\s+/).map(t=>tokenMatch(ver,t));
  return matches.includes(null)?null:!matches.includes(false);
}
const idOK=x=>typeof x==='string'&&/^[a-z][a-z0-9_-]{1,63}$/.test(x);
function descriptor(data){
  if(!isMap(data)||data.schemaVersion!==1||!idOK(data.id)||typeof data.version!=='string'||!data.version||data.version.length>256)fail('jarMeta');
  const env=data.environment===undefined?'*':data.environment;
  if(!['*','client','server'].includes(env))fail('jarMeta');
  if(data.provides!==undefined&&(!Array.isArray(data.provides)||data.provides.length>256||!data.provides.every(idOK)))fail('jarMeta');
  const rules=[];
  for(const k of ['depends','breaks','conflicts','recommends']){
    if(data[k]===undefined)continue;
    if(!isMap(data[k]))fail('jarMeta');
    for(const [id,range] of Object.entries(data[k])){
      if(!idOK(id)||rules.length>=512||!(typeof range==='string'&&range.length<=512||Array.isArray(range)&&range.length<=64&&range.every(v=>typeof v==='string'&&v.length<=512)))fail('jarMeta');
      rules.push({kind:k,id,range});
    }
  }
  return {id:data.id,version:clean(data.version),env,provides:[...new Set(data.provides||[])],rules};
}
export async function jarInfo(bytes,ctx,depth=0){
  if(depth>LIMIT.nested||bytes.length>LIMIT.jar)fail('limit');
  const z=await zipIndex(new Blob([bytes]),ctx);
  const flavors=[['fabric.mod.json','fabric'],['META-INF/mods.toml','forge'],['META-INF/neoforge.mods.toml','neoforge'],['quilt.mod.json','quilt']].filter(([f])=>z.entries.has(f)).map(x=>x[1]);
  const forge=await readForgeJar(z,flavors);
  if(!flavors.includes('fabric'))return {flavors,mods:[],partial:false,forge};
  const data=parseJSON(await z.read('fabric.mod.json'));
  const main=descriptor(data),mods=[{...main,nested:depth!==0}];
  let partial=false;
  if(data.jars!==undefined){
    if(!Array.isArray(data.jars)||data.jars.length>200)fail('jarMeta');
    for(const ref of data.jars){
      if(!safePath(ref?.file)||!ref.file.endsWith('.jar')||!z.entries.has(ref.file)){partial=true;continue}
      try{
        const part=await jarInfo(await z.read(ref.file,LIMIT.jar),ctx,depth+1);
        if(!part.mods.length||part.partial)partial=true;
        if(mods.length+part.mods.length>1024)fail('budget');
        mods.push(...part.mods);
      }catch(err){if(['abort','budget'].includes(err.code))throw err;partial=true}
    }
  }
  return {flavors,mods,partial,forge};
}
const flavors={'fabric-loader':'fabric','quilt-loader':'quilt','forge':'forge','neoforge':'neoforge'};
export function checkFabric(pack,rows,metadata,side,java,emit){
  const versions=new Map(),sources=new Map(),active=[];
  const add=(id,version,optional=false)=>{
    if(!versions.has(id))versions.set(id,[]);
    const list=versions.get(id);if(list.length<200)list.push({version,optional});
  };
  add('minecraft',pack.deps.minecraft);
  if(pack.loader==='fabric-loader')add('fabricloader',pack.deps[pack.loader]);
  if(java)add('java',java);
  let incomplete=pack.source==='json',checked=0,hasJava=false;
  for(const row of rows){
    const jar=metadata.get(row);
    if(!jar){incomplete=true;continue}
    if(pack.loader&&jar.flavors.length&&!jar.flavors.includes(flavors[pack.loader])&&!forgeDescriptor(pack,jar)&&!(pack.loader==='quilt-loader'&&jar.flavors.includes('fabric'))){
      emit('warn','jarLoader',row.path,jar.flavors.join(' / ')+' ↔ '+pack.loader,side);
    }
    if(!jar.mods.length||pack.loader!=='fabric-loader'){incomplete=true;continue}
    checked++;
    if(jar.partial)incomplete=true;
    for(const m of jar.mods){
      if(m.env!=='*'&&m.env!==side){
        if(!m.nested&&row.env[side]==='required')emit('warn','jarSide',row.path,m.id+' · '+m.env,side);
        continue;
      }
      const optional=row.env[side]==='optional';
      if(!m.nested){
        const prior=sources.get(m.id);
        if(prior)emit(prior.env[side]==='optional'||optional?'warn':'error','modId',row.path,m.id+' · '+prior.path,side);
        else sources.set(m.id,row);
      }
      for(const id of [m.id,...m.provides])add(id,m.version,optional);
      active.push({m,row,optional});
    }
  }
  let checks=0;
  for(const {m,row,optional} of active){
    for(const {kind,id,range} of m.rules){
      if(++checks>80000)fail('budget');
      if(id==='java'&&!java){hasJava=true;continue}
      const found=versions.get(id)||[],negative=kind==='breaks'||kind==='conflicts';
      const rule=m.id+' → '+id+' '+(Array.isArray(range)?range.join(' | '):range);
      const level=optional||m.nested?'warn':'error';
      if(!found.length){
        if(negative)continue;
        if(kind==='recommends'){emit('info','recommend',row.path,rule,side);continue}
        emit(incomplete?'warn':level,incomplete?'depUnknown':'depMissing',row.path,rule,side);continue;
      }
      const matches=found.map(({version})=>satisfies(version,range));
      const hit=either(matches);
      const detail=rule+' · '+found.slice(0,8).map(f=>f.version||'?').join(' / ');
      if(hit===null){emit('info','range',row.path,detail,side);continue}
      const certain=matches.some((match,i)=>match&&!found[i].optional);
      if(negative&&hit)emit(kind==='breaks'&&certain&&found.length===1?level:'warn',kind==='breaks'?'break':'conflict',row.path,detail,side);
      if(!negative&&!hit)emit(kind==='recommends'?'info':level,kind==='recommends'?'recommend':'rangeFail',row.path,detail,side);
      if(!negative&&hit&&!certain&&!optional&&kind==='depends')emit('warn','optionalDep',row.path,detail,side);
    }
  }
  if(hasJava)emit('info','javaUnknown','','',side);
  return checked;
}
