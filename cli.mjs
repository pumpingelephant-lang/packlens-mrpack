#!/usr/bin/env node
import {openAsBlob} from 'node:fs';
import {basename,join} from 'node:path';
import {readdir} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {analyze,VERSION,hitsThreshold} from './src/engine.mjs';
import {reportText,errorText} from './src/report.mjs';
import {locales} from './src/strings.mjs';

const help='PackLens '+VERSION+'\n'+
  'node cli.mjs CURRENT [--previous PACK] [--catalog VERSIONS.json]\n'+
  '  [--mods-dir DIR] [--jar MOD.jar ...] [--java 21] [--lang en|zh|de]\n'+
  '  [--format report|json|log|summary] [--only-new] [--fail-on error|warn|never]\n'+
  'Exit 0 = no threshold match, 1 = findings, 2 = invalid input or usage.\n';
const asBlob=async file=>{
  if(!file)return null;
  const b=await openAsBlob(file);
  Object.defineProperty(b,'name',{value:basename(file)});
  return b;
};
let lang='en';
try{
  const {values:v,positionals:p}=parseArgs({allowPositionals:true,options:{
    previous:{type:'string'},catalog:{type:'string'},'mods-dir':{type:'string'},jar:{type:'string',multiple:true,default:[]},
    java:{type:'string'},lang:{type:'string',default:'en'},format:{type:'string',default:'report'},
    'only-new':{type:'boolean'},'fail-on':{type:'string',default:'error'},help:{type:'boolean',short:'h'},version:{type:'boolean'}
  }});
  if(v.help)process.stdout.write(help);
  else if(v.version)console.log(VERSION);
  else if(p.length!==1||!locales.includes(v.lang)||!['report','log','json','summary'].includes(v.format)||
    !['error','warn','never'].includes(v['fail-on'])||(v.format==='log'||v['only-new'])&&!v.previous){
    process.stderr.write(help);process.exitCode=2;
  }else{
    lang=v.lang;
    const jars=[];
    const paths=new Set(v.jar);
    if(v['mods-dir']){
      const dir=v['mods-dir'];
      const entries=await readdir(dir,{withFileTypes:true});
      for(const e of entries)if(e.isFile()&&/\.jar$/i.test(e.name))paths.add(join(dir,e.name));
    }
    for(const path of paths)jars.push(await asBlob(path));
    const result=await analyze(await asBlob(p[0]),{previous:await asBlob(v.previous),catalog:await asBlob(v.catalog),java:v.java,jars});
    process.stdout.write(reportText(result,lang,v.format));
    if(hitsThreshold(result,v['fail-on'],v['only-new']))process.exitCode=1;
  }
}catch(e){
  if(String(e.code).startsWith('ERR_PARSE_ARGS'))process.stderr.write(help);
  else process.stderr.write('PackLens · '+errorText(e,lang)+'\n');
  process.exitCode=2;
}
