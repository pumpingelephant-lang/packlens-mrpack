// Test archives contain JSON only. No Java code or Minecraft assets.
import {crc32,deflateRawSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {File} from 'node:buffer';

export const serialize=x=>JSON.stringify(x,null,2)+'\n';
export function archive(input,{method=8,comment='',descriptor=false}={}){
  const records=Array.isArray(input)?input:Object.entries(input),local=[],central=[];
  let offset=0;
  for(const [path,content] of records){
    const name=Buffer.from(path),raw=Buffer.from(content),body=method===8?deflateRawSync(raw):raw;
    const crc=crc32(raw),bits=descriptor?2056:2048;
    const localHeader=Buffer.alloc(30),entry=Buffer.alloc(46);
    localHeader.writeUInt32LE(0x04034b50);entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(20,4);
    for(const [header,o] of [[localHeader,4],[entry,6]]){
      header.writeUInt16LE(20,o);header.writeUInt16LE(bits,o+2);header.writeUInt16LE(method,o+4);header.writeUInt16LE(33,o+8);
      if(!descriptor||header===entry){
        header.writeUInt32LE(crc,o+10);header.writeUInt32LE(body.length,o+14);header.writeUInt32LE(raw.length,o+18);
      }
      header.writeUInt16LE(name.length,o+22);
    }
    entry.writeUInt32LE(offset,42);
    local.push(localHeader,name,body);central.push(entry,name);
    offset+=30+name.length+body.length;
    if(descriptor){
      const d=Buffer.alloc(16);[0x08074b50,crc,body.length,raw.length].forEach((v,i)=>d.writeUInt32LE(v,i*4));
      local.push(d);offset+=16;
    }
  }
  const dir=Buffer.concat(central),end=Buffer.alloc(22),note=Buffer.from(comment);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(records.length,8);end.writeUInt16LE(records.length,10);
  end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);end.writeUInt16LE(note.length,20);
  return Buffer.concat([...local,dir,end,note]);
}
export function fjar(id,version='1.0.0',opts={},nested={}){
  return archive({'fabric.mod.json':serialize({schemaVersion:1,id,version,...opts}),...nested});
}
export function row(path,id='Dmod0001',version='Dver0001',env={},bytes=Buffer.from(path)){
  const digest=alg=>createHash(alg).update(bytes).digest('hex');
  return {path,hashes:{sha1:digest('sha1'),sha512:digest('sha512')},
    env:{client:'required',server:'required',...env},fileSize:bytes.length,
    downloads:['https://cdn.modrinth.com/data/'+id+'/versions/'+version+'/'+encodeURIComponent(path.split('/').pop())]};
}
export const index=(files=[],options={})=>({formatVersion:1,game:'minecraft',name:'Copper Vale',versionId:'1.3.0',summary:'Synthetic metadata fixture. Do not install.',
  dependencies:{minecraft:'1.21.1','fabric-loader':'0.16.9'},files,...options});
export const packBytes=(p,extras={},opts={})=>archive({'modrinth.index.json':serialize(p),...extras},opts);
export const file=(name,data)=>new File([data],name);
export const asPack=(...args)=>file('example.mrpack',packBytes(...args));
export const asIndex=p=>file('modrinth.index.json',serialize(p));
export const asCatalog=p=>file('versions.json',serialize(p));
export const version=(r,options={})=>{
  const [,project_id,id]=/\/data\/([^/]+)\/versions\/([^/]+)/.exec(r.downloads[0]);
  return {id,project_id,game_versions:['1.21.1'],loaders:['fabric'],dependencies:[],files:[{hashes:r.hashes}],...options};
};
export function examples(){
  const nav=fjar('vale_compass','2.0.0',{environment:'client',depends:{minecraft:'1.21.x',fabricloader:'>=0.16.0',vale_base:'>=2.0.0'}});
  const hud=row('mods/vale-compass-2.0.jar','DemoHud1','DemoV202',{server:'unsupported'},nav);
  const a=row('mods/lanterns-1.7.jar','DemoLit1','DemoV017');
  const b=row('mods/lanterns-1.8.jar','DemoLit1','DemoV018');
  const visual=row('shaderpacks/dawn.zip','DemoSun1','DemoSky1');
  const first=index([row('mods/vale-compass-1.0.jar','DemoHud1','DemoV101'),a,row('mods/garden.jar','DemoVeg1','DemoVeg2')],{versionId:'1.2.0',dependencies:{minecraft:'1.20.1','fabric-loader':'0.15.9'}});
  const next=index([hud,a,b,visual]);
  const catalog=[version(b,{dependencies:[{dependency_type:'required',project_id:'DemoOil1',version_id:null}]}),version(a,{game_versions:['1.20.1']})];
  const base=fjar('vale_base','1.9.0',{depends:{minecraft:'>=1.20 <1.22'}});
  const cart=fjar('vale_cart','1.2.0',{depends:{vale_base:'^1.0.0'}});
  const previous=packBytes(first,{'overrides/mods/base.jar':base,'overrides/config/vale.json':'{"level":1}'});
  const current=packBytes(next,{'overrides/mods/base.jar':base,'overrides/mods/cart.jar':cart,
    'overrides/config/vale.json':'{"level":2}','server-overrides/config/vale.json':'{"level":3}'});
  const clean=packBytes(index([],{name:'Quiet Ridge',versionId:'1.0.0'}),{'overrides/mods/base.jar':base,'overrides/mods/cart.jar':cart});
  return {'CopperVale-1.2.mrpack':previous,'CopperVale-1.3.mrpack':current,'versions.json':Buffer.from(serialize(catalog)),
    'vale-compass-2.0.jar':nav,'QuietRidge.mrpack':clean};
}
