import * as T from './vendor/three.module.min.js';
import {Parts, vec, group, ink, cream, red, ruby, shine, scooter, radius} from './scooter.js';

const {sin, cos, PI, abs, min, max} = Math;
const navy = 0x104e63, teal = 0x65a7a4;
const axis = vec(0,0,-1);
const cap = [
  [-.282,.181,.196],[-.278,.234,.246],[-.253,.278,.287],[-.218,.308,.32],
  [-.153,.33,.346],[-.066,.343,.362],[.018,.344,.364],[.09,.334,.35],
  [.154,.312,.325],[.207,.279,.29],[.252,.235,.243],[.29,.182,.188],
  [.317,.123,.127],[.333,.063,.065],[.338,.001,.001]
];

// Wrap the visor, seals, peak and reflections around the same shell.
function visor(a,y,depth) {
  let i=1;
  while (cap[i][0]<y) i++;
  const [y0,x0,z0]=cap[i-1], [y1,x1,z1]=cap[i], f=(y-y0)/(y1-y0);
  return [(x0+f*(x1-x0)+depth)*sin(a),y,-(z0+f*(z1-z0)+depth)*cos(a)];
}
function helmet(parent,low) {
  const b = new Parts(low);
  const mid = -.074;
  b.loft(red,cap,48);
  b.loft(ink,[[-.298,.162,.178],[-.285,.228,.243],[-.266,.263,.276]],40);
  if (!low) b.loft(ruby,[[-.273,.249,.263],[-.26,.272,.281],[-.247,.287,.296]],40);
  // A continuous ivory racing stripe over the crown.
  for (const s of [-1,1]) {
    const stripe = cap.slice(s<0 ? 6 : 1,-1);
    b.patch(cream,low?2:8,stripe.length-1,(u,v,i,j)=>{
      const [y,w,d] = stripe[j];
      return [(u-.5)*.084,y+.0025*y/.33,s*(d+.003)*Math.sqrt(1-((u-.5)*.084/w)**2)];
    },false,s>0);
  }
  b.oval(cream,0,.335,0,.042,.006,.054);
  const surround = (c,depth,halfHeight,arc,shade) => {
    b.patch(c,low?12:32,low?6:16,(u,v)=>{
      const h=2*v-1, r=max(0,(abs(h)-.5)*2);
      return visor((2*u-1)*(arc-.25*(1-Math.sqrt(1-r*r))),mid+halfHeight*h,depth);
    },false,false,shade);
  };
  if(!low) surround(ink,.009,.178,1.235);
  surround(cream,.016,.166,1.205);
  surround(ink,.025,.13,1.097,(p)=>.69+max(0,p.y+.069)*6);
  if(!low) {
    b.patch(0x235562,36,3,(u,v)=>visor((u-.5)*1.99,.007+.029*v+.009*sin(u*8),.027));
    for (const a of [-.835,-.765,.878]) {
      b.patch(0x477579,2,6,(u,v)=>visor(a+u*.026+v*.061,-.074+v*.082,.029));
    }
  }
  // The peak has a dark underside and a rolled leading edge.
  const peak = (u,v)=>{
    const a=2.61*(u-.5),f=cos(1.16*a);
    return visor(a,.075+.028*v-.044*a*a,.014+.079*f*sin(PI*(.02+.88*v)));
  };
  b.patch(red,low?12:36,low?3:8,peak);
  if(!low) {
    const line = Array.from({length:25},(_,i)=>peak(i/24,.33));
    b.pipe(ruby,.007,line,32);
    b.pipe(shine,.005,Array.from({length:7},(_,i)=>peak(.284+i*.016,.49)),10);
    const gloss = Array.from({length:7},(_,i)=>visor(-.9+i*.074,.196+.012*i,.004));
    b.pipe(0xffebbc,.012,gloss,12);
    for(const i of [0,6]) b.oval(0xffebbc,...gloss[i],.012,.012,.012,0,8);
    b.oval(cream,...visor(-1.005,.177,.004),.013,.014,.013);
    for(const s of [-1,1]) {
      b.disc(ink,s*.339,-.094,-.028,.096,.028);
      b.disc(cream,s*.355,-.094,-.028,.084,.022);
      b.disc(ink,s*.368,-.094,-.028,.059,.011);
      b.disc(red,s*.377,-.094,-.028,.046,.017);
      b.disc(shine,s*.386,-.094,-.028,.017,.007);
    }
  }
  b.finish(parent,'Racing helmet');
  const eyes = new Parts(low);
  for(const s of [-1,1]) {
    eyes.patch(0xfff6de,low?4:8,low?6:16,(u,v)=>{
      const h=2*v-1, end=max(0,(abs(h)-.66)/.34);
      const a=s*.237+.011*h+(u-.5)*.108*Math.sqrt(max(0,1-end*end));
      const [x,y,z]=visor(a,mid+h*.066,.036);
      return [x,y-mid,z];
    });
  }
  const blink = eyes.finish(parent,'Eyes',new T.MeshBasicMaterial({vertexColors:true}));
  blink.position.y=mid;
  return blink;
}

function legs(parent,low) {
  const b = new Parts(low);
  b.loft(navy,[[.783,.128,.139,.337],[.816,.19,.211,.342],[.873,.215,.223,.348],
    [.922,.215,.199,.35],[.956,.196,.146,.35],[.965,0,0,.346]]);
  for(const s of [-1,1]) {
    const x=s*.133;
    b.pipe(navy,.101,[[s*.102,.891,.333],[s*.113,.889,.194],[x,.844,-.006],
      [x,.788,-.033],[x,.56,-.027]],16,14);
    b.oval(ink,x,.451,-.07,.098,.069,.166);
    b.loft(ink,[[.384,.045,.112,-.071,x],[.39,.097,.164,-.071,x],
      [.424,.099,.166,-.071,x],[.466,.095,.151,-.071,x],
      [.49,.084,.113,-.044,x],[.515,.083,.086,-.023,x],[.59,.08,.08,-.021,x]]);
    b.loft(navy,[[.526,.101,.098,-.021,x],[.556,.108,.104,-.021,x],[.616,.098,.1,-.027,x]]);
    if(low) continue;
    b.loft(teal,[[.564,.107,.105,-.022,x],[.58,.108,.105,-.023,x]]);
    b.pipe(teal,.006,[[.207*s,.922,.28],[.22*s,.889,.15],[.229*s,.851,.046]],8);
    b.loft(cream,[[.399,.1,.167,-.071,x],[.414,.102,.168,-.071,x]]);
    for (let j=0;j<2;j++) {
      const z=-.119-j*.039, y=.504-j*.011;
      b.pipe(cream,.007,[[x-.057,y-.014,z],[x,y,z],[x+.057,y-.014,z]],5);
    }
  }
  b.finish(parent,'Dungarees and boots','cloth');
}

function jacket(parent,low) {
  const b = new Parts(low);
  b.loft(ink,[[.039,.146,.119,0],[.063,.207,.159,-.008],[.104,.219,.164,-.018],[.131,.198,.155,-.027]]);
  b.loft(cream,[[.091,.191,.147,-.024],[.119,.22,.172,-.025],[.154,.225,.172,-.029],
    [.229,.213,.161,-.052],[.331,.218,.153,-.099],[.389,.202,.143,-.126],
    [.429,.158,.138,-.144],[.46,.11,.105,-.16],[.475,.01,.01,-.16]]);
  if (!low) {
    b.loft(0xf7c576,[[.107,.215,.169,-.025],[.122,.224,.175,-.025]]);
    b.pipe(0xcd863b,.008,[[0,.106,-.189],[0,.184,-.213],[0,.3,-.24],[0,.39,-.27]]);
    for(const s of [-1,1]) {
      b.pipe(0xf2bc68,.009,[[.162*s,.136,.092],[.165*s,.236,.05],[.16*s,.324,.007],[.165*s,.391,-.04]]);
    }
    // A winged roundel sewn onto the back of the jacket.
    for(const s of [-1,1]) for(let i=0;i<3;i++) {
      const y=.32-i*.026;
      b.pipe(red,.008,[[s*.04,y,.072+i*.012],[s*(.12-i*.016),y+.015,.045+i*.02]],1);
    }
    b.oval(ink,0,.298,.08,.068,.071,.013,-.466);
    b.oval(red,0,.298,.086,.057,.058,.013,-.466);
    b.oval(ink,0,.293,.096,.043,.027,.014,-.466);
    for(const s of [-1,1]) b.pipe(cream,.005,[[s*.015,.302,.106],[s*.015,.281,.116]],1);
  }
  b.finish(parent,'Courier jacket','cloth');
  const tie = new Parts(low);
  tie.oval(ruby,0,.424,-.151,.213,.064,.209,-.094);
  tie.oval(red,0,.453,-.15,.222,.056,.214,.045);
  tie.oval(red,0,.451,.05,.083,.07,.092);
  tie.finish(parent,'Scarf knot','cloth');
}

const grip = (s)=>vec(.3*s,1.084,.097);
const shoulder = (s)=>vec(.173*s,.325,-.1);
function arm(parent,bars,s,low) {
  // The longitudinal axis of the bent sleeve is its shoulder-to-grip chord.
  // This lets the cuff follow the steering without moving the gloves off the grips.
  const sleeve = new Parts(low);
  const rest = grip(s).add(bars.position).sub(vec(.173*s,1.145,.257));
  const l = rest.length();
  const elbow = [s*.085,-.109,-.304];
  sleeve.oval(cream,0,0,0,.093,.092,.098);
  sleeve.pipe(cream,.084,[[0,0,0],[s*.061,-.089,-.208],elbow,
    [s*.106,-.096,-.426],[s*.12,-.07,-.56]],14,16);
  sleeve.pipe(0xe4a45e,.087,[[.112*s,-.087,-.478],[.115*s,-.083,-.495]],1,16);
  sleeve.pipe(ink,.079,[[.119*s,-.073,-.541],[.122*s,-.069,-.574]],1,16);
  if (!low) {
    sleeve.pipe(0xf7c171,.008,[[s*.136,-.104,-.209],[s*.15,-.117,-.259],[s*.168,-.126,-.311],[s*.186,-.107,-.421]],10);
  }
  const m = sleeve.finish(parent,'Sleeve','cloth');
  m.geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(rest.normalize(),axis));
  const glove = new Parts(low), x=.3*s;
  glove.oval(ink,x,1.097,.125,.076,.067,.107,.168);
  glove.oval(ink,s*.252,1.079,.115,.05,.05,.065);
  if(!low) glove.pipe(teal,.005,[[s*.339,1.138,.147],[s*.33,1.146,.089],[s*.319,1.148,.067]],6);
  glove.finish(bars,'Gauntlet','cloth');
  const delta=vec(),joint=shoulder(s),target=grip(s);
  return (torso)=>{
    m.position.copy(joint).applyQuaternion(torso.quaternion).add(torso.position);
    delta.copy(target).applyQuaternion(bars.quaternion).add(bars.position).sub(m.position);
    m.scale.z=delta.length()/l;
    m.quaternion.setFromUnitVectors(axis,delta.normalize());
  };
}

// Two bias-cut silk ribbons, pinned to the knot. The cloth twists along its
// length so the red silhouette is legible from the side and in the chase view.
function scarf(parent,low) {
  const b = new Parts(low);
  const count = low ? 8 : 26;
  for (let k=0;k<2;k++) {
    b.patch(k ? 0xf13917 : red,4,count,(u,v)=>[u,v,k],false,false,
      p=>(.76+.24*p.y)*(p.x===0 || p.x===1 ? .67 : 1));
  }
  const m=b.finish(parent,'Silk scarf',new T.MeshPhongMaterial({
    vertexColors:true,side:T.DoubleSide,shininess:16,specular:0x30130d
  }));
  m.material.forceSinglePass=true;
  const g=m.geometry, pos=g.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  m.frustumCulled=false;
  return (phase,run,steer,title)=>{
    let i=0;
    for(let k=0;k<2;k++) for(let j=0;j<=count;j++) {
      const t=j/count, wave=t*8-phase+k;
      const wind=run+(1-run)*title;
      const x=(.39+.17*k-.74*title+.31*steer)*t+(.07*sin(wave)+.038*sin(wave*1.6))*t;
      const y=.45+t*(.12*wind-.38*(1-wind)-.16*k)+.055*t*sin(phase*.82-t*9+k);
      const z=.074+t*(.6+.19*wind-.19*k);
      const a=.43+sin(wave*.79)*.37+.68*title;
      const w=(.065-k*.02)*(.77+.3*t);
      for(let f=-2;f<=2;f++) {
        const d=f*w*.5;
        const cut=max(0,t-.86)*(.45-.42*abs(f));
        pos.setXYZ(i++,x+d*cos(a),y+d*sin(a)+.0022*f*f,z-cut);
      }
    }
    pos.needsUpdate=true;
    g.computeVertexNormals();
  };
}

function build(root,low) {
  const frame=group(root), chassis=group(frame);
  const {bars,wheels,front,tail}=scooter(frame,chassis,low);
  const torso=group(chassis,0,.82,.357);
  const head=group(torso,0,.747,-.169);
  const eyes=helmet(head,low);
  legs(chassis,low);
  jacket(torso,low);
  const sleeves=[arm(chassis,bars,-1,low),arm(chassis,bars,1,low)];
  const flutter=scarf(torso,low);
  let titlePose,spin=0,rearSpin=0,squat=0,velocity=0,lastGrounded=true,phase=0;
  return (p,time,dt)=>{
    const {speed=0,steer=0,lean=0,pitch=0,grounded=true,drift=false,brake=false,impact=0,title=false}=p;
    const run=min(1,abs(speed)/19);
    const step=min(.05,dt);
    if (titlePose===undefined) titlePose=+title;
    titlePose+=(+title-titlePose)*(1-Math.exp(-5*step));
    const look=titlePose, breath=sin(time*2.7), bounce=sin(time*12.3)*.002;
    frame.rotation.set(pitch,0,lean,'XYZ');
    frame.position.y=.069*(1-cos(lean));
    // Keep unsprung parts in contact while the chassis settles on its springs.
    if (grounded && !lastGrounded) velocity=-.86;
    lastGrounded=grounded;
    const rest=grounded ? -.033*impact-(brake ? .011 : 0) : .03;
    velocity+=(rest-squat)*290*step;
    velocity*=Math.exp(-15*step);
    squat+=velocity*step;
    chassis.position.y=squat+bounce;
    chassis.rotation.x=(brake ? -.019 : 0)-impact*.032+.003*cos(time*8);
    const turn=(.39-.23*run)*steer+look*.128;
    front.rotation.y=bars.rotation.y=turn;
    spin=(spin-speed*step/radius)%(2*PI);
    wheels[0].rotation.x=spin;
    rearSpin=(rearSpin-speed*step/radius*(drift ? 1.44 : 1))%(2*PI);
    wheels[1].rotation.x=rearSpin;
    tail.material.emissive.setHex(brake ? 0xff6031 : 0x741001);
    torso.position.y=.82+.006*breath+.005*run*sin(time*8.14)-.019*impact;
    torso.rotation.set(-run*.102-impact*.16+.009*breath,.046*look,.18*lean);
    head.rotation.set(-.065*look+.025*breath+.078*run-.086*impact,
      look*(.386+.052*sin(time*1.35))+.27*steer,-.24*lean-.059*look+.023*sin(time*1.77),'YXZ');
    // Blinks are slightly uneven and independent of suspension and steering.
    const blink=(time+.16*sin(.7*time))%4.43;
    eyes.scale.y=max(.055,min(1,abs(blink-2.95)*10,abs(blink-3.23)*12));
    for (const pose of sleeves) pose(torso);
    phase+=step*(4+run*7);
    flutter(phase,run,steer,look);
  };
}

// Replays share a low-poly silhouette and each cost just one draw call.
// Bake the pose once and retain some of the design's original contrast.
let echoGeometry;
function ghost(root,tint) {
  if (!echoGeometry) {
    const model=new T.Group();
    const update=build(model,true);
    update({speed:12},0,0);
    model.updateMatrixWorld(true);
    const batch=new Parts(true);
    model.traverse(m=>{
      if (m.isMesh) batch.add(m.geometry.clone(),null,m.matrixWorld);
    });
    echoGeometry=batch.geometry();
    const c=echoGeometry.attributes.color;
    for(let i=0;i<c.count;i++) {
      const light=.17+.74*c.getX(i)+.41*c.getY(i);
      c.setXYZ(i,light,light,light);
    }
  }
  const mat=new T.MeshLambertMaterial({color:tint,emissive:tint,emissiveIntensity:.105,
    vertexColors:true,transparent:true,opacity:.49,depthWrite:true});
  const m=new T.Mesh(echoGeometry,mat);
  root.add(m);
  return p=>{
    m.rotation.set(p.pitch||0,0,p.lean||0);
  };
}

export function createRider(tint=null) {
  const root=new T.Group();
  root.name=tint===null?'Courier':'Accomplice';
  const update=tint===null ? build(root,false) : ghost(root,tint);
  return {root,update};
}
