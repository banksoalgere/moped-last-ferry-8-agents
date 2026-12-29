import {roads, height, route, clear, hides} from './world.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v));
const ahead=(a,b)=>Math.sin(a.heading)*(a.x-b.x)+Math.cos(a.heading)*(a.z-b.z);
const predict=(p,d)=>({x:p.x-Math.sin(p.heading)*d,z:p.z-Math.cos(p.heading)*d});

// Civilian lanes use the same street junctions as the shortest-path trees.
// Pedestrian cuts, roof ramps and steps deliberately aren't part of this graph.
const junctions=new Map(),edges=[],posts=[];
function junction([x,z]){
  const key=x+','+z;
  if(!junctions.has(key))junctions.set(key,{x,z,out:[]});
  return junctions.get(key);
}
for(const {points,w,kind} of roads){
  if(kind!=='road')continue;
  for(let i=1;i<points.length;i++){
    const a=junction(points[i-1]),b=junction(points[i]);
    const d=distance(a,b),ux=(b.x-a.x)/d,uz=(b.z-a.z)/d;
    const edge={a,b,d,ux,uz,w};
    edges.push(edge);
    // Keep civilian through traffic off the dead-end ferry pier.
    if(Math.max(a.x,b.x)<=10 || a.z!==-74){
      a.out.push(edge);
      b.out.push({a:b,b:a,d,w,ux:-ux,uz:-uz});
    }
    for(let j=0;j<d;j+=7)posts.push({x:a.x+j*ux,z:a.z+j*uz});
  }
}

function pavement(x,z){
  let best=Infinity, X,Z,r;
  for(const {a,d,ux,uz,w} of edges){
    const t=clamp((x-a.x)*ux+(z-a.z)*uz,0,d);
    const u=a.x+ux*t,v=a.z+uz*t;
    const sq=(x-u)**2+(z-v)**2;
    if(sq<best){best=sq;X=u;Z=v;r=w*.5-1.08;}
  }
  return {x:X,z:Z,r,d:Math.sqrt(best)};
}

// Let pursuit cars use both lanes, with enough room for the hull.
function onRoad(x,z){
  const n=pavement(x,z);
  if(n.d<=n.r)return {x,z};
  return {x:n.x+(x-n.x)*n.r/n.d,z:n.z+(z-n.z)*n.r/n.d};
}

function car(x,z,heading,speed){
  return {x,y:height(x,z),z,heading,speed,lean:0,hit:0,divert:0};
}

function lane(edge,t){
  const {a,ux,uz,w}=edge, offset=Math.min(w*.23,1.82);
  return {x:a.x+t*ux-uz*offset,z:a.z+t*uz+ux*offset};
}

function nextEdge(edge,random){
  const choices=edge.b.out.filter(e=>e.b!==edge.a);
  return choices[Math.floor(random()*choices.length)] || edge.b.out[0];
}

// Round each corner with a quadratic connecting the two offset lanes. The
// outgoing edge is chosen before the turn, so traffic never snaps at forks.
function trafficPoint(v,t){
  const e=v.edge, turn=4;
  if(t>e.d+turn)return lane(v.next,t-e.d);
  if(t<e.d-turn)return lane(e,t);
  const a=lane(e,e.d-turn),b=lane(v.next,turn);
  const control=lane(e,e.d),exit=lane(v.next,0);
  const f=(t-e.d+turn)/(2*turn),g=1-f;
  return {x:g*g*a.x+f*g*(control.x+exit.x)+f*f*b.x,
    z:g*g*a.z+f*g*(control.z+exit.z)+f*f*b.z};
}

function advanceTraffic(v,dt,traffic,cops,p,random){
  let target=v.cruise;
  const align=v.edge.ux*v.next.ux+v.edge.uz*v.next.uz;
  if(align<.8 && v.t>v.edge.d-7)target*=.65;
  // Yield to the faster patrol and brake for queued traffic.
  for(const cars of [traffic,cops,[p]])for(const other of cars){
    if(other===v)continue;
    if(other.edge && other.edge.b===v.edge.b && other.edge.a!==v.edge.a){
      // Whoever reaches the stop line first keeps priority through the bend.
      const left=v.edge.d-v.t, theirs=other.edge.d-other.t;
      if(left<theirs)continue;
      if(left>5 && left<12 && theirs<9)target=Math.min(target,(left-5)*1.5);
    }
    if(Math.abs(v.x-other.x)>11 || Math.abs(v.z-other.z)>11)continue;
    const front=ahead(v,other);
    if(front<=0 || front>10 || Math.abs(v.y-other.y)>2)continue;
    const lateral=(other.x-v.x)*Math.cos(v.heading)-(other.z-v.z)*Math.sin(v.heading);
    if(Math.abs(lateral)>1.78)continue;
    if(other!==p && !other.role && Math.cos(other.heading-v.heading)<.6 && other.id>v.id)continue;
    target=Math.min(target,Math.max(0,(front-(other===p?3.5:4.2))*1.65));
  }
  v.speed+=clamp(target-v.speed,-dt*12,dt*4);
  v.t+=dt*v.speed;
  if(v.t>=v.edge.d+4){
    v.t-=v.edge.d; v.edge=v.next; v.next=nextEdge(v.edge,random);
  }
  const pos=trafficPoint(v,v.t), h=bearing(pos,trafficPoint(v,v.t+.16));
  v.x=pos.x; v.z=pos.z; v.y=height(v.x,v.z);
  v.lean+=(-clamp(angle(h-v.heading)*v.speed*.2,-.08,.08)-v.lean)*dt*9;
  v.heading=h;
}

// A capsule along the wheelbase gives the rider a curved sliding contact at
// the corners. The approaching normal velocity determines impact severity.
function contact(v,p,s,dt){
  v.hit=Math.max(0,v.hit-dt);
  if(Math.abs(p.x-v.x)>4 || Math.abs(p.z-v.z)>4 || p.y-v.y>1.47 || v.y-p.y>1.8)return false;
  const patrol=!!v.role, half=patrol?1.06:.83, r=patrol?1.54:1.425;
  const f=clamp(ahead(v,p),-half,half);
  const dx=p.x-v.x+Math.sin(v.heading)*f,dz=p.z-v.z+Math.cos(v.heading)*f;
  const d=Math.hypot(dx,dz);
  if(d>=r)return false;
  const nx=d?dx/d:Math.cos(v.heading),nz=d?dz/d:-Math.sin(v.heading);
  const normal=nx*Math.sin(p.heading)+nz*Math.cos(p.heading);
  const approach=-v.speed*(nx*Math.sin(v.heading)+nz*Math.cos(v.heading));
  const inward=p.speed*normal+approach;
  // The driver brakes on sustained contact. Don't let a tail car push
  // the scooter through the unit blocking the road in front of it.
  const give=patrol && approach>0 ? Math.min(r-d,approach*dt)*(v.hit?.98:.45):0;
  if(give){
    v.x-=nx*give; v.z-=nz*give;
    if(v.hit)v.speed*=.42;
  }
  p.x+=nx*(r-d-give); p.z+=nz*(r-d-give);
  if(normal*p.speed>0 && Math.abs(normal)>.8 && v.hit)p.speed*=.69;
  if(!v.hit && inward>1.3){
    const force=clamp(inward/18,.21,1);
    const side=Math.cos(p.heading)*nx-Math.sin(p.heading)*nz;
    p.speed*=1-force*(.82-.45*Math.abs(side));
    p.heading-=side*force*(patrol?.32:.21);
    p.impact=Math.max(p.impact,force);
    if(inward>3)s.fx('hit');
    v.hit=.69;
    v.speed*=patrol?.42:.1;
  }
  return true;
}

// Route to a street first, then use line-of-sight steering to smooth turns.
// Sample the shortcut as well as the endpoints to keep cars out of alleys.
function drivable(v,x,z){
  const d=Math.hypot(x-v.x,z-v.z);
  for(let i=3;i<d;i+=4){
    const road=pavement(v.x+(x-v.x)*i/d,v.z+(z-v.z)*i/d);
    if(road.d>road.r+.52)return false;
  }
  return clear(v.x,v.z,x,z,1.14);
}
function wayPoint(v,goal){
  if(drivable(v,goal.x,goal.z))return goal;
  const path=route(v.x,v.z,goal.x,goal.z);
  for(let i=Math.min(3,path.length-1);i>=0;i--){
    const [x,z]=path[i];
    if(drivable(v,x,z))return {x,z};
  }
  return pavement(v.x,v.z);
}

// Resolve patrol hulls against the other vehicles, including a stationary
// barricade. Sample the front axle, centre and rear against their capsules.
function separate(v,other){
  if(v===other || Math.abs(v.x-other.x)>4.4 || Math.abs(v.z-other.z)>4.4)return;
  const radius=other.role?1.98:1.88, half=other.role?1.04:.83;
  for(const offset of [1.04,0,-1.04]){
    const axle=predict(v,offset),f=clamp(ahead(other,axle),-half,half);
    const dx=axle.x-other.x+Math.sin(other.heading)*f;
    const dz=axle.z-other.z+Math.cos(other.heading)*f;
    const d=Math.hypot(dx,dz);
    if(!d || d>=radius)continue;
    const correction=(radius-d)/d;
    const n=onRoad(v.x+dx*correction,v.z+dz*correction);
    if(clear(v.x,v.z,n.x,n.z,1.04)){
      v.x=n.x; v.z=n.z; v.y=height(v.x,v.z);
    }
    if(offset>0 && (Math.sin(v.heading)*dx+Math.cos(v.heading)*dz)>.5*d){
      v.speed*=.68;
      const side=dx*Math.cos(v.heading)-dz*Math.sin(v.heading);
      v.heading+=side<0?.045:-.045;
    }
  }
}

function pursue(v,target,dt,heat,cars,traffic){
  const d=distance(v,target);
  v.rethink-=dt;
  if(v.rethink<=0 || (!v.direct && distance(v,v.way)<2)){
    v.rethink=.15;
    v.way=wayPoint(v,target);
    v.direct=v.way===target;
  }
  if(v.direct)v.way=target;
  const parking=v.block && d<2.1 && !v.divert;
  let desired=parking?v.block.heading: bearing(v,v.way);
  // Pass to the right of oncoming traffic and pull out around slower cars.
  if(!parking && d>5){
    for(const other of traffic){
      if(Math.abs(v.x-other.x)>16 || Math.abs(v.z-other.z)>16)continue;
      const front=ahead(v,other);
      if(front<0 || front>15)continue;
      const side=(other.x-v.x)*Math.cos(v.heading)-(other.z-v.z)*Math.sin(v.heading);
      if(Math.abs(side)>2.35)continue;
      const passRight=side<-.15 || (side<.15 && Math.cos(other.heading-v.heading)<0);
      desired+=(passRight?-1:1)*Math.atan2(2.4-Math.abs(side),Math.max(1,front-3));
      break;
    }
  }
  const delta=angle(desired-v.heading);
  const steer=clamp(delta,-dt*(5.3-.1*v.speed),dt*(5.3-.1*v.speed));
  const top=30.8+heat*1.14;
  let speed=parking?0:Math.min(top,top/(1+Math.abs(delta)*2.65));
  // Brake before the next bend, but don't slow down while closing for a ram.
  if(!v.direct || v.block || v.searching || v.divert){
    speed=Math.min(speed,Math.sqrt(Math.max(0,distance(v,v.way)-.4)*49)+1);
  }
  if(Math.abs(delta)>1.65)speed=0;
  if(v.hit>.36)speed=Math.min(speed,3);
  for(const other of cars){
    if(other===v || distance(v,other)>7.8 || ahead(v,other)<.3)continue;
    const side=(other.x-v.x)*Math.cos(v.heading)-(other.z-v.z)*Math.sin(v.heading);
    if(Math.abs(side)<1.9 && Math.cos(other.heading-v.heading)>.4){
      speed=Math.min(speed,Math.max(0,other.speed+(ahead(v,other)-4.5)*2.5));
    }
  }
  v.heading=angle(v.heading+steer);
  v.speed+=clamp(speed-v.speed,-dt*34,dt*(13.5+heat));
  v.lean+=(-clamp(steer*v.speed*.14,-.095,.095)-v.lean)*dt*10;
  const next=predict(v,v.speed*dt);
  const pos=onRoad(next.x,next.z);
  if(clear(v.x,v.z,pos.x,pos.z,1.04)){
    v.x=pos.x; v.z=pos.z; v.y=height(v.x,v.z);
  }else{
    v.speed=0; v.way=pavement(v.x,v.z); v.direct=false; v.rethink=.45;
  }
  if(!parking){
    for(const other of cars)separate(v,other);
    for(const other of traffic)separate(v,other);
  }
}

export function createPolice(s){
  const cops=[],traffic=[],p=s.player;
  const police={cops,traffic,reset,update};
  let heat,lootCount,last,age,blind,nextLure,nextMiss,seed;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function standDown(){
    cops.length=0;
    heat=age=blind=0;
    nextLure=1.6;
    Object.assign(police,{pressure:0,seen:false,search:0,hiding:false,warning:''});
  }
  function reset(){
    standDown();
    nextMiss=lootCount=0;
    seed=s.attempt*349+471;
    traffic.length=0;
    const active=edges.filter(e=>e.a.out.length && e.b.out.length);
    for(let i=0;i<140 && traffic.length<19;i++){
      const e=active[Math.floor(random()*active.length)];
      const edge=random()<.5?e:e.b.out.find(o=>o.b===e.a);
      const t=4+(edge.d-8)*random(),pos=lane(edge,t);
      if(distance(p,pos)<29 || traffic.some(v=>distance(v,pos)<20))continue;
      const speed=6.7+random()*3.5;
      traffic.push({...car(pos.x,pos.z,bearing(edge.a,edge.b),speed),
        id:traffic.length,edge,next:nextEdge(edge,random),t,cruise:speed});
    }
  }

  function dispatch(){
    const id=cops.length;
    const role=['chase','block','cutoff','chase','cutoff','block','cutoff'][id];
    const dest=predict(p,[-29,74,45,-54,70,105,66][id]);
    if(role==='cutoff'){
      const side=id===2?1:-1;
      dest.x+=side*47*Math.cos(p.heading);
      dest.z-=side*47*Math.sin(p.heading);
    }
    let spawn,best=Infinity;
    for(const n of posts){
      const d=distance(p,n);
      if(d<26 || (ahead(p,n)>0 && d<64 && clear(p.x,p.z,n.x,n.z)))continue;
      if(cops.some(c=>distance(c,n)<14)||traffic.some(c=>distance(c,n)<5))continue;
      const cost=distance(n,dest)+random()*5;
      if(cost<best){best=cost;spawn=n;}
    }
    if(!spawn)return;
    const way=wayPoint(spawn,onRoad(p.x,p.z));
    cops.push({...car(spawn.x,spawn.z,bearing(spawn,way),role==='block'?9:20),
      role,id,way,rethink:0,block:null,sweep:null,searching:false});
  }

  function distract(){
    if(age<nextLure || !s.echoes.length || s.crewOn===false)return;
    // A replay can draw a unit away from a nearby robbery even if that
    // short recording has already turned back or stopped at the start.
    let chosen,echo,cost=Infinity;
    for(const e of s.echoes){
      if(e.divert>0)continue;
      for(const v of cops){
        if(v.divert>0 || distance(v,p)<3.6)continue;
        const d=distance(e,v),near=distance(e,p)<92;
        if(!near && (d>59 || !clear(v.x,v.z,e.x,e.z)))continue;
        const priority=d*.46+distance(v,p)+(v.role==='chase'?0:13);
        if(priority<cost){chosen=v;echo=e;cost=priority;}
      }
    }
    if(!chosen)return;
    chosen.lure=echo;
    chosen.divert=echo.divert=3;
    chosen.rethink=0;
    chosen.block=null;
    nextLure=age+Math.max(2.4,6.6-1.08*(s.crewCount||1));
    s.fx('crew');
    s.toast('Decoy!  Patrol diverted','crew');
  }

  function targetFor(v){
    if(v.divert>0)return onRoad(v.lure.x,v.lure.z);
    const d=distance(v,last),front=ahead(last,v);
    if(v.searching){
      v.block=null;
      if(!v.sweep || distance(v,v.sweep)<4){
        const radius=v.sweep?31:Math.min(32,Math.abs(last.speed)*.72);
        const heading=last.heading+(v.sweep?random()*6.28:(v.id%3-1)*.83);
        v.sweep=onRoad(last.x-Math.sin(heading)*radius,last.z-Math.cos(heading)*radius);
      }
      return v.sweep;
    }
    v.sweep=null;
    if(v.block && (ahead(last,v.block)<-3 || distance(last,v.block)>87 ||
        Math.abs(angle(v.block.heading-last.heading-Math.PI/2))>.93)){
      v.block=null; v.rethink=0;
    }
    if(!v.block && v.role==='block' && front>31 && last.speed>5){
      const intercept=predict(last,clamp(front-18,31,v.id===1?52:78));
      const goal=onRoad(intercept.x,intercept.z);
      if(distance(goal,intercept)<3.5 && distance(v,goal)<front*.78){
        v.block={...goal,heading:last.heading+Math.PI/2};
        v.rethink=0;
      }
    }
    if(v.block)return v.block;
    // A second unit aims for the exit while the tail car closes on the rider.
    const lead=v.role==='cutoff' && d>14?1.55:.23;
    const pos=predict(last,clamp(last.speed*lead,-3,d*.67));
    if(v.id>1 && d>4 && d<23){
      const offset=v.id%2?1.55:-1.55;
      pos.x+=Math.cos(last.heading)*offset;
      pos.z-=Math.sin(last.heading)*offset;
    }
    return onRoad(pos.x,pos.z);
  }

  function update(dt){
    nextMiss-=dt;
    for(const v of traffic){
      advanceTraffic(v,dt,traffic,cops,p,random);
      if(contact(v,p,s,dt))v.missed=true;
      const d=distance(p,v);
      if(d>7)v.missed=false;
      if(d<2.45 && !v.missed && Math.abs(p.y-v.y)<1.5 && p.speed>14 && ahead(p,v)<0){
        v.missed=true;
        if(nextMiss<=0 && !s.messageTime && !s.jobs.heat){
          nextMiss=5; s.toast('Close shave!  +25'); s.jobs.score+=25;
        }
      }
    }
    if(!s.jobs.heat){
      if(heat)standDown();
      return;
    }
    age+=dt;
    const report=heat!==s.jobs.heat || lootCount!==s.jobs.lootCount;
    if(report){
      heat=s.jobs.heat;
      lootCount=s.jobs.lootCount;
      for(let i=cops.length;i<heat+1;i++)dispatch();
      s.fx('alarm');
    }
    distract();
    const roof=p.y-height(p.x,p.z)>2.1;
    police.hiding=Math.abs(p.speed)<4 && hides.some(h=>distance(p,h)<5)
      && !cops.some(c=>distance(c,p)<9 && clear(c.x,c.z,p.x,p.z));
    police.seen=!roof && !police.hiding && cops.some(c=>!c.divert &&
      distance(c,p)<76+heat*6 && clear(c.x,c.z,p.x,p.z));
    // Radio in one reinforcement on sustained pursuits. A patrol searching
    // a stale sighting must never be able to dispatch to the real rider.
    if(age>10-heat*.7 && police.seen && cops.length<heat+2)dispatch();
    if(report || police.seen){
      blind=police.search=0;
      last={x:p.x,z:p.z,speed:p.speed,heading:p.heading};
    }else{
      blind+=dt;
      const rate=police.hiding?3.5:roof?1.75:Math.abs(p.speed)<5?1.42:1;
      police.search+=dt*rate/(5.75+.82*heat);
      if(police.search>=1){
        const bonus=heat*100;
        s.jobs.score+=bonus; s.jobs.heat=0;
        s.toast('Lost the police!  +'+bonus); s.fx('coin');
        standDown();
        return;
      }
    }
    let close=0,nearest=Infinity,block=false,ram=false;
    for(const v of cops){
      v.divert=Math.max(0,v.divert-dt);
      v.searching=blind>.34;
      const target=targetFor(v);
      pursue(v,target,dt,heat,cops,traffic);
      const hit=contact(v,p,s,dt);
      const d=distance(v,p);
      if(v.block && ahead(p,v)>0 && d<62)block=true;
      if(v.divert || roof || d>8 || !clear(v.x,v.z,p.x,p.z))continue;
      if(hit)ram=true;
      if(d<6)close++;
      nearest=Math.min(nearest,d);
    }
    const speed=Math.abs(p.speed);
    // At walking pace a patrol can also pin a rider against the sea wall
    // just beyond the kerb. This still requires a clear sight line.
    const pinned=nearest<3.8 || (speed<10 && nearest<5.7) || (speed<3 && nearest<7.6);
    if(age>1.3 && (pinned || (close>1 && nearest<5))){
      const rate=(speed<6?.54:speed<15?.41:.26)+(close>1?.23:0)+(ram?.18:0);
      police.pressure=Math.min(1,police.pressure+dt*rate*(1+heat*.053));
    }else{
      police.pressure=Math.max(0,police.pressure-dt*(nearest<7?.08:.36));
    }
    police.warning=close>1?'Boxed in':pinned?'Break away':block?'Roadblock ahead':'';
    if(police.pressure>=1)s.finish('busted');
  }
  return police;
}
