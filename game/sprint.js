import {height} from './world.js';

// Each express delivery follows a different piece of the town. Only the
// stamped checkpoints matter, so the courier can invent a line between them.
const courses=[
  {name:'Cape express',limit:34,stops:[[27,72],[68,115],[57,159],[0,162],[-37,154],[-37,83],[-42,35],[0,35]]},
  {name:'Market express',limit:29,stops:[[-42,35],[-102,48],[-102,-12],[-48,-7],[0,-7],[0,35]]},
  {name:'Hill express',limit:37,stops:[[-42,35],[-37,83],[-87,82],[-102,48],[-134,15],[-180,9],[-211,2],[-215,-37]]}
];
const near=(p,a,r)=>Math.abs(p.y-a.y)<4 && (p.x-a.x)**2+(p.z-a.z)**2<=r*r;

export function createSprint(s,jobs){
  let course, start, gate, index, ready;
  function reset(){
    course=courses[(s.attempt-1)%courses.length];
    start={kind:'sprint',id:'sprint',x:0,z:35,y:0,radius:7,reward:1500,risk:0,done:false,
      name:course.name,description:'Deliver the mail through '+course.stops.length+' gates in '+course.limit+'s. Crew through a gate first? Gain 2s.'};
    jobs.activities.push(start);
    jobs.sprint=null;
    ready=true;
  }
  function next(){
    const [x,z]=course.stops[index];
    const [X,Z]=index?course.stops[index-1]:[start.x,start.z];
    const a=gate||start;
    gate={...start,x,z,y:height(x,z),axis:Math.atan2(x-X,z-Z),checkpoint:true,
      name:'Gate '+(index+1)+' / '+course.stops.length};
    jobs.activities[jobs.activities.indexOf(a)]=gate;
    jobs.select(gate.id);
  }
  function end(won){
    const bonus=won?start.reward+Math.ceil(jobs.sprint.left)*20:0;
    if(jobs.objective===gate)jobs.select(null);
    if(won){
      jobs.score+=bonus;
      start.done=true;
      jobs.event={id:start.id,x:gate.x,y:gate.y,z:gate.z,time:s.elapsed,kind:start.kind};
    }
    jobs.activities[jobs.activities.indexOf(gate)]=start;
    jobs.sprint=null;
    gate=null;
    ready=false;
    s.fx(won?'job':'fail');
    s.toast(won?'Mail delivered!  +'+bonus:'Time’s up · Retry at the promenade');
  }
  function update(dt,action){
    if(start.done)return false;
    const p=s.player;
    if(!jobs.sprint){
      if(!s.input.action)ready=true;
      if(!near(p,start,16))return false;
      jobs.prompt='E Start '+course.name+' · '+course.limit+'s';
      if(ready && near(p,start,7) && action){
        jobs.sprint={name:course.name,left:course.limit,total:course.stops.length};
        gate=null;index=0;
        next();
        s.toast('Follow the flags · Every gate adds boost');
        s.fx('boost');
        jobs.prompt='';
      }
      return true;
    }
    const race=jobs.sprint;
    race.left=Math.max(0,race.left-dt);
    if(!race.left){ end(false);return true }
    if(!gate.scouted && s.echoes.some(e=>near(e,gate,7))){
      race.left+=2;
      gate.scouted=true;
      s.toast('Crew through first · +2s','crew');
      s.fx('crew');
    }
    if(near(p,gate,7)){
      p.boost=Math.min(1,p.boost+.36);
      if(++index===race.total)end(true);
      else {
        s.fx('coin');
        next();
      }
      return true;
    }
    return false;
  }
  function retire(){
    // Taking a heist trades the delivery for a ferry run.
    const a=gate||start;
    jobs.activities.splice(jobs.activities.indexOf(a),1);
    gate=null;
    jobs.sprint=null;
  }
  return {reset,update,retire};
}
