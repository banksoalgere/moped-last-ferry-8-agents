import * as T from './vendor/three.module.min.js';
import { angle, clamp, cameraBlocked } from './drive.js';
import { createGround } from './ground.js';
import { createCoast } from './coast.js';
import { createTown } from './town.js';
import { createMarkers } from './markers.js';
import { createCars } from './cars.js';
import { createEffects } from './effects.js';

const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
const sunAxis=new T.Vector3(-.58,1,-.38).multiplyScalar(44);
function lighting(scene,s) {
  const sky=new T.HemisphereLight(0xfff6ec,0xa9cbcd,1.99);
  const sun=new T.DirectionalLight(0xfff2d6,2.15);
  scene.add(sky,sun,sun.target);
  sun.castShadow=true;
  const depth=sun.shadow;
  depth.mapSize.set(1024,1024);
  depth.bias=-.00023;
  depth.normalBias=.018;
  depth.radius=1.3;
  const cam=depth.camera;
  let previous;
  return ()=>{
    const p=s.player;
    const r=s.phase==='title'?5:20;
    if(r!==previous){
      Object.assign(cam,{left:-r,right:r,top:r,bottom:-r,near:1,far:106});
      cam.updateProjectionMatrix();
      previous=r;
    }
    sun.target.position.set(p.x,p.y,p.z);
    sun.position.copy(sun.target.position).add(sunAxis);
  };
}

function cameraRig(camera,s){
  let yaw=0,arm=1,speed=0,attempt=0;
  const pos=camera.position, focus=new T.Vector3(),chase=new T.Vector3(),look=new T.Vector3();
  return (time,dt,aspect)=>{
    const p=s.player;
    const title=s.phase==='title';
    const portrait=1-smooth(aspect,.99,1.24);
    const intro=title ? 1 : s.startSweep ? 1-smooth(s.elapsed,0,1.16) : 0;
    const win=s.result==='escaped'?smooth(s.resultTime,.06,2.65):0;
    if(attempt!==s.attempt) {
      attempt=s.attempt;
      yaw=p.heading;
      arm=1;speed=0;
    }
    const damp=1-Math.exp(-dt*10.5);
    speed=mix(speed,Math.abs(p.speed)/23,damp*.52);
    yaw+=angle(p.heading-yaw)*damp;
    // Rotate around the scooter on the way down to chase height.
    const bearing=yaw + intro*(-2.322+.118*portrait+.016*Math.sin(time*.49));
    const phoneRadius=clamp(3.64/aspect,7.36,9.7);
    const radius=mix(4.55+1.68*speed+.52*portrait,mix(4.104,phoneRadius,portrait),intro);
    const rise=mix(2.55+.88*speed,1.44+.08*portrait+.023*Math.sin(time*.59),intro);
    const sn=Math.sin(bearing),cs=Math.cos(bearing);
    const up=p.y+.99;
    chase.set(p.x+radius*sn,p.y+rise,p.z+radius*cs);
    const ahead=(1-intro)*(2.25+speed*2.85);
    look.set(p.x-sn*ahead,up+ahead*(.027+clamp(p.pitch,-.2,.2)*.5),p.z-cs*ahead);
    const lean=(1-intro)*p.lean;
    look.x-=cs*lean*.51;
    look.z+=sn*lean*.51;

    // A spring arm retracts immediately against the town and extends gently
    // as soon as the street opens. Lift the lens over the rider at close range.
    let allowed=1;
    if(intro<.98 && !win){
      for(let f=.08;f<=1.01;f+=.04) {
        if(cameraBlocked(mix(p.x,chase.x,f),mix(up,chase.y,f),mix(p.z,chase.z,f))){
          allowed=Math.max(.08,f-.055); break;
        }
      }
    }
    arm=Math.min(allowed,mix(arm,1,1-Math.exp(-dt*5)));
    const lift=(1-arm);
    pos.set(mix(p.x,chase.x,arm),chase.y+lift*1.65,mix(p.z,chase.z,arm));
    focus.set(mix(p.x,look.x,arm),look.y,mix(p.z,look.z,arm));
    const shake=(1-intro)*(.062*p.impact+.023*p.bump);
    pos.y+=shake*Math.cos(time*55);
    pos.x+=shake*Math.sin(time*77);
    let offsetX=mix(.5,mix(.73,.538,portrait),intro);
    const offsetY=mix(.5,mix(.53,.57,portrait),intro);
    if(win){
      const orbit=.24*Math.sin(s.resultTime*.31);
      pos.lerp(chase.set(p.x-14-17*orbit,11+5*portrait,p.z+23+10*portrait),win);
      focus.lerp(look.set(p.x+8,2.35,-74),win);
      offsetX+=win*.15*(1-portrait);
    }
    camera.fov=mix(54+speed*6+portrait*7+lift*9,39,intro);
    camera.setViewOffset(aspect,1,(.5-offsetX)*aspect,.5-offsetY,aspect,1);
    camera.lookAt(focus);
    camera.rotateZ(-lean*.043);
    camera.updateMatrixWorld();
  };
}

export function createScene(s){
  const scene=new T.Scene();
  scene.background=new T.Color(0xffebce);
  scene.fog=new T.FogExp2(0xffe8c8,.0038);
  const camera=new T.PerspectiveCamera(39,1,.075,1100);
  const rig=cameraRig(camera,s),light=lighting(scene,s);
  const layers=[createCoast,createGround,createTown,createCars,createMarkers,createEffects]
    .map(make=>make(scene,s));
  function update(time,dt,aspect){
    for(const layer of layers)layer?.update(time,dt);
    light();
    rig(time,dt,aspect);
  }
  return {scene,camera,update};
}

export function createView(canvas,s) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const {scene,camera,update}=createScene(s);
  let width=0,height=0,scale=1,frames=0,total=0;
  function resize(){
    width=Math.max(1,window.innerWidth);
    height=Math.max(1,window.innerHeight);
    const ratio=Math.min(2,window.devicePixelRatio || 1,Math.sqrt(2350000/(width*height)));
    renderer.setSize(Math.round(width*ratio*scale),Math.round(height*ratio*scale),false);
  }
  function draw(time,dt,wallDelta) {
    if(width!==innerWidth||height!==innerHeight)resize();
    if(s.phase==='ride' && wallDelta<.24 && s.elapsed>1){
      total+=wallDelta;
      if(++frames===55){
        const old=scale;
        if(total>1.92)scale=Math.max(.66,scale-.14);
        if(total<1.01)scale=Math.min(1,scale+.07);
        if(old!==scale)resize();
        total=frames=0;
      }
    }
    update(time,dt,width/height);
    renderer.render(scene,camera);
  }
  return {draw,resize};
}
