import { angle } from './drive.js';

// 15 Hz pose samples. Quantizing the metres to centimetres keeps a ten
// minute ride under 150 kB. Very long rides progressively halve the rate.
const STRIDE=8, MAX=9000, SAVE_COUNT=8;
const COLORS=[0x12eae4,0xffbd19,0xc389ff,0xff548c,0x4cbbff,0x86ee68,0xff864c,0x85ffe4];
const key='last-ferry:crew:2';
export function read(k,backup) {
  try {return JSON.parse(localStorage.getItem(k)) ?? backup} catch {return backup}
}
export function write(k,value) {
  try {localStorage.setItem(k,JSON.stringify(value));return true} catch {return false}
}
function saveRun({samples,ticks,step,id}) {
  const bytes=new Uint8Array(samples.buffer,samples.byteOffset,samples.byteLength);
  let str='';
  for(let i=0;i<bytes.length;i+=4096) str+=String.fromCharCode(...bytes.subarray(i,i+4096));
  return {samples:btoa(str),ticks,step,id};
}
function loadRuns() {
  const runs=[];
  try {
    for(const obj of read(key,[]).slice(-SAVE_COUNT)){
      const {id,ticks,step}=obj;
      if(![id,ticks,step].every(Number.isSafeInteger)||step<1||ticks<1||id<0) continue;
      const bytes=Uint8Array.from(atob(obj.samples),c=>c.charCodeAt(0));
      if(bytes.length!==2*STRIDE*(Math.floor(ticks/step)+1) || bytes.length>MAX*STRIDE*2) continue;
      runs.push({id,ticks,step,samples:new Int16Array(bytes.buffer)});
    }
  } catch { /* Corrupt or unavailable storage leaves the in-memory crew usable. */ }
  return runs;
}
function record(arr,i,p) {
  arr[i]=Math.round(100*p.x);
  arr[i+1]=Math.round(100*p.y);
  arr[i+2]=Math.round(100*p.z);
  arr[i+3]=Math.round(angle(p.heading)*10000);
  arr[i+4]=Math.round(100*p.speed);
  arr[i+5]=Math.round(1000*p.lean);
  arr[i+6]=Math.round(1000*p.pitch);
  arr[i+7]=p.grounded?1:0;
}
function sample(run,t,e) {
  const arr=run.samples, pos=t/run.step;
  const i=Math.floor(pos)*STRIDE, j=Math.min(arr.length-STRIDE,i+STRIDE);
  let f=pos-Math.floor(pos);
  // Discontinuous recoveries should not send a scooter through a wall.
  if(Math.abs(arr[j]-arr[i])+Math.abs(arr[j+2]-arr[i+2])>100+75*run.step) f=0;
  const lerp=k=>arr[i+k]+(arr[j+k]-arr[i+k])*f;
  e.x=lerp(0)*.01; e.y=lerp(1)*.01; e.z=lerp(2)*.01;
  e.heading=arr[i+3]*.0001+angle((arr[j+3]-arr[i+3])*.0001)*f;
  e.speed=lerp(4)*.01; e.lean=lerp(5)*.001; e.pitch=lerp(6)*.001;
  e.grounded=!!arr[i+7];
}
export function createCrew(s) {
  const runs=loadRuns(), buffer=new Int16Array(MAX*STRIDE);
  let ticks,step,count,allies=[],saved=false;
  let nextId=1+(runs.at(-1)?.id??0);
  s.crewCount=runs.length;
  s.crewOn=read('last-ferry:allies',true)!==false;
  s.echoes=[];
  function persist(){
    s.crewCount=runs.length;
    try {
      const encoded=runs.slice(-SAVE_COUNT).map(saveRun);
      while(!write(key,encoded) && encoded.length) encoded.shift();
    } catch { /* Some private profiles prohibit storage. */ }
  }
  function replay(dt){
    s.echoes.length=0;
    if(!s.crewOn)return;
    for(let i=0;i<runs.length;i++) {
      const run=runs[i],e=allies[i];
      e.divert=Math.max(0,e.divert-dt);
      const t=ticks%(run.ticks+48);
      if(t>run.ticks) continue;
      sample(run,t,e);
      e.life=t/60;
      e.opacity=Math.min(1,(run.ticks-t+1)/14,(t+4)/12);
      s.echoes.push(e);
    }
  }
  function reset(){
    step=4;ticks=0;count=1;saved=false;
    record(buffer,0,s.player);
    allies=runs.map(run=>({id:run.id,color:COLORS[(run.id-1)%COLORS.length],divert:0}));
    replay(0);
  }
  function update(dt){
    ++ticks;
    if(ticks%step===0){
      if(count===MAX){
        for(let i=0;i<MAX/2;i++) buffer.copyWithin(i*STRIDE,2*i*STRIDE,(2*i+1)*STRIDE);
        step*=2;count/=2;
      }
      record(buffer,count++*STRIDE,s.player);
    }
    replay(dt);
  }
  function save(){
    if(saved || count<3 || (s.player.travel<.45 && ticks<90))return false;
    saved=true;
    runs.push({samples:buffer.slice(0,count*STRIDE),step,ticks,id:nextId++});
    persist();
    return true;
  }
  function clear(){
    runs.length=allies.length=s.echoes.length=0;
    persist();
  }
  function toggle(){
    s.crewOn=!s.crewOn;
    write('last-ferry:allies',s.crewOn);
    if(!s.crewOn) s.echoes.length=0;
  }
  return {reset,update,save,clear,toggle,get frames(){return count}};
}
