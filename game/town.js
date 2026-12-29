import * as T from './vendor/three.module.min.js';
import { buildings, props, height } from './world.js';
import { Batch, ivory, iron, paintAtlas } from './townArt.js';

const π=Math.PI, turn=π*2, white=0xffffff, clay=0xc25935, brass=0xf5b64a, pine=0x165545;
const plaster=[0xffcc88,0xffdbad,0xf5a27e,0xffe6bc,0xffc674,0xe68867,0xf8d197,0xffe7ca,0xe6b28b,0xf7b997];
const fabric=[0xf2492c,0x138578,0xffac20,0xed472e,0x277387];
const blooms=[0xff412a,0xff516c,0xff9426,0xfff0cf];
const groundAt=(g,x,z)=>{
  const [X,,Z]=g.point(x,0,z);
  return height(X,Z)-g.y;
};
function randomFor(o) {
  let n=Math.round(o.x*87652+o.z*27241+37423);
  return ()=> (n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296;
}

function hipRoof(g,o,rng) {
  const {w,d,h}=o;
  g.box(0,h-.3,0,w+.34,.23,d+.34,ivory);
  g.box(0,h-.09,0,w+.72,.21,d+.72,clay);
  const a=w/2+.36,b=d/2+.36,f=h+.12;
  const pitch=Math.min(a,b)*(.26+rng()*.16);
  const ridge=Math.max(.65,a-b*.68);
  const A=[-a,f,b],B=[a,f,b],C=[a,f,-b],D=[-a,f,-b];
  const L=[-ridge,f+pitch,0],R=[ridge,f+pitch,0];
  const tint=rng()<.5?0xffefe3:white;
  g.polygon([A,B,R,L],tint,'roof');
  g.polygon([B,C,R],tint,'roof');
  g.polygon([C,D,L,R],tint,'roof');
  g.polygon([D,A,L],tint,'roof');
  g.box(0,f+pitch-.06,0,ridge*2+.16,.17,.23,0xee7a42);
  if(rng()<.72) {
    const x=(rng()-.5)*a,z=-.48*b;
    g.box(x,h,z,.68,pitch+.63,.63,ivory);
    g.box(x,h+pitch+.63,z,.45,.28,.45,iron);
    g.box(x,h+pitch+.91,z,.89,.16,.79,clay);
  }
}

// A striped awning with a canvas valance, iron stays and a painted fascia.
function awning(g,near,x,y,z,w,col,sign) {
  const n=Math.floor(w/.72)*2+1;
  for(let i=0;i<n;i++){
    const l=x-w/2+w*i/n,r=l+w/n,c=i%2?ivory:col;
    const points=[[l,y-.55,z+1.24],[r,y-.55,z+1.24],[r,y,z],[l,y,z]];
    g.polygon(points,c);
    g.polygon(points.reverse(),c);
    g.face((l+r)/2,y-.8,z+1.24,r-l,.25,c);
    near.polygon([[l,y-.8,z+1.24],[(l+r)/2,y-.87,z+1.24],[r,y-.8,z+1.24]],c);
  }
  for(const s of [-1,1]) near.box(x+s*(w/2-.07),y-.64,z+.6,.055,.065,1.22,iron);
  if(sign!==null) {
    const width=Math.min(w*.93,2.95);
    g.box(x,y+.02,z+.08,width+.08,.55,.18,0x9b563c);
    g.face(x,y+.05,z+.19,width,.49,white,'sign'+sign);
  }
}
function flowerBox(near,x,y,z,rng) {
  const tint=blooms[Math.floor(rng()*blooms.length)];
  near.box(x,y,z,1.34,.23,.33,clay);
  near.box(x,y+.18,z,1.41,.09,.38,0xe78e55);
  for(let k=-1;k<=1;k++){
    const q=x+.43*k;
    near.leaf(q,y+.33,z+.08,.41,.27,.25,k===0?0x43803e:pine,true);
    near.leaf(q+.05,y+.42+rng()*.12,z+.19,.27,.2,.17,tint,true);
  }
}
function balcony(g,near,x,y,z,w,rng) {
  g.box(x,y-.2,z+.43,w+.21,.18,1,ivory);
  g.face(x,y-.02,z+.92,w,1,white,'rail');
  near.box(x,y+.93,z+.92,w+.06,.065,.09,iron);
  for(const s of [-1,1]) {
    const a=x+s*w/2;
    near.box(a,y,z+.92,.07,1,.07,iron);
    near.box(a,y+.93,z+.46,.07,.07,.92,iron);
    near.box(a-s*.31,y-.48,z+.26,.21,.29,.53,ivory);
  }
  if(rng()<.81) flowerBox(near,x,y+.55,z+1,rng);
}

function bougainvillea(g,x,y,z,side,rng) {
  const bloom=rng()<.5?0xff4162:0xff592d;
  for(let i=0;i<8;i++){
    const X=x+side*(i<4?rng()*.16:(i-3)*.33);
    const Y=y-(i<4?(4-i)*.37:rng()*.2);
    g.leaf(X,Y,z,.43,.45,.27,i%2?pine:0x487a38,true);
    g.leaf(X,Y+.09,z+.13,.34,.31,.25,bloom,true);
    g.leaf(X+.15,Y-.1,z+.24,.17,.22,.13,i%2?0xff9775:bloom,true);
  }
}

// The Grand Hotel has its own rooftop loggia with sailcloth panels and vines.
function loggia(g,near,o) {
  const {w,d,h}=o;
  g.box(0,h-.3,0,w+.54,.31,d+.54,ivory);
  g.box(0,h,0,w+.25,.32,d+.25,0xe89c61);
  const x=w*.41,z=d*.36;
  for(const s of [-1,1]){
    g.box(0,h+3.05,s*z,w*.88,.18,.2,iron);
    for(let i=-2;i<=2;i++){
      g.box(i*x/2,h,s*z,.17,3.12,.17,iron);
      g.box(i*x/2,h,s*z,.42,.49,.42,ivory);
    }
  }
  for(let i=-5;i<=5;i++) {
    g.box(i*x*.2,h+3.2,0,x*.18,.1,z*2+.44,i%2===0?ivory:0x30877c);
  }
  g.face(0,h+.64,z+.15,w*.57,1.9,white,'sign6');
  for(const s of [-1,1]) {
    g.box(x*s,h+3.35,z,.077,2.1,.077,iron);
    g.face(x*s+.66,h+4.54,z,1.29,.82,0xfa532d);
    g.face(x*s+.66,h+4.54,z,-1.29,.82,0xfa532d);
    bougainvillea(near,x*s,h+3,z+.1,-s,randomFor(o));
  }
}

function facade(g,near,o,j,rng,wall,shutter,shop,accent) {
  const w=j%2?o.d:o.w,z=(j%2?o.w:o.d)/2,h=o.h;
  const bottom=Math.min(-.4,(o.minY??o.y-3.5)-o.y-.35);
  g.face(0,bottom,z,w,h-bottom,wall,'wall');
  // Skip windows and ironwork where an adjoining building shares the wall.
  const [X,,Z]=g.point(0,0,z+.34);
  if(buildings.some(b=>b!==o && Math.abs(X-b.x)<b.rad && Math.abs(Z-b.z)<b.rad &&
    Math.abs((X-b.x)*b.c-(Z-b.z)*b.s)<b.w/2 &&
    Math.abs((X-b.x)*b.s+(Z-b.z)*b.c)<b.d/2)) return;
  const cols=Math.max(1,Math.floor(w/2.84)),step=w/cols;
  const levels=Math.max(1,Math.round((h-.42)/3.48)),floor=(h-.42)/levels;
  const trim=o.kind==='hotel'||o.kind==='villa';
  const storefront=shop!==null && (j===0||j===1&&o.kind==='market'||j===2&&o.kind==='cafe');
  const door=Math.floor((cols-1)/2);
  if((storefront||trim)&&j!==1) {
    const side=rng()<.5?1:-1;
    bougainvillea(near,side*(w*.5-.33),floor+.36,z+.33,-side,rng);
  }
  if(h>4) {
    g.face(0,floor-.04,z+.034,w,.16,ivory);
    if(trim) g.face(0,h-.76,z+.034,w,.16,ivory);
  }
  for(const s of [-1,1]) {
    g.face(s*(w/2-.13),bottom,z+.027,.26,h-bottom,trim?ivory:0xf3cb98);
    if(j===0) near.tube(s*(w/2-.22),bottom,z+.12,.064,h-bottom,.064,0x795948,5,0,0,false);
  }
  for(let i=0;i<cols;i++) {
    const x=step*(i-(cols-1)/2),base=groundAt(g,x,z+.15);
    const portal=storefront || (i===door&&(j===0||j===2));
    if(portal){
      const texture=storefront&&i!==door?1+shop%2:shutter%2?0:3;
      const dh=Math.min(3.12,floor-.14-base);
      g.face(x,base-.12,z+.069,Math.min(step*.8,2.25),Math.max(2.35,dh)+.12,white,'door'+texture);
      near.box(x,base-.13,z+.17,2.12,.2,.38,ivory);
      if(i===door && !storefront) {
        const lampX=x+Math.min(step*.38,1.24);
        near.box(lampX,base+2.25,z+.15,.065,.09,.43,iron);
        near.tube(lampX,base+1.9,z+.35,.1,.36,.15,0xffdb94,5);
        near.tube(lampX,base+2.25,z+.35,.19,.16,.03,iron,5);
      }
      if(storefront && i%2===0) {
        const pair=i+1<cols;
        awning(g,near,x+(pair?step/2:0),Math.max(3.21+base,floor-.51),z+.11,step*(pair?1.88:.92),accent,i===0?shop:null);
      }
    }
    for(let k=portal?1:0;k<levels;k++){
      const y=k*floor+Math.max(.45,(floor-2.03)*.44);
      if(y<base+(portal?2.54:.1)) continue;
      const closed=rng()<.22;
      const winW=Math.min(2.29,step*.82);
      g.face(x,y,z+.062,winW,Math.min(2.19,floor*.69),white,'w'+(shutter+(closed?4:0)));
      const terrace=k>0 && !closed && (trim||j===0||j===1||storefront) && (i+k)%2===0 && rng()<(trim ? .85 : .57);
      if(terrace) balcony(g,near,x,y-.06,z,Math.min(step-.3,2.68),rng);
      else {
        near.box(x,y-.045,z+.11,winW*.71,.12,.27,ivory);
        if(!closed&&j!==2&&rng()<.135) flowerBox(near,x,y+.04,z+.21,rng);
      }
    }
  }
}

function building(g,near,o) {
  const rng=randomFor(o);
  const pose=a=>{
    g.pose(o.x,o.y,o.z,o.a+a);
    near.pose(o.x,o.y,o.z,o.a+a);
  };
  pose(0);
  if(o.kind==='tower') return campanile(g,o,pose);
  if(o.kind==='church') return church(g,o,pose);
  const {w,h,d}=o;
  let wall=plaster[Math.floor(rng()*plaster.length)];
  if(o.kind==='hotel') wall=0xffdba0;
  if(o.kind==='villa' && rng()<.5) wall=0xfff3cc;
  const shutter=Math.floor(rng()*3.24);
  const accent=fabric[Math.floor(rng()*fabric.length)];
  const gelateria=o.kind==='cafe'&&o.x>-16&&o.z<0;
  const shop=o.kind==='market'?7:o.kind==='hotel'?6:gelateria?0:o.kind==='cafe'?Math.floor(rng()*2):
    o.kind==='house' && rng()<.26?Math.floor(rng()*6):null;
  if(o.kind==='roof') {
    // Keep the entire roof plane rideable. A contrasting flush coping traces its edge.
    g.box(0,h-.3,0,w+.08,.29,d+.08,clay);
    g.box(0,h-.085,0,w-.56,.085,d-.56,0xffdaae);
  } else if(o.kind==='hotel') loggia(g,near,o);
  else hipRoof(g,o,rng);
  for(let j=0;j<4;j++) {
    pose(j*π/2);
    facade(g,near,o,j,rng,wall,shutter,shop,gelateria?fabric[0]:accent);
  }
}

// The San Luca belfry has real openings. Opposite arches frame the bell
// when seen from the wharf or the hillside above it.
function campanile(g,o,pose) {
  const {w,d,h}=o, r=Math.min(w,d)*.5, shaft=h-r*2.08;
  const wall=0xffcb91, gold=0xe6a244, patina=0x358469;
  const base=(o.minY??o.y-2)-o.y-.5;
  g.box(0,base,0,w,shaft-base,d,wall);
  for(const y of [1,shaft*.36,shaft-2*r,shaft,h]) {
    g.box(0,y-.36,0,w+.39,.25,d+.39,0xd78b56);
    g.box(0,y-.11,0,w+.64,.32,d+.64,ivory);
  }
  g.box(0,h-.54,0,w,.39,d,wall);
  for(let i=0;i<4;i++){
    pose(i*π/2);
    const z=(i%2?w:d)/2,x=(i%2?d:w)/2;
    const ry=r*.55, spring=h-ry-.5;
    for(const s of [-1,1]) {
      g.box(s*(x-.35),base,z,.56,h-base,.28,ivory);
      g.box(s*(x+ry)/2,shaft,z-.19,x-ry,h-shaft-.38,.41,wall);
      g.box(s*(ry+.14),shaft,z+.02,.28,spring-shaft,.31,ivory);
      g.box(s*(ry+.16),spring-.18,z+.08,.62,.22,.46,ivory);
    }
    for(let k=0;k<12;k++) {
      const t=k*π/12,u=t+π/12;
      const arc=(a,rad,depth)=>[Math.cos(a)*rad,spring+Math.sin(a)*rad,depth];
      const A=arc(t,ry,z),B=arc(u,ry,z);
      g.polygon([B,A,[A[0],h-.26,z],[B[0],h-.26,z]],wall);
      g.polygon([arc(u,ry,z+.16),arc(t,ry,z+.16),arc(t,ry+.28,z+.16),arc(u,ry+.28,z+.16)],ivory);
      g.polygon([arc(t,ry,z+.16),arc(u,ry,z+.16),arc(u,ry,z-.4),arc(t,ry,z-.4)],ivory);
    }
    g.face(0,shaft-r*1.72,z+.05,1.44*r,1.44*r,white,'clock');
    g.face(0,shaft*.4,z+.05,.78,2.1,white,'door1');
    g.face(0,groundAt(g,0,z)-.1,z+.05,2.25,3.55,white,'door0');
  }
  pose(0);
  g.box(0,h-r*.45,0,w,.28,.35,iron);
  g.tube(0,h+.1,0,r*1.03,.52,r*.98,patina,20);
  for(let j=0;j<7;j++){
    const a=π*j/14,b=π*(j+1)/14;
    const y=h+.62+Math.sin(a)*r,dy=(Math.sin(b)-Math.sin(a))*r;
    const R=r*.98*Math.cos(a),q=r*.98*Math.cos(b);
    g.tube(0,y,0,R,dy,q,j===1?0x55926b:patina,24,0,0,false);
    for(let k=0;k<8;k++){
      const s=Math.sin(k*π/4), c=Math.cos(k*π/4);
      g.tube(s*R,y,c*R,.086,dy,.086,gold,5,s*(q-R),c*(q-R),false);
    }
  }
  const cap=h+.62+r;
  g.tube(0,cap-.12,0,.42,.49,.28,gold,12);
  g.leaf(0,cap+.52,0,.36,.38,.36,patina);
  g.box(0,cap+.72,0,.14,1.65,.14,iron);
  g.box(0,cap+1.64,0,1.06,.14,.14,iron);
}

function castBell(o,tiles,material) {
  const bell=new Batch(tiles),r=Math.min(o.w,o.d)*.5;
  const y=-r*1.14;
  bell.tube(0,y-.38,0,.15,-y,.15,iron,8);
  bell.leaf(0,y-.38,0,.3,.31,.3,iron);
  bell.tube(0,y,0,r*.44,r*.22,r*.3,brass,16);
  bell.tube(0,y+r*.22,0,r*.3,r*.53,r*.19,0xbe813e,16);
  bell.tube(0,y+r*.75,0,r*.19,r*.12,.21,brass,16);
  bell.tube(0,y+.15,0,r*.43,.14,r*.41,0x85482a,16);
  const mesh=bell.mesh(material);
  mesh.name='San Luca';
  mesh.position.set(o.x,o.y+o.h-r*.45,o.z);
  mesh.matrixAutoUpdate=true;
  mesh.castShadow=true;
  return mesh;
}

function church(g,o,pose) {
  const {w,d,h}=o, a=w/2,b=d/2,peak=h+w*.22,wall=0xffce98;
  const base=(o.minY??o.y-2)-o.y-.44;
  g.box(0,base,0,w,h-base,d,wall);
  for(const i of [0,2]) {
    pose(i*π/2);
    g.polygon([[-a,h,b],[a,h,b],[0,peak,b]],wall);
    g.polygon([[a+.26,h,b+.32],[a+.26,h,-b-.32],[0,peak+.2,-b-.32],[0,peak+.2,b+.32]],white,'roof');
    g.box(0,h-.17,b,w+.61,.36,.6,ivory);
    for(const s of [-1,1]) {
      const A=[s*(a+.28),h+.17,b+.31],B=[0,peak+.39,b+.31];
      const P=[A,B,[0,peak+.03,b+.31],[A[0],h-.18,b+.31]];
      g.polygon(s===1?P:P.reverse(),ivory);
      for(const x of [a-.6,a*.53]){
        g.box(s*x,base,b,.54,h-base,.58,ivory);
        g.box(s*x,h-.6,b,.85,.39,.84,0xe8a869);
      }
    }
    g.face(0,h+.45,b+.11,1.53,1.53,white,'rose');
    g.face(0,h*.53,b+.12,h*.37,h*.37,white,'rose');
    g.face(0,groundAt(g,0,b)-.14,b+.21,Math.min(w*.41,4.2),h*.49,white,'door0');
    g.box(0,h*.47,b+.18,w*.47,.35,.86,ivory);
  }
  for(const i of [1,3]){
    pose(i*π/2);
    for(let j=0;j<5;j++){
      const x=d*(j-2)/5;
      g.face(x,h*.41,a+.04,Math.min(d/7,2.25),h*.44,white,'door1');
      g.box(x-d/10,base,a,.38,h-base,.37,ivory);
    }
  }
  pose(0);
  g.box(0,peak+.29,b,.15,1.56,.16,iron);
  g.box(0,peak+1.25,b,1.06,.15,.16,iron);
}

// Broad, flat umbrellas of maritime pine, and the tall cypress spires on
// the upper roads. Crowns are layered from cool undersides to sunlit tips.
function tree(g,near,o,rng) {
  const h=6.9+rng()*3.2;
  const bark=0x6a4837;
  if(o.kind==='cypress') {
    const R=.65+rng()*.46;
    g.tube(0,-.32,0,.2,2,.16,bark,6,0,0,false);
    g.tube(0,.72,0,.39,h*.25,R,0x174d41,7,0,0,false);
    g.tube(0,h*.25+.72,0,R,h*.46,R*.57,0x235940,7,0,0,false);
    g.tube(0,h*.71+.72,0,R*.57,h*.29,0,0x41733f,7,.16,0,false);
    for(let i=0;i<6;i++) {
      const t=i*turn/6, y=h*(.25+rng()*.36);
      near.leaf(Math.sin(t)*R*.7,y,Math.cos(t)*R*.7,.36,h*.215,.38,i%2?pine:0x326543);
    }
    return;
  }
  const bend=(rng()-.5)*1.48;
  g.tube(0,-.38,0,.32,h*.48+.38,.21,bark,8,bend,0,false);
  g.tube(bend,h*.48,0,.21,h*.44,.11,bark,7,-bend*.5,0,false);
  g.leaf(bend*.5,h,0,2.7,1.53,2.75,0x447842);
  for(let i=0;i<6;i++){
    const a=turn*i/6+(.4*rng()), x=Math.sin(a)*2.12,z=Math.cos(a)*2.12;
    const y=h-.9+rng()*.8,dx=x-bend;
    g.tube(bend,h*.48,0,.15,h*.22,.105,bark,5,dx*.77,z*.77,false);
    g.tube(bend+dx*.77,h*.7,z*.77,.106,y-h*.7,.065,bark,5,dx*.23,z*.23,false);
    g.leaf(x,y-.22,z,2.03,1.03,2.06,0x195d46);
    g.leaf(x*.97,y+.39,z*.97,2.2,1.09,2.09,i%2?0x3e7540:0x527f41);
    near.leaf(x*1.21,y+.88,z*1.12,1.16,.68,1.27,i%2?0x689241:0x779341);
    near.tube(bend+dx*.62,h*.66,z*.62,.07,h*.21,.035,bark,5,-z*.43,x*.43,false);
  }
}
function planter(g,near,o,rng) {
  g.tube(0,-.19,0,.36,.83,.57,clay,10);
  g.tube(0,.52,0,.6,.18,.61,0xe3874a,10);
  if(o.kind==='orange'){
    g.tube(0,.61,0,.09,1.4,.065,0x79553a,6);
    g.leaf(0,2.13,0,.98,1.03,.96,0x347139);
    for(let i=0;i<9;i++){
      const a=i*2.39,y=1.62+rng()*.91;
      near.leaf(.68*Math.sin(a),y,.68*Math.cos(a),.44,.45,.44,i%2?0x447535:0x618b40);
      near.leaf(.96*Math.sin(a),y,.96*Math.cos(a),.125,.135,.125,0xff950b);
    }
  } else {
    g.leaf(0,.89,0,.82,.55,.73,pine);
    const c=blooms[Math.floor(rng()*3)];
    for(let i=0;i<9;i++) {
      const a=i*turn/9;
      near.leaf(.47*Math.sin(a),.94+rng()*.35,.49*Math.cos(a),.27,.23,.27,c);
    }
  }
}
function lamp(g,near) {
  g.tube(0,-.2,0,.21,.76,.14,iron,8);
  g.tube(0,.53,0,.089,3.54,.059,iron,7);
  g.tube(0,4,0,.12,.17,.27,iron,6);
  g.tube(0,4.17,0,.23,.53,.32,0xffe6a3,6);
  g.tube(0,4.7,0,.41,.26,.055,iron,6);
  near.leaf(0,5,0,.09,.13,.09,brass);
  for(let i=0;i<6;i++){
    const x=Math.sin(i*π/3),z=Math.cos(i*π/3);
    near.tube(.23*x,4.16,.23*z,.023,.55,.024,iron,4,.09*x,.09*z,false);
  }
}
function bench(g) {
  for(const s of [-1,1]) {
    g.box(.78*s,-.22,0,.1,.66,.42,iron);
    g.box(.78*s,.39,-.22,.07,.63,.07,iron);
  }
  for(let j=0;j<3;j++) {
    g.box(0,.42,j*.19-.19,2,.075,.17,0xc58245);
    g.box(0,.58+j*.15,-.24,2,.123,.07,0xbe6d38);
  }
}

// Diners face inward under the striped parasols. Arms rest on the tables.
function diner(g,rng) {
  const skin=rng()<.5?0xc37853:0xf7b888;
  const shirt=fabric[Math.floor(rng()*fabric.length)];
  g.tube(0,.52,0,.17,.59,.22,shirt,8);
  for(let i=0;i<3;i++) g.tube(0,.76+i*.094,0,.196+.008*i,.04,.2+.008*i,ivory,8,0,0,false);
  g.leaf(0,1.29,.032,.205,.251,.21,skin);
  g.leaf(0,1.38,-.006,.225,.191,.221,0x553532);
  g.box(0,1.28,.21,.315,.066,.032,iron);
  if(rng()<.65) {
    g.tube(0,1.44,0,.32,.045,.31,0xffda8b,12);
    g.tube(0,1.48,0,.211,.125,.18,0xedc171,10);
    g.tube(0,1.48,0,.215,.05,.21,clay,10,0,0,false);
  }
  for(const s of [-1,1]) {
    g.box(s*.105,.43,.16,.17,.16,.42,iron);
    g.box(s*.105,.06,.33,.138,.42,.14,iron);
    g.tube(s*.2,.78,.1,.083,.26,.097,shirt,6,0,-.1);
    g.tube(s*.2,.785,.1,.064,.03,.063,skin,6,0,.31);
  }
}
function cafe(g,near,o,rng) {
  const col=fabric[Math.floor(rng()*fabric.length)];
  g.tube(0,-.16,0,.063,3.22,.044,iron,7);
  g.tube(0,.72,0,.575,.09,.59,ivory,12);
  g.tube(0,-.1,0,.31,.2,.26,iron,8);
  g.leaf(0,3.21,0,.091,.12,.09,ivory);
  for(let i=0;i<16;i++){
    const p=(n,r,y)=>[Math.sin(n*π/8)*r,y,Math.cos(n*π/8)*r];
    const c=i%2?ivory:col;
    const A=p(i,1.62,2.48),B=p(i+1,1.62,2.48);
    const C=p(i+1,.78,2.98),D=p(i,.78,2.98),E=[0,3.21,0];
    for(const panel of [[A,B,C,D],[D,C,E]]){
      g.polygon(panel,c);
      g.polygon(panel.reverse(),c);
    }
    g.polygon([p(i,1.62,2.31),p(i+1,1.62,2.31),B,A],c);
    near.polygon([p(i,1.62,2.31),p(i+.5,1.58,2.23),p(i+1,1.62,2.31)],c);
  }
  for(const s of [-1,1]){
    near.tube(.29*s,.82,.14,.074,.21,.09,0xef9243,7);
    near.tube(.29*s,.82,-.16,.165,.025,.165,ivory,9);
    const [x,y,z]=g.point(0,0,s*.866);
    near.pose(x,y,z,o.a+(s===1?π:0));
    near.box(0,.45,0,.46,.062,.46,0xca8546);
    near.box(0,.74,-.21,.46,.19,.06,col);
    for(const j of [-1,1]){
      near.box(.188*j,-.1,-.21,.042,1,.045,iron);
      near.box(.188*j,-.1,.18,.042,.56,.045,iron);
    }
    if(rng()<.63) diner(near,rng);
  }
}

function streetProp(g,near,o) {
  const rng=randomFor(o);
  for(const layer of [g,near]) layer.pose(o.x,o.y,o.z,o.a);
  switch(o.kind){
    case 'cypress': case 'pine': tree(g,near,o,rng); break;
    case 'orange': case 'planter': planter(g,near,o,rng); break;
    case 'lamp': lamp(g,near); break;
    case 'bench': bench(g); break;
    case 'cafe': cafe(g,near,o,rng); break;
  }
}

// Feathered occlusion strips follow the slope of each foundation. Alpha
// reaches zero at the outer edge so the road pattern shows through.
function contactShadows(items,material) {
  const p=[],tint=[],index=[];
  function vertex(x,z,a){
    p.push(x,height(x,z)+.043,z);
    tint.push(.011,.056,.055,a);
    return p.length/3-1;
  }
  for(const o of items){
    const c=Math.cos(o.a),s=Math.sin(o.a);
    const v=(x,z,a)=>vertex(o.x+c*x+s*z,o.z-s*x+c*z,a);
    if(o.w){
      for(let j=0;j<4;j++){
        const w=j%2?o.d:o.w,z=(j%2?o.w:o.d)/2,steps=Math.ceil(w/2);
        const point=(x,d,a)=>j===0?v(x,d,a):j===1?v(d,-x,a):j===2?v(-x,-d,a):v(-d,x,a);
        for(let i=0;i<=steps;i++){
          const x=w*(i/steps-.5);
          const n=point(x,z-.08,.37);
          point(x,z+.79,0);
          if(i) index.push(n-2,n-1,n,n,n-1,n+1);
        }
      }
    } else {
      const r=o.r+.54;
      const n=v(0,0,.51);
      for(let j=0;j<=12;j++){
        const k=v(r*Math.sin(j*turn/12),r*Math.cos(j*turn/12),0);
        if(j) index.push(n,k-1,k);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,4));
  geo.setIndex(index);
  const mesh=new T.Mesh(geo,material);
  mesh.matrixAutoUpdate=false;
  return mesh;
}

export function createTown(scene,s) {
  const {tiles,map}=paintAtlas();
  const solid=new T.MeshLambertMaterial({vertexColors:true,map,alphaTest:.42});
  const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const chunks=new Map(), close=[];
  const tower=buildings.find(b=>b.kind==='tower');
  const bell=tower && castBell(tower,tiles,solid);
  if(bell) scene.add(bell);
  const span=48;
  for(const o of [...buildings,...props]){
    const cell=Math.floor(o.x/span)+','+Math.floor(o.z/span);
    if(!chunks.has(cell)) chunks.set(cell,[]);
    chunks.get(cell).push(o);
  }
  for(const items of chunks.values()){
    const g=new Batch(tiles),near=new Batch(tiles);
    for(const o of items){
      if(o.w) building(g,near,o);
      else streetProp(g,near,o);
    }
    const mesh=g.mesh(solid);
    mesh.name='Riviera';
    mesh.castShadow=true;
    scene.add(mesh);
    const contact=contactShadows(items,shade);
    contact.name='Ground shade';
    scene.add(contact);
    if(!near.index.length) continue;
    const detail=near.mesh(solid);
    detail.name='Street details';
    scene.add(detail);
    const {center,radius}=mesh.geometry.boundingSphere;
    close.push({detail,contact,center,limit:(radius+36)**2});
  }
  function update(){
    if(bell) {
      // The visible swing follows the same two-and-a-half-second window as Bell gold.
      const phase=((s.elapsed||0)+(s.attempt||1)*2)%8;
      const stroke=Math.max(0,phase-5.5)/2.5;
      bell.rotation.z=.51*Math.sin(π*stroke)*Math.sin(4*π*stroke);
    }
    for(const {detail,contact,center,limit} of close) {
      const d=(s.player.x-center.x)**2+(s.player.z-center.z)**2;
      detail.visible=d<limit;
      contact.visible=d<limit*1.6;
    }
  }
  update();
  return {update};
}
