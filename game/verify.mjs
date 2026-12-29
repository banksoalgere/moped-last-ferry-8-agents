// Run with node verify.mjs. No browser, filesystem state, or renderer needed.
import assert from 'node:assert/strict';
import { createGame, STEP } from './game.js';
import { drive, place, angle } from './drive.js';
import { createCrew } from './crew.js';
import { surface, stairs, inside } from './world.js';
import { ridingRoute } from './map.js';

const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};

function run(game,frames,controls){
  for(let i=0;i<frames;i++){
    controls?.(game.s,i);
    game.step();
    const p=game.s.player;
    assert.ok([p.x,p.y,p.z,p.speed,p.heading].every(Number.isFinite));
  }
}

{
  const game=createGame(),{s,dispatch,snapshot}=game;
  assert.equal(s.phase,'title');
  const copy=snapshot();
  copy.objective.x=-99;
  assert.equal(snapshot().objective.x,0);
  dispatch('play');
  run(game,60*60);
  assert.equal(s.jobs.timeLeft,null);
  assert.equal(s.police.cops.length,0);
  assert.equal(s.phase,'ride');
  s.input.gas=true;
  run(game,90);
  const old=s.player.z;
  assert.ok(old<-10);
  dispatch('pause');
  run(game,120);
  assert.equal(s.player.z,old);
  assert.equal(s.input.gas,false);
  dispatch('resume');
  s.input.brake=true;
  run(game,100);
  assert.ok(s.player.speed<0);
}

{
  const game=createGame(),{s,dispatch}=game;
  dispatch('play');
  const track=[];
  run(game,420,({input,player})=>{
    track.push([player.x,player.z]);
    input.gas=input.action=true;
  });
  assert.equal(s.result,'busted');
  assert.equal(s.jobs.score,0);
  assert.equal(s.crewCount,1);
  dispatch('retry');
  let diverted=0, ghostError=0;
  run(game,400,({input,player:p,echoes},i)=>{
    if(i<300)ghostError=Math.max(ghostError,Math.hypot(echoes[0].x-track[i][0],echoes[0].z-track[i][1]));
    if(echoes.some(e=>e.divert>0))diverted++;
    input.gas=input.action=true;
    input.right=p.z<-57 && p.heading>-1.46;
  });
  assert.ok(ghostError<.7);
  assert.ok(diverted>30);
  assert.ok(s.jobs.activities[0].scouted);
  assert.equal(s.jobs.lootValue,750);
  assert.equal(s.result,'escaped');
  assert.ok(s.newBest);
  const boarded=s.player.x;
  run(game,150);
  assert.ok(s.player.x>boarded+5);
  dispatch('continue');
  assert.equal(s.jobs.heat,0);
  assert.equal(s.crewCount,2);
  assert.equal(s.jobs.hasLoot,false);
  assert.equal(s.jobs.timeLeft,null);
  assert.ok(s.player.x>10 && s.player.x<45);
  const loaded=createGame();
  assert.equal(loaded.s.best,s.best);
  assert.equal(loaded.s.crewCount,2);
  loaded.dispatch('play');
  loaded.dispatch('crew');
  assert.equal(loaded.s.echoes.length,0);
  loaded.dispatch('clearCrew');
  assert.equal(createGame().s.crewCount,0);
}

storage.clear();
{
  // A second theft should escalate the pursuit and cost the entire haul on arrest.
  const game=createGame(),{s,dispatch}=game;
  dispatch('play');
  let peak=0,haul=0;
  run(game,720,({input,player:p,jobs})=>{
    input.gas=input.action=true;
    input.left=input.space=p.z<-28 && p.heading<1.46;
    peak=Math.max(peak,jobs.heat);
    haul=Math.max(haul,jobs.lootValue);
  });
  assert.ok(peak>=3 && haul>=1400);
  assert.equal(s.result,'busted');
  assert.equal(s.jobs.lootValue,0);
  assert.equal(s.jobs.hasLoot,false);
}
storage.clear();
{
  // Turn into the lanes after the first theft, stop at Lemon Court, and
  // deliberately let the ferry sail. An evasion bonus survives the missed boat.
  const game=createGame(),{s,dispatch}=game;
  dispatch('play');
  let target,prev,hidden=false;
  run(game,60*72,({jobs,player:p,input,police},i)=>{
    const a=jobs.activities.find(x=>x.id===(jobs.hasLoot?'hide0':'gelato'));
    if(i%6===0 || prev!==a){
      target=ridingRoute(p,a).find(([x,z])=>Math.hypot(p.x-x,p.z-z)>9)||[a.x,a.z];
      prev=a;
    }
    const d=Math.hypot(p.x-a.x,p.z-a.z);
    const h=angle(Math.atan2(p.x-target[0],p.z-target[1])-p.heading-p.steer*.09);
    const desired=d<4?0:d<10?5:Math.abs(h)>1.5?0:Math.abs(h)>.5?9:Math.abs(h)>.26?15:21;
    Object.assign(input,{gas:p.speed<desired-.5,brake:p.speed>desired+.6,left:d>2&&h>.04,right:d>2&&h<-.04,action:!jobs.hasLoot&&d<9});
    hidden ||= police.hiding;
  });
  assert.ok(hidden && !s.jobs.heat);
  assert.equal(s.result,'missed');
  assert.equal(s.jobs.score,100);
  assert.ok(s.jobs.ferry.depart>0);
  dispatch('continue');
  assert.equal(s.phase,'ride');
  assert.equal(s.jobs.timeLeft,null);
}
storage.clear();
{
  // Exercise all three courses from the actual spawn with ordinary steering.
  const game=createGame(),{s,dispatch}=game;
  dispatch('play');
  for(let run=0;run<3;run++){
    dispatch('select','sprint');
    const p=s.player;
    let target,started=false;
    for(let i=0;i<60*50;i++){
      const a=s.jobs.objective;
      assert.ok(a);
      if(!(i%6)||!target){
        const path=ridingRoute(p,a);
        target=path.find(([x,z])=>Math.hypot(p.x-x,p.z-z)>10)||[a.x,a.z];
      }
      const h=angle(Math.atan2(p.x-target[0],p.z-target[1])-p.heading-p.steer*.09);
      const desired=Math.abs(h)>1.5?0:Math.abs(h)>.5?9:Math.abs(h)>.26?15:21;
      Object.assign(s.input,{gas:p.speed<desired,brake:p.speed>desired+2,left:h>.04,right:h<-.04,action:!a.checkpoint});
      game.step();
      if(s.jobs.sprint)started=true;
      if(started&&!s.jobs.sprint)break;
    }
    assert.ok(started && s.jobs.activities.find(a=>a.id==='sprint').done);
    assert.ok(s.jobs.score>=1500 && !s.jobs.heat);
    dispatch('retry');
  }
}

{
  for(const [x,z,h] of [[-24,-97,0],[-103,12,-Math.PI/2],...stairs.map(a=>[a.x1-3,a.z,-Math.PI/2])]){
    const p={},s={player:p,input:{left:false,right:false,gas:true},jobs:{},fx(){}};
    place(p,x,z,h);
    p.speed=23;
    let flight=0;
    for(let i=0;i<200;i++){
      drive(s,STEP);
      assert.ok(inside(p.x,p.z));
      if(!p.grounded)flight++;
      assert.ok(p.y>=surface(p.x,p.z,p.y)-.25);
    }
    assert.ok(flight>10 && p.grounded);
  }
}

{
  // Simulate a very long continuous recording and test a storage-denied profile.
  const s={player:{}};
  place(s.player);
  globalThis.localStorage={getItem(){throw Error()},setItem(){throw Error()}};
  const crew=createCrew(s);
  crew.reset();
  for(let i=0;i<60*60*60*2;i++){
    s.player.x=Math.sin(i/300)*50;
    s.player.travel+=.1;
    crew.update(STEP);
  }
  assert.ok(crew.frames<=9000);
  assert.ok(crew.save());
  crew.reset();
  assert.equal(s.echoes.length,1);
  assert.ok(s.echoes.every(a=>Number.isFinite(a.x)));
}
console.log('Passed free ride, pursuit, escalation, evasion, rewind, diversion, boarding, missed ferry, persistence, three express courses and five jump routes.');
