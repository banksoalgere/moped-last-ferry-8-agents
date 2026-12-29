import * as T from './vendor/three.module.min.js';
import { createRider } from './rider.js';
import { clamp } from './drive.js';
import { surface } from './world.js';

function haloMap() {
  const size=64, data=new Uint8Array(size*size*4).fill(255);
  for(let i=0;i<size*size;i++) {
    const u=(i%size+.5)/size*2-1,v=(Math.floor(i/size)+.5)/size*2-1;
    data[4*i+3]=255*Math.max(0,1-u*u-v*v)**2;
  }
  const map=new T.DataTexture(data,size,size);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

function shadow(scene) {
  const shade=new T.MeshBasicMaterial({color:0x0b3035,map:haloMap(),transparent:true,
    opacity:.7,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2,polygonOffsetFactor:-1});
  const blob=new T.Mesh(new T.PlaneGeometry(1.38,3.54).rotateX(-Math.PI/2),shade);
  scene.add(blob);
  return p=>{
    const floor=surface(p.x,p.z,p.y),up=Math.max(0,p.y-floor);
    const sn=Math.sin(p.heading)*.55,cs=Math.cos(p.heading)*.55;
    const h=(dx,dz)=>surface(p.x+dx,p.z+dz,p.y);
    const pitch=Math.atan((h(-sn,-cs)-h(sn,cs))/1.1);
    const roll=Math.atan((h(cs,-sn)-h(-cs,sn))/1.1);
    blob.rotation.set(clamp(pitch,-.33,.33),p.heading,clamp(roll,-.33,.33),'YXZ');
    blob.position.set(p.x,floor+.055,p.z);
    shade.opacity=.72/(1+up*.7);
    blob.scale.setScalar(1+up*.082);
  };
}

function ribbon(scene,color,length,width) {
  const g=new T.BufferGeometry(), indices=[];
  const xyz=new T.BufferAttribute(new Float32Array(length*6),3);
  xyz.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',xyz);
  const c=[];
  for(let i=0;i<length;i++){
    const a=1-i/length;
    c.push(1,1,1,a,1,1,1,a);
    const j=i*2;
    if(i>0)indices.push(j-2,j-1,j,j,j-1,j+1);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,4));
  g.setIndex(indices);
  const material=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,
    vertexColors:true,depthWrite:false,forceSinglePass:true});
  const trail=new T.Mesh(g,material);
  trail.frustumCulled=false;
  scene.add(trail);
  let count=0,last=0;
  return function update(p,time,opacity,tint){
    trail.visible=!!p && opacity>0;
    if(!trail.visible){count=0;return}
    const sn=Math.sin(p.heading),cs=Math.cos(p.heading);
    const x=p.x+sn*.67,z=p.z+cs*.67,y=p.y+.22;
    const pos=xyz.array;
    if(Math.hypot(x-pos[0],z-pos[2])>4)count=0;
    if(time-last>.023){
      pos.copyWithin(6,0,pos.length-6);
      count=Math.min(length,count+1);
      last=time;
    }
    xyz.setXYZ(0,x+cs*width,y,z-sn*width);
    xyz.setXYZ(1,x-cs*width,y,z+sn*width);
    xyz.needsUpdate=true;
    if(tint!=null)material.color.setHex(tint);
    material.opacity=opacity;
    g.setDrawRange(0,Math.max(0,count-1)*6);
  };
}

function ghost(scene){
  const rider=createRider(0x10eeee);
  const root=rider.root, mat=root.children[0].material;
  const ring=new T.Mesh(new T.TorusGeometry(.61,.04,5,28),new T.MeshBasicMaterial({color:0xffffff}));
  ring.rotation.x=Math.PI*.5;
  root.add(ring);
  const trace=ribbon(scene,0xffffff,20,.12);
  scene.add(root);
  return (e,p,time,dt,slot)=>{
    root.visible=!!e;
    if(!e){ trace(null);return }
    const dx=e.x-p.x,dz=e.z-p.z,near=Math.hypot(dx,dz);
    // Keep silhouettes readable where the recorded and live lines coincide.
    const spacing=(slot%2?1:-1)*Math.max(0,1.22-near*.6);
    root.position.set(e.x+spacing*Math.cos(e.heading),e.y,e.z-spacing*Math.sin(e.heading));
    root.rotation.y=e.heading;
    rider.update(e,time,dt);
    mat.color.setHex(e.color);
    mat.emissive.copy(mat.color);
    mat.opacity=e.opacity*(e.divert>0?.74:.51)*(near<2 && slot>1?.36:1);
    mat.emissiveIntensity=e.divert>0?.58+.27*Math.sin(time*18):.22;
    ring.visible=e.divert>0;
    ring.position.y=2.1+.25*Math.sin(time*7);
    ring.scale.setScalar(.78+.18*Math.sin(time*12));
    trace({...root.position,heading:e.heading},time,mat.opacity,e.color);
  };
}

function dust(scene) {
  const count=60, pool=[], pose=new T.Object3D(), tint=new T.Color();
  const g=new T.DodecahedronGeometry(1,0);
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:.59,depthWrite:false});
  const cloud=new T.InstancedMesh(g,mat,count);
  cloud.frustumCulled=false;
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
  let cursor=0,last=0,impact=0;
  scene.add(cloud);
  function emit(p,spark){
    const sn=Math.sin(p.heading),cs=Math.cos(p.heading);
    const off=Math.random()*.32-.16;
    pool[cursor]={x:p.x+.75*sn+cs*off,z:p.z+.75*cs-sn*off,y:p.y+.07,
      vx:Math.random()*2-1,vz:Math.random()*2-1,vy:Math.random()*(spark?5:.8)+.5,
      life:spark?.33:.54,spark};
    cursor=(cursor+1)%count;
  }
  return (p,time,dt,reset)=>{
    if(reset){pool.length=cursor=0}
    const collision=p.impact>impact+.12;
    impact=p.impact;
    if(collision || p.bump>.96) for(let i=0;i<10;i++)emit(p,collision);
    if(p.grounded && time-last>.028 && (p.drift||p.boosting||(p.brake&&p.speed>3))){
      emit(p,false);last=time;
    }
    cloud.count=0;
    for(const a of pool) {
      if((a.life-=dt)<=0)continue;
      a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;
      if(a.spark)a.vy-=dt*12;
      pose.position.set(a.x,a.y,a.z);
      pose.rotation.set(a.y,time,a.x);
      pose.scale.setScalar(a.spark?.014+a.life*.15:Math.sin(a.life*5.7)*.135+.015);
      pose.updateMatrix();
      cloud.setMatrixAt(cloud.count,pose.matrix);
      cloud.setColorAt(cloud.count++,tint.setHex(a.spark?0xffbe38:0xffe6c6));
    }
    if(cloud.count){
      cloud.instanceMatrix.needsUpdate=true;
      cloud.instanceColor.needsUpdate=true;
    }
  };
}

// Short tyre streaks remain in the world after a slide, then fade in place.
function skids(scene){
  const capacity=64, geom=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array(12*capacity),3);
  const colors=new T.BufferAttribute(new Float32Array(16*capacity),4);
  const ages=new Float32Array(capacity).fill(-10),index=[];
  for(let i=0;i<capacity;i++){
    const j=i*4;
    index.push(j,j+1,j+2,j+1,j+2,j+3);
  }
  geom.setIndex(index);
  geom.setAttribute('position',xyz);
  geom.setAttribute('color',colors);
  const mesh=new T.Mesh(geom,new T.MeshBasicMaterial({transparent:true,vertexColors:true,
    side:T.DoubleSide,depthWrite:false,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1}));
  mesh.frustumCulled=false;
  scene.add(mesh);
  let cursor=0,last=null;
  return (p,time,reset)=>{
    if(reset){last=null;ages.fill(-10)}
    if(p.grounded && (p.drift || p.brake && p.speed>6)){
      const x=p.x+.67*Math.sin(p.heading),z=p.z+.67*Math.cos(p.heading);
      const y=surface(x,z,p.y)+.062;
      if(last){
        const dx=x-last.x,dz=z-last.z,d=Math.hypot(dx,dz);
        if(d>.04 && d<2.5 && Math.abs(y-last.y)<.6){
          const a=dz*.065/d,b=-dx*.065/d,i=cursor*4;
          xyz.setXYZ(i,last.x+a,last.y,last.z+b);
          xyz.setXYZ(i+1,last.x-a,last.y,last.z-b);
          xyz.setXYZ(i+2,x+a,y,z+b);
          xyz.setXYZ(i+3,x-a,y,z-b);
          ages[cursor]=time;
          cursor=(cursor+1)%capacity;
          xyz.needsUpdate=true;
        }
      }
      last={x,y,z};
    }else last=null;
    mesh.visible=false;
    for(let i=0;i<capacity;i++){
      const strength=Math.max(0,1-(time-ages[i])/1.6)*.52;
      if(strength)mesh.visible=true;
      for(let j=0;j<4;j++)colors.setXYZW(4*i+j,.016,.045,.043,strength);
    }
    if(mesh.visible)colors.needsUpdate=true;
  };
}

function celebration(scene,s){
  const slips=new T.InstancedMesh(new T.PlaneGeometry(.14,.28),
    new T.MeshBasicMaterial({side:T.DoubleSide}),144);
  const colors=[0xff4621,0xffcb33,0xfff8d3,0x33c6b7],pose=new T.Object3D();
  for(let i=0;i<slips.count;i++)slips.setColorAt(i,new T.Color(colors[i%4]));
  slips.frustumCulled=false;
  scene.add(slips);
  return ()=>{
    const t=s.resultTime;
    slips.visible=s.result==='escaped' && t<4;
    if(!slips.visible)return;
    for(let i=0;i<slips.count;i++){
      const age=Math.max(0,t-i%11*.023),dir=i%2?1:-1;
      const speed=(i*17%19)*.29+7;
      const height=1.6+age*(speed-3.85*age);
      pose.position.set(s.boardedAt+age*3*Math.sin(i*17),height,-74+dir*(2.5+age*(1.9*Math.cos(i)-.6)));
      pose.rotation.set(age*9+i,age*5+i,age*6);
      pose.scale.setScalar(age===0?0:clamp(height,0,1));
      pose.updateMatrix();
      slips.setMatrixAt(i,pose.matrix);
    }
    slips.instanceMatrix.needsUpdate=true;
  };
}

export function createEffects(scene,s) {
  const hero=createRider(), cast=shadow(scene), spray=dust(scene);
  const skid=skids(scene),salute=celebration(scene,s);
  scene.add(hero.root);
  const crew=[],boost=ribbon(scene,0xff9836,10,.072);
  let attempt=0;
  return {update(time,dt) {
    const p=s.player;
    hero.root.position.set(p.x,p.y,p.z);
    hero.root.rotation.y=p.heading;
    hero.update(p,time,dt);
    cast(p);
    spray(p,time,dt,attempt!==s.attempt);
    skid(p,time,attempt!==s.attempt);
    salute();
    boost(p.boosting?p:null,time,.78);
    attempt=s.attempt;
    const dist=e=>(e.x-p.x)**2+(e.z-p.z)**2;
    const visible=s.phase==='title'?[]:s.echoes.filter(e=>dist(e)<105**2);
    // Only the closest models need full geometry. All allies remain in the
    // simulation, on the map and available for police diversion.
    if(visible.length>12){
      visible.sort((a,b)=>dist(a)-dist(b));
      visible.length=12;
      visible.sort((a,b)=>a.id-b.id);
    }
    for(let i=0;i<Math.max(crew.length,visible.length);i++){
      const draw=crew[i]??=ghost(scene);
      draw(visible[i],p,time,dt,i);
    }
  }};
}
