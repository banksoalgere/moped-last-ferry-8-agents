import * as T from './vendor/three.module.min.js';
import { coast, roads, props, height, stairs, ramps } from './world.js';

const tau=Math.PI*2;
function canvas(w,h) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
function texture(ctx) {
  const t=new T.CanvasTexture(ctx.canvas);
  t.anisotropy=4;
  t.colorSpace=T.SRGBColorSpace;
  return t;
}

// Paint the street plan only once. All junctions, markings, plazas and
// gardens then share a single continuous mesh, including on steep grades.
function plan() {
  const g=canvas(2560,3072);
  g.scale(8,8); g.translate(235,202);
  const fill=(c,x,z,w,d)=>{g.fillStyle=c; g.fillRect(x,z,w,d);};
  function disk(x,z,r,c) {
    g.beginPath(); g.arc(x,z,r,0,tau); g.fillStyle=c;g.fill();
  }
  function line(points,w,c) {
    g.beginPath();
    for(const p of points)g.lineTo(...p);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  fill('#ead8b9',-235,-202,320,384);
  fill('#e2d4b8',-235,-202,320,108);
  fill('#f1d2a4',-235,104,320,78);
  fill('#c9ca97',-235,-202,76,384);
  fill('#d4cc9d',-159,57,65,125);
  for(const p of props) if(p.kind==='pine'||p.kind==='cypress') {
    const r=p.x<-94?5:1.55;
    disk(p.x,p.z,r,'#babc85');disk(p.x,p.z,r-.38,'#abb475');
    disk(p.x,p.z,.86,'#dfbf8c');disk(p.x,p.z,.63,'#926d49');
  }
  g.lineJoin=g.lineCap='round';
  for(const kind of ['lane','road']) {
    const lanes=roads.filter(r=>r.kind===kind);
    const layers=kind==='road'?
      [[2.8,'#e3cfaa'],[1.1,'#aa957b'],[.82,'#f8eaca'],[0,'#a69b88'],[-.28,'#cebea7']]:
      [[.8,'#bd946a'],[.52,'#ffecbe'],[0,'#dfbc95']];
    for(const [offset,c] of layers) for(const {points,w} of lanes) line(points,w+offset,c);
  }
  // Travertine channels and a long fan of paving facing the pier.
  fill('#e8d5b3',10,-81,35,14);
  fill('#c5b6a2',2,-78,43,8);
  for(const z of [-78.4,-69.8]) {
    fill('#ffefcf',4,z,41,.36);
    for(let i=12;i<45;i+=2)fill('#c78643',i,z,1,.36);
  }
  for(const z of [-136,-119,-53,18,29])
    for(let i=-3;i<=3;i++)fill('#e9ddc9',i-.24,z,.48,1.52);
  // Compass roses of contrasting marble in the six main piazzas.
  for(const [x,z,r] of [[-48,-38,11],[-101,-126,10],[39,92,9],[-134,15,8],
    [-199,83,8],[-37,83,6],[-24,-7,4.2],[-140,129,5.4],[-180,9,5.5],[0,-74,5.8]]) {
    g.save();g.translate(x,z);
    for(const [k,c] of [[1,'#9b7959'],[.97,'#ffe9bd'],[.86,'#ac674a'],[.81,'#f2d5a5'],[.74,'#b8ab8b'],[.71,'#ffe5b6']]) disk(0,0,r*k,c);
    for(let i=0;i<16;i++){
      const len=i%2?.46:.7;
      for(const sign of [-1,1]){
        g.beginPath();g.moveTo(0,0);g.lineTo(sign*r*.09,r*.2);g.lineTo(0,r*len);
        g.fillStyle=sign===1?'#bd754b':'#739a96';g.fill();
      }
      disk(0,r*.91,r*.026,'#be815d');g.rotate(tau/16);
    }
    disk(0,0,r*.22,'#fde1ab');disk(0,0,r*.14,'#de9253');g.restore();
  }
  return texture(g);
}

// Small, hand-cut, staggered paving stones. A repeatable detail layer keeps
// the mortar edges sharp right down to tyre level without a giant atlas.
function paving() {
  const g=canvas(768,768);
  let seed=762;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  g.fillStyle='#a79f95';g.fillRect(0,0,768,768);
  for(let j=0;j<24;j++)for(let i=-1;i<16;i++) {
    const x=i*48+(j%2)*24,y=j*32;
    const v=224+Math.floor(rand()*30);
    g.fillStyle='#d3c7b9';g.beginPath();g.roundRect(x+.6,y+.55,47,31,4);g.fill();
    g.fillStyle='rgb('+v+','+(v+1)+','+Math.min(v+5,255)+')';
    g.beginPath();g.roundRect(x+1.5,y+1.35,45.6,29.3,3+rand()*3);g.fill();
    g.fillStyle='rgba(255,255,255,.62)';g.fillRect(x+5,y+1.25,36,1.1);
    g.fillStyle='rgba(92,75,59,.16)';g.fillRect(x+4,y+29.85,38,1.3);
    for(let k=0;k<14;k++) {
      g.fillStyle=k%2?'#ffffff66':'#7a746d24';
      g.fillRect(x+3+rand()*40,y+3+rand()*24,rand()*3,rand()*1.7);
    }
  }
  const t=texture(g);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}

function terrain(scene) {
  const pos=[],uv=[],index=[];
  // Separate strips at each coastal kink so the dock corners stay square.
  for(let k=2;k<coast.length-1;k++) {
    const [xa,za]=coast[k-1], [xb,zb]=coast[k];
    if(za===zb)continue;
    const m=Math.ceil((zb-za)/2.3), n=134, base=pos.length/3;
    for(let j=0;j<=m;j++) {
      const z=za+(zb-za)*j/m, edge=xa+(xb-xa)*j/m;
      for(let i=0;i<=n;i++) {
        const x=i<=110?-234+2*i:-14+(edge+14)*(i-110)/24;
        pos.push(x,height(x,z),z);uv.push((x+235)/320,1-(z+202)/384);
        if(i<n&&j<m){
          const a=base+j*(n+1)+i,b=a+n+1;
          index.push(a,b,a+1,b,b+1,a+1);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({map:plan()});
  const tile=paving();
  mat.onBeforeCompile=shader=>{
    shader.uniforms.paving={value:tile};
    shader.fragmentShader='uniform sampler2D paving;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb *= texture2D(paving, vMapUv*vec2(50.,60.)).rgb;');
  };
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Riviera paving'; mesh.receiveShadow=true;
  scene.add(mesh);
}

export function createGround(scene) {
  terrain(scene);
  stonework(scene);
}

// Faceted masonry, timber and stair treads share one indexed colour batch.
function stonework(scene) {
  const pos=[],rgb=[],idx=[],col=new T.Color();
  function quad(a,b,c,d,paint) {
    const n=pos.length/3;
    col.setHex(paint);
    for(const p of [a,b,c,d]){
      pos.push(...p);
      rgb.push(col.r,col.g,col.b);
    }
    idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  const cap=[0xf5dfb9,0xfde5c2,0xf4dab3,0xeed4b4,0xffe6bf];
  const stone=[0xc9ae91,0xdfc3a0,0xd3b79a,0xd5b28a,0xcab395];
  // Flush limestone kerbs and slotted iron drains along the Lungomare.
  for(const side of [-1,1]) {
    const p=(u,v,h)=>[side*u,h,v];
    for(let i=0;i<176;i++){
      const z=-125+i*.9,Z=z+.883;
      if(Math.abs(z+74)<6 || side<0 && (Math.abs(z+97)<5||Math.abs(z+38)<5||Math.abs(z+7)<3||z>30))continue;
      quad(p(4.44,z,.036),p(4.44,Z,.036),p(4.91,Z,.036),p(4.91,z,.036),cap[i%5]);
      quad(p(4.44,z,.036),p(4.44,Z,.036),p(4.4,Z,0),p(4.4,z,0),0xc4aa89);
      quad(p(4.91,z,.036),p(4.91,Z,.036),p(4.94,Z,0),p(4.94,z,0),0xd6c19a);
      if(i%19!==0)continue;
      quad(p(4.03,z,.012),p(4.03,Z,.012),p(4.4,Z,.012),p(4.4,z,.012),0x637373);
      for(let j=0;j<8;j++){
        const v=z+.062+j*.1;
        quad(p(4.08,v,.017),p(4.08,v+.061,.017),p(4.36,v+.061,.017),p(4.36,v,.017),0x364950);
      }
    }
  }
  // Continuous perimeter. The promenade lip drops low beside the sea and
  // disappears entirely across the ferry ramp.
  coast.forEach(([x,z],i)=>{
    const [X,Z]=coast[(i+1)%coast.length],len=Math.hypot(X-x,Z-z);
    const tx=(X-x)/len,tz=(Z-z)/len, n=Math.ceil(len/1.26),step=len/n;
    const point=(u,v,h)=>[x+tx*u-tz*v,h,z+tz*u+tx*v];
    const y=u=>height(x+tx*u,z+tz*u);
    for(let k=0;k<n;k++){
      const a=k*step,b=a+step,za=z+tz*(a+b)/2;
      const gap=i===5 && Math.abs(za+74)<3.6;
      const low=i===7 && za>=-14 && za<35;
      const port=i>=4&&i<=6;
      const h=gap?0:low?.15:port?.24:i===0||i>=14?1.13:.69;
      const l=y(a)+h,r=y(b)+h;
      const piers=!port&&!low&&k%6===0;
      const top=piers?.21:0;
      const w=piers?.54:.39;
      const A=(v,dy)=>point(a,v,l+dy),B=(v,dy)=>point(b,v,r+dy);
      quad(point(a,0,-2.5),point(b,0,-2.5),B(0,-.1),A(0,-.1),stone[(i+3*k)%5]);
      if(gap){
        quad(A(0,-.1),B(0,-.1),B(0,0),A(0,0),0xb39168);
        continue;
      }
      quad(A(w,-h-.16),B(w,-h-.16),B(w,top-.12),A(w,top-.12),stone[k%5]);
      quad(A(-.07,top-.14),B(-.07,top-.14),B(-.07,top),A(-.07,top),0xdcbf9b);
      quad(A(w+.04,top-.14),B(w+.04,top-.14),B(w+.04,top),A(w+.04,top),0xe2c7a6);
      quad(A(-.07,top),A(w+.04,top),B(w+.04,top),B(-.07,top),cap[(2*k+i)%5]);
      if(piers||port||low){
        for(const p of [A,B])quad(p(-.07,-h),p(w+.04,-h),p(w+.04,top),p(-.07,top),0xd0b393);
      }
      if(piers)quad(A(0,-.14),B(0,-.14),B(0,top),A(0,top),0xc9b396);
      if(i>7&&i<14) {
        // Limestone ledges below the houses where the headland meets water.
        const depth=.55+1.4*Math.abs(Math.sin(k*2.7));
        const bottom=point(a,-depth,-1.45),neighbor=point(b,-depth,-1.45);
        quad(bottom,neighbor,B(-.02,-h-.8),A(-.02,-h-.8),[0xcb9270,0xb58d73,0xd7b18b][k%3]);
      }
    }
  });

  // Long shallow staircases, a travertine tread every half metre.
  for(const {x1,x2,z,w} of stairs) {
    const L=z-w*.5,R=z+w*.5,n=Math.ceil((x2-x1)/.54);
    for(let i=0;i<n;i++) {
      const x=x1+(x2-x1)*i/n, X=x1+(x2-x1)*(i+1)/n;
      const tread=(u,v)=>[u,height(x,v)+.055,v];
      const ground=(u,v)=>[u,height(u,v)-.08,v];
      quad(tread(x,L),tread(x,R),tread(X,R),tread(X,L),cap[i%5]);
      quad(tread(X,L),tread(X,R),ground(X,R),ground(X,L),0xaf7757);
      for(const v of [L,R])quad(tread(x,v),tread(X,v),ground(X,v),ground(x,v),0xb48461);
      if(i%6===0) {
        const trim=(u,v)=>[u,height(x,v)+.062,v];
        quad(trim(X-.11,L),trim(X-.11,R),trim(X,R),trim(X,L),i===0?0xf35222:0xe9a14d);
      }
    }
  }

  for(const r of ramps){
    const c=Math.cos(r.a),s=Math.sin(r.a),w=r.w*.5;
    function pt(u,v,dy=0){
      return [r.x+u*c+(v-r.d/2)*s,r.y+r.h*v/r.d+dy,r.z-u*s+(v-r.d/2)*c];
    }
    for(const u of [-w,w]){
      const [x,,z]=pt(u,0),[X,,Z]=pt(u,r.d);
      quad([x,height(x,z)-.35,z],[X,height(X,Z)-.35,Z],pt(u,r.d),pt(u,0),0x93542e);
    }
    const n=Math.ceil(r.d/.42);
    for(let i=0;i<n;i++){
      const v=i*r.d/n,V=(i+1)*r.d/n;
      quad(pt(-w,v),pt(-w,V),pt(w,V),pt(w,v),[0xc6884b,0xe2a964,0xd89655,0xdba064][i%4]);
      quad(pt(-w,V-.025,.01),pt(-w,V,.01),pt(w,V,.01),pt(w,V-.025,.01),0x955335);
      for(const u of [-w,w-.42]){
        quad(pt(u,v,.02),pt(u,V,.02),pt(u+.42,V,.02),pt(u+.42,v,.02),
          Math.floor(i/2)%2?0xffefb4:0xf55124);
      }
    }
    for(const tip of [r.d*.32,r.d*.55,r.d*.78])for(const side of [-1,1]){
      const edge=side*w*.58;
      quad(pt(edge,tip-1.6,.03),pt(edge,tip-.86,.03),pt(0,tip,.03),pt(0,tip-.74,.03),0xfff2c8);
    }
  }

  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.name='Quays, ramps and stairs';mesh.receiveShadow=true;
  scene.add(mesh);
}
