// Narrow, bounded, read-only ZIP reader for PackLens. No extraction to disk.
export const LIMIT = {archive: 2**31, index: 8<<20, entries: 20000, directory: 12<<20,
  files: 5000, jar: 64<<20, meta: 1<<20, zips: 4000, work: 512<<20, nested: 4};
export const isMap = x => x !== null && typeof x === 'object' && !Array.isArray(x);
export const clean = x => String(x ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '�');
export const fail = (code, detail='') => { throw Object.assign(new Error(code), {code, detail:clean(detail).slice(0,300)}); };
const decoder = new TextDecoder('utf-8',{fatal:true});
export const bytesText = data => {try{return decoder.decode(data)}catch{fail('utf8')}};
export function safePath(s) {
  return typeof s==='string' && s.length>0 && s.length<=1024 && !/[:\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s)
    && s.split('/').every(p=>p!=='' && p!=='.' && p!=='..' && !/[ .]$/.test(p));
}
export function context(signal, progress=()=>{}) {
  const c={signal,progress, archiveCount:0,work:0, checks:0,
    guard(n=0){if(signal?.aborted) fail('abort'); c.work+=n; if(c.work>LIMIT.work)fail('budget')},
    async tick(label=''){c.guard(); if(label)c.progress(clean(label)); if(++c.checks%12===0)await new Promise(r=>setTimeout(r,0));c.guard()}};
  return c;
}
export function parseJSON(bytes) {
  const raw=bytesText(bytes);
  try{return JSON.parse(raw)}catch{fail('json')}
}
export async function jsonBlob(blob,limit=LIMIT.index) {
  if(!blob || blob.size>limit)fail('limit');
  return parseJSON(new Uint8Array(await blob.arrayBuffer()));
}
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);
  return n>>>0;
});
export function crc32(bytes) {
  let n=0xffffffff;
  for(const b of bytes)n=(n>>>8)^crcTable[(n^b)&255];
  return (n^0xffffffff)>>>0;
}
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
async function part(blob,start,size){
  if(start<0||size<0||start+size>blob.size) fail('zip');
  const b=new Uint8Array(await blob.slice(start,start+size).arrayBuffer());
  if(b.length!==size)fail('zip');
  return b;
}
async function inflate(blob,size,ctx){
  let stream;
  try{stream=new DecompressionStream('deflate-raw')}catch{fail('deflate')}
  const reader=blob.stream().pipeThrough(stream).getReader(), out=new Uint8Array(size);
  let n=0,done=false;
  try{
    for(;;){
      const chunk=await reader.read();
      if(chunk.done){done=true;break}
      ctx.guard();
      if(n+chunk.value.length>size)fail('corrupt');
      out.set(chunk.value,n);n+=chunk.value.length;
    }
    if(n!==size)fail('corrupt');
    return out;
  }catch(e){if(typeof e.code==='string')throw e;fail('corrupt')}
  finally{if(!done)try{await reader.cancel()}catch{}}
}
export async function zipIndex(blob,ctx=context()){
  ctx.guard();
  if(++ctx.archiveCount>LIMIT.zips)fail('budget');
  if(blob.size>LIMIT.archive)fail('limit');
  const len=Math.min(blob.size,65557),tail=await part(blob,blob.size-len,len),end=view(tail);
  let i=len-22;
  for(;i>=0;i--)if(end.getUint32(i,true)===0x06054b50&&i+22+end.getUint16(i+20,true)===len)break;
  if(i<0)fail('zip');
  const count=end.getUint16(i+10,true),size=end.getUint32(i+12,true),offset=end.getUint32(i+16,true);
  if(end.getUint32(i+4,true)!==0||end.getUint16(i+8,true)!==count||count===65535||offset===0xffffffff||size===0xffffffff)fail('ziptype');
  if(count>LIMIT.entries||size>LIMIT.directory)fail('limit');
  if(offset+size>blob.size-len+i)fail('zip');
  ctx.guard(size);
  const data=await part(blob,offset,size),dir=view(data),entries=new Map();
  let p=0;
  for(let j=0;j<count;j++){
    if(p+46>size||dir.getUint32(p,true)!==0x02014b50)fail('zip');
    const u16=n=>dir.getUint16(p+n,true),u32=n=>dir.getUint32(p+n,true);
    const nl=u16(28),next=p+46+nl+u16(30)+u16(32);
    if(nl>1025||next>size||!nl)fail('zip');
    const raw=data.subarray(p+46,p+46+nl),name=bytesText(raw);
    const v={name,flags:u16(8),method:u16(10),crc:u32(16),compressed:u32(20),size:u32(24),at:u32(42)};
    if(u16(34)||[v.at,v.compressed,v.size].includes(0xffffffff))fail('ziptype');
    if(!safePath(name.endsWith('/')?name.slice(0,-1):name))fail('path',name);
    if(!name.endsWith('/')){
      if(entries.has(name))fail('dupeZip',name);
      entries.set(name,v);
    }
    p=next;
  }
  if(p!==size)fail('zip');
  async function read(name,max=LIMIT.meta){
    const v=entries.get(name);
    if(!v)fail('missing',name);
    if(v.size>max||v.compressed>max+65536)fail('limit',name);
    if(v.flags&1||![0,8].includes(v.method))fail('ziptype',name);
    ctx.guard(v.size);
    const h=view(await part(blob,v.at,30));
    if(h.getUint32(0,true)!==0x04034b50||h.getUint16(8,true)!==v.method||h.getUint16(6,true)!==v.flags)fail('zip');
    const nl=h.getUint16(26,true),start=v.at+30+nl+h.getUint16(28,true);
    if(nl>1025||start+v.compressed>offset||bytesText(await part(blob,v.at+30,nl))!==name)fail('zip');
    const body=blob.slice(start,start+v.compressed);
    const bytes=v.method===8?await inflate(body,v.size,ctx):new Uint8Array(await body.arrayBuffer());
    if(bytes.length!==v.size||crc32(bytes)!==v.crc)fail('corrupt',name);
    return bytes;
  }
  return {entries,read};
}
export async function openPack(blob,ctx=context()){
  if(!blob||!blob.size)fail('empty');
  if(blob.size>LIMIT.archive)fail('limit');
  if(/\.json$/i.test(blob.name||''))return {index:await jsonBlob(blob),overrides:[],archive:null};
  const archive=await zipIndex(blob,ctx);
  const root='modrinth.index.json', names=[...archive.entries.keys()];
  let entry=root, prefix='', layout='standard';
  // Diagnostic fallbacks never authorize an install or change the source archive.
  if(!archive.entries.has(root)){
    const candidates=names.filter(n=>/^[^/]+\/modrinth\.index\.json$/.test(n));
    if(archive.entries.has('manifest.json')&&!candidates.length){
      entry='manifest.json';layout='wrongIndex';
    }else if(candidates.length===1&&!archive.entries.has('manifest.json')){
      entry=candidates[0];prefix=entry.slice(0,-root.length);
      if(!names.every(n=>n.startsWith(prefix)))fail('root');
      layout='wrappedIndex';
    }else fail('root');
  }
  let index;
  try{index=parseJSON(await archive.read(entry,LIMIT.index))}
  catch(e){if(entry==='manifest.json'&&e.code==='json')fail('root');throw e}
  if(layout==='wrongIndex'&&(!isMap(index)||index.game!=='minecraft'||index.formatVersion!==1||
     !Array.isArray(index.files)||!isMap(index.dependencies)||'manifestType' in index))fail('root');
  const overrides=[];
  for(const v of archive.entries.values()){
    const m=/^(overrides|client-overrides|server-overrides)\/(.+)$/.exec(v.name.slice(prefix.length));
    if(m)overrides.push({name:v.name,layer:m[1],path:m[2],size:v.size,crc:v.crc});
  }
  if(overrides.length>LIMIT.files)fail('limit');
  return {index,overrides,archive,prefix,layout};
}
export async function sha512(bytes){
  if(!globalThis.crypto?.subtle)fail('crypto');
  const result=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-512',bytes));
  return Array.from(result,n=>n.toString(16).padStart(2,'0')).join('');
}
