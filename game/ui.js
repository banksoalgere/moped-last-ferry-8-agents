import {createChart, ridingRoute, symbols} from './map.js';
import {districts} from './world.js';

const keys = {
  KeyW:'gas', ArrowUp:'gas', KeyS:'brake', ArrowDown:'brake',
  KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right',
  Space:'space', KeyE:'action'
};
const titles = {
  pause:'Paused', map:'Jobs & map', crew:'Your crew', confirm:'Clear crew?',
  manual:'How to play', result:'Ride complete'
};
const num = n=>n.toLocaleString('en-US');
const clock = seconds => Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const length = path => path.reduce((d,[x,z],i)=>i ? d+Math.hypot(x-path[i-1][0],z-path[i-1][1]) : d,0);
const formatDistance = d=>Math.max(0,Math.round(d))+' m';

export function createUI(s, dispatch) {
  const el=Object.fromEntries(Array.from(document.querySelectorAll('[id]'),e=>[e.id,e]));
  const say=(id,v)=>{ if (el[id].textContent!==v) el[id].textContent=v; };
  const display=(id,v)=>{ if (el[id].hidden===!!v) el[id].hidden=!v; };
  const held=new Map(), controls=[...document.querySelectorAll('[data-input]')];
  let page='', phase, selection, choicePath, returnToPause=false;
  let nextRoute=0, nextDraw=0, lastTarget, lastAttempt;
  const draw=createChart(s,el.mini,el.large,choose);
  const isTouch=()=>document.body.classList.contains('touch');
  document.body.classList.toggle('touch',matchMedia('(pointer:coarse)').matches);
  const bearing=el.objective.querySelector('svg');
  const pips=[...el.heat.querySelectorAll('i')];

  function input() {
    for (const button of controls) {
      const field=button.dataset.input;
      const active=[...held.values()].includes(field);
      if(field==='action' && active && !s.input.action)s.actionPressed=true;
      s.input[field]=active;
      button.classList.toggle('pressed',active);
    }
  }
  function clear() { held.clear(); input(); }
  function release(key) { if (held.delete(key)) input(); }
  for (const button of controls) {
    button.addEventListener('pointerdown',e=>{
      if (s.phase!=='ride' || e.button!==0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      held.set(e.pointerId,button.dataset.input);
      input();
    });
    button.addEventListener('pointermove',e=>{
      if (!held.has(e.pointerId) || e.pointerType==='mouse') return;
      const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-input]');
      if (over && held.get(e.pointerId)!==over.dataset.input) {
        held.set(e.pointerId,over.dataset.input);
        input();
      }
    });
    button.addEventListener('lostpointercapture',e=>release(e.pointerId));
  }
  window.addEventListener('pointerdown',e=>{
    if (e.pointerType==='touch') document.body.classList.add('touch');
  },true);
  for (const event of ['pointerup','pointercancel']) window.addEventListener(event,e=>release(e.pointerId));
  window.addEventListener('keyup',e=>release(e.code));
  window.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('blur',clear);

  function sound() {
    const message=s.sound?'Sound on':'Sound off';
    for (const button of document.querySelectorAll('[data-command="sound"]')) {
      button.setAttribute('aria-pressed',String(s.sound));
      button.setAttribute('title',message+' (V)');
      button.querySelector('use')?.setAttribute('href',s.sound?'#audio':'#mute');
      const span=button.querySelector('span');
      if (span) span.textContent=message;
    }
  }
  function roster() {
    say('roster',s.crewCount+' saved ride'+(s.crewCount===1?'':'s'));
    say('toggle',s.crewOn?'Ride solo':'Enable crew');
    el.erase.disabled=!s.crewCount;
  }
  function result() {
    const j=s.jobs, escaped=s.result==='escaped';
    say('outcome',({escaped:'Made the ferry!',busted:'Busted!',missed:'Missed the ferry!'})[s.result]);
    say('summary',escaped?'You got away with '+num(j.lootValue)+' points in loot.':'You lost the haul. Stunts and postcards still count.');
    const stats=[
      ['Heists',j.lootCount],['Stunts',j.stunts],['Postcards',j.postcards+' / 5'],
      ['Time',clock(Math.floor(s.elapsed))],['Escape bonus',num(j.bonus)],
      ['Score',num(j.score)],[s.newBest?'New best':'Best',num(s.best)]
    ];
    el.results.replaceChildren();
    for (const [label,value] of stats) {
      const dt=document.createElement('dt'), dd=document.createElement('dd');
      dt.textContent=label; dd.textContent=value;
      el.results.append(dt,dd);
    }
    say('recruit',s.recruited?'This ride joins your crew. '+(s.crewOn?'Your allies can case the next job.':'Enable your crew to ride together.'):'Rewind to the start or keep riding nearby.');
  }
  function close() {
    page='';
    if (el.menu.open) el.menu.close();
    if (s.phase==='ride') document.activeElement?.blur();
  }
  function show(next) {
    clear();
    if (s.phase==='ride') {
      returnToPause=false;
      dispatch('pause');
    } else if (page==='pause') returnToPause=true;
    page=next;
    for (const id of Object.keys(titles)) display(id,id===page);
    display('back',page!=='result');
    say('heading',titles[page]);
    el.menu.dataset.page=page;
    if (page==='pause') say('progress','Ride '+s.attempt+'  ·  '+num(s.jobs.score)+' points  ·  Best '+num(s.best));
    if (page==='crew') roster();
    if (page==='result') result();
    if (!el.menu.open) el.menu.showModal();
    el.menu.scrollTop=0;
    if (page==='map') list();
    else (el[page].querySelector('.primary') || el.back).focus({preventScroll:true});
  }
  function back() {
    if (page==='confirm') return show('crew');
    if (page==='result') return;
    if (returnToPause && page!=='pause' && s.phase==='pause') return show('pause');
    if (s.phase==='pause') dispatch('resume');
    close();
  }
  el.menu.addEventListener('cancel',e=>{ e.preventDefault(); back(); });
  function act(action) {
    switch (action) {
      case 'sound': dispatch('sound'); sound(); return;
      case 'toggleCrew': dispatch('crew'); roster(); return;
      case 'clearCrew': dispatch('clearCrew'); show('crew'); return;
      case 'back': back(); return;
      case 'help': show('manual'); return;
      case 'map': case 'crew': case 'pause': case 'confirm': show(action); return;
      case 'select': case 'remove':
        dispatch('select',action==='select'?selection.id:null);
        nextRoute=nextDraw=0;
        action='resume';
    }
    clear();
    dispatch(action);
    if (s.phase==='ride') close();
    sync();
  }
  document.addEventListener('click',e=>{
    const command=e.target.closest('[data-command]')?.dataset.command;
    if (command) act(command);
  });

  function list() {
    el.activities.replaceChildren();
    for (const a of s.jobs.activities) {
      const [kind,color,path]=symbols[a.kind];
      const row=document.createElement('button');
      row.dataset.id=a.id;
      row.style.setProperty('--pin',color);
      row.innerHTML='<svg viewBox="-12 -12 24 24"><path d="'+path+'"/></svg><span></span><small></small>';
      row.querySelector('span').textContent=a.name;
      row.querySelector('small').textContent=a.done?'Done':kind;
      row.addEventListener('click',()=>choose(a.id));
      el.activities.append(row);
    }
    choose(s.jobs.objective?.id || s.jobs.activities.find(a=>!a.done).id);
  }
  function choose(id) {
    const a=selection=s.jobs.activities.find(x=>x.id===id);
    choicePath=a.done?[]:ridingRoute(s.player,a);
    for (const row of el.activities.children) {
      const active=row.dataset.id===a.id;
      row.setAttribute('aria-pressed',String(active));
      row.tabIndex=active?0:-1;
      if (active) {
        row.focus({preventScroll:true});
        row.scrollIntoView({block:'nearest'});
      }
    }
    const label=[symbols[a.kind][0]];
    if (a.done) label.push('Complete');
    else {
      label.push(formatDistance(length(choicePath)));
      if (a.reward) label.push('+'+num(a.reward+(a.scouted?250:0)));
      if (a.risk) label.push(['','Low','Medium','High'][a.risk]+' risk');
    }
    say('type',label.join(' · '));
    say('name',a.name); say('description',a.description);
    display('remove',s.jobs.objective);
    el.plot.disabled=!!a.done;
    say('plot',a.done?'Complete':s.jobs.objective===a?'Follow route':'Set route');
    draw(true,a,choicePath);
  }
  new ResizeObserver(()=>{if (page==='map') draw(true,selection,choicePath);}).observe(el.large);

  window.addEventListener('keydown',e=>{
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const k=e.code;
    if (s.phase==='ride' && keys[k]) {
      e.preventDefault();
      if (!e.repeat) { held.set(k,keys[k]); input(); }
      return;
    }
    if (page==='map' && k.startsWith('Arrow')) {
      e.preventDefault();
      const items=s.jobs.activities, step=(k==='ArrowDown'||k==='ArrowRight')?1:-1;
      choose(items[(items.indexOf(selection)+items.length+step)%items.length].id);
      return;
    }
    if (e.repeat) return;
    let cmd;
    if (k==='KeyV') cmd='sound';
    else if (k==='Escape' || k==='KeyP') cmd=page?'back':s.phase==='ride'?'pause':null;
    else if (k==='KeyH' && s.phase!=='result') cmd=page==='manual'?'back':'help';
    else if (s.phase==='title' && !page && (k==='Enter'||k==='Space') && e.target.tagName!=='BUTTON') cmd='play';
    else if (s.phase==='result' && k==='KeyR') cmd='retry';
    else if (page==='map' && k==='Enter' && el.activities.contains(e.target) && !selection.done) cmd='select';
    else if (s.phase==='ride' || s.phase==='pause') {
      if (k==='KeyM') cmd=page==='map'?'back':'map';
      if (k==='KeyC') cmd=page==='crew'?'back':'crew';
      if (!page || page==='pause') {
        if (k==='KeyR') cmd='retry';
        if (k==='KeyF') cmd='recover';
      }
    }
    if (cmd) { e.preventDefault(); act(cmd); }
  });

  function sync() {
    if (s.phase===phase) return;
    phase=s.phase;
    display('title',phase==='title'); display('hud',phase==='ride');
    if (phase==='pause' && !page) show('pause');
    if (phase==='ride') { close(); nextDraw=nextRoute=0; }
    if (phase==='result') { clear(); close(); }
  }
  function map(time) {
    const p=s.player, j=s.jobs, a=j.objective;
    if (time>=nextRoute || a!==lastTarget || s.attempt!==lastAttempt) {
      lastAttempt=s.attempt; lastTarget=a; nextRoute=time+.12;
      j.route=ridingRoute(p,a);
      if (a) {
        const ahead=j.route.find(([x,z])=>Math.hypot(x-p.x,z-p.z)>7) || [a.x,a.z];
        bearing.style.transform='rotate('+(Math.atan2(ahead[0]-p.x,p.z-ahead[1])+p.heading)+'rad)';
        say('district',(j.suggested?'Optional':symbols[a.kind][0])+' · '+formatDistance(length(j.route)));
        say('task',a.name);
      } else {
        const d=o=>(o.x-p.x)**2+(o.z-p.z)**2;
        say('district',districts.reduce((x,y)=>d(x)<d(y)?x:y).name+' · Free ride');
        say('task','Jobs & map');
        bearing.style.transform='';
      }
      bearing.querySelector('use').setAttribute('href',a?'#bearing':'#atlas');
    }
    if (time>=nextDraw) { draw(false); nextDraw=time+.05; }
  }
  function chase() {
    const j=s.jobs, cops=s.police;
    const remaining=j.timeLeft??j.sprint?.left;
    display('pursuit',remaining!=null || j.heat);
    display('timer',remaining!=null);
    if (remaining!=null) {
      el.timer.querySelector('use').setAttribute('href',j.sprint?'#thunder':'#boat');
      say('clock',clock(Math.ceil(remaining)));
      el.timer.classList.toggle('urgent',remaining<=(j.sprint?6:12));
    }
    display('heat',j.heat);
    display('warning',j.heat && cops.warning);
    if (j.heat) {
      say('warning',cops.warning);
      const danger=cops.pressure>.05, escaping=!cops.seen && !danger;
      say('status',danger?'Arrest '+Math.round(cops.pressure*100)+'%':cops.hiding?'Hiding':escaping?'Searching':'Pursuit');
      pips.forEach((v,i)=>v.classList.toggle('lit',i<j.heat));
      el.heat.classList.toggle('evading',escaping);
      el.pressure.style.transform='scaleX('+(escaping?cops.search:cops.pressure)+')';
    }
    el.vignette.style.opacity=Math.max(s.player.impact,j.heat?cops.pressure:0);
  }
  function update(time) {
    sync();
    if (phase==='result' && !page && s.resultTime>=(s.result==='escaped'?1.7:.35)) show('result');
    if (phase!=='ride') return;
    map(time); chase();
    const p=s.player, j=s.jobs;
    say('speed',String(Math.round(Math.abs(p.speed)*3.6)));
    say('boost',p.drift?'Drifting':p.boosting?'Boosting':'Space · Boost');
    el.charge.style.transform='scaleX('+p.boost+')';
    say('score',num(j.score));
    say('count',s.crewOn?'Crew '+s.crewCount:'Solo');
    el.team.classList.toggle('divert',s.echoes.some(a=>a.divert>0));
    display('toast',s.messageTime>0 && s.message);
    if (s.messageTime>0) say('toast',s.message);
    const action=j.prompt.startsWith('E ');
    display('action',action);
    if (action) say('prompt',j.prompt.slice(2));
    let hint=j.prompt;
    if (!hint && !j.hasLoot && s.elapsed<7 && !isTouch()) {
      hint=s.elapsed<3?'WASD or arrows to ride':'E to steal  ·  M for jobs  ·  H for help';
    }
    display('hint',!action && hint);
    if (!action) say('hint',hint);
  }
  sound(); sync();
  return {update,clear};
}
