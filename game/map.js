import { roads, buildings, props, ramps, stairs, coast, districts, clear } from './world.js';

const ink = '#082f39', paper = '#fff7e9', red = '#f54920';
export const symbols = {
  heist:     ['Heist', red, 'M-8 -2 L-4 -6 H4 L8 -2 L0 7Z M-8 -2H8 M-3 -2 L0 6 L3 -2 L0 -6 L-3 -2'],
  ferry:     ['Ferry', '#166493', 'M-5 4L-7 -1L0 -3L7 -1L5 4 M-5 -2V-6H5V-2 M0 -6V-8 M-7 6Q-5 4 -3 6 Q0 8 3 6 Q5 4 7 6'],
  hideout:   ['Hideout', ink, 'M-8 0 Q0 -11 8 0 Q0 11 -8 0Z M-2 0A2 2 0 1 1 2 0 A2 2 0 1 1 -2 0'],
  discovery: ['Discovery', '#078370', 'M0 -8L2 -3L8 -2L4 2L5 7L0 4L-5 7L-4 2L-8 -2L-2 -3Z'],
  stunt:     ['Stunt', '#7652ad', 'M3 -8 L-6 1 H-1 L-3 8 L6 -1 H1Z'],
  sprint:    ['Express', '#116042', 'M-7 8V-7H6L4 -3L6 2H-7M-2 -7V2M-7 -3H4'],
  bonus:     ['Bonus', '#cc7712', 'M0 -6 V6 M-6 0H6'],
};

// Rider routes include the narrow lanes cars avoid. Split long streets to let
// riders join mid-block and connect the two endpoints by short, clear lines.
const nodes = [], junctions = new Map();
const distance = ([x,z], [X,Z]) => Math.hypot(X-x, Z-z);
function node(point) {
  const key = point.join(',');
  if (!junctions.has(key)) {
    junctions.set(key, nodes.length);
    nodes.push({ point, links: [] });
  }
  return junctions.get(key);
}
for (const {points} of roads) {
  let prev = node(points[0]);
  for (let i=1; i<points.length; i++) {
    const [x,z] = points[i-1], [X,Z] = points[i];
    const d = Math.hypot(X-x,Z-z), n = Math.ceil(d/13);
    for (let k=1; k<=n; k++) {
      const next = node(k===n ? points[i] : [x+(X-x)*k/n, z+(Z-z)*k/n]);
      nodes[prev].links.push([next,d/n]);
      nodes[next].links.push([prev,d/n]);
      prev = next;
    }
  }
}

function clearLink([x,z],[X,Z]) {
  if (!clear(x,z,X,Z,.6)) return false;
  const u=X-x, v=Z-z, length2=u*u+v*v || 1;
  for (const p of props) {
    const t=Math.max(0,Math.min(1,((p.x-x)*u+(p.z-z)*v)/length2));
    if ((x+t*u-p.x)**2+(z+t*v-p.z)**2 < (p.r+.6)**2) return false;
  }
  return true;
}

function nearby(point) {
  const links = [];
  let nearest = [0, Infinity];
  for (let i=0; i<nodes.length; i++) {
    const p = nodes[i].point, d = distance(p,point);
    if (d<nearest[1]) nearest = [i,d];
    if (d<23 && clearLink(point,p)) links.push([i,d]);
  }
  return links.length ? links : [nearest];
}
let cached;
function directions(goal) {
  if (cached && distance(goal,cached.goal)<.01) return cached;
  const cost = nodes.map(()=>Infinity), next = [], used = [];
  for (const [i,d] of nearby(goal)) cost[i]=d;
  for (;;) {
    let i=-1;
    for (let j=0; j<nodes.length; j++)
      if (!used[j] && cost[j]<Infinity && (i<0 || cost[j]<cost[i])) i=j;
    if (i<0) break;
    used[i]=true;
    for (const [j,d] of nodes[i].links) {
      if (cost[i]+d<cost[j]) {
        cost[j] = cost[i]+d;
        next[j] = i;
      }
    }
  }
  return cached = {goal,cost,next};
}

export function ridingRoute(player, target) {
  if (!target) return [];
  const start=[player.x,player.z], end=[target.x,target.z];
  const [x,z] = start;
  let goal=end;
  // Approach one-way stunts from the foot of the ramp or head of the stairs.
  if (target.id==='sheds') {
    if (Math.abs(x+24)<7 && z<=-103 && z>=-158) return [start,end];
    goal=[-24,-103];
  } else if (target.id==='terraces') {
    if (Math.abs(z-12)<7 && x>=-97 && x<-49) return [start,end];
    goal=[-97,12];
  } else if (target.steps) {
    if (Math.abs(z+12)<7 && x>=-96 && x<-50) return [start,end];
    goal=[-96,-12];
  } else if (target.kind==='ferry') {
    if (x>=40 && Math.abs(z+74)<3) return [start,end];
    goal=[40,-74];
  }
  const path = [start];
  if (distance(start,goal)>25 || !clearLink(start,goal)) {
    const {cost,next} = directions(goal);
    let entry, best=Infinity;
    for (const [i,d] of nearby(start)) {
      if (d+cost[i]<best) { best=d+cost[i]; entry=i; }
    }
    for (let i=entry; i!=null; i=next[i]) path.push(nodes[i].point);
  }
  path.push(goal);
  if (goal!==end) path.push(end);
  return path.filter((p,i)=> i===0 || distance(p,path[i-1])>.05);
}

function line(c, points, width, color) {
  c.beginPath();
  for (const [x,y] of points) c.lineTo(x,y);
  c.lineWidth=width; c.strokeStyle=color; c.stroke();
}

function terrain() {
  const image=document.createElement('canvas'), c=image.getContext('2d');
  image.width=image.height=1500;
  c.scale(3,3); c.translate(300,260);
  c.lineCap=c.lineJoin='round';
  c.fillStyle='#82c9c7'; c.fillRect(-300,-260,500,500);
  for (let z=-240;z<220;z+=26) {
    for (let x=2+Math.cos(z)*16;x<190;x+=38) {
      line(c,[[x,z],[x+3,z-1],[x+6,z],[x+9,z-1],[x+12,z]],.85,'#b3dfd9');
    }
  }
  for (const [width,color] of [[34,'#93d3cb'],[15,'#afe0d1'],[6,'#ffeabd']]) line(c,coast,width,color);
  c.closePath();
  const slope=c.createLinearGradient(-230,0,55,0);
  slope.addColorStop(0,'#a9c49e'); slope.addColorStop(.6,'#e1d9af'); slope.addColorStop(1,'#eed7af');
  c.fillStyle=slope; c.fill();
  for (const {x,z,w,d,a,kind} of [...buildings,...ramps]) {
    c.save(); c.translate(x,z); c.rotate(-a);
    c.fillStyle=kind==='roof'||!kind?'#ac96c3':'#d59d78';
    c.fillRect(-w/2,-d/2,w,d); c.restore();
  }
  for (const {points,w} of roads) line(c,points,w+1,'#beae91');
  for (const {points,w,kind} of roads) line(c,points,w,kind==='lane'?'#ffebc5':'#fffaf0');
  for (const {x1,x2,z,w} of stairs) {
    c.setLineDash([1.3,1.3]); line(c,[[x1,z],[x2,z]],w,'#7652ad'); c.setLineDash([]);
  }
  return image;
}
function disc(c,x,y,r,color,border=paper,width=1.6) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=color; c.fill();
  c.strokeStyle=border; c.lineWidth=width; c.stroke();
}
const icons={};
function pin(c,a,x,y,r,selected) {
  const [,color,shape]=symbols[a.kind];
  c.save();
  if (selected) disc(c,x,y,r+4,ink,paper,2);
  if (a.done) c.globalAlpha=.72;
  disc(c,x,y,r,a.done?'#49736e':color);
  c.translate(x,y); c.scale(r/12,r/12);
  const key=a.done?'check':a.kind;
  icons[key] ??= new Path2D(a.done?'M-6 0L-2 4L6 -5':shape);
  c.strokeStyle='white'; c.lineWidth=1.85; c.stroke(icons[key]);
  c.restore();
}

// Both maps use the same chart. Keep symbols upright as the minimap turns.
export function createChart(s, mini, large, onPick) {
  const sheet=terrain();
  let hit=[];
  large.addEventListener('click',e=>{
    const rect=large.getBoundingClientRect();
    let nearest, limit=24;
    for (const {x,y,id} of hit) {
      const d=Math.hypot(x-e.clientX+rect.left,y-e.clientY+rect.top);
      if (d<limit) { nearest=id; limit=d; }
    }
    if (nearest!=null) onPick(nearest);
  });
  return function draw(big, selected=s.jobs.objective, path=s.jobs.route) {
    const el=big?large:mini, c=el.getContext('2d'), p=s.player;
    const w=el.clientWidth, h=el.clientHeight;
    if (!w || !h) return;
    const ratio=Math.min(2,window.devicePixelRatio || 1);
    if (el.width!==Math.round(w*ratio) || el.height!==Math.round(h*ratio)) {
      el.width=Math.round(w*ratio); el.height=Math.round(h*ratio);
    }
    const scale=big ? Math.min((w-26)/318,(h-26)/380) : w/180;
    const angle=big?0:p.heading, cx=big?-75:p.x, cz=big?-10:p.z;
    const cos=Math.cos(angle), sin=Math.sin(angle);
    const point=({x,z})=>[w/2+((x-cx)*cos-(z-cz)*sin)*scale,h/2+((x-cx)*sin+(z-cz)*cos)*scale];
    c.setTransform(ratio,0,0,ratio,0,0);
    c.fillStyle='#82c9c7'; c.fillRect(0,0,w,h);
    c.lineCap=c.lineJoin='round';
    c.save(); c.translate(w/2,h/2); c.rotate(angle); c.scale(scale,scale); c.translate(-cx,-cz);
    c.drawImage(sheet,-300,-260,500,500);
    if (path?.length>1) {
      line(c,path,6/scale,paper);
      line(c,path,3.8/scale,red);
    }
    c.restore();
    const r=big?Math.min(15,Math.max(9,scale*9)):Math.max(6,w*.045);
    if (big) {
      hit=[];
      c.textAlign='center'; c.textBaseline='middle';
      c.font='700 '+Math.max(10,Math.min(15,scale*9))+'px DM, sans-serif';
      const taken=[...s.jobs.activities,p].map(a=>point(a));
      for (const district of districts) {
        const [x,y]=point(district);
        const half=c.measureText(district.name).width/2;
        const dy=[0,-16,16,-28,28].find(v=>y+v>10 && y+v<h-10 &&
          taken.every(([u,t])=> Math.abs(x-u)>half+r+4 || Math.abs(y+v-t)>r+10));
        if (dy==null) continue;
        c.strokeStyle=paper; c.lineWidth=3;
        c.strokeText(district.name,x,y+dy); c.fillStyle=ink; c.fillText(district.name,x,y+dy);
      }
    }
    const drawPin=(a,active)=>{
      let [x,y]=point(a);
      if (!big) {
        const d=Math.hypot(x-w/2,y-h/2), limit=w/2-r-5;
        if (d>limit) {
          if (!active && a.kind!=='ferry') return;
          x=w/2+(x-w/2)*limit/d; y=h/2+(y-h/2)*limit/d;
        }
      } else hit.push({x,y,id:a.id});
      pin(c,a,x,y,active?r+1:r,active);
    };
    for (const a of s.jobs.activities) if (a.id!==selected?.id && (big || !a.done)) drawPin(a,false);
    if (selected) drawPin(selected,true);
    if (s.jobs.heat) for (const cop of s.police.cops) {
      const [x,y]=point(cop);
      disc(c,x,y,cop.role==='block'?5:4,cop.divert>0?'#69717e':'#143cbb','white');
      if (cop.role==='block') line(c,[[x-2,y],[x+2,y]],2,'white');
    }
    for (const ally of s.echoes) {
      const [x,y]=point(ally);
      disc(c,x,y,ally.divert>0?6:4,'#'+ally.color.toString(16).padStart(6,'0'),ink);
    }
    c.save(); c.translate(...point(p)); c.rotate(angle-p.heading);
    c.beginPath(); c.moveTo(0,-11); c.lineTo(8,8); c.lineTo(0,5); c.lineTo(-8,8); c.closePath();
    c.fillStyle=ink; c.fill(); c.lineWidth=2; c.strokeStyle='white'; c.stroke();
    c.restore();
  };
}
