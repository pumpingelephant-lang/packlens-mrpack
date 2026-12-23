// Optional Node-only importer. This file is never bundled with the offline app.
import {openPack} from './io.mjs';
import {manifest} from './manifest.mjs';
import {VERSION} from './engine.mjs';

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function versionIDs(blob){
  const p=manifest(await openPack(blob));
  return [...new Set(p.rows.filter(r=>r.valid&&r.project&&/^[a-zA-Z0-9]{8}$/.test(r.version)).map(r=>r.version))];
}
export async function importVersions(ids,request=globalThis.fetch,wait=sleep){
  if(ids.length>5000||ids.some(x=>typeof x!=='string'||!/^[a-zA-Z0-9]{8}$/.test(x)))throw Error('Invalid version IDs');
  const result=[],seen=new Set();
  for(let offset=0;offset<ids.length;offset+=40){
    if(offset)await wait(500);
    const batch=ids.slice(offset,offset+40);
    const url=new URL('https://api.modrinth.com/v2/versions');
    url.searchParams.set('ids',JSON.stringify(batch));
    const response=await request(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(20000),
      headers:{'User-Agent':'PackLens-LocalCatalog/'+VERSION,'Accept':'application/json'}});
    if(!response.ok)throw Error('Modrinth HTTP '+response.status+'. Try again later.');
    const reader=response.body.getReader(),chunks=[];let total=0;
    for(;;){
      const part=await reader.read();if(part.done)break;
      total+=part.value.byteLength;
      if(total>16*1024*1024){await reader.cancel();throw Error('Oversized response')}
      chunks.push(part.value);
    }
    const list=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!Array.isArray(list))throw Error('Invalid API response');
    for(const d of list){
      if(!batch.includes(d?.id)||seen.has(d.id))continue;
      seen.add(d.id);
      if(!Array.isArray(d.files)||!Array.isArray(d.dependencies)||!Array.isArray(d.game_versions)||!Array.isArray(d.loaders))
        throw Error('Incomplete API response');
      result.push({id:d.id,project_id:d.project_id,loaders:d.loaders,game_versions:d.game_versions,
        dependencies:d.dependencies.map(({dependency_type,project_id,version_id,file_name})=>({dependency_type,project_id,version_id,file_name})),
        files:d.files.map(f=>({hashes:{sha512:f.hashes?.sha512}}))});
    }
    if(response.headers.get('x-ratelimit-remaining')==='0'&&offset+40<ids.length)
      throw Error('Rate limit reached. Try again after the reset.');
  }
  if(Buffer.byteLength(JSON.stringify(result))>16*1024*1024)throw Error('Version records exceed the 16 MiB limit');
  return result;
}
