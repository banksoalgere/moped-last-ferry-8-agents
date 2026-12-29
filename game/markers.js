import * as T from './vendor/three.module.min.js';
import { surface } from './world.js';

const tau = Math.PI*2;
const ink = 0x082f39, paper = 0xfff7e9, gold = 0xffc448, mint = 0x5bffe2;
const palette = {
  heist:0xf54920, stunt:0x7652ad, hideout:ink, discovery:0x078370,
  ferry:0x166493, bonus:0xcc7712, sprint:0x116042
};
const colors = new Map();
function rgb(hex) {
  if (!colors.has(hex)) colors.set(hex,new T.Color(hex));
  return colors.get(hex);
}

// A small enamel pin. The rolled edge, the inlay and the relief are a
// single vertex-coloured mesh shared by all pins of the same kind.
function pin(kind) {
  const pos=[], col=[];
  function face(color,a,b,c,d) {
    const {r,g,b:blue}=rgb(color);
    for(const v of d?[a,b,c,a,c,d]:[a,b,c]) {
      pos.push(v[0],v[1],v[2]??.154);
      col.push(r,g,blue);
    }
  }
  function panel(color,x,y,w,h,z=.155) {
    face(color,[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]);
  }
  const pt=(i,r,z)=>[Math.cos(tau*i/36)*r,Math.sin(tau*i/36)*r,z];
  const base=palette[kind];
  face(ink,[-.48,-.77,0],[.48,-.77,0],[0,-1.47,0]);
  face(paper,[-.38,-.82,.02],[.38,-.82,.02],[0,-1.34,.02]);
  for(let i=0;i<36;i++) {
    function bevel(r,z,R,Z,color) {
      face(color,pt(i,r,z),pt(i+1,r,z),pt(i+1,R,Z),pt(i,R,Z));
    }
    bevel(1,-.12,1,.05,ink);
    bevel(1,.05,.95,.1,ink);
    bevel(.95,.1,.85,.13,i<18?0xffffff:0xffe6b6);
    bevel(.85,.13,.8,.08,paper);
    face(base,pt(i,.8,.08),pt(i+1,.8,.08),[0,0,.08]);
  }
  if(kind==='heist') {
    // The stone is cut in eight faces, with its crown proud of the bezel.
    const a=[-.64,.17], b=[-.35,.51], c=[.35,.51], d=[.64,.17],
      e=[0,-.55], f=[-.24,.17,.27], g=[.24,.17,.27], h=[0,.51,.22];
    face(0xffdb79,a,b,f); face(0xffffff,b,h,f); face(0xffe699,f,h,g);
    face(paper,h,c,g); face(gold,g,c,d);
    face(0xffbb39,a,f,e); face(0xffffff,f,g,e); face(0xffd467,g,d,e);
  } else if (kind==='ferry') {
    panel(paper,-.38,.06,.76,.32);
    panel(base,-.25,.13,.5,.13,.17);
    panel(paper,-.09,.38,.18,.2);
    face(paper,[-.56,.015],[0,.1,.2],[0,-.34,.2],[-.37,-.29]);
    face(0x9ee3e6,[0,.1,.2],[.56,.015],[.37,-.29],[0,-.34,.2]);
    for(let i=0;i<6;i++) {
      const x=-.51+i*.17,y=-.47+(i%2)*.07,Y=-.4-(i%2)*.07;
      face(paper,[x,y],[x+.17,Y],[x+.17,Y+.072],[x,y+.072]);
    }
  } else if (kind==='discovery') {
    const vertex=i=>[Math.sin(i*tau/10)*(i%2?.315:.65),Math.cos(i*tau/10)*(i%2?.315:.65)];
    for(let i=0;i<10;i++) face(i%2?0xffdb79:paper,vertex(i),vertex(i+1),[0,0,.31]);
  } else if (kind==='sprint') {
    panel(paper,-.43,-.54,.07,1.08);
    for(let i=0;i<4;i++) for(let j=0;j<3;j++)
      panel((i+j)%2?ink:gold,-.36+i*.21,-.08+j*.2,.21,.2);
  } else if (kind==='stunt') {
    face(0xffdc77,[.25,.65],[-.51,-.08],[.08,-.08]);
    face(paper,[-.25,-.65],[.51,.08],[-.08,.08]);
  } else if (kind==='hideout') {
    for(let i=0;i<36;i++){
      const side=i=>[.65*Math.cos(tau*i/36),.4*Math.sin(tau*i/36)**3];
      face(paper,side(i),side(i+1),pt(i+1,.24,.17),pt(i,.24,.17));
      face(mint,pt(i,.12,.17),pt(i+1,.12,.17),[0,0,.2]);
    }
  } else {
    panel(paper,-.56,-.13,1.12,.26);
    panel(paper,-.13,-.56,.26,1.12,.16);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
  return geometry;
}

// One dynamic batch for painted road chevrons, landing rings and sparkles.
function ribbons(root,material) {
  const geom=new T.BufferGeometry(), mesh=new T.Mesh(geom,material);
  const channel=()=>new T.BufferAttribute(new Float32Array(3*12000),3).setUsage(T.DynamicDrawUsage);
  const positions=channel(), colors=channel();
  geom.setAttribute('position',positions);
  geom.setAttribute('color',colors);
  mesh.frustumCulled=false;
  root.add(mesh);
  let count=0;
  function vertex(color,p){
    const c=rgb(color);
    positions.setXYZ(count,p[0],p[1],p[2]);
    colors.setXYZ(count++,c.r,c.g,c.b);
  }
  function face(color,a,b,c,d) {
    vertex(color,a);vertex(color,b);vertex(color,c);
    if(d){vertex(color,a);vertex(color,c);vertex(color,d);}
  }
  function end() {
    geom.setDrawRange(0,count);
    for(const attr of [positions,colors]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*3);
      attr.needsUpdate=true;
    }
    count=0;
  }
  return {face,end};
}

export function createMarkers(scene,s) {
  const root=new T.Group();
  scene.add(root);
  root.visible=false;
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const badges={};
  for (const kind of Object.keys(palette)) {
    const mesh=new T.InstancedMesh(pin(kind),material,8);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    badges[kind]=mesh;
    root.add(mesh);
  }
  const {face,end}=ribbons(root,material);
  const pose=new T.Object3D();
  const tracks=new WeakMap();

  // Sample the surface once per activity so markings follow the hills.
  function ring(a,color,time) {
    let points=tracks.get(a);
    if (!points) {
      const radius=a.roof || a.kind==='hideout' ? 1.8 : 2.45;
      points=Array.from({length:48},(_,i)=>[radius-.20,radius,radius+.07].map(r=>{
        const x=a.x+r*Math.sin(tau*i/48), z=a.z+r*Math.cos(tau*i/48);
        return [x,surface(x,z)+.105,z];
      }));
      tracks.set(a,points);
    }
    const progress=a.progress || 0;
    for(let i=0;i<48;i++){
      if (i%6===5 && !progress) continue;
      const p=points[i], q=points[(i+1)%48];
      const bright=progress ? i<progress*48 : (i+Math.floor(time*15))%24<3;
      face(bright?gold:color,p[0],p[1],q[1],q[0]);
      face(paper,p[1],p[2],q[2],q[1]);
    }
  }

  function sparkle(x,y,z,r,angle,color) {
    const sx=Math.cos(angle)*r,sz=-Math.sin(angle)*r;
    const left=[x-sx,y,z-sz],right=[x+sx,y,z+sz];
    for(const dir of [-1,1]) {
      const vertical=[x,y+dir*r*1.4,z];
      face(color,left,[x-.22*sx,y+dir*.28*r,z-.22*sz],vertical,[x,y,z]);
      face(color,right,[x+.22*sx,y+dir*.28*r,z+.22*sz],vertical,[x,y,z]);
    }
  }

  function gate(a,time) {
    const point=(u,y,v=0)=>[a.x+u*Math.cos(a.axis)+v*Math.sin(a.axis),a.y+y,a.z-u*Math.sin(a.axis)+v*Math.cos(a.axis)];
    for(const side of [-1,1]) {
      const x=side*3.1, wave=.18*Math.sin(time*5);
      face(ink,point(x-.04,-.7),point(x+.04,-.7),point(x+.04,3.8),point(x-.04,3.8));
      for(let j=0;j<8;j++){
        const w=x-side*(.48+.12*Math.sin(j*.55+time*5)),y=.9+j*.35;
        const color=j%2?paper:a.scouted?mint:gold;
        face(color,point(x,y),point(w,y,wave),point(w,y+.35,wave),point(x,y+.35));
      }
    }
  }

  // A stamped miniature rises beside the courier when a view is collected.
  // Each stop gets a different little Riviera print, cut from flat colours.
  function postcard(id,t,p) {
    const scale=.86*Math.min(1,t*5,(2-t)*3);
    const spin=p.heading+.38*(1-Math.min(1,t*3));
    const tilt=.16+.18*Math.sin(t*3);
    const x=p.x+Math.cos(p.heading)*1.25, z=p.z-Math.sin(p.heading)*1.25;
    const y=p.y+1.9+Math.min(t,.42)*1.5+Math.max(0,t-1.6);
    let depth=0;
    function point(u,v) {
      const w=scale*(u*Math.cos(tilt)-v*Math.sin(tilt));
      return [x+w*Math.cos(spin)+depth*Math.sin(spin),
        y+scale*(v*Math.cos(tilt)+u*Math.sin(tilt)),z-w*Math.sin(spin)+depth*Math.cos(spin)];
    }
    function shape(color,...vertices) {
      depth+=.002;
      face(color,...vertices.map(([u,v])=>point(u,v)));
    }
    function box(color,l,b,r,h) {
      shape(color,[l,b],[r,b],[r,h],[l,h]);
    }
    function disc(color,u,v,r) {
      depth+=.002;
      const edge=i=>point(u+r*Math.sin(i*tau/20),v+r*Math.cos(i*tau/20));
      for(let i=0;i<20;i++)face(color,point(u,v),edge(i),edge(i+1));
    }
    const teal=0x077a7a, blue=0x2ba6c2, red=0xf54920;
    box(ink,-.86,-.61,.86,.61);
    box(paper,-.84,-.58,.84,.59);
    box(id==='cape'?0xffad6a:0x9ae2ec,-.76,-.41,.76,.51);
    disc(id==='cape'?red:gold,.28,.22,.21);
    shape(0x43899a,[-.76,-.18],[-.76,.12],[-.51,.27],[.27,-.18]);
    box(blue,-.76,-.41,.76,-.09);
    box(teal,-.76,-.41,.76,-.33);
    for(let i=0;i<3;i++) box(paper,.24-.06*i,-.16-i*.065,.39+.03*i,-.14-i*.065);
    if(id==='water' || id==='cape') {
      shape(paper,[-.25,.36],[-.25,-.11],[-.58,-.11]);
      shape(red,[-.20,.28],[-.20,-.11],[.02,-.11]);
      shape(ink,[-.62,-.15],[.06,-.15],[-.05,-.25],[-.53,-.25]);
      if(id==='cape') shape(teal,[.76,.14],[.76,-.41],[.26,-.41]);
    } else if(id==='grove') {
      disc(teal,-.35,.04,.36);
      for(const [u,v] of [[-.43,.22],[-.21,.04],[-.44,-.13]]) {
        disc(gold,u,v,.105);
        disc(paper,u-.04,v+.04,.02);
      }
    } else {
      shape(teal,[-.76,.01],[.05,-.27],[.08,-.41],[-.76,-.41]);
      if(id==='gate') {
        box(paper,-.56,-.1,-.28,.32);
        shape(red,[-.61,.32],[-.42,.48],[-.23,.32]);
        box(ink,-.47,.07,-.37,.22);
      } else {
        box(ink,-.45,-.18,-.4,.28);
        for(let i=0;i<3;i++)disc(teal,-.59+.17*i,.23+(i%2)*.07,.15);
      }
    }
    // Postmark and perforated corner.
    box(paper,.48,.19,.76,.51);
    box(red,.51,.22,.73,.48);
    disc(paper,.62,.35,.07);
    for(let i=0;i<5;i++) box(ink,-.73+i*.1,-.51,-.66+i*.1,-.48);
  }

  function route(path,color) {
    if (!path || path.length<2) return;
    // Keep the marks fixed relative to street corners, even as the rider moves.
    let travelled=0;
    for(let i=1;i<path.length && travelled<54;i++) {
      const [x,z]=path[i-1],[X,Z]=path[i],d=Math.hypot(X-x,Z-z);
      if(d<.1) continue;
      const dx=(X-x)/d,dz=(Z-z)/d;
      for(let t=d-2.8;t>0;t-=8) {
        if(travelled+t<4 || travelled+t>54) continue;
        const cx=x+t*dx,cz=z+t*dz;
        if(cx>43 && Math.abs(cz+74)<4) continue;
        const point=(u,v)=>{
          const px=cx+u*dx-v*dz,pz=cz+u*dz+v*dx;
          return [px,surface(px,pz)+.11,pz];
        };
        for(const sign of [-1,1]) {
          face(paper,point(.82,0),point(-.04,sign*.91),point(-.76,sign*.91),point(.10,0));
          face(color,point(.10,0),point(-.76,sign*.91),point(-1.06,sign*.91),point(-.20,0));
        }
      }
      travelled+=d;
    }
  }

  function update(time) {
    root.visible=s.phase==='ride' || s.phase==='pause';
    if (!root.visible) return;
    const p=s.player,j=s.jobs;
    for (const mesh of Object.values(badges)) mesh.count=0;
    if(j.objective && !j.suggested) route(j.route,palette[j.objective.kind]);
    for (const a of j.activities) {
      if (a.done) continue;
      const dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz);
      const target=a===j.objective;
      const range=target?125:a.kind==='hideout' && !j.heat?28:65;
      if (d>=range) continue;
      if (a.checkpoint) gate(a,time);
      if (d<36 && a!==j.ferry) ring(a,a.scouted?mint:palette[a.kind],time);
      if (d<1.6) continue;
      const size=(target?1.12:.9)*Math.min(1,(range-d)/10,(d-1.6)/4)*
        (.8+Math.min(d/52,1)*.86);
      const angle=Math.atan2(dx+6*Math.sin(p.heading),dz+6*Math.cos(p.heading));
      const y=a.y+2.55+size+.14*Math.sin(time*2.85+a.x);
      pose.position.set(a.x,y,a.z);
      pose.rotation.set(0,angle+.13*Math.sin(time*1.9+a.z),.045*Math.sin(time*2),'YXZ');
      pose.scale.setScalar(size);
      pose.updateMatrix();
      const mesh=badges[a.kind];
      mesh.setMatrixAt(mesh.count++,pose.matrix);
      if(a.scouted || a.jackpot || target) {
        for(const side of [-1,1]) {
          const r=size*(.18+.13*Math.sin(time*4+side*2));
          sparkle(a.x+Math.cos(angle)*side*size,y+side*.62*size,a.z-Math.sin(angle)*side*size,
            r,angle,a.scouted?mint:gold);
        }
      }
    }
    const ev=j.event, age=ev?s.elapsed-ev.time:1;
    if (ev?.kind==='discovery' && age<2) postcard(ev.id,age,p);
    if (age<.8) {
      for(let i=0;i<16;i++) {
        const a=i*2.4,r=1.1+age*(i%3+1)*1.6;
        sparkle(ev.x+Math.cos(a)*r,ev.y+.85+age*(5+i%5-8*age),ev.z+Math.sin(a)*r,
          (.8-age)*.32,p.heading,i%3===0?paper:i%3===1?gold:palette[ev.kind]);
      }
    }
    end();
    for(const mesh of Object.values(badges)){
      mesh.visible=mesh.count>0;
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {update};
}
