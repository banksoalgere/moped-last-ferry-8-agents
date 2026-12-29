import { clear, height, hides, surface } from './world.js';
import { createSprint } from './sprint.js';

const dist2 = (a,b) => (a.x-b.x)**2 + (a.z-b.z)**2;
const sails = [68, 58, 76, 63, 72];
const caches = [
  [-43,-74,'Port'], [0,-97,'Quay'], [-48,12,'Old Town'], [0,35,'Promenade'],
  [-100,-65,'Arcade'], [-49,-144,'Station'], [-158,-117,'Crossroads'],
  [-215,-37,'Ridge'], [-211,2,'Overlook'], [-156,61,'Garden'],
  [-165,119,'Orchard'], [-83,107,'Citrus'], [-37,83,'Palms'], [68,144,'Bluff']
];

function makeActivities(attempt, ferry) {
  const activities = [];
  function add(id, name, x, z, kind, description, reward, risk, options) {
    const a = {id, name, x, z, y:height(x,z), kind, description, reward, risk,
      radius:7, done:false, ...options};
    activities.push(a);
    return a;
  }
  add('gelato','Gelato till',0,-38,'heist','Grab the till on the move.',500,1);
  add('pearls','Piazza pearls',-48,-38,'heist','Snatch the necklace at 50 km/h or more.',900,2,{speed:50});
  add('market','Market safe',-101,-126,'heist','Stop by the market and crack the safe in 2s.',1400,2,{lock:2});
  add('hotel','Grand Hotel',-134,15,'heist','Stop at reception for 3s to empty the vault.',2250,3,{lock:3});
  add('rubies','Villa rubies',-199,83,'heist','Hit 75 km/h to rip the chain off the case.',2500,3,{speed:75});
  add('bells','Bell gold',39,92,'heist','Steal as the bell rings every 8s. Hold to time it.',1750,2,{bell:true});

  // One high-value target changes each ride. The seafront till stays easy.
  const hot = activities[1 + (attempt+1)%5];
  hot.reward += 750;
  hot.risk = Math.min(3, hot.risk+1);
  hot.description = 'Jackpot! ' + hot.description;
  hot.jackpot = true;

  add('sheds','Flying fish',-24,-146,'stunt','Ride north up the fish market ramp and across both roofs.',550,0,
    {roof:true, y:surface(-24,-146), radius:5});
  add('terraces','Skyline sprint',-62,12,'stunt','Ride east off the high street. Cross the rooftops at 45 km/h.',800,0,
    {roof:true, y:surface(-62,12), speed:45, radius:5});
  add('steps','Stair drop',-74,-12,'stunt','Race down the stairs heading east at 55 km/h.',650,0,{steps:true,speed:55});
  add('bend','Hairpin slide',-187,-40,'stunt','Drift round the high bend above town.',500,0,{drift:true,radius:10});
  add('flash','Speed camera',-215,-73,'stunt','Boost past the camera at 90 km/h.',700,0,{speed:90});

  for (const [id,name,x,z] of [
    ['cape','Sunset Point',57,159], ['gate','The North Gate',-186,-164],
    ['water','Cascata Quay',-2,-150], ['grove','Lemon Grove',-140,129],
    ['view','Belvedere',-180,9]
  ]) add(id,name,x,z,'discovery','Ride through to collect a postcard. Find all five for +1000.',250,0,{radius:5});
  hides.forEach(({x,z,name},i) => add('hide'+i,name,x,z,'hideout',
    'Break sight, then slow to a crawl here to shake the police.',0,0,{radius:5}));
  activities.push(ferry);
  return activities;
}

export function createJobs(s) {
  const ferry = {id:'ferry',name:'Last ferry',kind:'ferry',x:53,y:0,z:-74,
    radius:3, depart:0, risk:0, reward:0, done:false};
  const jobs = {reset, update, select, forfeit, ferry};
  const express = createSprint(s,jobs);
  let activeLock, lockTime, actionBuffer, approached;
  let cache, sailing, horn, bells;

  function reset() {
    ferry.depart = 0;
    const activities = makeActivities(s.attempt, ferry);
    sailing = sails[(s.attempt-1)%sails.length];
    ferry.description = 'Ride onto the deck within '+sailing+'s of the first theft. +250 per job, +5 per second left and +500 for losing the police.';
    Object.assign(jobs, {
      activities, objective:activities[0], suggested:true, route:[],
      hasLoot:false, heat:0, score:0, lootCount:0, lootValue:0, bonus:0,
      timeLeft:null, prompt:'', postcards:0, stunts:0, event:null
    });
    activeLock = cache = null;
    express.reset();
    lockTime = actionBuffer = 0;
    approached = horn = bells = false;
  }

  function select(id) {
    jobs.suggested = false;
    jobs.objective = jobs.activities.find(a => a.id === id && !a.done) || null;
    jobs.route = [];
  }

  // Arrest and missed sailings cost only the unbanked haul. Keep free-roam points.
  function forfeit() {
    jobs.score -= jobs.lootValue;
    jobs.lootValue = 0;
    jobs.hasLoot = false;
  }

  function complete(a, reward) {
    a.done = true;
    jobs.score += reward;
    jobs.event = {id:a.id, x:a.x, y:a.y, z:a.z, kind:a.kind, time:s.elapsed};
    if (jobs.objective === a) select(jobs.hasLoot ? ferry.id : null);
  }

  function openCache(a) {
    // Change the detour with both the first crime and the current sailing.
    const options = caches.filter(([x,z]) => {
      const d = dist2({x,z},a);
      return d>35**2 && d<105**2;
    });
    const [x,z,name] = options[(s.attempt-1)%options.length];
    cache = {id:'cache',name:name+' stash',label:name+' stash',x,z,y:height(x,z),radius:6,kind:'bonus',
      reward:1000,risk:1,done:false, description:'Grab the extra stash for more heat. Closes 20s after the first theft.'};
    jobs.activities.push(cache);
  }

  function steal(a) {
    const reward = a.reward + (a.scouted ? 250 : 0);
    complete(a, reward);
    jobs.lootValue += reward;
    jobs.lootCount++;
    jobs.heat = Math.min(5,Math.max(jobs.heat+a.risk, jobs.lootCount));
    jobs.prompt = '';
    if (!jobs.hasLoot) {
      express.retire();
      jobs.hasLoot = true;
      jobs.timeLeft = sailing;
      openCache(a);
    }
    select(ferry.id);
    const extra = jobs.lootCount===1 ? ' · '+cache.name+' open 20s' : ' · Heat '+jobs.heat+'/5';
    s.toast('+'+reward+(a.scouted?' with crew':'')+extra);
    s.fx('job');
  }

  function scoreSide(a) {
    const discovery = a.kind==='discovery';
    if (discovery) jobs.postcards++;
    else jobs.stunts++;
    const set = discovery && jobs.postcards===5;
    const reward = a.reward + (set ? 1000 : 0);
    complete(a,reward);
    const title = set ? 'Postcard set!' : discovery ? a.name+' · '+jobs.postcards+'/5' : a.name;
    s.toast(title+'  +'+reward);
    s.fx('coin');
  }

  function handleHeist(a, inside, dt) {
    const speed = Math.abs(s.player.speed);
    let verb = a.lock ? 'Crack safe' : a.bell ? 'Take gold' : a.kind==='bonus' ? 'Take stash' : 'Grab '+a.name.toLowerCase();
    let ready = true;
    if (a.scouted) {
      verb = 'Crew grab';
    } else if (a.lock) {
      if (speed>3) {
        ready = false;
        jobs.prompt = 'Brake to crack safe · '+a.lock+'s';
      } else if (inside && (actionBuffer>0 || activeLock===a)) {
        activeLock = a;
        lockTime += dt;
        a.progress = lockTime/a.lock;
        jobs.prompt = 'Stay still · '+Math.max(0,a.lock-lockTime).toFixed(1)+'s';
        if (lockTime>=a.lock-1e-8) steal(a);
        return;
      }
    } else if (a.speed && speed*3.6<a.speed) {
      ready = false;
      jobs.prompt = 'E Snatch at '+a.speed+' km/h';
    } else if (a.bell) {
      const phase = (s.elapsed+s.attempt*2)%8;
      if (phase<5.5) {
        ready = false;
        jobs.prompt = 'E Hold for bell · '+(5.5-phase).toFixed(1)+'s';
      } else if (!bells) s.fx('coin');
      bells = ready;
      a.progress = phase/8;
    }
    if (ready) {
      jobs.prompt = 'E '+verb+' · +'+(a.reward+(a.scouted?250:0));
      if (inside && actionBuffer>0) steal(a);
    }
    if (activeLock) {
      activeLock.progress = lockTime = 0;
      activeLock = null;
    }
  }

  function tickSailing(dt) {
    jobs.timeLeft = Math.max(0,jobs.timeLeft-dt);
    const p = s.player;
    if (p.x>=51 && p.x<=66 && Math.abs(p.z+74)<=3 && p.y<2.8 && p.y>=-0.8) {
      jobs.bonus = Math.ceil(jobs.timeLeft)*5 + jobs.lootCount*250 + (jobs.heat===0 ? 500 : 0);
      jobs.score += jobs.bonus;
      s.finish('escaped');
      return true;
    }
    if (jobs.timeLeft<=0) {
      s.finish('missed');
      return true;
    }
    if (jobs.timeLeft<=12 && !horn) {
      horn = true;
      s.fx('ferry');
      s.toast('Last call · Ride onto the ferry!');
    }
    if (!cache.done) {
      const remaining = Math.ceil(20 - (sailing-jobs.timeLeft) - 1e-8);
      if (remaining<=0) {
        cache.done = true;
        jobs.activities.splice(jobs.activities.indexOf(cache),1);
        if (jobs.objective===cache) select(ferry.id);
      } else if (cache.remaining!==remaining) {
        cache.remaining = remaining;
        cache.name = cache.label+' · '+remaining+'s';
      }
    }
    return false;
  }

  function update(dt) {
    if (jobs.hasLoot && tickSailing(dt)) return;
    const p = s.player;
    jobs.prompt = '';
    // A buffered press lets touch riders tap as the prompt appears at speed.
    actionBuffer = s.input.action || s.actionPressed ? 0.6 : Math.max(0,actionBuffer-dt);
    if (jobs.suggested) {
      const d = dist2(p,jobs.objective);
      if (d<13**2) approached = true;
      if ((approached && d>14**2) || d>55**2 || s.elapsed>12) select(null);
    }
    if(!jobs.hasLoot && express.update(dt,actionBuffer))return;
    let nearest = null, d2 = 18**2;
    for (const a of jobs.activities) {
      if (a.done || a===ferry || a.kind==='sprint') continue;
      // A real past route can case a job. Only this rider can claim the score.
      if (a.kind==='heist' && !a.scouted && s.crewOn) {
        for (const ally of s.echoes) {
          if (dist2(a,ally)<a.radius**2 && Math.abs(ally.y-a.y)<3) {
            a.scouted = true;
            a.description = 'Crew ready! Grab on the move for +250 extra.';
            if (dist2(a,p)<30**2 || jobs.objective===a) {
              s.toast('Crew cased '+a.name+' · +250 on pickup','crew');
              s.fx('crew');
            }
            break;
          }
        }
      }
      const d = dist2(a,p);
      if (d<d2 && (a.roof || Math.abs(a.y-p.y)<7)) {
        nearest = a;
        d2 = d;
      }
    }
    const a = nearest;
    const inside = a && d2<=a.radius**2 && (a.roof
      ? p.y>=a.y-0.6
      : Math.abs(a.y-p.y)<(a.steps?6:3) && clear(a.x,a.z,p.x,p.z));
    if (activeLock && (activeLock!==a || !inside)) {
      activeLock.progress = lockTime = 0;
      activeLock = null;
    }
    if (dist2(ferry,p)<33**2) {
      jobs.prompt = jobs.hasLoot ? 'Ride up the ramp onto the ferry' : 'Steal something before boarding';
    } else if (a && (a.kind==='heist' || a.kind==='bonus')) {
      if (!inside && d2>(a.radius+Math.abs(p.speed)*.55)**2) jobs.prompt = 'Ride closer · '+a.name;
      else {
        handleHeist(a, inside, dt);
        if (inside) actionBuffer = 0;
      }
    } else if (a && a.kind==='stunt') {
      const slow = a.speed && Math.abs(p.speed)*3.6<a.speed;
      if (a.drift) jobs.prompt = 'Drift through the bend';
      else if (a.steps) jobs.prompt = 'East down the stairs · 55 km/h';
      else if (a.roof && !a.speed) jobs.prompt = 'Ride across both roofs';
      else jobs.prompt = 'Hit '+a.speed+' km/h'+(a.roof?' on the roofs':'');
      if (inside && !slow && (!a.drift || p.drift) &&
          (!a.steps || -Math.sin(p.heading)*Math.sign(p.speed)>0.65)) {
        jobs.prompt = '';
        scoreSide(a);
      }
    } else if (a && a.kind==='discovery' && inside) {
      scoreSide(a);
    } else if (a && a.kind==='hideout' && inside) {
      if (jobs.objective===a) select(jobs.hasLoot ? ferry.id : null);
      if (!jobs.heat) jobs.prompt = a.name+' · Hideout';
      else if (!s.police.hiding) jobs.prompt = 'Lose sight and slow down to hide';
    }
  }
  return jobs;
}
