import * as T from './vendor/three.module.min.js';

export const ink = 0x082b36, cream = 0xffefcc, red = 0xff471e, ruby = 0xba2516,
  chrome = 0xb5dcd5, steel = 0x4c8389, gold = 0xffbd53, shine = 0xffe6a8;
const {sin, cos, PI} = Math;
const paint = new T.MeshPhongMaterial({vertexColors:true, specular:0x49332a, shininess:46});
const cloth = new T.MeshPhongMaterial({vertexColors:true, specular:0x151619, shininess:10});
const color = new T.Color(), vertex = new T.Vector3(), normal = new T.Vector3();
export const vec = (x,y,z) => new T.Vector3(x,y,z);
export function group(parent, x=0,y=0,z=0) {
  const part = new T.Group();
  parent.add(part);
  part.position.set(x,y,z);
  return part;
}

// Combine the surfaces of each articulated part, including its painted shading.
export class Parts {
  constructor(low) {
    this.low = low;
    this.pos = []; this.norm = []; this.col = []; this.index = [];
  }
  add(g, tint, matrix, shade) {
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const {position, normal:n, color:c} = g.attributes;
    const base = this.pos.length/3;
    if (!c) color.setHex(tint);
    for (let i=0; i<position.count; i++) {
      vertex.fromBufferAttribute(position,i);
      normal.fromBufferAttribute(n,i);
      const light = shade ? shade(vertex,normal) : 1;
      if (c) color.fromBufferAttribute(c,i);
      this.pos.push(vertex.x,vertex.y,vertex.z);
      this.norm.push(normal.x,normal.y,normal.z);
      this.col.push(color.r*light,color.g*light,color.b*light);
    }
    const idx = g.getIndex();
    for (let i=0; i<(idx ? idx.count : position.count); i++) this.index.push(base+(idx ? idx.getX(i) : i));
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setIndex(this.index);
    for (const [k,v] of [['position',this.pos],['normal',this.norm],['color',this.col]])
      g.setAttribute(k,new T.Float32BufferAttribute(v,3));
    return g;
  }
  finish(parent,name,material=paint) {
    const m = new T.Mesh(this.geometry(),material === 'cloth' ? cloth : material);
    m.name = name;
    m.castShadow = m.receiveShadow = !this.low;
    parent.add(m);
    return m;
  }
  oval(c,x,y,z,w,h,d,angle=0,steps=14) {
    const count = this.low ? 8 : steps;
    const g = new T.SphereGeometry(1,count,count/2).scale(w,h,d).rotateX(angle).translate(x,y,z);
    this.add(g,c,null,(_,n)=>.9+.1*n.y);
  }
  disc(c,x,y,z,r,length,axis='x',steps=20) {
    const g = new T.CylinderGeometry(r,r,length,this.low ? 8 : steps);
    if (axis==='x') g.rotateZ(PI/2);
    if (axis==='z') g.rotateX(PI/2);
    this.add(g.translate(x,y,z),c);
  }
  pipe(c,r,points,steps=12,sides=6) {
    const curve = new T.CatmullRomCurve3(points.map(p=>vec(...p)));
    this.add(new T.TubeGeometry(curve,this.low ? Math.min(steps,5) : steps,r,this.low ? 5 : sides),c);
  }
  // u runs around the body from the front towards +X. v runs from bottom to top.
  patch(c,segments,rows,fn,wrap=false,flip=false,shade) {
    const p=[], i=[], stride=segments+(wrap ? 0 : 1);
    for (let j=0; j<=rows; j++) for (let k=0; k<stride; k++) {
      p.push(...fn(k/segments,j/rows,k,j));
      if (j===rows || k===segments) continue;
      const a=j*stride+k, b=j*stride+(k+1)%stride;
      if (flip) i.push(a,b,a+stride,b,b+stride,a+stride);
      else i.push(a,a+stride,b,b,a+stride,b+stride);
    }
    const g = new T.BufferGeometry();
    g.setIndex(i);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    this.add(g,c,null,shade);
  }
  // Each ring defines height, half-width, depth, then optional fore/aft and lateral offsets.
  loft(c,rings,steps=24) {
    this.patch(c,this.low?10:steps,rings.length-1,(u,v,i,j)=>{
      const [y,w,d,z=0,x=0]=rings[j], a=u*2*PI;
      return [x+w*sin(a),y,z-d*cos(a)];
    },true,false,(_,n)=>.89+.12*n.y);
  }
}

const axle = .67;
export const radius = .26;
function wheel(parent,low) {
  const b = new Parts(low);
  const circle = (c,r,width,x=0) => {
    b.add(new T.TorusGeometry(r,width,low?6:(width>.01?10:5),low?16:36).rotateY(PI/2).translate(x,0,0),c);
  };
  circle(0x102e36,.187,.073);
  b.disc(cream,0,0,0,.194,.139,'x',36);
  b.disc(ink,0,0,0,.151,.144,'x',40);
  b.disc(chrome,0,0,0,.137,.15,'x',40);
  if (!low) for (const s of [-1,1]) {
    circle(0x224650,.206,.004,s*.071);
    circle(0x82a8a3,.129,.007,s*.076);
    b.disc(steel,s*.076,0,0,.076,.01);
    b.disc(cream,s*.084,0,0,.056,.016);
    for (let i=0;i<8;i++) {
      const a=i*PI/4;
      b.oval(ink,s*.076,.103*cos(a),.103*sin(a),.004,.012,.018,a,8);
      if (i%2===0) b.disc(ink,s*.093,.042*cos(a),.042*sin(a),.005,.004,'x',6);
    }
    // Shallow tread channels on the shoulders of the tyres.
    for (let i=0;i<20;i++) {
      const a=i*PI/10;
      b.pipe(0x09212a,.003,[[0,.258*cos(a),.258*sin(a)],
        [.033*s,.251*cos(a+.05),.251*sin(a+.05)],
        [.058*s,.23*cos(a+.06),.23*sin(a+.06)]],2,3);
    }
  }
  return b.finish(parent,'Whitewall');
}

function body(parent,low) {
  const b = new Parts(low);
  b.loft(red,[[.247,.05,.22,.02],[.265,.168,.333,.032],[.3,.203,.362,.024],
    [.36,.215,.38,.01],[.375,.207,.373,.01],[.378,.025,.11,.015]]);
  b.loft(ink,[[.366,.197,.309,0],[.383,.19,.3,0],[.384,.01,.01,0]]);
  b.loft(ruby,[[.265,.125,.11,.225],[.29,.168,.17,.265],[.465,.191,.32,.387],
    [.567,.211,.436,.498],[.661,.19,.421,.535],[.697,.147,.38,.527],[.7,0,0,.527]]);
  b.loft(ink,[[.675,.03,.35,.518],[.692,.156,.396,.518],[.738,.193,.431,.531],
    [.777,.194,.424,.527],[.802,.165,.391,.522],[.818,.079,.26,.526],[.819,.001,.001,.526]]);
  if (!low) b.loft(0x42717a,[[.749,.197,.43,.531],[.76,.198,.43,.531]]);
  for (const s of [-1,1]) {
    // Pontoon covers with a rolled skirt and three inset cooling slots.
    b.loft(red,[[.277,.005,.044,.247,s*.177],[.292,.058,.115,.267,s*.177],
      [.369,.106,.213,.335,s*.18],[.442,.123,.33,.458,s*.181],
      [.478,.126,.42,.55,s*.179],[.53,.129,.451,.583,s*.173],
      [.594,.15,.424,.591,s*.138],[.65,.148,.375,.569,s*.135],
      [.683,.095,.284,.536,s*.113],[.69,0,0,.536,s*.123]]);
    if (low) continue;
    b.pipe(chrome,.009,[[.176*s,.306,-.285],[.191*s,.306,-.18],[.195*s,.306,.122],[.186*s,.306,.18]]);
    b.pipe(ruby,.009,[[.264*s,.377,.269],[.287*s,.424,.39],[.292*s,.47,.593],
      [.266*s,.483,.81],[.18*s,.485,.984]],20);
    b.pipe(shine,.008,[[.277*s,.624,.445],[.283*s,.621,.599],[.266*s,.609,.785],[.247*s,.593,.882]]);
    for (let j=0;j<3;j++) {
      const y=.562-j*.031,z=.415+j*.02;
      b.pipe(ink,.009,[[s*(.293+.005*j),y,z],[s*(.302+.002*j),y,z+.09],[s*(.304+.002*j),y,z+.173-j*.015]],6);
    }
    b.disc(cream,s*.264,.525,.267,.022,.018);
    b.disc(steel,s*.275,.525,.267,.009,.006);
    b.disc(ink,s*.095,radius,axle,.036,.035);
    b.pipe(ink,.036,[[.09*s,.306,.316],[.106*s,.26,.535],[.108*s,.26,.67]]);
    b.disc(chrome,.118*s,.26,.67,.023,.013);
    b.pipe(chrome,.014,[[.09*s,.643,.791],[.14*s,.713,.88],[.141*s,.724,1.016],[0,.724,1.047]]);
    b.oval(ink,s*.123,.201,.727,.046,.048,.244,-.065);
    b.disc(steel,s*.123,.216,.955,.04,.05,'z');
    b.disc(ink,s*.123,.216,.981,.027,.005,'z');
    b.oval(ink,s*.145,.556,.986,.056,.05,.04);
    b.oval(0xff9218,s*.145,.557,1.01,.043,.036,.03);
  }
  if (!low) {
    b.pipe(chrome,.01,[[-.139,.723,.963],[.139,.723,.963]],1);
    // Enamel number plate and raised rear light.
    b.oval(ink,0,.585,.966,.128,.077,.059);
    b.oval(cream,0,.579,.989,.109,.063,.045);
    const plate=(c,w,h,z)=>b.add(new T.BoxGeometry(w,h,.012).rotateX(.298).translate(0,.438,z),c);
    plate(ink,.19,.14,1.005);
    plate(cream,.174,.124,1.013);
    for (const path of [[[-.052,.035],[-.016,.035],[-.016,-.035],[-.052,-.035],[-.052,.035]],
        [[.008,.035],[.052,.035],[.02,-.035]]]) {
      for(let i=1;i<path.length;i++) b.pipe(ink,.007,path.slice(i-1,i+1).map(([x,y])=>[x,.438+y,1.022+.31*y]),1);
    }
  }
  b.finish(parent,'Coachwork');
  const lamp = new Parts(low);
  lamp.oval(0xff2815,0,.586,1.017,.09,.045,.033);
  lamp.oval(0xffab63,0,.604,1.04,.061,.006,.007);
  return lamp.finish(parent,'Brake lamp',new T.MeshPhongMaterial({vertexColors:true,emissive:0x761003}));
}

function shield(parent,low) {
  const b = new Parts(low);
  // Pressed metal apron with a curved return at the footboard.
  const profile = [[.283,-.223,.13],[.322,-.285,.198],[.4,-.352,.24],
    [.512,-.413,.268],[.69,-.457,.28],[.868,-.46,.275],[.962,-.445,.259],
    [.989,-.44,.224],[.998,-.438,.02]];
  const point = (u,j,depth=0)=>{
    const [y,z,w]=profile[j];
    return [u*w,y,z-(1-u*u)*w*.43+depth];
  };
  const n=profile.length-1;
  for (const front of [true,false]) {
    b.patch(front?red:ruby,low?6:20,n,(u,v,i,j)=>point(2*u-1,j,front?0:.026),
      false,!front,(_,normal)=>.9+.18*normal.y);
  }
  for(const s of [-1,1]) {
    const edge=profile.map((_,j)=>point(s,j,.012));
    b.pipe(chrome,.019,edge,24);
    if (!low) b.pipe(cream,.006,profile.slice(1,-1).map((_,j)=>point(.94*s,j+1,-.005)),18);
  }
  b.loft(red,[[.474,.008,.014,-.522],[.57,.087,.063,-.543],[.66,.089,.065,-.547],
    [.818,.072,.054,-.551],[.986,.063,.052,-.529],[1.055,.084,.057,-.51]]);
  if(!low) {
    b.disc(ink,0,.891,-.599,.052,.018,'z');
    b.disc(gold,0,.891,-.612,.043,.013,'z');
    b.disc(ink,0,.891,-.619,.033,.005,'z');
    for (let j=0;j<3;j++) {
      const y=.777-j*.035;
      b.pipe(ink,.009,[[-.05,y,-.598-j*.002],[0,y,-.61-j*.002],[.05,y,-.598-j*.002]],8);
    }
    for (const s of [-1,1]) {
      b.pipe(cream,.004,[[s*.012,.904,-.623],[s*.012,.88,-.623]],1);
      b.oval(ruby,s*.203,.817,-.518,.036,.072,.021);
      b.oval(0xffa525,s*.203,.817,-.531,.025,.058,.019);
      b.oval(shine,s*.203,.834,-.547,.01,.024,.004);
    }
  }
  b.finish(parent,'Apron');
}

function steering(parent,low) {
  const b = new Parts(low);
  b.loft(red,[[.98,.058,.059],[1.033,.092,.101,-.008],[1.056,.154,.133,-.011],
    [1.124,.175,.136,-.012],[1.166,.139,.11,-.014],[1.187,.04,.034,-.012],[1.188,0,0]]);
  b.disc(ink,0,1.107,-.113,.116,.061,'z',36);
  b.disc(chrome,0,1.107,-.145,.109,.032,'z',36);
  b.disc(gold,0,1.107,-.162,.094,.017,'z',36);
  for (const s of [-1,1]) {
    b.pipe(red,.044,[[0,1.09,0],[.148*s,1.098,.013],[.245*s,1.085,.06]],7);
    b.pipe(ink,.029,[[.214*s,1.085,.055],[.36*s,1.082,.125]],1);
    b.oval(ink,.36*s,1.082,.125,.031,.03,.03);
    b.pipe(chrome,.01,[[.187*s,1.107,.018],[.22*s,1.16,-.024],[.318*s,1.22,-.144],[.361*s,1.261,-.183]]);
    b.oval(ink,.366*s,1.284,-.183,.065,.076,.027);
    b.oval(chrome,.366*s,1.284,-.191,.062,.074,.027);
    if (low) continue;
    b.oval(0x8dd9da,.366*s,1.284,-.163,.052,.063,.012);
    b.oval(cream,.35*s,1.309,-.215,.02,.012,.004);
    b.pipe(chrome,.009,[[.191*s,1.08,.025],[.24*s,1.063,-.005],[.354*s,1.061,.026]],6);
    b.oval(chrome,s*.354,1.061,.026,.014,.014,.014);
  }
  if (!low) {
    b.oval(ink,0,1.158,.048,.077,.028,.06,-.49);
    b.oval(cream,0,1.17,.063,.067,.024,.05,-.49);
  }
  b.finish(parent,'Headset and mirrors');
  const beam = new Parts(low);
  beam.oval(0xffedb5,0,1.107,-.168,.088,.088,.028,0,22);
  if (!low) beam.oval(0xffffff,-.017,1.142,-.19,.042,.017,.007);
  beam.finish(parent,'Headlamp',new T.MeshBasicMaterial({vertexColors:true}));
}

function mudguard(parent,low) {
  const b = new Parts(low);
  const arc=(u,v,r=0)=>{
    const a=1.2-2.37*u, t=(v-.5)*PI;
    const d=.258+.118*cos(t)+r;
    return [.128*sin(t),d*cos(a),-d*sin(a)];
  };
  b.patch(red,low?10:28,low?6:16,(u,v)=>arc(u,v),false,true);
  for (const s of [-1,1]) {
    b.pipe(chrome,.028,[[.09*s,0,0],[.095*s,.156,.056],[.084*s,.37,.136]]);
    b.disc(ink,.096*s,0,0,.045,.038);
    if (low) continue;
    b.disc(chrome,.117*s,0,0,.029,.012);
    b.disc(steel,.124*s,0,0,.014,.005,'x',6);
    b.pipe(ink,.009,Array.from({length:15},(_,i)=>arc(i/14,s<0 ? 0 : 1)),16,5);
    b.pipe(shine,.007,Array.from({length:8},(_,i)=>arc(.249+i*.053,s<0 ? .145 : .855,.002)));
    b.pipe(red,.012,Array.from({length:11},(_,i)=>arc(s<0?0:1,i/10)),16);
  }
  b.finish(parent,'Front suspension');
}

export function scooter(frame,chassis,low) {
  const rear = group(frame,0,radius,axle);
  const front = group(frame,0,radius,-axle);
  const bars = group(chassis,0,0,-.502);
  const tail = body(chassis,low);
  shield(chassis,low);
  steering(bars,low);
  mudguard(front,low);
  const frontWheel = wheel(front,low), rearWheel = frontWheel.clone();
  rear.add(rearWheel);
  const wheels = [frontWheel,rearWheel];
  return {front,bars,wheels,tail};
}
