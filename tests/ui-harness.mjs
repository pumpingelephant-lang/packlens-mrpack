import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
export const html=readFileSync(new URL('../dist/PackLens.html',import.meta.url),'utf8');
export const js=html.split('<script>')[1].split('</script>')[0];
// A small event/DOM harness. These tests do not claim layout or real browser coverage.
class Element{
  children=[];handlers={};attrs={};dataset={};value='';hidden=false;open=false;title='';raw='';
  constructor(tag){this.tag=tag;const flags=new Set();
    this.classList={toggle:(k,on)=>on?flags.add(k):flags.delete(k),remove:k=>flags.delete(k),add:k=>flags.add(k)}}
  set textContent(x){this.raw=String(x);this.children=[]}
  get textContent(){return this.raw+this.children.map(c=>c.textContent).join('')}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.raw='';this.children=children}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(event,fn){this.handlers[event]=fn}
  showModal(){this.open=true}close(){this.open=false}
  querySelector(s){assert.equal(s,'use');return new Element('use')}
  emit(type='click',extra={}){assert.ok(this.handlers[type],this.tag+' '+this.id+' '+type);return this.handlers[type]({preventDefault(){},...extra})}
  focus(){}select(){}scrollIntoView(){}remove(){}click(){this.clicked=true}
}
export function ui(){
  const byId=new Map(),nodes=[];
  for(const [,tag,attrs] of html.split('<script>')[0].matchAll(/<([a-zA-Z0-9]+)\b([^>]*)>/g)){
    const e=new Element(tag);nodes.push(e);
    for(const [,name,v] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)){
      if(name==='id'){assert(!byId.has(v),v);byId.set(v,e);e.id=v}
      else if(name.startsWith('data-'))e.dataset[name.slice(5)]=v;
      else e.attrs[name]=v;
    }
    e.hidden=/\bhidden\b/.test(attrs);
  }
  const get=id=>{assert(byId.has(id),'unknown id '+id);return byId.get(id)};
  const document=Object.assign(new Element('doc'),{body:new Element('body'),documentElement:new Element('html'),getElementById:get,
    querySelectorAll:s=>nodes.filter(n=>s==='[data-t]'?n.dataset.t:n.dataset.aria),
    createElement:t=>new Element(t),createDocumentFragment:()=>new Element('fragment')});
  const window=new Element('window');
  window.matchMedia=()=>({matches:false});
  window.print=()=>window.emit('beforeprint');
  const browser={document,window,navigator:{language:'zh-CN'},atob,File,Blob,Uint8Array,Uint32Array,DataView,URL,TextDecoder,
    crypto:globalThis.crypto,DecompressionStream,AbortController,setTimeout,clearTimeout};
  runInNewContext(js,browser,{timeout:2000});
  const select=(id,v,type='change')=>{get(id).value=v;get(id).emit(type)};
  const pick=(id,...files)=>{get(id).files=files;get(id).emit('change')};
  const click=id=>get(id).emit();
  const wait=async()=>{
    for(let n=0;n<300&& !get('working').hidden;n++)await new Promise(r=>setTimeout(r,10));
    assert(get('working').hidden,'scan timeout');
  };
  return {get,click,pick,select,wait,window};
}
