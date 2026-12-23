import {SIDES} from './manifest.mjs';
import {analyze} from './engine.mjs';
import {clean} from './io.mjs';
import {tr,locales} from './strings.mjs';
import {reportText,changeText,errorText,issueCounts,statusKey} from './report.mjs';

const samples=/*SAMPLES*/null;
const $=id=>document.getElementById(id);
const state={current:null,previous:null,catalog:null,jars:[],demo:false,job:null,report:null,tab:'issues',page:0,
  lang:'zh',error:null};
const pageLength=36;
const t=k=>tr(state.lang,k);
const setText=(id,text)=>{$(id).textContent=text};
const hide=(id,flag)=>{$(id).hidden=!!flag};
const on=(id,type,f)=>$(id).addEventListener(type,f);
const click=(id,f)=>on(id,'click',f);
const make=(tag,text='',cls='')=>{
  const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;
};
const prettySize=n=>n==null?'—':n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(2)+' MiB';
const writeLabel=(id,v)=>{setText(id,v);$(id).title=v};
const keyLabel=(v)=>v==='index'?t('index'):v;
const exportKind=()=>$('mode').value;
const theme=document.documentElement;
const systemDark=window.matchMedia?.('(prefers-color-scheme: dark)')?.matches;
theme.dataset.theme=systemDark?'dark':'light';
const inferred=(navigator.language||'zh').slice(0,2).toLowerCase();
if(locales.includes(inferred))state.lang=inferred;
function setLang(){
  document.documentElement.lang=state.lang==='zh'?'zh-CN':state.lang;
  document.title='PackLens · '+t('intro');
  $('language').value=state.lang;
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(node.dataset.t);
  for(const node of document.querySelectorAll('[data-aria]')){
    node.setAttribute('aria-label',t(node.dataset.aria));node.title=t(node.dataset.aria);
  }
  $('search').placeholder=t('search');
  const body=$('guideBody');body.replaceChildren();
  for(let i=1;i<=5;i++)body.append(make('h3',t('help'+i)),make('p',t('help'+i+'body')));
  showInputs();
  if(state.report)showResult(false);
}
function showInputs(){
  for(const key of ['current','previous']){
    const f=state[key],drop=$(key+'Drop');
    writeLabel(key+'Name',f?clean(f.name):t(key==='current'?'pick':'pickPrev'));
    setText(key+'Size',f?prettySize(f.size):t('drag'));
    drop.classList.toggle('chosen',!!f);
    drop.querySelector('use').setAttribute('href',f?'#fileIcon':key==='current'?'#upload':'#plus');
    hide(key+'Remove',!f);
  }
  const busy=!!state.job;
  $('swap').disabled=busy||!state.current||!state.previous;
  hide('demoBanner',!state.demo);
  hide('clear',!state.current&&!state.previous&&!state.catalog&&!state.jars.length&&!$('java').value);
  const num=state.jars.length+Number(!!state.catalog)+Number(!!$('java').value);
  setText('extraBadge',num?String(num):t('opt'));
  writeLabel('pickJars',state.jars.length?state.jars.length+' JAR':t('selectFiles'));
  writeLabel('pickCatalog',state.catalog?clean(state.catalog.name):t('selectFiles'));
  hide('dropJars',!state.jars.length);hide('dropCatalog',!state.catalog);
  hide('cancel',!busy);hide('scan',busy);hide('working',!busy);
  hide('introTips',!!state.report||busy);
  hide('result',!state.report);
  setText('scanText',state.report?t('rescan'):t('scan'));
  hide('scanError',!state.error);
  setText('scanError',state.error?typeof state.error==='string'?t(state.error):errorText(state.error,state.lang):'');
}
function invalidate(){
  state.job?.abort();state.job=null;state.report=null;state.error=null;
  $('search').value='';state.page=0;state.tab='issues';
  for(const k of ['list','facts','diffSummary','deltaBar','printBody','packTitle','packDetail','progressText'])$(k).replaceChildren();
  $('preview').value='';
  $('mode').value='report';
}
function clearAll(){
  invalidate();
  Object.assign(state,{current:null,previous:null,catalog:null,jars:[],demo:false});
  for(const k of ['currentFile','previousFile','catalog','jars','java'])$(k).value='';
  $('advanced').open=false;showInputs();
}
function inputFiles(key,files){
  if(!files.length)return;
  if(state.demo)clearAll();
  invalidate();
  if(key!=='jars'&&files.length!==1)state.error='oneOnly';
  else state[key]=key==='jars'?Array.from(files):files[0];
  showInputs();
}
function bindPicker(key,btn,id){
  click(btn,()=>$(id).click());
  on(id,'change',()=>{
    const files=Array.from($(id).files||[]);
    $(id).value='';
    inputFiles(key,files);
  });
}
for(const key of ['current','previous']){
  bindPicker(key,key+'Drop',key+'File');
  const node=$(key+'Drop');
  for(const evt of ['dragover','dragenter'])node.addEventListener(evt,e=>{
    e.preventDefault();node.classList.add('drag');if(e.dataTransfer)e.dataTransfer.dropEffect='copy';
  });
  node.addEventListener('dragleave',()=>node.classList.remove('drag'));
  node.addEventListener('drop',e=>{
    e.preventDefault();node.classList.remove('drag');inputFiles(key,Array.from(e.dataTransfer.files));
  });
  click(key+'Remove',()=>{invalidate();state[key]=null;showInputs()});
}
for(const evt of ['dragover','drop'])document.addEventListener(evt,e=>e.preventDefault());
bindPicker('catalog','pickCatalog','catalog');
bindPicker('jars','pickJars','jars');
if('webkitdirectory' in $('folder'))hide('folderBox',false);
click('folderPick',()=>$('folder').click());
on('folder','change',()=>{
  const files=Array.from($('folder').files||[]);
  $('folder').value='';
  if(!files.length)return;
  const jars=files.filter(f=>/\.jar$/i.test(f.name)&&(f.webkitRelativePath||'').split('/').length===2);
  if(!jars.length){state.error='folderEmpty';showInputs();return}
  inputFiles('jars',jars);
});
click('dropCatalog',()=>{invalidate();state.catalog=null;showInputs()});
click('dropJars',()=>{invalidate();state.jars=[];showInputs()});
on('java','change',()=>{invalidate();showInputs()});
click('clear',clearAll);
click('swap',()=>{invalidate();[state.current,state.previous]=[state.previous,state.current];showInputs()});
on('language','change',()=>{state.lang=$('language').value;setLang()});
click('theme',()=>{theme.dataset.theme=theme.dataset.theme==='dark'?'light':'dark'});
click('helpOpen',()=>$('guide').showModal());click('helpClose',()=>$('guide').close());
click('cancel',()=>{invalidate();state.error={code:'abort'};showInputs()});
click('scan',()=>run());
click('demo',()=>{
  clearAll();
  const fixture=name=>new File([Uint8Array.from(atob(samples[name]),s=>s.charCodeAt(0))],name);
  state.previous=fixture('CopperVale-1.2.mrpack');state.current=fixture('CopperVale-1.3.mrpack');
  state.catalog=fixture('versions.json');state.jars=[fixture('vale-compass-2.0.jar')];state.demo=true;
  run();
});
async function run(){
  invalidate();
  if(!state.current){state.error='noCurrent';showInputs();$('currentDrop').focus();return}
  const job=new AbortController();state.job=job;
  const progress=label=>{if(state.job===job)setText('progressText',t('scanning')+' · '+label)};
  showInputs();progress(clean(state.current.name));
  try{
    await new Promise(r=>setTimeout(r,16));
    if(state.job!==job)return;
    const r=await analyze(state.current,{previous:state.previous,catalog:state.catalog,jars:state.jars,
      java:$('java').value,signal:job.signal,progress});
    if(state.job!==job)return;
    state.job=null;state.report=r;
    showInputs();showResult(true);
    $('result').focus({preventScroll:true});$('result').scrollIntoView({block:'start'});
  }catch(err){
    if(state.job&&state.job!==job)return;
    if(job.signal.aborted)return;
    state.job=null;state.report=null;state.error=err;showInputs();
  }
}
function showResult(reset){
  const r=state.report,c=issueCounts(r),p=r.pack;
  const diag=p.layout==='wrongIndex'||p.layout==='wrappedIndex'||!p.version.trim();
  const low=r.coverage.covered<r.coverage.total;
  setText('stat',(state.demo?t('demoLabel')+'  ·  ':'')+t(diag?'diag':c.error?'statusError':c.warn?'statusWarn':low?'needsEvidence':'statusOK'));
  $('stat').className='eyebrow '+(c.error?'error':c.warn||low?'warn':'ok');
  setText('packTitle',p.name+' · '+(p.version.trim()||'—'));
  const parts=[...Object.entries(p.deps).map(([k,v])=>k+' '+v),t('files')+' '+r.files.length,t('projects')+' '+p.projects];
  if(r.previous)parts.push(t('previous')+' '+r.previous.version);
  setText('packDetail',parts.join('   /   '));
  const facts=$('facts');facts.replaceChildren();
  for(const k of ['error','warn','info','scope']){
    const isScope=k==='scope',cell=make('div','','fact tint '+k);
    cell.append(make('b',isScope?r.coverage.covered+' / '+r.coverage.total:String(c[k])),make('span',t(k)+(isScope?' · JAR':'')));
    facts.append(cell);
  }
  hide('deltaBar',!r.review);
  const delta=$('deltaBar');delta.replaceChildren();
  if(r.review){
    const choices=make('div','','row');
    for(const [k,n] of Object.entries(r.review.counts)){
      const item=make('button',t(statusKey(k))+' '+n,'soft phase-'+k);
      item.disabled=!n;
      item.addEventListener('click',()=>{
        setTab('issues');$('phase').value=statusKey(k);renderList();$('tabs').scrollIntoView({block:'start'});
      });
      choices.append(item);
    }
    delta.append(choices,make('p',t(r.review.comparable?'deltaCaution':'noMatch'),'sub'));
  }
  const cover=SIDES.map(s=>t(s)+' '+r.coverage[s].covered+'/'+r.coverage[s].total).join(' · ');
  setText('coverageText',cover+'   '+(r.coverage.covered<r.coverage.total?t('scopeGap'):''));
  setTab(reset?'issues':state.tab,reset);
}
function selectOptions(id,items,reset){
  const sel=$(id),before=sel.value;
  sel.replaceChildren();
  const all=id==='phase'?'allStates':id==='side'?'allSides':state.tab==='issues'?'allLevels':'allChanges';
  for(const key of items){const opt=make('option',t(key==='all'?all:key));opt.value=key;sel.append(opt)}
  sel.value=!reset&&items.includes(before)?before:'all';
}
function setTab(tab,reset=true){
  state.tab=tab;
  if(reset){state.page=0;$('search').value=''}
  for(const k of ['issues','diff','files'])$(k+'Btn').setAttribute('aria-pressed',String(tab===k));
  const r=state.report;
  selectOptions('category',tab==='issues'?['all','error','warn','info']:['all','add','remove','change'],reset);
  selectOptions('phase',['all','introduced','carried','currentOnly','cleared'],reset);
  hide('phase',tab!=='issues'||!r.review);
  selectOptions('side',['all','client','server'],reset);
  $('category').setAttribute('aria-label',t(tab==='issues'?'severity':'diff'));
  hide('category',tab==='files');hide('side',tab==='diff');
  hide('diffSummary',tab!=='diff'||!r.changes);
  hide('filters',tab==='diff'&&!r.changes);
  if(tab==='diff'&&r.changes){
    const box=$('diffSummary'),d=r.changes;
    box.replaceChildren();
    const band=make('div','','summaryLine');
    for(const [k,n] of Object.entries(d.counts))band.append(make('span',t(k)+' '+n));
    box.append(band,make('p',t('projectDelta')+'  ·  '+[d.projects.common,d.projects.added,d.projects.removed].join(' / '),'sub'));
    for(const dep of d.deps)box.append(make('p',dep.key+'   '+(dep.before||'—')+' → '+(dep.after||'—'),'mono'));
    if(!d.comparable)box.append(make('p',t('issue_differentSources'),'sub'));
  }
  renderList();
}
function hit(row,q){
  if(!q)return true;
  return row.some(v=>typeof v==='string'&&v.toLowerCase().includes(q));
}
function findingRow(f){
  const entry=make('div','','entry'),main=make('div','','main');
  main.append(make('strong',t('issue_'+f.code)));
  if(f.path)main.append(make('div',f.path,'mono'));
  if(f.detail)main.append(make('div',f.detail,'mono'));
  main.append(make('div',(f.status?t(statusKey(f.status))+' · ':'')+f.code,'sub'));
  entry.append(make('span',t(f.severity),'tag tint '+f.severity),main,make('span',t(f.side||'general'),'minor'));
  return entry;
}
function fileRow(f){
  const entry=make('div','','entry'),d=make('details'),s=make('summary');
  const main=make('div','','main');
  s.append(main,make('span','','chevron'));
  d.append(s);
  const meta=[keyLabel(f.layer),prettySize(f.size),t('client')+' · '+t(f.env.client),t('server')+' · '+t(f.env.server)];
  if(f.jar&&!f.catalogId&&!f.fabric&&!f.forge)meta.push(t('unverified'));
  const caption=make('p',meta.join('   /   '),'sub');
  main.append(make('strong',f.path),caption);
  const line=(k,v)=>{if(v)d.append(make('p',k+'   '+v,'mono'))};
  line(t('project'),f.project);line(t('version'),f.version);line('Modrinth',f.catalogId);
  line(t('dataSource'),f.flavors?.join(', '));
  for(const m of f.forge||[])line(m.flavor,m.id+'  '+(m.version||'?'));
  for(const m of f.fabric||[])line(m.nested?'↳ Fabric':'Fabric',m.id+'  '+m.version+'  '+m.env);
  line(f.layer==='index'?'SHA-512':'CRC32',f.hash);line('SHA-1',f.sha1);
  entry.append(d);return entry;
}
function deltaRow(f){
  const entry=make('div','','entry'),row=f.after||f.before,main=make('div','','main');
  main.append(make('strong',changeText(f,state.lang)));
  main.append(make('div',[keyLabel(row.layer),row.project,prettySize(row.size)].filter(Boolean).join(' · '),'sub'));
  entry.append(make('span',t(f.type),'tag tint '+f.type),main);return entry;
}
function renderList(){
  const r=state.report;if(!r)return;
  const q=$('search').value.trim().toLowerCase(),cat=$('category').value,side=$('side').value,tab=state.tab;
  let arr,draw,empty='emptyFilter';
  if(tab==='issues'){
    const phase=$('phase').value;
    const cleared=phase==='cleared'&&r.review;
    const total=cleared?r.review.cleared.map(i=>({...i,status:'cleared'})):r.issues;
    arr=total.filter(i=>(phase==='all'||statusKey(i.status)===phase)&&(cat==='all'||cat===i.severity)&&(side==='all'||!i.side||i.side==='both'||i.side===side)
      &&hit([i.path,i.detail,i.code,t('issue_'+i.code)],q));draw=findingRow;
    if(!total.length&&phase==='all')empty='emptyOK';
  }else if(tab==='files'){
    arr=r.files.filter(f=>(side==='all'||f.env[side]!=='unsupported')&&hit([f.path,f.project,f.version,f.layer,f.catalogId,...(f.fabric||[]).map(m=>m.id),...(f.forge||[]).map(m=>m.id)],q));
    draw=fileRow;if(!r.files.length)empty='issue_emptyPack';
  }else{
    arr=(r.changes?.files||[]).filter(f=>(cat==='all'||cat===f.type)&&hit([f.before?.path,f.after?.path,f.before?.project,f.after?.project,f.before?.version,f.after?.version],q));draw=deltaRow;
    if(!r.changes)empty='noPrevious';else if(!r.changes.files.length)empty='noDiff';
  }
  const length=arr.length,offset=Math.min(state.page,Math.max(0,Math.ceil(length/pageLength)-1))*pageLength;
  state.page=offset/pageLength;
  const node=$('list'),batch=document.createDocumentFragment();
  if(!length)batch.append(make('p',t(empty),'blank'));
  for(const entry of arr.slice(offset,offset+pageLength))batch.append(draw(entry));
  node.replaceChildren(batch);
  hide('listFoot',!length);
  setText('range',(offset+1)+'–'+Math.min(offset+pageLength,length)+' / '+length);
  for(const key of ['prevPage','nextPage'])hide(key,length<=pageLength);
  $('prevPage').disabled=offset===0;$('nextPage').disabled=offset+pageLength>=length;
}
for(const id of ['issues','diff','files'])click(id+'Btn',()=>setTab(id));
for(const id of ['search','category','side','phase'])on(id,id==='search'?'input':'change',()=>{state.page=0;renderList()});
click('filterReset',()=>setTab(state.tab));
for(const [key,delta] of [['prevPage',-1],['nextPage',1]])click(key,()=>{
  state.page+=delta;renderList();$('tabs').scrollIntoView({block:'start'});
});
function preview(){
  setText('privacyNote',t(exportKind()==='summary'?'safeHelp':'help5body'));
  $('preview').value=reportText(state.report,state.lang,exportKind());
  setText('notice','');
}
click('openExport',()=>{
  $('mode').value='report';$('logOpt').disabled=!state.report.changes;preview();
  $('exportDialog').showModal();
});
on('mode','change',preview);
click('expClose',()=>$('exportDialog').close());
click('copy',async()=>{
  try{await navigator.clipboard.writeText($('preview').value);setText('notice',t('copied'))}
  catch{$('preview').focus();$('preview').select();setText('notice',t('selectText'))}
});
click('save',()=>{
  const mode=exportKind(),json=mode==='json';
  const data=new Blob([$('preview').value],{type:json?'application/json':'text/markdown;charset=utf-8'});
  const url=URL.createObjectURL(data),a=make('a');
  const fileBase=mode==='summary'?'counts':state.report.pack.name.replace(/[^a-zA-Z0-9_\-\u3400-\u9fff]/g,'_').slice(0,60);
  a.href=url;a.download='PackLens-'+fileBase+'-'+mode+(json?'.json':'.md');
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
});
click('printBtn',()=>{
  setText('printBody',$('preview').value);
  $('exportDialog').close();window.print();
});
window.addEventListener('beforeprint',()=>{
  if(!state.report)setText('printBody','PackLens · '+t('intro')+'\n\n'+$('guideBody').textContent);
  else if($('exportDialog').open)setText('printBody',$('preview').value);
  else if(!$('printBody').textContent)setText('printBody',reportText(state.report,state.lang,'report'));
});
window.addEventListener('afterprint',()=>setText('printBody',''));
setLang();
