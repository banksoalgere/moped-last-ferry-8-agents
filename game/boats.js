import * as T from './vendor/three.module.min.js';

const tau = 2 * Math.PI, sin = Math.sin, cos = Math.cos;
const paper = 0xfff4da, white = 0xfffdf3, red = 0xf14925, navy = 0x103c47,
      glass = 0x216475, gold = 0xffb644, wood = 0xb56638, rail = 0xeadebd;

// Build each rigid moving part in one batch, including trim, rigging and paint.
export class Batch {
  constructor() {
    this.xyz = [];
    this.rgb = [];
    this.colors = new Map();
  }
  face(color, ...v) {
    if (!this.colors.has(color)) this.colors.set(color, new T.Color(color));
    const { r, g, b } = this.colors.get(color);
    for (let i=2; i<v.length; ++i) {
      this.xyz.push(...v[0], ...v[i-1], ...v[i]);
      this.rgb.push(r,g,b,r,g,b,r,g,b);
    }
  }
  box(c,x,y,z,w,h,d) {
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,u=y+h/2,v=y-h/2;
    this.face(c,[a,u,l],[a,u,r],[b,u,r],[b,u,l]);
    this.face(c,[a,v,r],[a,v,l],[b,v,l],[b,v,r]);
    this.face(c,[a,v,r],[b,v,r],[b,u,r],[a,u,r]);
    this.face(c,[a,v,l],[a,u,l],[b,u,l],[b,v,l]);
    this.face(c,[a,v,l],[a,v,r],[a,u,r],[a,u,l]);
    this.face(c,[b,v,r],[b,v,l],[b,u,l],[b,u,r]);
  }
  rod(c,a,b,r,n=5,end=r) {
    const axis = new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).normalize();
    const u = new T.Vector3(0,1,0);
    if(Math.abs(axis.y)>.96) u.set(1,0,0);
    u.cross(axis).normalize();
    const v = new T.Vector3().crossVectors(axis,u);
    let p,q;
    for(let i=0;i<=n;i++) {
      const t=i*tau/n, vec=u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t)).toArray();
      const f=a.map((x,j)=>x+vec[j]*r), g=b.map((x,j)=>x+vec[j]*end);
      if(i) {
        this.face(c,p,f,g,q);
        this.face(c,a,f,p);
        this.face(c,b,q,g);
      }
      p=f; q=g;
    }
  }
  mesh(material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    if (!material.isMeshBasicMaterial && !material.isShaderMaterial) g.computeVertexNormals();
    g.computeBoundingSphere();
    return new T.Mesh(g,material);
  }
}

// Chined hull. Sections run stern to stem, each with a rising sheer at the bow.
function hull(b, stations, layers) {
  let prev;
  for (const [y,k,c] of layers) {
    const ring=[];
    for(const [x,w,h] of stations) ring.push([x,y+h*k,w*k]);
    for(let i=stations.length-1;i>=0;i--) {
      const [x,w,h] = stations[i];
      ring.push([x,y+h*k,-w*k]);
    }
    if(prev) for(let j=0;j<ring.length;j++){
      const m=(j+1)%ring.length;
      b.face(c,prev[j],prev[m],ring[m],ring[j]);
    }
    prev=ring;
  }
  for (let i=1;i<stations.length;i++) {
    const j=prev.length-i;
    b.face(wood,prev[i-1],prev[i],prev[j-1],prev[j]);
  }
}

function sailboat(accent, numbered) {
  const b=new Batch();
  hull(b,[[-3.4,.84,.14],[-2.2,1.15,.04],[0,1.2,0],[2,.89,.06],[3.3,.32,.2],[3.9,.015,.33]],
    [[-.3,.65],[.16,.83,navy],[.48,1,paper],[.56,1.01,accent],[.63,1,white]]);
  b.box(paper,0,.8,0,2.4,.4,1.6);
  b.box(glass,0,.98,0,2.2,.19,1.46);
  b.box(white,0,1.12,0,2.53,.1,1.7);
  b.rod(wood,[.43,.56,0],[.43,9.3,0],.062,6,.037);
  b.rod(wood,[.44,1.6,0],[-3.7,1.6,.64],.05);
  b.rod(navy,[.43,9.2,0],[3.76,.94,0],.014,3);
  b.face(accent,[.43,9.25,0],[-.7,9.07,.2],[.43,8.85,0]);
  // Fill the linen with a draft from offshore. The headsail and main overlap at the foot.
  for(const jib of [false,true]) {
    const root=jib?.61:.3, foot=jib?1.26:1.68, height=jib?6.78:7.18, span=jib?3:-3.86;
    const point=(u,t)=>[root+span*u*(1-t),foot+height*t+.22*u*(1-t),
      (jib?-1:1)*(.07+(.62*u+.55*sin(u*Math.PI))*(1-t))];
    for(let j=0; j<10; j++) for(let i=0; i<5; i++){
      const u=i/5,v=(i+1)/5,t=j/10;
      let c = jib?0xffefcf:white;
      if (!jib && (j===0 || j===7 && numbered)) c=accent;
      if (jib && numbered && j===1) c=accent;
      b.face(c,point(u,t),point(v,t),point(v,t+.1),point(u,t+.1));
    }
  }
  return b.mesh();
}

function buoyRing(b,x,y,z,side) {
  const point=t=>[x+cos(t)*.32,y+sin(t)*.32,z+side*.08];
  for(let i=0;i<16;i++) b.rod(i%4===0?white:red,point(i*tau/16),point((i+1)*tau/16),.09,5);
}

function ferry() {
  const b = new Batch(), group=new T.Group();
  hull(b,[[0,5,0],[17,5,0],[20.7,4.7,.08],[23.6,3.55,.29],[25.4,1.8,.59],[26,.14,.8]],
    [[-1.6,.91],[-1.02,.98,red],[-.42,1,navy],[-.24,1.01,gold],[-.06,1,paper]]);
  b.box(0x608887,10,-.04,0,20,.08,9.97);
  b.box(0x497678,9,.006,0,18,.012,6.12);
  for(const s of [-1,1]) {
    const z=s*4.74;
    b.box(paper,10,.39,z,20,.78,.42);
    b.box(navy,10,.77,z,20,.08,.51);
    b.box(white,10,1.27,z,20,.075,.075);
    for(let i=.1;i<20;i+=1.25) b.box(paper,i,1.01,z,.061,.55,.061);
    for(let i=1;i<18;i+=2.6) {
      b.box(white,i,.018,s*2.85,1.8,.018,.13);
      b.box(glass,i,.42,s*4.967,1.27,.31,.05);
      b.rod(navy,[i,-.44,5.08*s],[i,.32,5.08*s],.21,8);
    }
    b.box(paper,12,2.2,s*4,11,4.4,1.13);
    b.box(red,12,1.18,s*4,11.02,.2,1.18);
    b.box(navy,12,3.56,s*4,11.04,.97,1.17);
    for(let i=7;i<17.5;i+=1.05) {
      b.box(glass,i,3.59,s*4,.88,.72,1.22);
      b.box(paper,i-.49,3.59,s*4,.084,.99,1.22);
    }
    for (const x of [7.6,12,16.4]) {
      buoyRing(b,x,1.78,s*4.57,s);
      buoyRing(b,x,1.78,s*3.43,-s);
    }
    b.box(paper,.5,.98,s*4.15,1,1.96,1.48);
    b.box(navy,.5,1.94,s*4.15,1.09,.12,1.56);
    b.rod(gold,[.5,2,s*4.15],[.5,2.32,s*4.15],.16,9);
    // Two bands of deck chevrons lead into the open stern.
    for(const x of [2,5,8,11]) b.face(gold,[x,.025,0],[x-.94,.025,s*1.72],[x-.48,.025,s*1.72],[x+.46,.025,0]);
  }
  b.box(paper,19.1,2.2,0,3.2,4.4,8.55);
  b.box(navy,17.46,1.49,0,.1,2.98,2.08);
  b.box(red,17.39,1.36,0,.08,2.72,1.81);
  b.box(glass,17.32,2.05,0,.08,.68,1.25);
  b.box(navy,14,4.23,0,15.8,.36,9.55);
  b.box(white,14,4.48,0,16,.21,9.73);
  b.box(paper,17.6,5.38,0,5.85,1.63,8);
  b.box(navy,17.6,6.08,0,6.14,1.44,8.52);
  b.box(white,17.6,6.92,0,6.95,.28,9.4);
  for (const s of [-1,1]) {
    for(let i=-3.6;i<4;i+=1.2) {
      b.box(glass,17.61+3.09*s,6.09,i,.079,1.08,1.05);
      b.box(paper,17.61+3.11*s,6.09,i-.57,.098,1.46,.079);
    }
    b.box(glass,17.6,6.08,s*4.28,5.8,1.08,.06);
    for(let x=14.75;x<21;x+=1.14) b.box(white,x,6.08,s*4.35,.09,1.32,.1);
    b.box(white,10.5,5.44,s*4.6,8.5,.075,.075);
    for(let x=6.3;x<15;x+=.95) b.box(white,x,4.99,s*4.6,.07,.95,.07);
    b.rod(white,[8.6,5.1,s*3.6],[12.2,5.1,s*3.6],.43,8);
    b.rod(red,[10.3,5.1,s*3.6],[10.49,5.1,s*3.6],.45,8);
  }
  for(const [a,d,c] of [[4.5,5.5,navy],[5.5,8,red],[8,8.35,white],[8.35,8.98,navy]])
    b.rod(c,[11-a*.17,a,0],[11-d*.17,d,0],1.28,16);
  b.rod(paper,[17,7,0],[17,11.53,0],.13,8,.066);
  b.box(navy,17,9.7,0,.14,.11,3.5);
  b.box(paper,17,8,0,.51,.21,2.91);
  b.rod(gold,[17,11.5,0],[17,11.8,0],.13,8);
  for(let i=0;i<3;i++) {
    const a=17-i*.79;
    b.face([0x138071,white,red][i],[a,11.43,.11*i],[a-.79,11.36,.11*(i+1)],[a-.79,10.28,.11*(i+1)],[a,10.35,.11*i]);
  }
  const boat=b.mesh();
  boat.castShadow=boat.receiveShadow=true;
  const r=new Batch();
  r.box(0x53787a,-2.5,-.095,0,5,.22,6.58);
  for(let x=-4.85;x<0;x+=.27) r.box(0x819c95,x,.024,0,.044,.026,6.5);
  for(const s of [-1,1]) {
    r.box(navy,-2.5,.074,3.2*s,5,.15,.25);
    for(let i=0;i<10;i++) r.box(gold,-.15-i*.5,.087,3.2*s,.24,.15,.26);
  }
  const ramp=r.mesh();
  ramp.receiveShadow=true;
  group.add(boat,ramp);
  return {group,ramp};
}

// Broken streaks of reflected hull and a small bow wave, both stuck to the waterline.
function waterline(length,width) {
  const b=new Batch();
  for(let i=0;i<34;i++) {
    const s=i%2===0?1:-1, t=(i+1)/36;
    const x=length*(t-.6), z=width*s*(.9+.3*sin(i*13.7)-t*t*t*.6);
    const l=length*(.025+.16*(.5+.5*sin(i*9.2)));
    b.face(i%3===0?0xc1ffef:0x056879,[x,0,z],[x+l,.002,z-width*.04],[x+l*1.7,0,z],[x+l*.5,.002,z+width*.11]);
  }
  return b.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.72,depthWrite:false}));
}

export function ferryOffset(t) {
  // Ease to cruising distance if a result is left open indefinitely. The
  // camera and rider both use this displacement, so they stop with the ship.
  if(t>40) t=40+15*(1-Math.exp((40-t)/15));
  return 5 * (t - 1 + Math.exp(-t));
}

export function createFleet(scene,s) {
  const {group,ramp}=ferry();
  const wash=waterline(26,5.45);
  wash.position.set(13,-1.16,0);
  group.add(wash);
  scene.add(group);

  const trail = new Batch();
  for(let i=0;i<86;i++){
    const u=i/86,z=sin(i*4.6)*(3+u*2),x=-u*22;
    trail.face(i%3===0?white:0x85e2d4,[x,0,z],[x-3,0,z-.28],[x-4,0,z],[x-2,0,z+.49]);
  }
  const foam=trail.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false}));
  group.add(foam);
  foam.position.y=-1.173;
  const fleet=[
    [55,32,1.04,-1.16,red],[129,21,1.23,1.38,gold],[91,68,.76,-1.02,glass],
    [31,-30,.74,.98,glass],[91,-42,.97,2.1,red],[48,-127,1,-1.7,gold],
    [156,-141,1.46,1.02,red],[134,103,1.2,-1.72,gold]
  ].map(([x,z,k,angle,c],i)=>{
    const ship=sailboat(c,i%3===0), glints=waterline(7.5,1.47);
    glints.scale.setScalar(k);
    ship.scale.setScalar(k);
    scene.add(ship,glints);
    return {ship,glints,x,z,angle};
  });
  return function update(t){
    const depart=s.jobs.ferry.depart;
    const distance=ferryOffset(depart);
    group.position.set(49+distance,0,-74);
    // Clear the pier, then stow the ramp just below the vehicle deck.
    ramp.position.y=-.32*T.MathUtils.smoothstep(distance,1.05,2);
    ramp.position.x=5.1*T.MathUtils.smoothstep(distance,2,9);
    ramp.visible=distance<9;
    foam.visible=depart>.05;
    foam.scale.x=Math.min(1,distance/23);
    foam.material.opacity=(.71+.1*sin(t*9))*Math.min(1,depart)*Math.exp(Math.min(0,40-depart)/15);
    wash.material.opacity=.65+.11*sin(t*2.7);
    fleet.forEach(({ship,glints,x,z,angle},i)=>{
      const cycle=t+i*31, a=angle+.045*sin(cycle*.38);
      const drift=sin(cycle*.109)*2.1;
      glints.position.set(x+cos(a)*drift,-1.164,z-sin(a)*drift);
      glints.rotation.y=a;
      glints.material.opacity=.65+.16*sin(cycle*2.2);
      ship.position.copy(glints.position);
      ship.position.y+=.076*sin(cycle*1.61);
      ship.rotation.set(.047*sin(cycle*1.2),a,.022*cos(cycle*1.1),'YXZ');
    });
  };
}
