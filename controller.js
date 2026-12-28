// Switchyard: shared route fields, independent scoring lanes.
globalThis.controller = (() => {
  const Q = 65536, R = 2*Math.PI/4096;
  let rules, w, h, pass, goals, records, side;
  const tile = u => (u.x>>16) + w*(u.y>>16);
  const delta = (a,b) => ((Math.round(a-b)+6144)&4095)-2048;
  const angle = (x,y) => Math.atan2(y,x)/R;
  function field(g) {
    const n=w*h, cost=new Int32Array(n).fill(1<<26), next=new Int32Array(n);
    const bins=[[tile(g)]];
    cost[tile(g)]=0;
    const steps=[1,-1,w,-w];
    for(let d=0;d<bins.length;d++) {
      if(!bins[d]) continue;
      for(const a of bins[d]) {
        if(cost[a]!==d) continue;
        for(const shift of steps) {
          const b=a+shift;
          if(!pass[b] || (Math.abs(shift)===1 && (a/w|0)!==(b/w|0)))continue;
          const k=d+pass[b];
          if(k>=cost[b])continue;
          cost[b]=k; next[b]=a;
          (bins[k]||(bins[k]=[])).push(b);
        }
      }
    }
    return {g,next,cost};
  }
  function hello(mapInfo) {
    const m=mapInfo.map;
    w=m.width;h=m.height;rules=mapInfo.rules;side=mapInfo.side;
    pass=m.terrain.map(t=>rules.terrainSpeed[t]>0?Math.round(12*Q/rules.terrainSpeed[t]):0);
    goals=mapInfo.objectives.map(field);
    const s=tile(mapInfo.units[0]);
    goals.sort((a,b)=>b.g.weight-a.g.weight || a.cost[s]-b.cost[s]);
    records={};
    mapInfo.units.forEach((u,i)=>records[u.id]={index:i,stuck:0,back:0});
  }
  function steerTo(u,f,rec,cmd) {
    let a=tile(u),b=a;
    const g=f.g,dist=Math.hypot(g.x-u.x,g.y-u.y);
    if(dist<g.radius*.69)return;
    for(let i=0;i<4;i++){
      let c=f.next[b];
      if(!c)break;
      if((a%w)!==(c%w)&&(a/w|0)!==(c/w|0)){
        if(!pass[(a/w|0)*w+c%w]||!pass[(c/w|0)*w+a%w])break;
      }
      b=c;
    }
    const heading=angle(((b%w)+.5)*Q-u.x,((b/w|0)+.5)*Q-u.y);
    let turn=delta(heading,u.heading);
    rec.stuck=u.blocked?rec.stuck+1:0;
    if(rec.stuck>10){rec.back=18;rec.stuck=0}
    if(rec.back>0) {
      rec.back--;cmd.throttle=-Q;cmd.steer=(rec.index%2?1:-1)*Q;return;
    }
    cmd.steer=Math.max(-Q,Math.min(Q,Math.round(turn*Q/rules.units[u.kind].turnRate)));
    cmd.throttle=Math.abs(turn)>850?0:Math.abs(turn)>370?22000:Q;
  }
  function tick(o) {
    const allies=o.units.filter(u=>u.alive),orders=[];
    for(const u of allies) {
      const rec=records[u.id],cmd={id:u.id},unit=rules.units[u.kind],gun=unit.gun;
      let f=goals[rec.index%goals.length];
      if(goals.length===3 && rec.index===3)f=goals[0];
      if(allies.length===1 && f.g.weight<goals[0].g.weight)f=goals[0];
      if(o.canMove)steerTo(u,f,rec,cmd);
      let best=Infinity,aim;
      for(const e of o.contacts) {
        if(e.kind==='drone' && gun.antiAir===false)continue;
        const dx=e.x-u.x,dy=e.y-u.y,d=Math.hypot(dx,dy);
        const priority=d/Q+e.hpFrac/Q*6+(d>gun.maxRange?40:0)+(e.seenBy.includes(u.id)?0:6);
        if(priority>=best)continue;
        const lead=d/gun.shellSpeed;
        const x=e.x+Math.cos(e.heading*R)*lead*e.speed,y=e.y+Math.sin(e.heading*R)*lead*e.speed;
        if(rules.friendlyFire && allies.some(a=>{
          if(u.id===a.id)return false;
          const t=((a.x-u.x)*dx+(a.y-u.y)*dy)/(d*d);
          return t>0&&t<1&&Math.hypot(a.x-u.x-t*dx,a.y-u.y-t*dy)<.8*Q;
        }))continue;
        best=priority;aim=[Math.round(x),Math.round(y)];
      }
      if(aim){
        cmd.aimAt=aim;
        if(!u.reload&&u.ammo!==0&&Math.hypot(aim[0]-u.x,aim[1]-u.y)<=gun.maxRange)cmd.fire=aim;
      } else cmd.aimAt=[f.g.x,f.g.y];
      orders.push(cmd);
    }
    return {units:orders};
  }
  return {draft:()=>['mbt','mbt','mbt'],hello,tick};
})();
