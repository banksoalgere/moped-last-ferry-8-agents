// Portorosso's two little runabouts. Everything except the beacons and
// contact shadows is baked into a single vertex-coloured mesh per car.
import * as T from './vendor/three.module.min.js';
import {height} from './world.js';

const chrome=0xdce9de, rubber=0x142938, cream=0xfff3d9, glass=0x145163;
const paint=[0xf7b832,0x68c9ab,0xe66b43,0x86b9d1,0xefe1ba,0x427670];
const enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:30,specular:0x313533});
const cache=new Map();

function coachwork(id) {
  if(cache.has(id))return cache.get(id);
  const police=id<0, body=police?0x125094:paint[id%paint.length];
  const positions=[], colors=[], normals=[], indices=[];
  const cube=new T.BoxGeometry(), cylinder=new T.CylinderGeometry(1,1,1,14);
  function add(g,color,x=0,y=0,z=0,w=1,h=1,d=1,rx=0,rz=0){
    const c=new T.Color(color), start=positions.length/3;
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,0,rz));
    m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
    const n=new T.Matrix3().getNormalMatrix(m), v=new T.Vector3();
    const {position,normal}=g.attributes;
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(m);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(n);
      normals.push(v.x,v.y,v.z);
      colors.push(c.r,c.g,c.b);
    }
    for(const i of g.index.array)indices.push(start+i);
  }
  const box=(...a)=>add(cube,...a);
  // Loft rounded horizontal profiles. Each row specifies elevation, half
  // width, bonnet and boot positions, and corner radius.
  function loft(color,...rows){
    const verts=[], faces=[], count=16;
    for(const [y,w,front,back,r] of rows){
      const offset=verts.length/3;
      for(let j=0;j<count;j++){
        const side=j>>2, a=(side+(j%4)/3)*Math.PI/2;
        verts.push((side===0||side===3?w-r:r-w)+r*Math.cos(a),y,
          (side<2?back-r:front+r)+r*Math.sin(a));
        const u=offset+j,v=offset+(j+1)%count;
        if(offset)faces.push(u-count,u,v-count,v-count,u,v);
      }
    }
    const last=verts.length/3-count;
    for(let i=1;i<count-1;i++)faces.push(0,i,i+1,last,last+i+1,last+i);
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    shape.setIndex(faces); shape.computeVertexNormals();
    add(shape,color);
  }

  loft(body,[.22,.73,-1.73,1.72,.24],[.31,.86,-1.88,1.84,.26],
    [.64,.89,-1.92,1.9,.26],[.84,.87,-1.85,1.84,.29],[.93,.79,-1.61,1.67,.27]);
  loft(police?cream:chrome,[.62,.893,-1.925,1.905,.26],
    [.65,.895,-1.924,1.906,.26],police?[.838,.875,-1.86,1.853,.29]:[.67,.892,-1.92,1.9,.26]);
  loft(glass,[.915,.8,-1.06,1.4,.22],[1.37,.708,-.69,1.11,.22],[1.46,.65,-.57,1.04,.24]);
  loft(police?cream:body,[1.36,.727,-.73,1.15,.22],[1.445,.711,-.66,1.12,.24],
    [1.525,.56,-.52,.98,.28],[1.54,.42,-.34,.83,.25]);
  const pillar=police?cream:body;
  for(const side of [-1,1]){
    for(const [z,angle,width] of [[-.788,.665,.088],[.185,0,.074],[1.14,-.558,.16]]){
      box(pillar,side*(angle?.722:.756),1.142,z,.056,angle?.595:.47,width,angle,side*.19);
    }
    box(chrome,side*.803,.92,.19,.026,.032,2.035);
    box(chrome,side*.876,.856,.054,.03,.044,.18);
    box(body,side*.918,.98,-.825,.225,.117,.127);
    box(chrome,side*.945,.986,-.757,.148,.08,.019);
    box(rubber,side*.88,.4,.02,.025,.048,1.74);
    // Bezel, glass, running light, tail light and polished overriders.
    for(const [r,z,c] of [[.171,-1.876,chrome],[.131,-1.923,0xfff2af],[.052,-1.946,0xffffef]]){
      add(cylinder,c,side*.584,.663,z,r,.055,r,Math.PI/2);
    }
    box(0xe73c26,side*.615,.67,1.89,.2,.26,.075);
    box(0xffaf35,side*.615,.739,1.932,.183,.076,.024);
    box(chrome,0,.386,side*1.897,1.608,.121,.137);
    for(const sign of [-1,1])box(rubber,sign*.524,.401,side*1.968,.09,.19,.047);
    for(const z of [-1.208,1.201]){
      for(const [r,x,thick,c] of [[.356,.841,.11,rubber],[.325,.883,.196,rubber],
        [.222,.985,.023,cream],[.185,1,.028,body],[.136,1.019,.02,chrome]]){
        add(cylinder,c,side*x,.33,z,r,thick,r,0,Math.PI/2);
      }
    }
    if(police){
      // Painted stencil on each door, reading left to right on both sides.
      // Unit stroke coordinates (bottom left to top right).
      const glyphs={
        P:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[1,.5,0,.5]],
        O:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0]],
        L:[[0,1,0,0],[0,0,1,0]],I:[[.5,0,.5,1]],
        Z:[[0,1,1,1],[1,1,0,0],[0,0,1,0]],
        A:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[0,.5,1,.5]]
      };
      [...'POLIZIA'].forEach((letter,i)=>{
        for(const [a,b,c,d] of glyphs[letter]){
          const u=side*(.486-.15*i);
          const dz=-side*(c-a)*.084,dy=(d-b)*.121;
          box(0x0b3456,side*.898,.685+(b+d)*.0605,u-side*(a+c)*.042,.016,.02,
            Math.hypot(dz,dy)+.015,Math.atan2(-dy,dz));
        }
      });
    }
  }
  box(rubber,0,.624,-1.93,.761,.222,.036);
  for(let n=0;n<4;n++)box(chrome,0,.538+n*.055,-1.955,.726,.018,.023);
  box(police?0xffbe40:body,0,.69,-1.974,.107,.116,.038);
  box(cream,0,.593,1.91,.558,.15,.046);
  for(let n=0;n<6;n++)box(rubber,-.188+n*.075,.593,1.937,.042,.08,.015);
  if(police){
    box(rubber,0,1.558,.18,1.116,.079,.231);
    box(chrome,0,1.609,.18,1.046,.03,.216);
    box(0x0b3456,0,1.027,1.318,.035,.68,.035,-.345);
  }else if(id%3===0){
    // Woven luggage on the tourist models.
    for(const z of [-.21,.724])box(chrome,0,1.547,z,1.2,.06,.044);
    box(0xb65426,0,1.713,.257,1.031,.277,1.028);
    for(const x of [-.311,.311])box(0xf1b25f,x,1.714,.257,.069,.294,1.044);
    box(0x68351f,0,1.714,.805,.23,.054,.078);
  }else{
    box(0x33444b,0,1.537,.24,.898,.048,1.017);
  }
  const g=new T.BufferGeometry();
  for(const [key,data] of Object.entries({position:positions,normal:normals,color:colors})){
    g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  }
  g.setIndex(indices);
  if(!police)g.scale(.922,1,.838);
  cache.set(id,g);
  return g;
}

function falloff(){
  const data=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=Math.hypot(x-31.5,y-31.5)/32;
    data.set([255,255,255,Math.round(255*Math.max(0,1-r*r)**2)],4*(y*64+x));
  }
  const map=new T.DataTexture(data,64,64);
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function createCars(scene,s){
  const pool=[], patrol=[], map=falloff();
  const shade=new T.MeshBasicMaterial({map,color:0x092e32,transparent:true,opacity:.83,depthWrite:false});
  const shadow=new T.PlaneGeometry(3.65,6.53).rotateX(-Math.PI/2);
  const lens=new T.CylinderGeometry(.104,.125,.213,12);
  function create(id){
    const group=new T.Group();
    const body=new T.Mesh(coachwork(id),enamel);
    body.receiveShadow=true;
    const blob=new T.Mesh(shadow,shade);
    blob.position.y=.044;
    if(id>=0)blob.scale.set(.921,1,.837);
    group.add(body,blob);
    const lights=[];
    if(id<0){
      for(const sign of [-1,1]){
        const color=sign>0?0xff321c:0x006dff;
        const lamp=new T.Mesh(lens,new T.MeshBasicMaterial({color}));
        lamp.position.set(sign*.382,1.715,.18);
        const halo=new T.Sprite(new T.SpriteMaterial({map,color,blending:T.AdditiveBlending,depthWrite:false}));
        lamp.add(halo);
        body.add(lamp);
        lights.push({lamp,halo,color});
      }
    }
    scene.add(group);
    return {group,body,lights};
  }
  function draw(vehicles,list,police,time){
    for(let i=0;i<Math.max(vehicles.length,list.length);i++){
      const v=vehicles[i];
      const {group,body,lights}=list[i]??=create(police?-1:i%paint.length);
      group.visible=!!v && s.phase!=='title' &&
        (v.x-s.player.x)**2+(v.z-s.player.z)**2 < 165**2;
      if(!group.visible)continue;
      group.position.set(v.x,v.y,v.z);
      const sn=Math.sin(v.heading),cs=Math.cos(v.heading);
      const pitch=Math.atan((height(v.x-sn,v.z-cs)-height(v.x+sn,v.z+cs))*.5);
      const roll=Math.atan((height(v.x+cs,v.z-sn)-height(v.x-cs,v.z+sn))*.5);
      group.rotation.set(pitch,v.heading,roll,'YXZ');
      body.rotation.z=v.lean||0;
      for(let k=0;k<lights.length;k++){
        const {lamp,halo,color}=lights[k];
        const flash=(time*1.65+i*.37+k*.5)%1;
        const on=flash<.37;
        lamp.material.color.setHex(color).multiplyScalar(on?3:.55);
        halo.visible=on;
        halo.scale.setScalar(1.37-flash);
      }
    }
  }
  return {update(time){
    draw(s.police.traffic,pool,false,time);
    draw(s.police.cops,patrol,true,time);
  }};
}
