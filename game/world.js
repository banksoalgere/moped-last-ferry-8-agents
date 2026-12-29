// Town plan in metres. [x,z] points, north is -Z. Shared vertices join streets.
export const roads = [], buildings = [], props = [], ramps = [], stairs = [];
const places = rows => rows.map(([x,z,name]) => ({x,z,name}));
export const districts = places([
  [-16,-94,'Porto'], [-46,-18,'Centro'], [-105,-143,'Mercato'],
  [-180,-48,'Belvedere'], [-161,101,'Le Ville'], [22,119,'San Luca']
]);
export const hides = places([
  [-24,-7,'Lemon Court'], [-72,-109,'Fishmongers’ Lane'],
  [-186,-134,'The Cloister'], [-140,103,'Pine Court'], [19,123,'Vicolo Blu']
]);

// Eastern edge, including the passenger pier. The straight inland edges are
// enclosed by a ridge and retaining walls.
export const coast = [
  [-234,-200],[-18,-200],[0,-185],[10,-153],[10,-81],[45,-81],[45,-67],
  [10,-67],[10,35],[15,45],[31,60],[55,69],[72,83],[84,112],[84,180],[-234,180]
];
export function shore(z) {
  if (z >= -81 && z <= -67) return 45;
  for (let i=2;i<coast.length-1;i++) {
    const [x0,z0]=coast[i-1], [x1,z1]=coast[i];
    if (z<=z1) return x0+(x1-x0)*(z-z0)/(z1-z0);
  }
  return 84;
}
export function inside(x,z) {
  return z>=-200 && z<=180 && x>=-234 && x<=shore(z);
}
const smooth = t => t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t);
export function height(x,z) {
  // Three hill terraces. The southern headland climbs independently, leaving
  // a narrow sloping quay at the bottom of the village.
  const west = 9*smooth((-x-50)/46) + 10*smooth((-x-111)/57) + 8*smooth((-x-174)/50);
  const south = (10*smooth((z-54)/64)+9*smooth((z-120)/60))*smooth((x+154)/134);
  return west + south;
}

function street(w,...points) { roads.push({points,w,kind:w<5?'lane':'road'}); }
// Lungomare, Cascata quay and the campanile circuit.
street(9,[-46,-174],[-21,-174],[-9,-167],[-2,-150],[0,-126],[0,-97],[0,-74],
  [0,-38],[0,-7],[0,12],[0,35],[3,45],[14,58],[27,72],[39,92],
  [61,99],[68,115],[68,144],[57,159],[34,163],[0,162],[-37,154]);
street(8,[0,-74],[22,-74],[40,-74]);
street(7,[39,92],[18,92],[-8,89],[-37,83]);
street(6.5,[0,162],[-3,143],[-3,123],[-8,89]);
street(4,[-3,123],[19,123],[39,131],[68,144]);
// Old town and port.
street(7.5,[-46,-174],[-49,-144],[-49,-97],[-43,-74],[-48,-38],
  [-48,-7],[-48,12],[-42,35],[-37,55],[-37,83],[-44,109],[-37,154]);
street(7,[0,-97],[-24,-97],[-49,-97],[-71,-94],[-97,-88]);
street(8,[0,-38],[-24,-38],[-48,-38],[-72,-38],[-100,-38]);
street(7,[0,35],[-25,35],[-42,35],[-70,41],[-102,48]);
street(3.8,[0,-7],[-24,-7],[-48,-7]);
street(4,[0,-74],[-25,-74],[-43,-74]);
street(3.6,[-24,-38],[-24,-7],[-25,35]);
street(3.6,[-37,55],[3,45]);
street(4,[-37,154],[-3,143]);
// Market ridge and station road.
street(8,[-46,-174],[-80,-179],[-106,-176],[-129,-165],[-162,-162],
  [-186,-164],[-208,-156],[-216,-139],[-212,-110],[-215,-73]);
street(7,[-106,-176],[-101,-126],[-97,-88],[-100,-65],[-100,-38],[-102,-12],
  [-103,12],[-102,48],[-87,82],[-83,107],[-88,143],[-77,158],[-37,154]);
street(7,[-49,-144],[-71,-141],[-101,-126],[-128,-123],[-158,-117]);
street(4,[-71,-141],[-72,-101],[-71,-94]);
street(4,[-43,-74],[-74,-65],[-100,-65]);
street(4.5,[-37,83],[-63,79],[-87,82]);
street(4,[-44,109],[-83,107]);
// Alpine road above the hotels. The two hairpins meet a fast outer ring.
street(7,[-162,-162],[-158,-117],[-153,-95],[-130,-77],[-130,-65],[-141,-55],
  [-176,-51],[-187,-40],[-180,-26],[-151,-19],[-134,-6],[-134,15],
  [-144,37],[-156,61],[-157,83],[-165,119],[-158,145],[-139,158],[-106,160],[-77,158]);
street(8,[-215,-73],[-215,-37],[-211,2],[-218,45],[-211,66],[-199,83],
  [-195,121],[-182,138],[-158,145]);
street(7,[-212,-110],[-186,-111],[-158,-117]);
street(6.5,[-100,-65],[-130,-65]);
street(7,[-215,-37],[-187,-40]);
street(7,[-211,2],[-180,9],[-153,15],[-134,15],[-103,12]);
street(6.5,[-199,83],[-157,83]);
street(7,[-156,61],[-124,58],[-102,48]);
street(6,[-165,119],[-140,129],[-113,128],[-88,143]);
street(3.6,[-186,-164],[-186,-134],[-186,-111]);
street(4,[-215,-73],[-175,-78],[-153,-95]);
street(4,[-102,-12],[-134,-6]);
street(4,[-218,45],[-171,47],[-144,37]);
street(3.8,[-157,83],[-140,103],[-122,100],[-83,107]);

// Pedestrian stair flights. Points run downhill.
function flight(x1,x2,z,w) {
  stairs.push({x1,x2,z,w});
}
flight(-96,-55,-12,5);
flight(-152,-115,83,5);
flight(-88,-52,131,5);

export function surface(x,z,y=Infinity) {
  let top=height(x,z);
  for (const r of ramps) {
    const dx=x-r.x,dz=z-r.z;
    const u=dx*Math.cos(r.a)-dz*Math.sin(r.a), v=dx*Math.sin(r.a)+dz*Math.cos(r.a);
    if(Math.abs(u)>r.w*.5 || Math.abs(v)>r.d*.5) continue;
    const h=r.y+r.h*(v/r.d+.5);
    if(y>=h-.65) top=Math.max(h,top);
  }
  for(const b of roofs) if(Math.abs(x-b.x)<=b.w/2 && Math.abs(z-b.z)<=b.d/2 && y>=b.y+b.h-.5)
    top=Math.max(top,b.y+b.h);
  return top;
}
const roofs = [];

// x and z are the centre of the foundation. Local +Z faces the street.
function house(x,z,w,d,h,a=0,kind='house') {
  const y=height(x,z), c=Math.cos(a), s=Math.sin(a);
  let minY=y,maxY=y;
  for(const u of [-w/2,w/2]) for(const v of [-d/2,d/2]) {
    const level=height(x+u*c+v*s,z-u*s+v*c);
    minY=Math.min(minY,level); maxY=Math.max(maxY,level);
  }
  const b={x,z,w,d,h,a,y,minY,maxY,kind,c,s,rad:Math.hypot(w,d)*.5};
  buildings.push(b);
  if(kind==='roof') roofs.push(b);
}
const E=Math.PI/2,W=-E,N=Math.PI;
function incline(x1,z1,x2,z2,w,top) {
  const d=Math.hypot(x2-x1,z2-z1), y=height(x1,z1);
  ramps.push({x:(x1+x2)/2,z:(z1+z2)/2,w,d,a:Math.atan2(x2-x1,z2-z1),y,h:top-y});
}
// Fish sheds accessed up a timber loading ramp, and two stepped terraces
// overlooking the central square, launching out into the harbour approach.
incline(-24,-103,-24,-123,7,5.6);
house(-24,-131,15,16,5.6,0,'roof');
house(-24,-148,15,18,5.25,0,'roof');
incline(-97,12,-82,12,8,13.2);
house(-75,12,14,15,13.2-height(-75,12),0,'roof');
house(-61,12,14,15,12.7-height(-61,12),0,'roof');

// Local-axis segment / expanded rectangle intersection.
function cut(x,z,X,Z,b,r) {
  const dx=x-b.x,dz=z-b.z, ex=X-b.x,ez=Z-b.z;
  const u=dx*b.c-dz*b.s, v=dx*b.s+dz*b.c;
  const du=ex*b.c-ez*b.s-u, dv=ex*b.s+ez*b.c-v;
  const w=b.w/2+r,d=b.d/2+r;
  let lo=0,hi=1;
  if (Math.abs(du)<1e-8) {if(Math.abs(u)>w)return false;}
  else {
    const a=(-w-u)/du, e=(w-u)/du;
    lo=Math.max(lo,Math.min(a,e)); hi=Math.min(hi,Math.max(a,e));
    if(lo>hi)return false;
  }
  if(Math.abs(dv)<1e-8) return Math.abs(v)<=d;
  const a=(-d-v)/dv,e=(d-v)/dv;
  return Math.max(lo,Math.min(a,e))<=Math.min(hi,Math.max(a,e));
}
export function clear(x,z,X,Z,r=0) {
  if(!inside(x,z)||!inside(X,Z))return false;
  if(Math.max(x,X)>10 && z!==Z) for(const [cx,cz] of coast) {
    if(cz<=Math.min(z,Z)||cz>=Math.max(z,Z))continue;
    if(x+(X-x)*(cz-z)/(Z-z)>cx-r)return false;
  }
  const l=Math.min(x,X)-r, t=Math.min(z,Z)-r, rt=Math.max(x,X)+r,bt=Math.max(z,Z)+r;
  for(const b of buildings) {
    if(b.x+b.rad<l||b.x-b.rad>rt||b.z+b.rad<t||b.z-b.rad>bt) continue;
    if(cut(x,z,X,Z,b,r))return false;
  }
  return true;
}

const nodes=[], nodeIndex=new Map();
function waypoint(x,z) {
  const key=x+','+z;
  if(!nodeIndex.has(key)) {
    nodeIndex.set(key,nodes.length);
    nodes.push({x,z,links:[]});
  }
  return nodeIndex.get(key);
}
for(const {points,kind} of roads) {
  if(kind==='lane')continue;
  let prev;
  for(const [x,z] of points) {
    const i=waypoint(x,z);
    if(prev!=null) {
      const d=Math.hypot(x-nodes[prev].x,z-nodes[prev].z);
      nodes[prev].links.push([i,d]); nodes[i].links.push([prev,d]);
    }
    prev=i;
  }
}
function nearest(x,z) {
  let best=Infinity,index=0;
  for(let i=0;i<nodes.length;i++) {
    const n=nodes[i], d=(x-n.x)**2+(z-n.z)**2;
    if(d<best){best=d;index=i;}
  }
  return index;
}
// Lazy shortest-path trees, shared by every driver following the same goal.
const trees = new Map();
export function route(x,z,X,Z) {
  const goal=nearest(X,Z);
  if(!trees.has(goal)) {
    const dist=nodes.map(()=>Infinity), used=[], next=[];
    dist[goal]=0;
    for(;;) {
      let i=-1;
      for(let j=0;j<nodes.length;j++)
        if(!used[j]&&dist[j]<Infinity&&(i<0||dist[j]<dist[i]))i=j;
      if(i<0)break;
      used[i]=true;
      for(const [j,d] of nodes[i].links) if(dist[i]+d<dist[j]){
        dist[j]=dist[i]+d; next[j]=i;
      }
    }
    trees.set(goal,next);
  }
  const path=[], next=trees.get(goal);
  for(let i=nearest(x,z);i!=null;i=next[i]) path.push([nodes[i].x,nodes[i].z]);
  return path;
}

// Frontages are surveyed along each street, in sections with individual
// cornice heights. Walkways between them open into small interior courts.
function row(x1,z1,x2,z2,d,...heights) {
  const count=heights.length,w=Math.hypot(x2-x1,z2-z1)/count;
  const a=Math.atan2(z1-z2,x2-x1);
  heights.forEach((v,i)=>{
    const t=(i+.5)/count;
    house(x1+(x2-x1)*t,z1+(z2-z1)*t,w-.16,d,Math.abs(v),a,v<0?'cafe':'house');
  });
}
// Porto Vecchio and the fish sheds
row(-31,-191,-16,-191,10,10,7);
row(-78,-191,-32,-191,13,8,7,10,8);
row(-132,-187,-86,-191,12,12,8,7,11);
row(-167,-178,-136,-185,15,8,10);
row(-185,-187,-206,-177,13,12,10);
row(-38,-107,-38,-162,10,11,8,9,10);
row(-12.5,-150,-12.5,-105,8,8,7,9,8);
row(-8,-86,-36,-86,10,9,7);
row(-12,-66,-12,-46,10,11,-14);
row(-32,-46,-31,-67,12,10,13);
// Keep the slipway north of the fish sheds clear for landings.
row(-58,-151,-58,-166,10,9);
row(-65,-154,-79,-154,12,11);
row(-92,-142,-93,-168,11,11,9);
row(-116,-163,-113,-135,11,14,9);
row(-144,-137,-145,-156,13,12,10);
row(-120,-141,-131,-139,11,9);
row(-60,-106,-61,-136,12,9,12,11);
house(-84,-111,15,12,10,W,'market');
house(-115,-109,18,14,13,E,'market');
row(-132,-114,-135,-94,11,10,13);
row(-89,-81,-71,-85,8,12,9);
row(-58,-86,-55,-79,10,8);

// The palm court, gelateria and lemon grove
row(-13,-31,-13,-15,11,-13,10);
row(-14,-3,-14,6,12,12);
row(-14,18,-14,29,12,-10);
row(-35,-15,-35,-25,12,-12);
row(-36,6,-36,-3,12,10);
row(-34,28,-34,19,10,12);
row(-54,-59,-71,-57,8,-9,12);
row(-92,-58,-79,-58,8,11);
row(-90,-47,-62,-47,8,13,9);
row(-92,-25,-63,-25,13,11,12,10);
row(-60,-3,-91,-3,8,12,9,13);
row(-90,29,-54,27,11,11,9,12);
row(-55,48,-83,54,10,10,12);
row(-82,66,-54,64,13,10,13,-10);
row(-23,65,-11,61,11,11);
row(-23,76,6,78,9,10,-13,9);
row(7,65,19,80,9,11,8);
house(-21,42.5,15,6,9,Math.PI,'cafe');

// San Luca. The piazza opens to the west front of the church, with
// a free-standing campanile on the waterfront side of the nave.
house(44,107,7,7,26,N,'tower');
house(31,111,17,20,12,N,'church');
row(47,76,58,87,9,8,10);
row(53,108,55,127,10,13,9);
row(77,144,77,112,8,11,13,10);
row(6,114,6,98,10,9,10);
row(13,105,19,106,10,10);
row(-21,96,-18,121,15,12,-13,10);
row(-13,134,-13,142,9,10);
row(-31,119,-30,127,9,12);
row(9,152,8,132,11,11,14);
row(19,136,35,142,12,10,12);
row(44,144,56,147,10,9,14);
row(62,172,78,165,11,11,13);
row(17,173,56,173,11,14,10,15,13);
row(-27,172,13,173,11,12,14,16,10);
row(-58,170,-32,167,10,11,13);

// Villa gardens and the high panorama road
row(-53,100,-52,88,10,11);
row(-72,89,-72,100,10,-11);
row(-73,119,-53,119,10,12,10);
row(-53,142,-74,146,10,12,9);
row(-117,172,-70,171,10,11,13,10,12);
house(-113,72,14,13,11,.13,'villa');
house(-131,73,13,12,10,N,'villa');
row(-106,115,-135,116,12,10,12,10);
house(-151,108,10,12,10,E,'villa');
row(-126,142,-99,148,12,11,10);
house(-142,140,11,11,9,W,'villa');
row(-170,162,-139,172,10,9,12,10);
house(-180,103,23,17,12,W,'villa');
house(-180,67,17,19,14,0,'villa');
house(-200,31,17,14,12,.1,'villa');
house(-172,28,16,14,11,-.18,'villa');
row(-228,62,-226,103,11,10,12,10);
row(-224,125,-209,150,12,12,9);
row(-208,172,-184,170,11,11,14);
row(-226,-16,-228,35,10,12,11,9,13);

// Grand Hotel and the steep winding ascent above it
house(-118,28,19,16,15,W,'hotel');
row(-112,-1,-126,0,9,9);
row(-111,-46,-112,-24,11,11,12);
row(-129,-31,-129,-49,12,10,11);
row(-156,-38,-142,-38,12,12,10);
row(-160,-5,-148,-1,12,9,11);
row(-174,-14,-191,-16,11,11,9);
row(-201,-28,-199,-6,12,11,10);
row(-226,-82,-226,-26,11,10,13,12,9);
row(-201,-61,-200,-46,12,10);
row(-166,-63,-143,-67,10,10,12);
row(-162,-98,-183,-94,11,9,13);
row(-201,-102,-201,-81,11,11,10);
row(-110,-99,-111,-75,10,9,13);
row(-228,-148,-227,-96,11,11,13,9,12);
row(-196,-148,-197,-121,12,9,12);
row(-174,-120,-174,-152,14,10,11,12);

// Pavement furniture is gameplay geometry too. The seafront stays low and
// clear between the ferry overlook and the bend round to the cathedral.
const radii={pine:.4,cypress:.35,cafe:1.1,planter:.55,lamp:.18,bench:1,orange:.5};
function place(kind,...sites) {
  for(const [x,z,a=0] of sites) props.push({x,z,y:height(x,z),a,kind,r:radii[kind]});
}
place('lamp',[8,-145],[8,-119],[8,-94],[7,-79],[7,-69],[8,-51],[8,-29],[8,-12],
  [10,39],[25,57],[50,70],[66,83],[74,102],[63,136],[22,-79],[22,-69],
  [-7,29],[-6,-14],[-7,-31],[-6,-61],[-7,-89],[-6,-126]);
place('pine',[-8,8],[-7,21],[-6,26],[7,-21],[6,-57],[6,-106],[5,-126],
  [-42,-168],[-31,-183],[64,91],[73,151]);
place('bench',[7,-46,E],[7,-16,E],[7,-112,E],[7,26,E],[32,65,N]);
place('planter',[6,-42],[6,-34],[6,-65],[6,-83],[7,-101],[6,20],
  [-6,-50],[-6,-55],[-30,-93],[-18,-93]);
// Caffè degli Aranci
place('cafe',[-42,-46],[-32,-44],[-39,-32],[-33,-29],
  [-59,-30],[-57,-50],[-31,-32],
  [-12,-43],[5.7,-30],[6,-25],
  [-14,54],
  [-60,97],[-61,91],[-61,102]);
place('orange',[-28,-44],[-20,-30],[-42,-17],
  [-55,-20],[-60,-42],[-20,-4],[-28,2],[-29,17],
  [-65,86],[-57,86],[-54,102]);
place('lamp',[-42,-43],[-42,-32],[-54,-30.2],[-54,-46],
  [-54,-6],[-42,7],[-42,18],[-43,-89],[-45,-121],
  [-5,40],[-32,30],[-50,32],[-42,77]);
place('pine',[-40,-60],[-30,-27],[-57,-25],[-47,47],[-45,63],
  [-35,102],[-32,145]);
// Portico of the market and the northern escarpment
place('cafe',[-91,-124],[-85,-126],[-79,-125]);
place('orange',[-95,-119],[-80,-131],[-108,-121],
  [-58,-100],[-64,-100],[-81,-96]);
place('lamp',[-94,-133],[-95,-111],[-87,-100],[-117,-128],
  [-95,-42],[-90,-34],[-96,-18],[-97,5],[-95,20],[-110,8]);
place('pine',[-53,-121],[-84,-164],[-123,-156],
  [-133,-130],[-145,-110],[-121,-83],[-124,-71],[-93,-72],[-70,-75],
  [-216,-174],[-220,-184],[-170,-188],[-157,-170]);
place('cypress',[-210,-181],[-215,-160],[-194,-168],
  [-181,-157],[-190,-122],
  [-153,-156],[-152,-134],[-131,-116],
  [-209,-130],[-210,-85]);
// San Luca square and upper lanes
place('cafe',[20,98],[10,96],[16,85],[25,86],[49,87],
  [18,116],[13,118],[25,151],[20,148],[37,152]);
place('orange',[29,97],[46,100],[44,114],[9,119],
  [13,154],[-10,116],[-27,141]);
place('lamp',[26,97],[38,98],[8,84],[39,137],[28,158],
  [14,158],[-26,93]);
place('cypress',[21,106],[21,112],[41,116],
  [61,143],[62,119],[20,131],[3,128],[-29,116]);
place('pine',[39,76],[58,75],[74,98],[78,159],[81,147],
  [5,157],[-13,121],[-23,126],[-32,62],[-25,56]);
// The hotel terrace, cypress allée and villa gardens
place('cafe',[-130,30],[-120,42],
  [-191,74],[-189,88],[-183,87],[-177,124]);
place('orange',[-147,21],[-128,36],[-116,39],[-126,43],[-119,49],[-112,39]);
place('lamp',[-140,20],[-161,67],[-162,88],[-174,79],[-193,77],
  [-181,89],[-208,77],[-202,96],[-201,117],[-155,153],
  [-133,134],[-95,108],[-95,144]);
place('cypress',[-191,115],[-169,92],[-169,99],
  [-169,106],[-170,113],[-193,60],[-193,65],[-190,69],[-173,56],[-165,56],
  [-139,68],[-139,74],[-126,65],[-122,75],[-104,85],[-99,91],[-97,102],[-101,120],
  [-140,111],[-149,119],[-150,138],[-151,145],[-135,149],[-127,154],
  [-182,149],[-192,155],[-210,160],[-217,160],[-217,114],[-214,92],[-223,51]);
place('pine',[-217,112],[-213,125],[-203,144],[-200,162],[-176,171],[-186,121],
  [-133,172],[-108,136],[-93,116],
  [-107,94],[-131,90],[-165,72],[-189,52],[-202,57],[-210,38],
  [-191,40],[-188,25],[-155,32],[-171,40],[-158,51],[-145,54],[-135,51],
  [-115,-16],[-126,-16],[-184,-5],[-207,13],[-209,-54],
  [-180,-62],[-190,-68],[-171,-86],[-168,-28],[-139,-28]);
place('lamp',[-172,-46],[-191,-44],[-191,-33],
  [-136,-76],[-163,-91],[-164,-106],[-153,-113],[-192,-105],
  [-221,-95],[-219,-17],[-209,48]);
place('cafe',[-42,-27],
  [-17,-44],[-104,-113],
  [-128,23]);
place('pine',[-191,144],[-199,-165],[-211,-169],[-169,-171],[-67,-183],[-59,89],[-150,-105],[-27,-115]);
place('cypress',[-192,90],[-191,98],[-190,105],[-182,-151],[-182,-121],
  [47,117],[47,123],[42,122]);
