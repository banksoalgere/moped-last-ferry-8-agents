import {createGame,STEP} from './game.js';
import {createView} from './scene.js';
import {createUI} from './ui.js';
import {createSound} from './sound.js';

const sound=createSound();
const game=createGame(sound.fx);
const {s}=game;
const view=createView(document.querySelector('#game'),s);
const ui=createUI(s,dispatch);
Object.defineProperty(window,'rideSnapshot',{value:game.snapshot});

let previous=0, spare=0, time=0;
function dispatch(action,value) {
  game.dispatch(action,value);
  sound.activate(s);
  if(['play','retry','continue','resume','pause'].includes(action)) {
    previous=performance.now();
    spare=0;
  }
}
function loseFocus(){
  ui.clear();
  if(s.phase==='ride') dispatch('pause');
}
window.addEventListener('blur',loseFocus);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)loseFocus();
});
window.addEventListener('resize',()=>view.resize());

function frame(now) {
  const wallDelta=previous?Math.max(0,(now-previous)*.001):0;
  previous=now;
  const dt=s.phase==='pause'?0:Math.min(.15,wallDelta);
  time+=dt;
  spare+=dt;
  while(spare>=STEP) {
    game.step();
    spare-=STEP;
  }
  ui.update(time,dt);
  sound.update(s);
  view.draw(time,dt,wallDelta);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
