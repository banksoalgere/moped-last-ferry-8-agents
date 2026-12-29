// Motor, rolling noise, two-tone patrols and short arcade cues. The audio
// graph is first constructed inside a Start gesture and reused across rides.
export function createSound(){
  let ctx,master,motor,rasp,tires,brakes,siren,hiss,noise,paused=true;
  const set=(param,value,smoothing=.04)=>param.setTargetAtTime(value,ctx.currentTime,smoothing);
  function amp(dest,volume=0){
    const g=ctx.createGain();
    g.gain.value=volume;
    g.connect(dest);
    return g;
  }
  function oscillator(type,frequency,output){
    const osc=ctx.createOscillator();
    osc.type=type;
    osc.frequency.value=frequency;
    osc.connect(output);
    return osc;
  }
  function voice(type,hz,output=master){
    const gain=amp(output), osc=oscillator(type,hz,gain);
    osc.start();
    return {gain:gain.gain,hz:osc.frequency};
  }
  function wind(freq,q=1){
    const filter=ctx.createBiquadFilter(),output=amp(master);
    filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;
    filter.connect(output);
    const source=ctx.createBufferSource();
    source.buffer=noise;source.loop=true;
    source.connect(filter);source.start();
    return {gain:output.gain,hz:filter.frequency};
  }
  function setup(){
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)return;
    ctx=new Ctx();
    master=amp(ctx.destination,0);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1;
    const exhaust=ctx.createBiquadFilter();
    exhaust.type='lowpass';exhaust.frequency.value=520;
    exhaust.connect(master);
    motor=voice('sawtooth',55,exhaust);
    rasp=voice('triangle',110,exhaust);
    const wobble=oscillator('sine',10,amp(motor.hz,1.9));
    wobble.start();
    tires=wind(450);hiss=wind(1450,1.1);brakes=wind(1180,8);
    siren=voice('triangle',710);
  }
  function activate(s){
    if(s.phase==='title')return;
    paused=s.phase==='pause';
    try {
      if(!ctx && s.sound) setup();
      if(!ctx)return;
      if(ctx.state==='suspended' && !paused && s.sound)ctx.resume().catch(()=>{});
      set(master.gain,s.sound&&!paused?.56:0,.022);
    } catch {ctx=null}
  }
  function update(s) {
    if(!ctx || paused || !s.sound)return;
    const p=s.player,live=+(s.phase==='ride'), t=ctx.currentTime;
    const rev=Math.abs(p.speed)/29, throttle=+(s.input.gas || p.boosting);
    const rpm=39+rev*83+throttle*17+10*+p.boosting+(p.grounded?0:12)+Math.sin(t*23)*1.3;
    set(motor.hz,rpm,.085);
    set(rasp.hz,rpm*2.013,.09);
    set(motor.gain,live*(.072+.035*throttle));
    set(rasp.gain,live*(.048+rev*.045));
    set(tires.gain,live*p.grounded*(.018+rev*.139));
    set(tires.hz,220+rev*600);
    set(hiss.gain,live*rev*rev*.18);
    set(brakes.hz,970+rev*540+Math.sin(54*t)*100);
    set(brakes.gain,live*(p.drift?.82:p.brake&&p.speed>2?.38:0));
    let closest=200;
    for(const c of s.police.cops)closest=Math.min(closest,Math.hypot(c.x-p.x,c.z-p.z));
    const danger=Math.max(0,1-closest/105);
    set(siren.hz,675+Math.sin(t*5.2)*178+Math.sin(t*13)*24,.022);
    set(siren.gain,live*danger*.12);
  }
  function chirp(hz,end,length,volume,type='sine',delay=0){
    const start=ctx.currentTime+delay, g=amp(master);
    const src=oscillator(type,hz,g);
    src.frequency.setValueAtTime(hz,start);
    src.frequency.exponentialRampToValueAtTime(end,start+length);
    g.gain.setValueAtTime(0,start);
    g.gain.linearRampToValueAtTime(volume,start+.012);
    g.gain.exponentialRampToValueAtTime(.0001,start+length);
    src.start(start);src.stop(start+length+.02);
  }
  function fx(name){
    if(!ctx||paused)return;
    switch(name){
      case 'win':
      case 'ferry':
        chirp(146,143,1.55,.29,'triangle');
        chirp(221,218,1.62,.19,'triangle');
        if(name==='win')chirp(1380,2110,.52,.11,'sine',.17);
        break;
      case 'alarm': chirp(415,980,.48,.115,'triangle');break;
      case 'coin': chirp(1120,1900,.3,.14);break;
      case 'job': chirp(540,1530,.28,.2,'triangle');chirp(2100,1760,.43,.09,'sine',.085);break;
      case 'crew': chirp(224,970,.42,.13);chirp(1560,440,.33,.09,'sine',.1);break;
      case 'click': chirp(750,490,.09,.16);break;
      case 'fail': chirp(375,54,.68,.26,'triangle');break;
      case 'land': chirp(130,38,.22,.33);break;
      case 'hit': chirp(124,29,.26,.41,'triangle');chirp(442,44,.12,.19,'sawtooth');break;
      case 'boost': chirp(81,480,.46,.12,'triangle');break;
    }
  }
  return {activate,update,fx};
}
