#!/usr/bin/env node
// Builds a small optional catalog. No network requests without --online.
import {parseArgs} from 'node:util';
import {openAsBlob} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {versionIDs,importVersions} from './src/catalog-helper.mjs';
const usage='node versions.mjs CURRENT [--online --out versions.json]\nDefault: local preview only. --online sends version IDs to api.modrinth.com. No archive, JAR or credentials are sent.';
try{
  const {positionals,values}=parseArgs({allowPositionals:true,options:{online:{type:'boolean'},out:{type:'string'},help:{type:'boolean'}}});
  if(values.help)console.log(usage);
  else if(positionals.length!==1||!!values.online!==!!values.out||values.out&&!values.out.endsWith('.json')){
    console.error(usage);process.exitCode=2;
  }else{
    const f=await openAsBlob(positionals[0]);
    Object.defineProperty(f,'name',{value:basename(positionals[0])});
    const ids=await versionIDs(f);
    if(!values.online){
      console.log(usage+'\nFound '+ids.length+' unique eight-character version IDs. No requests made.');
      console.log(ids.join(' '));
    }else if(!ids.length){console.error('No supported version IDs found.');process.exitCode=2}
    else{
      const records=await importVersions(ids);
      await writeFile(values.out,JSON.stringify(records),{flag:'wx'});
      console.log(records.length+' / '+ids.length+' records saved. Unmatched versions remain unverified.');
    }
  }
}catch(e){console.error('PackLens · '+(e.code||e.message));process.exitCode=2}
