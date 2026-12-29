import { buildings, props, coast, roads, surface, height, ramps, stairs, inside } from './world.js';

export const clamp = (x,lo,hi) => Math.min(hi, Math.max(lo,x));
export const angle = x => Math.atan2(Math.sin(x),Math.cos(x));
const mix = (a,b,f) => a+(b-a)*f;
const approach = (a,b,step) => a + clamp(b-a,-step,step);
const cell = (x,z) => (Math.floor(x/12)+32)*64+Math.floor(z/12)+32;
const bins = new Map(), empty = [];
for(const b of [...buildings,...props,...ramps]) {
  const size=(b.r ?? Math.hypot(b.w,b.d)*.5) + 2;
  for(let x=b.x-size;x<=b.x+size+12;x+=12) for(let z=b.z-size;z<=b.z+size+12;z+=12) {
    const key=cell(x,z);
    if(!bins.has(key)) bins.set(key,[]);
    bins.get(key).push(b);
  }
}
const edges=coast.map(([x,z],i)=>{
  const [X,Z]=coast[(i+1)%coast.length], d=Math.hypot(X-x,Z-z);
  return {x,z,d,tx:(X-x)/d,tz:(Z-z)/d};
});

export function place(p,x=0,z=0,heading=0) {
  Object.assign(p,{ x,y:height(x,z),z,heading,speed:0,vy:0,lean:0,pitch:0,steer:0,slip:0,
    grounded:true,drift:false,brake:false,impact:0,boost:1,boosting:false,empty:false,
    title:false,jumpLock:0,air:0,travel:0,bump:0,knock:0 });
}

// Solid contact remains tangential on glancing hits. A direct strike bounces
// the front wheel clear of the obstacle so turning can free it.
function push(p,nx,nz,overlap) {
  p.x+=nx*overlap;
  p.z+=nz*overlap;
  const dir=p.heading+p.slip, into=p.speed*(nx*Math.sin(dir)+nz*Math.cos(dir));
  if(into<=0) return;
  const incidence=into/Math.abs(p.speed);
  if(into>3 && p.knock<=0){
    p.impact=clamp(into/15,.24,1);
    p.knock=.19;
  }
  if(incidence>.84){
    p.speed=into>4?-Math.sign(p.speed)*Math.min(3,into*.19):0;
    p.slip=0;
  } else {
    const tangent=Math.atan2(Math.sin(dir)-nx*into/p.speed,Math.cos(dir)-nz*into/p.speed);
    p.speed*=1-.92*incidence*incidence;
    p.heading+=angle(tangent-p.heading)*.76;
    p.slip=angle(tangent-p.heading);
  }
}
function solid(b,u,v) {
  return ramps.includes(b) ? b.y+b.h*clamp(v/b.d+.5,0,1)-.65 :
    b.kind==='roof' ? b.y+b.h-.5 : b.maxY+b.h+2;
}
export function collide(p,boarding) {
  const r=.54;
  for(const b of bins.get(cell(p.x,p.z)) || empty) {
    const dx=p.x-b.x,dz=p.z-b.z;
    if(b.r!=null){
      if(p.y>b.y+1.6) continue;
      const d=Math.hypot(dx,dz);
      if(d<r+b.r) push(p,d?dx/d:1,d?dz/d:0,r+b.r-d);
    } else {
      const c=Math.cos(b.a),s=Math.sin(b.a),u=c*dx-s*dz,v=s*dx+c*dz;
      const U=b.w*.5, V=b.d*.5;
      if(Math.abs(u)>U+r || Math.abs(v)>V+r || p.y>=solid(b,u,v)) continue;
      const du=u-clamp(u,-U,U),dv=v-clamp(v,-V,V);
      const d=Math.hypot(du,dv);
      if(d>=r) continue;
      let a,beta,overlap;
      if(d>0){
        a=du/d; beta=dv/d; overlap=r-d;
      } else if(U-Math.abs(u)<V-Math.abs(v)){
        a=u<0?-1:1; beta=0; overlap=U-Math.abs(u)+r;
      } else {
        a=0; beta=v<0?-1:1; overlap=V-Math.abs(v)+r;
      }
      push(p,c*a+s*beta,c*beta-s*a,overlap);
    }
  }
  if(boarding && p.x>=43.9 && Math.abs(p.z+74)<3.05) {
    if(p.z<-76.75) push(p,0,1,-76.75-p.z);
    if(p.z>-71.25) push(p,0,-1,p.z+71.25);
    if(p.x>66) push(p,-1,0,p.x-66);
    return;
  }
  // Use the nearest point on the finite wall. Extending an edge to an
  // infinite line would kick riders sideways at the two inside pier corners.
  let nearest=Infinity,contact;
  for(const e of edges) {
    const dx=p.x-e.x,dz=p.z-e.z,t=clamp(dx*e.tx+dz*e.tz,0,e.d);
    const a=dx-e.tx*t,b=dz-e.tz*t,d2=a*a+b*b;
    if(d2<nearest){nearest=d2;contact=e}
  }
  const land=inside(p.x,p.z);
  if(nearest<.76**2 || !land){
    const {x,z,tx,tz,d}=contact;
    const t=clamp((p.x-x)*tx+(p.z-z)*tz,0,d);
    const length=Math.sqrt(nearest)*(land?1:-1);
    if(Math.abs(length)<1e-6)push(p,-tz,tx,.76);
    else push(p,(p.x-x-t*tx)/length,(p.z-z-t*tz)/length,.76-length);
  }
}

export function cameraBlocked(x,y,z) {
  if(y<height(x,z)+.3) return true;
  for(const b of bins.get(cell(x,z)) || empty) {
    const dx=x-b.x,dz=z-b.z;
    if(b.r!=null){
      if(b.r>.32 && y<b.y+3.8 && dx*dx+dz*dz<(b.r+.3)**2) return true;
    } else {
      const u=dx*Math.cos(b.a)-dz*Math.sin(b.a), v=dx*Math.sin(b.a)+dz*Math.cos(b.a);
      if(Math.abs(u)<b.w*.5+.48 && Math.abs(v)<b.d*.5+.48 && y<solid(b,u,v)+.95) return true;
    }
  }
  return false;
}

export function roadPosition(p) {
  let nearest=Infinity, point={x:0,z:0,heading:0};
  for(const {points} of roads) for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[X,Z]=points[i], dx=X-x,dz=Z-z;
    const t=clamp(((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz),0,1);
    const a=x+t*dx,b=z+t*dz,dist=(a-p.x)**2+(b-p.z)**2;
    if(dist<nearest){
      const h=Math.atan2(-dx,-dz);
      point={x:a,z:b,heading:Math.cos(h-p.heading)<0?h+Math.PI:h};
      nearest=dist;
    }
  }
  return point;
}

export function drive(s,dt) {
  const p=s.player, k=s.input;
  const control=+k.left - +k.right, oldSpeed=p.speed;
  p.impact=Math.max(0,p.impact-dt*2.7);
  p.knock=Math.max(0,p.knock-dt);
  p.bump=Math.max(0,p.bump-dt*5);
  p.jumpLock=Math.max(0,p.jumpLock-dt);
  p.steer=mix(p.steer,control,1-Math.exp(-dt*(control?16:21)));
  p.brake=k.brake;
  p.drift=!!(k.space && control && p.speed>6 && p.grounded);
  if(!k.space || p.boost>.28) p.empty=false;
  p.boosting=!!(k.space && !control && !k.brake && p.grounded && p.speed>=0 && !p.empty);
  if(p.boosting) {
    if(p.boost>.02 && !p.wasBoosting) s.fx('boost');
    p.boost=Math.max(0,p.boost-dt*.42);
    if(!p.boost)p.empty=true;
  } else p.boost=Math.min(1,p.boost+dt*(p.drift?.30:.115));
  p.wasBoosting=p.boosting;
  if(p.grounded){
    if(k.brake) p.speed=approach(p.speed,-6.2,dt*(p.speed>0?24:7));
    else if(p.boosting) p.speed=approach(p.speed,29,dt*22);
    else if(k.gas) p.speed=approach(p.speed,23,dt*(p.speed<0?19:p.speed>23?5:13-.34*p.speed));
    else p.speed=approach(p.speed,0,dt*(3.25+.13*Math.abs(p.speed)));
    if(p.drift) p.speed=approach(p.speed,0,dt*(p.speed>14?11:6));
  }
  const pace=clamp(Math.abs(p.speed)/23,0,1);
  const yaw=p.steer*(p.drift?3.48:2.79-1.09*pace)*(p.grounded?1:.5);
  p.heading=angle(p.heading+yaw*dt);
  p.slip=mix(p.slip,-p.steer*(p.drift?.47:.074)*pace,1-Math.exp(-dt*(p.drift?7:10)));
  p.lean=mix(p.lean,p.steer*(p.drift?.71:.51)*Math.min(1,Math.abs(p.speed)*.11),1-Math.exp(-dt*9));
  const x=p.x,y=p.y,z=p.z;
  p.x-=Math.sin(p.heading+p.slip)*p.speed*dt;
  p.z-=Math.cos(p.heading+p.slip)*p.speed*dt;
  collide(p,s.jobs.hasLoot);
  if(p.knock>.185) s.fx('hit');
  const d=Math.hypot(p.x-x,p.z-z);
  p.travel+=d;
  const floor=surface(p.x,p.z,p.y), rise=floor-y;
  if(p.grounded && !p.jumpLock){
    for(const st of stairs) if(x<st.x1 && p.x>=st.x1 && Math.abs(p.z-st.z)<st.w/2 && (p.x-x)>dt*7){
      p.vy=2.2+Math.min(4,(p.x-x)/dt*.14);
      p.grounded=false; p.jumpLock=.48; s.fx('boost');
    }
    if(rise<-.46 || (p.vy>2.9 && rise/dt<p.vy*.45)){
      p.grounded=false;
    }
  }
  if(!p.grounded){
    p.air+=dt;
    p.vy-=22*dt;
    p.y+=p.vy*dt;
    if(p.y<=floor && p.vy<0) {
      p.bump=clamp(-p.vy/13,0,1);
      if(p.vy<-8) s.fx('land');
      p.grounded=true;
    }
  }
  if(p.grounded){
    p.y=floor;
    p.vy=clamp(rise/dt,-8,8);
    p.air=0;
  }
  const f=Math.sin(p.heading)*.64,g=Math.cos(p.heading)*.64;
  const slope=surface(p.x-f,p.z-g,p.y)-surface(p.x+f,p.z+g,p.y);
  const target=p.grounded ? clamp(Math.atan(slope/1.28),-.33,.33) +
    clamp((p.speed-oldSpeed)*.095,-.085,.06) : clamp(p.vy*.029,-.27,.26);
  p.pitch=mix(p.pitch,target,1-Math.exp(-dt*10));
}
