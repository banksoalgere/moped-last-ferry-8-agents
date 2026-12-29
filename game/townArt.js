// Painted architectural details. All the façades use a single mipmapped atlas.
import * as T from './vendor/three.module.min.js';

const size = 2048;
export const ivory = 0xfff0ce;
export const iron = 0x224448;
const shops = ['GELATERIA', 'CAFFÈ', 'FRUTTA', 'TRATTORIA', 'PANETTERIA', 'FIORI', 'GRAND HOTEL', 'MERCATO'];
const greens = ['#197563', '#315c60', '#57815d', '#a84832'];

export function paintAtlas() {
  if (typeof document === 'undefined') return { tiles: {}, map: null };
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const tiles = {};
  let seed = 625;
  const rand = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296;
  function rect(x,y,w,h,c) {
    g.fillStyle=c;
    g.fillRect(x,y,w,h);
  }
  function disk(x,y,r,c) {
    g.beginPath();
    g.arc(x,y,r,0,Math.PI*2);
    g.fillStyle=c;
    g.fill();
  }
  function tile(id,x,y,w,h,paint) {
    tiles[id] = [(x+1)/size,1-(y+h-1)/size,(x+w-1)/size,1-(y+1)/size];
    g.save();
    g.translate(x,y);
    g.beginPath();
    g.rect(0,0,w,h);
    g.clip();
    paint();
    g.restore();
  }
  function gradient(y,h,...colors) {
    const grad = g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i) => grad.addColorStop(i/(colors.length-1),c));
    return grad;
  }
  const cream='#fff2cf', ochre='#d8ac71', ink='#123b42', bronze='#6b3f32';
  // Transparent gutters prevent bright fringes on the cut-out assets at distance.
  rect(1094,0,954,1221,'#fff');
  rect(1100,1450,930,580,'#fff');
  for(let i=0;i<8;i++) tile('w'+i,8+(i%4)*272,8+(i>>2)*264,256,244,()=>{
    const c=greens[i%4];
    // Warm stone jambs, reflected sky, shutters with individual louvres.
    rect(53,0,150,230,cream);
    rect(60,7,136,221,'#a87954');
    rect(65,13,126,210,ink);
    rect(72,20,112,197,gradient(20,197,ink,'#387075','#82998b'));
    rect(72,120,112,97,'#254e51');
    rect(76,155,104,62,'#1b4348');
    rect(125,17,6,205,cream);
    for(const y of [81,148]) rect(70,y,116,5,cream);
    for(let j=0;j<2;j++) {
      let x=i<4?j*202:j*62+66, w=i<4?54:62;
      rect(x,16,w,209,'#143837');
      rect(x+1,12,w-2,208,c);
      rect(x+5,18,w-10,195,'#153f3eda');
      for(let y=19;y<210;y+=10) {
        rect(x+6,y,w-12,7,c);
        rect(x+7,y,w-14,2,'#ffffbc55');
      }
      rect(x,104,w,8,c);
      for(const y of [28,194]) rect(x+(j? w-14:1),y,13,5,ink);
    }
    rect(49,223,158,21,ochre);
    rect(43,220,170,11,cream);
  });
  // Arched portals with painted soffits. Clear corners expose the underlying stucco.
  for(let i=0;i<4;i++) tile('door'+i,8+i*272,543,256,364,()=>{
    function arch(p,c) {
      g.beginPath();
      g.moveTo(p,364);
      g.arc(128,130,128-p,Math.PI,2*Math.PI);
      g.lineTo(256-p,364);
      g.closePath();
      g.fillStyle=c;
      g.fill();
    }
    arch(0,cream);
    arch(15,ochre);
    arch(22,bronze);
    arch(28,gradient(30,330,'#102b30','#356368','#65918b','#133e46'));
    g.save();
    g.clip();
    for(let j=1;j<=7;j++){
      g.save();
      g.translate(128,131);
      g.rotate(j*Math.PI/8);
      rect(-2,-3,4,103,ochre);
      g.restore();
    }
    rect(24,128,208,8,ochre);
    if(i===0 || i===3) {
      rect(28,136,200,228,i?greens[0]:bronze);
      for(let j=0;j<2;j++) for(let y of [147,292]){
        const x=37+j*97,h=y===147?131:55;
        rect(x,y,85,h,'#10151f88');
        rect(x+4,y+4,77,h-8,i?greens[0]:'#884932');
        rect(x+4,y+h-5,77,2,'#fff3c044');
      }
      for(const x of [112,144]) disk(x,250,6,'#ebac49');
    } else {
      for(let j=0;j<2;j++) {
        const y=230+j*48;
        rect(27,y,205,6,bronze);
        for(let x=30;x<219;x+=25) {
          const c=['#ffaf33','#ff6139','#ffdb95','#9ab46a'][Math.floor(rand()*4)];
          if(i===1) {
            rect(x+4,y-22,12,22,c);
            rect(x+8,y-31,5,16,c);
          } else disk(x+11,y-10,11,c);
        }
      }
      rect(26,306,206,58,greens[i]);
      rect(125,135,6,229,cream);
      g.rotate(.45);
      rect(115,-30,37,310,'#fffbe52b');
      rect(163,-30,11,310,'#fffbe52b');
    }
    g.restore();
    rect(111,0,34,32,cream);
    for(const x of [0,231]) rect(x,126,25,10,cream);
  });
  // Barrel tiles, including the shadow underneath each row.
  tile('roof',1110,8,922,480,()=>{
    for(let y=-10;y<480;y+=24) for(let x=-3;x<922;x+=16) {
      rect(x,y,16,24,['#cf5731','#e16b37','#dc6434','#d45b31','#e97744'][Math.floor(rand()*5)]);
      rect(x,y,4,24,'#842d217d');
      rect(x+5,y,4,23,'#ffc07575');
      rect(x,y+21,16,3,'#89332b77');
    }
  });
  tile('wall',1110,508,922,704,()=>{
    const grad = g.createLinearGradient(0,0,0,704);
    for(const [at,color] of [[0,'#be9c84'],[.045,'#fffaef'],[.82,'#ffffff'],[1,'#c6c1af']]) grad.addColorStop(at,color);
    rect(0,0,922,704,grad);
    for(let j=0;j<9500;j++) rect(rand()*922,rand()*704,rand()*8,rand()*4,'#833c1410');
    for(let j=0;j<180;j++) rect(rand()*922,rand()**.13*704,rand()*24+5,rand()*12,'#71372312');
  });
  for(let i=0;i<shops.length;i++) tile('sign'+i,8+i%2*540,921+(i>>1)*109,520,95,()=>{
    rect(0,0,520,95,ink);
    rect(6,5,508,85,ochre);
    rect(9,8,502,79,ink);
    g.fillStyle=cream;
    g.textAlign='center';
    g.font='bold 59px Georgia, serif';
    g.fillText(shops[i],260,68,470);
    for(const x of [26,494]) disk(x,47,5,ochre);
  });
  tile('rail',1110,1230,922,180,()=>{
    rect(0,0,922,11,ink);
    rect(0,155,922,7,ink);
    g.strokeStyle=ink;
    g.lineWidth=5;
    for(let x=0;x<=922;x+=46) {
      rect(x,0,7,180,ink);
      g.beginPath();
      g.ellipse(x+26,81,18,57,0,0,Math.PI*2);
      g.stroke();
      disk(x+26,82,6,ink);
    }
  });
  for(let i=0;i<2;i++) tile(i?'rose':'clock',8+i*510,1418,494,494,()=>{
    g.translate(247,247);
    disk(0,0,247,cream);
    disk(0,0,230,bronze);
    disk(0,0,218,ochre);
    disk(0,0,210,i?ink:cream);
    for(let j=0;j<12;j++){
      g.rotate(Math.PI/6);
      if(i){
        disk(0,146,34,'#578989');
        disk(0,85,17,'#e58654');
        rect(-4,-10,8,71,cream);
      } else {
        rect(-7,-195,14,39,ink);
        for(let k=1;k<5;k++) {
          g.save();
          g.rotate(k*Math.PI/30);
          rect(-2,-195,4,15,bronze);
          g.restore();
        }
      }
    }
    if(!i) {
      g.rotate(-Math.PI/3);
      rect(-11,-115,22,140,ink);
      g.rotate(2*Math.PI/3);
      rect(-8,-160,16,190,ink);
    }
    disk(0,0,19,ochre);
  });
  // A generous blank patch prevents texture bleed on unpainted masonry.
  tiles.blank=[.75,.125,.75,.125];
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=2;
  return {map,tiles};
}

const colorCache = new Map();
const color = value => {
  if (!colorCache.has(value)) colorCache.set(value,new T.Color(value));
  return colorCache.get(value);
};
const rock = new T.IcosahedronGeometry(1,0).getAttribute('position');
const bud = new T.OctahedronGeometry(1,0).getAttribute('position');
const whiteUV=[0,0,0,0];

// Emit indexed, flat-shaded surfaces directly in world space. Keep the local +Z
// axis facing out of the building so street details can share one placement.
export class Batch {
  constructor(tiles) {
    this.tiles=tiles;
    this.pos=[];
    this.colors=[];
    this.uv=[];
    this.index=[];
    this.pose(0,0,0,0);
  }
  pose(x,y,z,a) {
    this.x=x; this.y=y; this.z=z;
    this.c=Math.cos(a); this.s=Math.sin(a);
  }
  point(x,y,z) {
    return [this.x+this.c*x+this.s*z,this.y+y,this.z-this.s*x+this.c*z];
  }
  polygon(points,tint,texture) {
    const n=this.pos.length/3, col=color(tint);
    const [u,v,r,t]=this.tiles[texture]||this.tiles.blank||whiteUV;
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i];
      this.pos.push(this.x+this.c*x+this.s*z,this.y+y,this.z-this.s*x+this.c*z);
      this.colors.push(col.r*255+.5,col.g*255+.5,col.b*255+.5);
      const U=i===2&&points.length===3 ? (u+r)/2 : i===1||i===2 ? r : u;
      this.uv.push(U*65535,(i<2?v:t)*65535);
    }
    this.index.push(n,n+1,n+2);
    if(points.length===4) this.index.push(n,n+2,n+3);
  }
  face(x,y,z,w,h,col,texture) {
    const l=x-w/2,r=x+w/2;
    this.polygon([[l,y,z],[r,y,z],[r,y+h,z],[l,y+h,z]],col,texture);
  }
  box(x,y,z,w,h,d,col) {
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
    this.face(x,y,f,w,h,col);
    this.face(x,y,b,-w,h,col);
    this.polygon([[r,y,f],[r,y,b],[r,t,b],[r,t,f]],col);
    this.polygon([[l,y,b],[l,y,f],[l,t,f],[l,t,b]],col);
    this.polygon([[l,t,f],[r,t,f],[r,t,b],[l,t,b]],col);
    this.polygon([[l,y,b],[r,y,b],[r,y,f],[l,y,f]],col);
  }
  // Truncated cones, also used for leaning limbs and branches.
  tube(x,y,z,r,h,R,col,count=7,dx=0,dz=0,caps=true) {
    let a=[x,y,z+r], b=[x+dx,y+h,z+dz+R];
    for(let i=1;i<=count;i++) {
      const t=i*Math.PI*2/count, s=Math.sin(t), c=Math.cos(t);
      const p=[x+r*s,y,z+r*c],q=[x+dx+R*s,y+h,z+dz+R*c];
      this.polygon(R?[a,p,q,b]:[a,p,q],col);
      if(caps && R) this.polygon([b,q,[x+dx,y+h,z+dz]],col);
      if(caps && r) this.polygon([p,a,[x,y,z]],col);
      a=p; b=q;
    }
  }
  leaf(x,y,z,rx,ry,rz,col,simple=false) {
    const shape=simple ? bud : rock;
    const v=i=>[x+shape.getX(i)*rx,y+shape.getY(i)*ry,z+shape.getZ(i)*rz];
    for(let i=0;i<shape.count;i+=3) this.polygon([v(i),v(i+1),v(i+2)],col);
  }
  mesh(material) {
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    geom.setAttribute('color',new T.Uint8BufferAttribute(this.colors,3,true));
    geom.setAttribute('uv',new T.Uint16BufferAttribute(this.uv,2,true));
    geom.setIndex(this.index);
    geom.computeVertexNormals();
    geom.computeBoundingSphere();
    const mesh=new T.Mesh(geom,material);
    mesh.receiveShadow=true;
    mesh.matrixAutoUpdate=false;
    return mesh;
  }
}
