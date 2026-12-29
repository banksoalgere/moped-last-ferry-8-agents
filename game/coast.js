import * as T from './vendor/three.module.min.js';
import { Batch, createFleet } from './boats.js';
export { ferryOffset } from './boats.js';

const sin=Math.sin, cos=Math.cos, tau=Math.PI*2;
function randomSource() {
  let n=3507;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}

// Draw the atmosphere at infinity. Position is a direction here, so turning
// in the streets and looking out to sea from the hills share a single skyline.
function sky(scene,sun,rand) {
  const globe = new T.Mesh(new T.SphereGeometry(1,32,16), new T.ShaderMaterial({
    uniforms:{sun,discSize:{value:.054}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 sun;
      uniform float discSize;
      void main(){
        vec3 d=normalize(ray);
        float h=max(d.y,0.);
        float r=distance(d,sun);
        vec3 color=mix(vec3(1.,.79,.61),vec3(1.,.919,.784),smoothstep(0.,.115,h));
        color=mix(color,vec3(.39,.789,.868),smoothstep(.064,.395,h));
        color=mix(color,vec3(.125,.509,.739),smoothstep(.33,.84,h));
        color=mix(color,vec3(1.,.936,.76),.38*(1.-smoothstep(.04,.44,r)));
        color+=vec3(.033,.043,.009)*(1.-smoothstep(.055,.105,r));
        float aa=max(fwidth(r),.0004);
        vec3 disc=mix(vec3(1.,.31,.102),vec3(1.,.5,.165),smoothstep(-.05,.05,d.y-sun.y));
        color=mix(disc,color,smoothstep(discSize-aa,discSize+aa,r));
        gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
        #include <colorspace_fragment>
      }`
  }));
  globe.frustumCulled=false;
  globe.renderOrder=990;
  scene.add(globe);

  const b=new Batch();
  function cloud(a,h,w,rise) {
    // Layered lithograph shapes with a long flat base under the lit edges.
    for(let i=0;i<8;i++) {
      const t=i/7, scale=sin(Math.PI*t)*.79+.21;
      const x=a+w*(t-.5), width=(.08+.135*rand())*w;
      const y=h+rand()*.1*rise, v=rise*(.42+.75*rand())*scale;
      for(let j=0;j<2;j++) {
        const points=[];
        for(let k=0;k<=9;k++){
          const p=Math.PI*k/9, ang=x+cos(p)*width;
          points.push([cos(ang),y+v*sin(p)*(j?.32:1),sin(ang)]);
        }
        b.face(j?0xffe6c6:0xfff6df,...points);
      }
    }
  }
  for(const [a,h,w,r] of [[-.08,.15,.41,.026],[.25,.071,.21,.007],
    [.65,.101,.19,.012],[1.14,.29,.45,.054],[1.53,.39,.45,.08]]) cloud(a,h,w,r);
  for(let i=0;i<23;i++) cloud(1.65+rand()*4.23,.12+rand()*.4,.26+rand()*.42,.015+rand()*.07);
  const clouds=b.mesh(new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      varying vec3 tint;
      void main(){
        tint=color;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`
  }));
  clouds.frustumCulled=false;
  clouds.renderOrder=991;
  scene.add(clouds);
  return globe.material.uniforms.discSize;
}

function sea(scene,sun,clock,rand) {
  // A small wrapping field, filtered by the GPU. Stretch the ripples in the
  // crosswind direction and widen the glitter path at grazing angles.
  const pixels=new Uint8Array(128*128*4);
  for(let i=0;i<pixels.length;i++) pixels[i]=rand()*256;
  const noise=new T.DataTexture(pixels,128,128);
  noise.magFilter=T.LinearFilter;
  noise.minFilter=T.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.needsUpdate=true;
  const ocean=new T.Mesh(new T.PlaneGeometry(2130,2130),new T.ShaderMaterial({
    uniforms:{sun,clock,noise:{value:noise}},
    vertexShader:`
      varying vec2 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 world;
      uniform float clock;
      uniform vec3 sun;
      uniform sampler2D noise;
      void main(){
        vec2 v=world-cameraPosition.xz;
        float dist=length(v);
        vec2 dir=normalize(sun.xz);
        float sunward=dot(normalize(v),dir);
        vec2 uv=vec2(dot(world,vec2(-dir.y,dir.x)),dot(world,dir))/128.;
        vec4 swell=texture2D(noise,uv*vec2(.24,.57)+clock*vec2(.0006,-.00095));
        vec4 n=texture2D(noise,uv*vec2(1.13,5.6)+swell.rg*.009+clock*vec2(.001,.006));
        vec4 a=texture2D(noise,uv*vec2(.35,1.9)+clock*vec2(-.001,-.003));
        float shore=world.x-10.-clamp((world.y-35.)*1.25,0.,74.);
        float deep=smoothstep(0.,85.,shore+swell.g*14.);
        vec3 c=mix(vec3(.067,.711,.689),vec3(.032,.475,.657),deep);
        c=mix(c,vec3(.363,.726,.757),smoothstep(110.,550.,dist));
        c+=vec3(.14,.155,.095)*(swell.b-.5);
        c+=vec3(.095,.12,.099)*smoothstep(.49,.54,.33*a.g+.67*n.g);
        c+=vec3(.24,.18,.117)*smoothstep(.73,.77,.32*swell.r+.68*a.b);
        float path=smoothstep(.936,1.,sunward);
        float beam=smoothstep(.989,1.,sunward);
        c+=path*vec3(.115,.065,.037);
        float surf=mix(n.r*.64+n.b*.36,a.r,smoothstep(25.,110.,dist));
        float shine=surf*.78+.22*a.a+.037*sin(clock*2.+swell.g*15.);
        float edge=.835-.117*path-.11*beam;
        c=mix(c,mix(vec3(.93,1.,.98),vec3(1.,.96,.736),path),smoothstep(edge-.025,edge+.028,shine));
        c=mix(c,vec3(.83,.944,.896),.55*smoothstep(.84,.9,swell.g*.2+n.a*.8));
        gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
        #include <colorspace_fragment>
      }`
  }));
  ocean.rotation.x=-Math.PI*.5;
  ocean.position.set(80,-1.2,0);
  ocean.renderOrder=970;
  scene.add(ocean);
}

// Two broken coastal ridgelines. Keep an opening to the east for the open sea.
function horizons(scene,rand) {
  const b=new Batch();
  function ridge(r,profile,green,blue,rock) {
    let last;
    for(let i=1;i<profile.length;i++) {
      const [a,y]=profile[i-1],[u,v]=profile[i];
      const count=Math.ceil((u-a)*1.5);
      for(let j=i===1?0:1;j<=count;j++) {
        const f=j/count, t=(a+f*(u-a))*tau/360;
        const h=Math.max(0,y+f*(v-y)+sin(45*t)*3.1+sin(93*t)*2.1+rand()*3);
        const point=(k,dy)=>[cos(t)*k,dy,sin(t)*k];
        const radius=r+11*sin(t*16)+rand()*3;
        const p=point(radius,h), q=point(radius-22,h*(.58+.14*sin(t*37))-.2);
        const s=point(radius-36,-5), low=point(radius-31,h*(.14+.09*sin(t*19)));
        if(last) {
          b.face(blue,last.p,p,q,last.q);
          const outcrop=h>12 && sin(t*31)+.75*sin(t*67)+rand()>1.32;
          b.face(green,last.q,q,low,last.low);
          b.face(outcrop?rock:green,last.s,low,s);
          b.face(outcrop?blue:green,last.low,low,last.s);
        }
        last={p,q,s,low};
      }
    }
  }
  ridge(665,[[18,-4],[28,31],[34,47],[42,105],[48,110],[64,183],[82,132],
    [109,167],[131,103],[156,207],[187,160],[220,130],[236,185],[274,78],
    [292,126],[309,42],[323,73],[347,28],[362,-3]],0x98bfc0,0xaccacc,0xadc4be);
  ridge(453,[[30,-4],[34,20],[40,36],[50,88],[56,76],[67,114],[97,65],
    [116,94],[151,76],[185,117],[205,78],[227,102],[251,57],[271,86],
    [294,33],[317,54],[329,17],[337,22],[350,-4]],0x61999b,0x7aa9a7,0x8cacab);
  scene.add(b.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false})));
}

function village(scene,rand) {
  const b=new Batch(), pick=arr=>arr[Math.floor(arr.length*rand())];
  const chalk=[0xe8a97b,0xffcb98,0xffdfb1,0xffbc8d,0xc0866b];
  const leaves=[0x225d4b,0x184f47,0x346955,0x547341,0x75823f];
  const stucco=[0xffdfa0,0xf88a56,0xffcf8a,0xffecbd,0xfcbb81,0xffaf65];
  function pine(x,y,z,h,cypress) {
    const c=pick(leaves);
    if(cypress) {
      b.rod(0x154638,[x,y-1,z],[x,y+h*.35,z],h*.057,6,h*.121);
      b.rod(0x164537,[x,y+h*.35,z],[x+.23,y+h,z],h*.121,6,.05);
    } else {
      b.rod(0x533c2a,[x,y-1,z],[x,y+h*.76,z],.33,4,.2);
      for(let i=-1;i<=1;i++) {
        const w=h*.28, k=x+w*i, a=y+h*(.71-.14*Math.abs(i));
        b.rod(c,[k,a,z],[k,a+h*.18,z],w*1.28,7,w*.69);
        b.rod(c,[k,a-h*.13,z],[k,a,z],w*.51,7,w*1.28);
      }
    }
  }
  function house(x,y,z,w,h,d) {
    const wall=pick(stucco), roof=pick([0xc74722,0xdd5930,0xb63b23]);
    const e=y+h, l=x-w*.5-.3,r=x+w*.5+.3, a=z-d*.5-.3,q=z+d*.5+.3;
    b.box(wall,x,y+(h-3)*.5,z,w,h+3,d);
    b.box(0xffedcc,x,e-.27,z,w+.5,.39,d+.5);
    const p=[l+1.91,e+1.44,z],u=[r-1.91,e+1.44,z];
    b.face(roof,[l,e,a],[r,e,a],u,p);
    b.face(roof,[l,e,q],[r,e,q],u,p);
    b.face(roof,[l,e,a],[l,e,q],p);
    b.face(roof,[r,e,a],[r,e,q],u);
    b.box(0xf1bf8a,x+w*.25,e+1.48,z,.8,2,.8);
    b.box(roof,x+w*.25,e+2.53,z,1.08,.32,1.08);
    for(let j=e-3.23;j>y-.38;j-=3.15) {
      for(let f=l+1.9;f<r-1;f+=2.72) {
        b.face(0x124b41,[f-.67,j,a+.26],[f+.67,j,a+.26],[f+.67,j+1.82,a+.26],[f-.67,j+1.82,a+.26]);
        b.face(0xffebc6,[f-.79,j,a+.23],[f+.79,j,a+.23],[f+.79,j-.21,a+.23],[f-.79,j-.21,a+.23]);
      }
      for(let f=a+1.74;f<q-.8;f+=2.65)
        b.face(0x15483c,[l+.22,j,f-.57],[l+.22,j,f+.57],[l+.22,j+1.81,f+.57],[l+.22,j+1.81,f-.57]);
    }
  }
  // Cliff cross sections run from the sea up through the vineyard terraces.
  // The headland folds back on itself to form a small wooded cape.
  const path=[[84,133,10],[104,132,11],[117,139,10],[130,131,10],[143,124,10],
    [157,127,10],[175,132,11],[191,140,9],[208,142,7],[224,154,5],[239,176,3]];
  let last;
  for(let i=1;i<path.length;i++){
    const from=path[i-1],to=path[i], steps=Math.ceil((to[0]-from[0])/3.6);
    for(let j=i===1?0:1;j<=steps;j++) {
      const [x,z,h]=from.map((q,k)=>q+(to[k]-q)*j/steps);
      const H=h+rand()*1.5, k=rand()*4;
      const row=[[x,-4,z-6-k],[x,H*.4,z-5-k],[x,H*.95,z-2-k*.5],
        [x,H,z+2],[x,H,z+10],[x,H*1.39,z+13],[x,H*1.39,z+22],
        [x,H*1.82,z+25],[x,H*1.82,z+35],[x,H*2.35,z+44],[x,H*2.52,z+62],[x,-6,z+116]];
      if(last) {
        for(let l=1;l<row.length;l++) {
          const color=l<3?chalk:leaves;
          b.face(pick(color),last[l-1],row[l-1],last[l]);
          b.face(pick(color),row[l-1],row[l],last[l]);
        }
      } else {
        for(let l=1;l<row.length;l++) b.face(0x315e4d,[x,-5,row[l][2]],row[l],row[l-1],[x,-5,row[l-1][2]]);
      }
      if(rand()<.53) pine(x,H-.1,z+1,4+rand()*5,rand()<.52);
      if(rand()<.66) pine(x,H*2.35,z+44,6+rand()*7,rand()<.27);
      if(rand()<.52) b.rod(pick(chalk),[x,-2,z-9-k],[x-.78,1.1+rand()*3,z-8],3.7,6,1);
      last=row;
    }
  }
  for(let l=1;l<last.length;l++)
    b.face(0x8e7152,[239,-5,last[l][2]],last[l],last[l-1],[239,-5,last[l-1][2]]);
  for(let tier=0;tier<3;tier++){
    const end=[198,183,165][tier];
    for(let x=91+tier*2;x<end;) {
      const n=path.findIndex(p=>p[0]>=x),a=path[n-1],d=path[n];
      const f=(x-a[0])/(d[0]-a[0]);
      const z=a[1]+(d[1]-a[1])*f+[6,17,29][tier];
      const y=(a[2]+(d[2]-a[2])*f)*[1,1.39,1.82][tier];
      if(rand()<.18 || (tier===2 && x>108 && x<125)) {
        pine(x,y,z,8+rand()*7,true);
        x+=4;
      } else {
        const w=7+rand()*5;
        house(x,y,z,w,6+rand()*7,7.2);
        x+=w+1.7;
      }
    }
  }
  // Small majolica cupola and belfry above the sunlit roofs.
  const x=117,z=164;
  b.box(0xffcf87,x,27,z,7.5,19,7.5);
  for(const a of [27,34.8,36]) b.box(0xfff0cc,x,a,z,8.52,.62,8.52);
  for(const i of [-1,1]) {
    b.box(0x3e463b,x+i*1.66,31,z,1.78,4.87,7.63);
    b.box(0x3e463b,x,31,z+i*1.66,7.63,4.87,1.78);
  }
  for(let i=0;i<5;i++)
    b.rod(i===0?0xd4a543:0x2b8880,[x,36+i*1.13,z],[x,37.13+i*1.13,z],4*cos(i*tau/20),14,4*cos((i+1)*tau/20));
  b.box(0x194439,x,42,z,.36,4.6,.36);
  b.box(0x194439,x,43,z,2.1,.37,.37);

  // Lighter blue aerial perspective than the nearby peach street haze.
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying float haze;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nhaze=.65*smoothstep(42.,390.,length(mvPosition.xyz));');
    shader.fragmentShader='varying float haze;\n'+shader.fragmentShader.replace('#include <fog_fragment>',
      'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.7,.82,.8),haze);');
  };
  scene.add(b.mesh(material));
}

function gulls(scene) {
  // A pair of articulated wing joints per side. One dynamic batch for the flock.
  const g=new T.BufferGeometry(), vertices=new T.BufferAttribute(new Float32Array(14*10*9),3);
  vertices.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',vertices);
  const flock=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x154553}));
  flock.frustumCulled=false;
  scene.add(flock);
  return t=>{
    let n=0;
    for(let i=0;i<14;i++) {
      const near=i<4, port=i>=4 && i<9;
      const a=near?t*.142-.51+i*.38:i*4.29+t*.18;
      const r=near?17+i*2:21+i*.72;
      const x=(near?39:port?51:101)+r*cos(a);
      const z=(near?26:port?-69:85)+r*sin(a);
      const y=near?[10.6,13.2,11.7,9.3][i]+sin(t*.72+i)*.76:15+3*sin(i)+2*sin(t*.4+i);
      const flap=.13+.39*sin(t*4.8+i*2.7)*Math.max(0,sin(t*.83+i*3));
      const bank=sin(t*.63+i)*.19;
      function point(u,v,w) {
        vertices.setXYZ(n++,x+cos(a)*u-sin(a)*w,y+v+u*bank,z+sin(a)*u+cos(a)*w);
      }
      for(const s of [-1,1]) {
        point(0,0,.46); point(.133*s,.05,0); point(.11*s,.01,-.4);
        point(0,0,.46); point(0,-.08,-.43); point(.11*s,.01,-.4);
        point(0,0,-.23); point(0,.034,.22); point(.6*s,.18+flap*.38,.12);
        point(0,0,-.23); point(.6*s,.18+flap*.38,.12); point(.66*s,.135+flap*.38,-.16);
        point(.6*s,.18+flap*.38,.12); point(.66*s,.135+flap*.38,-.16); point(1.34*s,flap,-.32);
      }
    }
    vertices.needsUpdate=true;
  };
}

export function createCoast(scene,s) {
  const rand=randomSource(), sun={value:new T.Vector3()}, clock={value:0};
  const disc=sky(scene,sun,rand);
  sea(scene,sun,clock,rand);
  horizons(scene,rand);
  village(scene,rand);
  const birds=gulls(scene), ships=createFleet(scene,s);
  function update(time) {
    // Recompose the sun and its reflection together for the narrower portrait framing.
    const aspect=(globalThis.innerWidth||16)/(globalThis.innerHeight||9);
    const portrait=1-T.MathUtils.smoothstep(aspect,.99,1.24);
    const yaw=.472+(.162+Math.atan(aspect*.205))*portrait;
    disc.value=.054-.014*portrait;
    sun.value.set(cos(yaw),.124+portrait*.09,sin(yaw)).normalize();
    clock.value=time;
    birds(time);
    ships(time);
  }
  update(0);
  return {update};
}
