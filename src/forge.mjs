// Conservative metadata reader for common Forge / NeoForge descriptor fields.
// Only recognized scalar fields and array-of-tables headers affect the result.
import {bytesText,clean,fail} from './io.mjs';

const numTuple=v=>typeof v==='string'&&v.length<=96&&/^\d+(\.\d+)*$/.test(v)&&
  v.split('.').every(s=>Number.isSafeInteger(Number(s)))?v.split('.').map(Number):null;
function tupleCompare(x,y){
  for(let i=0;i<Math.max(x.length,y.length);i++){
    const diff=(x[i]||0)-(y[i]||0);
    if(diff)return Math.sign(diff);
  }
  return 0;
}
export function mavenMatch(actual,range){
  if(range===undefined||range===''||range==='*')return true;
  const a=numTuple(actual);
  if(!a||typeof range!=='string'||range.length>260)return null;
  const exact=range.trim().match(/^\[([\d.]+)\]$/);
  if(exact){const b=numTuple(exact[1]);return b?tupleCompare(a,b)===0:null}
  const hit=range.trim().match(/^([[(])\s*([\d.]*)\s*,\s*([\d.]*)\s*([\])])$/);
  if(!hit)return null;
  const [,left,low,high,right]=hit,lo=numTuple(low),hi=numTuple(high);
  if(low&&!lo||high&&!hi||!low&&!high||lo&&hi&&tupleCompare(lo,hi)>0)return null;
  const l=lo?tupleCompare(a,lo):1,h=hi?tupleCompare(a,hi):-1;
  return (l>0||left==='['&&l===0)&&(h<0||right===']'&&h===0);
}
function scalar(s){
  const match=s.match(/^("(?:[^"\\]|\\.)*"|'[^']*'|true|false)\s*(?:#.*)?$/);
  if(!match)return undefined;
  const t=match[1];
  if(t[0]==="'")return t.slice(1,-1);
  try{return JSON.parse(t)}catch{return undefined}
}
const forgeID=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{1,63}$/.test(v);
export function readForgeToml(raw,flavor,jarVersion=''){
  let table=null,quote='',partial=false;
  const mods=[],deps=[];
  for(const source of raw.split(/\r?\n/)){
    const line=source.trim();
    if(quote){if(line.includes(quote))quote='';continue}
    if(!line||line.startsWith('#'))continue;
    const multi=line.match(/^[a-zA-Z0-9_.-]+\s*=\s*("""|''')/);
    if(multi){
      if(!line.slice(multi[0].length).includes(multi[1]))quote=multi[1];
      if(/^(?:version|modId|side|type|mandatory|versionRange)\s*=/.test(line))partial=true;
      continue;
    }
    if(line.startsWith('[')){
      table=null;
      const head=line.match(/^\[\[\s*(mods|dependencies\s*\.\s*(?:"([a-z][a-z0-9_]*)"|'([a-z][a-z0-9_]*)'|([a-z][a-z0-9_]*)))\s*\]\]\s*(?:#.*)?$/);
      if(!head){if(/^\[\[\s*["']?(?:dependencies|mods)/.test(line))partial=true;continue}
      if(mods.length+deps.length>600)fail('limit');
      if(head[1]==='mods'){table={};mods.push(table)}
      else{table={owner:head[2]||head[3]||head[4]};deps.push(table)}
      continue;
    }
    if(!table)continue;
    const pair=line.match(/^(modId|version|versionRange|mandatory|type|side)\s*=\s*(.*)$/);
    if(!pair){if(/^["'](?:modId|version|versionRange|mandatory|type|side)/.test(line))partial=true;continue}
    const value=scalar(pair[2]);
    if(Object.hasOwn(table,pair[1])||value===undefined||typeof value==='string'&&value.length>256){partial=true;table.invalid=true;continue}
    table[pair[1]]=value;
  }
  if(quote||!mods.length||mods.length>96)return {mods:[],partial:true,flavor};
  const entries=new Map();
  for(const d of mods){
    if(d.invalid||!forgeID(d.modId)||entries.has(d.modId)){partial=true;continue}
    const value=d.version==='${file.jarVersion}'?jarVersion:d.version;
    const version=typeof value==='string'&&!value.includes('${')?clean(value):'';
    entries.set(d.modId,{id:d.modId,version,rules:[]});
  }
  for(const d of deps){
    const owner=entries.get(d.owner);
    let type=d.type;
    if(type===undefined)type=typeof d.mandatory==='boolean'?(d.mandatory?'required':'optional'):
      flavor==='neoforge'?'required':null;
    const side=d.side===undefined?'BOTH':d.side;
    if(!owner||d.invalid||!forgeID(d.modId)||!['BOTH','CLIENT','SERVER'].includes(side)||
      !['required','optional','incompatible','discouraged'].includes(type)||
      d.versionRange!==undefined&&typeof d.versionRange!=='string'){partial=true;continue}
    owner.rules.push({id:d.modId,range:d.versionRange||'*',kind:type,side:side.toLowerCase()});
  }
  return {mods:[...entries.values()],partial,flavor};
}
export async function readForgeJar(z,flavors){
  const result={};
  for(const flavor of ['forge','neoforge']){
    if(!flavors.includes(flavor))continue;
    const path=flavor==='forge'?'META-INF/mods.toml':'META-INF/neoforge.mods.toml';
    let jarVersion='';
    try{
      const raw=bytesText(await z.read(path));
      if(raw.includes('${file.jarVersion}')&&z.entries.has('META-INF/MANIFEST.MF')){
        const mf=bytesText(await z.read('META-INF/MANIFEST.MF',128<<10)).split(/\r?\n\r?\n/)[0];
        jarVersion=mf.match(/^Implementation-Version:\s*([^\r\n]{1,100})/im)?.[1]?.trim()||'';
      }
      result[flavor]=readForgeToml(raw,flavor,jarVersion);
      if(z.entries.has('META-INF/jarjar/metadata.json'))result[flavor].partial=true;
    }catch(e){
      if(['abort','budget'].includes(e.code))throw e;
      result[flavor]={flavor,mods:[],partial:true};
    }
  }
  return result;
}
export function forgeDescriptor(pack,jar){
  if(!['forge','neoforge'].includes(pack.loader)||!jar)return null;
  return jar.forge?.[pack.loader]||(pack.loader==='neoforge'&&/^1\.20\.[1-4]$/.test(pack.deps.minecraft)?jar.forge?.forge:null);
}
export function checkForge(pack,rows,metadata,side,emit){
  if(!['forge','neoforge'].includes(pack.loader))return 0;
  const providers=new Map(),active=[];
  let incomplete=pack.source==='json',checked=0,cost=0;
  function provide(id,version,row){
    if(!providers.has(id))providers.set(id,[]);
    const group=providers.get(id);if(group.length>100)fail('budget');
    group.push({version,row,optional:row?.env[side]==='optional'});
  }
  provide('minecraft',pack.deps.minecraft,null);
  provide(pack.loader,pack.deps[pack.loader],null);
  for(const row of rows){
    const desc=forgeDescriptor(pack,metadata.get(row));
    if(!desc){incomplete=true;continue}
    if(desc.partial){emit('warn','forgePartial',row.path,desc.flavor,side);incomplete=true}
    if(!desc.mods.length){incomplete=true;continue}
    checked++;
    for(const m of desc.mods){
      const prior=providers.get(m.id)?.[0];
      if(prior?.row)emit(prior.optional||row.env[side]==='optional'?'warn':'error','forgeDuplicate',row.path,m.id+' · '+prior.row.path,side);
      provide(m.id,m.version,row);
      active.push({m,row,partial:desc.partial});
    }
  }
  for(const {m,row,partial} of active){
    for(const rule of m.rules){
      if(rule.side!=='both'&&rule.side!==side)continue;
      const group=providers.get(rule.id)||[];
      if((cost+=1+group.length)>120000)fail('budget');
      const label=m.id+' → '+rule.id+' '+rule.range;
      const level=row.env[side]==='optional'||partial?'warn':'error';
      if(!group.length){
        if(rule.kind==='required'){
          const unknown=incomplete||rule.id==='forge'&&pack.loader==='neoforge';
          emit(unknown?'warn':level,unknown?'depUnknown':'forgeMissing',row.path,label,side);
        }
        continue;
      }
      const hits=group.map(g=>mavenMatch(g.version,rule.range));
      const detail=label+' · '+group.slice(0,6).map(g=>g.version||'?').join(' / ');
      const match=hits.includes(true),certain=hits.some((ok,i)=>ok&&!group[i].optional);
      if(!match&&hits.includes(null)){emit('info','range',row.path,detail,side);continue}
      if(rule.kind==='required'||rule.kind==='optional'){
        if(!match)emit(rule.kind==='optional'?'warn':level,'forgeRange',row.path,detail,side);
        else if(!certain&&rule.kind==='required'&&row.env[side]!=='optional')emit('warn','optionalDep',row.path,detail,side);
      }else if(match)emit(rule.kind==='incompatible'&&certain?level:'warn','forgeConflict',row.path,detail,side);
    }
  }
  return checked;
}
