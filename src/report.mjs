import {tr} from './strings.mjs';
import {clean} from './io.mjs';
export function issueCounts(r){
  const result={error:0,warn:0,info:0};
  for(const item of r.issues)result[item.severity]++;
  return result;
}
export function errorText(e,lang){
  const t=k=>tr(lang,k);
  const key='err_'+String(e?.code||'unknown');
  return [e?.slot?t(e.slot):'',t(key)===key?t('err_unknown'):t(key),e?.detail].filter(Boolean).join(' · ');
}
export function changeText(item,lang){
  const t=k=>tr(lang,k),x=item.before,y=item.after;
  if(!x||!y)return (x||y).path;
  const parts=[x.path===y.path?x.path:x.path+' → '+y.path];
  if(item.fields.includes('version'))parts.push(t('version')+' '+(x.version||'—')+' → '+(y.version||'—'));
  if(item.fields.includes('content'))parts.push(t('content'));
  for(const side of ['client','server'])if(item.fields.includes(side))parts.push(t(side)+' '+t(x.env[side])+' → '+t(y.env[side]));
  return parts.join(' · ');
}
export const statusKey=k=>k==='current'?'currentOnly':k;
export function summaryReport(r,lang){
  // Closed allowlist of generated fields. No values from manifests or filenames.
  const t=k=>tr(lang,k),counts=issueCounts(r);
  const out=['# PackLens · '+t('safeSummary'),'',t('safeHelp'),'',
    t('scope')+' · '+r.coverage.covered+' / '+r.coverage.total+' JAR',t('scopeNote'),'',
    ['error','warn','info'].map(k=>t(k)+' '+counts[k]).join(' · '),''];
  if(r.review)out.push(Object.entries(r.review.counts).map(([k,n])=>t(statusKey(k))+' '+n).join(' · '),'',t(r.review.comparable?'deltaCaution':'noMatch'),'');
  const rules=new Map();
  for(const f of r.issues)rules.set(f.code,(rules.get(f.code)||0)+1);
  for(const [k,count] of rules)out.push('- '+count+' × '+t('issue_'+k));
  return out.join('\n')+'\n';
}
export function mdReport(r,lang='en',mode='report'){
  const t=k=>tr(lang,k),out=[],log=mode==='log';
  // Untrusted text stays inside one inline code span, including in Markdown lists.
  const quote=value=>'\u0060 '+clean(value).replaceAll('\u0060','ˋ')+' \u0060';
  const heading=title=>out.push('','## '+title,'');
  const item=(label,data)=>out.push('- **'+label+'**  '+data);
  const c=issueCounts(r),p=r.pack;
  out.push('# '+t(mode)+' · '+quote(p.name)+' '+quote(p.version),'');
  if(r.previous)item(t('previous'),quote(r.previous.name+' '+r.previous.version));
  item(t('dependencies'),quote(Object.entries(p.deps).map(([k,v])=>k+' '+v).join(' · ')||'—'));
  item(t('files'),p.files+' + '+p.overrides+' '+t('overrides'));
  if(!log){
    item(t('scope'),r.coverage.covered+' / '+r.coverage.total+' JAR');
    if(r.java)item('Java',quote(r.java));
    for(const side of ['client','server']){
      const scope=r.coverage[side];
      item(t(side),scope.covered+' / '+scope.total+' · Fabric '+scope.fabric+' · Forge/Neo '+scope.forge+' · Modrinth '+scope.catalog);
    }
    out.push('',t('scopeNote'));
    if(r.coverage.covered<r.coverage.total)out.push('',t('scopeGap'));
    if(r.review){
      heading(t('changeScope'));
      out.push(Object.entries(r.review.counts).map(([k,n])=>t(statusKey(k))+' '+n).join(' · '),'',t(r.review.comparable?'deltaCaution':'noMatch'));
      for(const f of r.review.cleared)item(t('cleared')+' · '+t(f.side||'general'),quote(f.code)+' '+quote(f.path||'—')+' '+quote(f.detail||'—'));
    }
    heading(t('issues'));
    out.push(['error','warn','info'].map(k=>t(k)+' '+c[k]).join(' · '),'');
    if(!r.issues.length)out.push(t('emptyOK'));
    for(const f of r.issues){
      item(t(f.severity)+' · '+t(f.side||'general')+(f.status?' · '+t(statusKey(f.status)):''),t('issue_'+f.code)+' '+[f.path,f.detail].filter(Boolean).map(quote).join(' · ')+' '+quote(f.code));
    }
  }
  if(r.changes){
    heading(t('diff'));
    const {projects,counts,deps,files,comparable}=r.changes;
    if(!comparable)out.push(t('issue_differentSources'),'');
    item(t('projectDelta'),[projects.common,projects.added,projects.removed].join(' / '));
    out.push('',Object.keys(counts).map(k=>t(k)+' '+counts[k]).join(' · '));
    if(deps.length){
      out.push('','### '+t('dependencies'),'');
      for(const d of deps)out.push('- '+quote(d.key+'  '+(d.before||'—')+' → '+(d.after||'—')));
    }
    if(!files.length)out.push('',t('noDiff'));
    for(const cat of ['add','remove','change']){
      const section=files.filter(f=>f.type===cat);
      if(!section.length)continue;
      out.push('','### '+t(cat)+' ('+section.length+')','');
      for(const f of section){
        const r=f.after||f.before,prefix=r.layer==='index'?'':r.layer+'/';
        out.push('- '+quote(prefix+changeText(f,lang)));
      }
    }
  }else if(log)out.push('',t('noPrevious'));
  if(!log){
    heading(t('files'));
    for(const row of r.files){
      const name=(row.layer==='index'?'':row.layer+'/')+row.path;
      const text=[name,row.project,row.version,row.forge?.map(m=>m.id+' '+m.version).join(', '),row.fabric?.map(f=>f.id+' '+f.version).join(', '),
        t('client')+' '+t(row.env.client),t('server')+' '+t(row.env.server)].filter(Boolean);
      out.push('- '+quote(text.join(' · ')));
    }
  }
  out.push('','---','','PackLens '+r.version+' · '+t('onlyNotes'),'');
  return out.join('\n');
}
export function reportText(r,lang,mode){
  if(mode==='summary')return summaryReport(r,lang);
  if(mode==='json')return JSON.stringify(r,null,2)+'\n';
  return mdReport(r,lang,mode);
}
