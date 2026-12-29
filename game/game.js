import { ferryOffset } from './boats.js';
import { place, drive, collide, roadPosition } from './drive.js';
import { createCrew, read, write } from './crew.js';
import { createPolice } from './police.js';
import { createJobs } from './jobs.js';
import { roads, ramps, stairs, coast, districts } from './world.js';

export const STEP = 1/60;
export function createGame(fx=()=>{}) {
  const player={}, input={left:false,right:false,gas:false,brake:false,space:false,action:false};
  const s={
    phase:'title', result:null, resultTime:0, elapsed:0, attempt:1, player,input,
    sound:read('last-ferry:sound',true)!==false, best:Number(read('last-ferry:best',0))||0,
    message:'',messageTime:0, startSweep:true, recoverTime:0, toast, fx, finish
  };
  place(player);
  player.title=true;
  const crew=createCrew(s);
  s.jobs=createJobs(s);
  s.police=createPolice(s);
  s.jobs.reset();
  s.police.reset();
  crew.reset();

  function toast(message,kind='info') {
    s.message=message;
    s.messageKind=kind;
    s.messageTime=2.8;
  }
  function release(){
    s.actionPressed=false;
    for(const k in input) input[k]=false;
  }
  function bank(points) {
    if(points>s.best) {
      s.best=points;
      write('last-ferry:best',s.best);
      return true;
    }
    return false;
  }
  function finish(result) {
    if(s.phase!=='ride')return;
    if(result!=='escaped')s.jobs.forfeit();
    bank(s.jobs.score);
    s.newBest=s.jobs.score>s.startBest;
    s.recruited=crew.save();
    s.phase='result';
    s.result=result;
    s.resultTime=0;
    s.boardedAt=player.x;
    s.messageTime=0;
    player.speed=player.steer=player.lean=player.pitch=0;
    player.boosting=player.drift=false;
    release();
    fx(result==='escaped'?'win':'fail');
  }
  function start(action) {
    const first=action==='play';
    const exploring=action==='continue';
    if(!first && !s.result) {
      bank(s.jobs.score-s.jobs.lootValue);
      s.recruited=crew.save();
    }
    let spawn={x:0,z:0,heading:0};
    if(exploring) spawn=s.result==='escaped' ? {x:33,z:-74,heading:Math.PI/2} : roadPosition(player);
    if(!first)s.attempt++;
    place(player,spawn.x,spawn.z,spawn.heading);
    release();
    Object.assign(s,{phase:'ride',result:null,resultTime:0,elapsed:0,messageTime:0,
      recoverTime:0,startSweep:first,startBest:s.best});
    crew.reset();
    s.jobs.reset();
    s.police.reset();
    if(first) {
      fx('click');
      toast(s.crewCount && s.crewOn ? 'Your crew is back · '+s.crewCount+' riding' : 'Free ride · Choose a job on the map');
    } else {
      fx('crew');
      if(s.recruited) toast(s.crewOn ? 'New ally · Your last ride is on your side' : 'Ride saved · Crew is off','crew');
      else toast('Back on the waterfront');
    }
  }
  function recover() {
    if(s.phase==='pause')s.phase='ride';
    if(s.recoverTime>0){toast('Back to road in '+Math.ceil(s.recoverTime)+'s');return}
    const {x,z,heading}=roadPosition(player), {travel,boost}=player;
    place(player,x,z,heading);
    Object.assign(player,{travel,boost});
    s.recoverTime=4;
    s.startSweep=false;
    fx('click');
    toast('Back on the road');
  }
  function dispatch(action,value) {
    const phase=s.phase;
    switch(action){
      case 'play': if(phase==='title') start(action); break;
      case 'retry': if(phase!=='title')start(action);break;
      case 'continue': if(phase==='result')start(action);break;
      case 'recover': if(phase==='ride'||phase==='pause')recover();break;
      case 'pause': if(phase==='ride'){release();s.phase='pause'}break;
      case 'resume': if(phase==='pause')s.phase='ride';break;
      case 'sound':
        s.sound=!s.sound;
        write('last-ferry:sound',s.sound);
        break;
      case 'select':s.jobs.select(value);break;
      case 'crew':crew.toggle();break;
      case 'clearCrew':crew.clear();break;
    }
  }
  function step(){
    if(s.phase==='result'){
      s.resultTime+=STEP;
      if(s.result!=='busted')s.jobs.ferry.depart=s.resultTime;
      if(s.result==='escaped')player.x=s.boardedAt+ferryOffset(s.resultTime);
      return;
    }
    if(s.phase!=='ride')return;
    s.elapsed+=STEP;
    s.messageTime=Math.max(0,s.messageTime-STEP);
    s.recoverTime=Math.max(0,s.recoverTime-STEP);
    drive(s,STEP);
    crew.update(STEP);
    s.jobs.update(STEP);
    s.actionPressed=false;
    if(s.phase==='ride') {
      s.police.update(STEP);
      collide(player,s.jobs.hasLoot);
      bank(s.jobs.score-s.jobs.lootValue);
    }
  }
  function snapshot() {
    const {jobs,police}=s;
    const entity=({x,y,z,heading,speed,role,divert,id})=>({x,y,z,heading,speed,role,divert,id});
    // Detach every object, including routes, so observers can't edit the game.
    return JSON.parse(JSON.stringify({
      phase:s.phase,result:s.result,attempt:s.attempt,elapsed:s.elapsed,...entity(player),
      grounded:player.grounded,vy:player.vy,drift:player.drift,boost:player.boost,
      timeLeft:jobs.timeLeft??jobs.sprint?.left??null,sprint:jobs.sprint,hasLoot:jobs.hasLoot,score:jobs.score,best:s.best,
      loot:jobs.lootValue,heat:jobs.heat,pressure:police.pressure,seen:police.seen,
      search:police.search,hiding:police.hiding,cops:police.cops.map(entity),traffic:police.traffic.map(entity),
      echoCount:s.crewCount,crewOn:s.crewOn,echoes:s.echoes.map(entity),frames:crew.frames,
      prompt:jobs.prompt,message:s.messageTime?s.message:'',sound:s.sound,
      objective:jobs.objective,ferry:jobs.ferry,activities:jobs.activities,route:jobs.route,
      map:{roads,ramps,stairs,coast,districts}
    }));
  }
  return {s,dispatch,step,snapshot};
}
