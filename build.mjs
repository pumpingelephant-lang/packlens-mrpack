import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
import {examples} from './tests/fixtures.mjs';
import {VERSION} from './src/engine.mjs';
import {island} from './src/art.mjs';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=path=>readFileSync('src/'+path,'utf8');
const samples=examples();
mkdirSync('dist',{recursive:true});
mkdirSync('examples',{recursive:true});
for(const [name,bytes] of Object.entries(samples))writeFileSync('examples/'+name,bytes);
const inline=Object.fromEntries(Object.entries(samples).filter(([name])=>!name.startsWith('Quiet')).map(([name,b])=>[name,b.toString('base64')]));
const sources=['io','manifest','forge','fabric','engine','strings','report','app'].map(name=>{
  return '// '+name+'.mjs\n'+read(name+'.mjs').replace(/^import [^\n]*;$/gm,'').replace(/^export /gm,'');
});
const code="(function(){\n'use strict';\n"+sources.join('\n').replace('/*SAMPLES*/null',()=>JSON.stringify(inline))+'\n})();';
new Script(code);
if(/<\/script/i.test(code))throw Error('Unexpected closing script tag');
const page=read('page.html').replaceAll('<!--VERSION-->',VERSION)
  .replace('<!--ISLAND-->',()=>island()).replace('/*STYLE*/',()=>read('style.css')).replace('/*APP*/',()=>code);
writeFileSync('dist/PackLens.html',page);
console.log('PackLens '+VERSION+' · '+Buffer.byteLength(page)+' bytes · dist/PackLens.html');
