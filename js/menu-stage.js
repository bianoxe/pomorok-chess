const introStage = (() => {
'use strict';
// Positions are in screen percentages. Heights use the smaller of the
// viewport height and a portrait-safe unit. Each pose is fully reversible.
const clamp = n => Math.min(1, Math.max(0,n));
const mix = (a,b,t) => a + (b-a)*t;
function ease(a,b,value) {
  const t = clamp((value-a)/(b-a));
  return t*t*(3-2*t);
}
const px = n => n.toFixed(2)+'px';
const move = (x,y) => `translate3d(${px(x)},${px(y)},0) translate(-50%,-50%)`;
const $ = s => document.querySelector(s);
function layer(parent,style) {
  const el = document.createElement('div');
  el.className=style;
  parent.append(el);
  return el;
}
function show(el,alpha) {
  if (alpha<.001) {
    if (!el.hidden) el.hidden=true;
    return false;
  }
  if (el.hidden) el.hidden=false;
  const opacity = String(+alpha.toFixed(3));
  if (el.style.opacity!==opacity) el.style.opacity=opacity;
  return true;
}
function sample(frames,t) {
  let i=1;
  while (i<frames.length-1 && t>frames[i][0]) i++;
  const a=frames[i-1], b=frames[i], f=ease(a[0],b[0],t);
  const out=frames.valuesAtTime??=new Array(a.length-1);
  for(let k=1;k<a.length;k++) out[k-1]=mix(a[k],b[k],f);
  return out;
}

const field=$('.players'), back=$('.back'), sun=$('.sun'), pool=$('.pool');
const orbit=$('.orbit'), seam=$('.seam'), flare=$('.flare');
const moon=$('.moon'), range=$('.range'), hills=$('.foothills');
// A single repeatable tile keeps the film grain static even while the
// camera zooms. Avoid evaluating an SVG turbulence filter at device scale.
function grainTile() {
  const tile=document.createElement('canvas');
  tile.width=tile.height=180;
  const ctx=tile.getContext('2d');
  const pixels=ctx.createImageData(180,180);
  let seed=75431;
  for(let i=0;i<pixels.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=seed>>>24;
    pixels.data[i+3]=76;
  }
  ctx.putImageData(pixels,0,0);
  tile.toBlob(blob=>{
    if(!blob)return;
    const url=URL.createObjectURL(blob);
    for(const sheet of document.querySelectorAll('.grain')) sheet.style.backgroundImage='url('+url+')';
  });
}
grainTile();
const sky = [
  [0, 23,42, 252,254,255, 219,237,255, 143,188,240],
  [.47,72,49, 131,158,189, 60,83,112, 27,42,65],
  [1,72,48, 151,198,254, 53,97,158, 15,34,71],
  [1.23,70,50, 222,241,255, 87,128,169, 39,67,102],
  [1.55,57,53, 237,248,255, 168,198,223, 117,149,179],
  [2,50,33, 255,255,255, 217,238,255, 143,188,236],
  [2.5,68,65, 113,144,178, 57,83,111, 28,48,71],
  [3,58,61, 74,108,148, 23,42,66, 9,19,35],
  [3.32,50,58, 149,198,243, 50,76,113, 13,29,51],
  [3.55,53,45, 251,254,255, 220,231,241, 173,197,224],
  [4,47,38, 249,254,255, 209,232,255, 149,192,244]
];
const mist=$('.mist'), nightMist=$('.mist.dark');
// Mist and the flare travel as small pre-rendered light maps. Only their
// opacity changes when the armies enter or the two sides meet.
function haze(parent,x,y,radius,stops) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.scale(256,256);
  const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
  for(const [at,color] of stops)gradient.addColorStop(at,color);
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,1,1);
  parent.append(canvas);
}
haze(mist,.18,.98,.88,[[0,'#dae5f3'],[.36,'#dae5f3e6'],[1,'#dae5f300']]);
haze(nightMist,.19,.97,.91,[[0,'#101f35'],[.36,'#101f35ed'],[1,'#101f3500']]);
haze(flare,.5,.5,.5,[[0,'#fff'],[.28,'#fff'],[.58,'#e5f4ff'],[.78,'#bfd1eea0'],[1,'#bfd1ee00']]);
haze(seam.firstElementChild,.5,.5,.5,[[0,'#fff'],[.02,'#ffffffbb'],[.15,'#7ed1ff66'],[1,'#7ed1ff00']]);
function drawBoundary() {
  const line=document.createElement('canvas');
  line.width=384;
  line.height=256;
  const ctx=line.getContext('2d');
  const glow=ctx.createLinearGradient(192,0,384,0);
  for(const [at,ink] of [[0,'#fff'],[.006,'#fff'],[.013,'#caecffca'],[.05,'#8ecfff74'],[.21,'#549fff49'],[1,'#3688ff00']]){
    glow.addColorStop(at,ink);
  }
  ctx.fillStyle=glow;
  ctx.fillRect(192,0,192,256);
  ctx.translate(384,0);
  ctx.scale(-1,1);
  ctx.fillRect(192,0,192,256);
  // Let the beam fall off behind the two lines of type.
  ctx.globalCompositeOperation='destination-in';
  const fade=ctx.createLinearGradient(0,0,0,256);
  fade.addColorStop(.18,'#fff9');
  fade.addColorStop(.29,'#fff2');
  fade.addColorStop(.35,'#fff2');
  fade.addColorStop(.42,'#fff');
  fade.addColorStop(.78,'#fff8');
  ctx.fillStyle=fade;
  ctx.fillRect(0,0,384,256);
  seam.append(line);
}
drawBoundary();
// A smooth sky has no fine detail. Paint in normalized coordinates and
// let the compositor enlarge it instead of rasterizing a full-screen CSS
// gradient (millions of pixels on high-density displays) at every step.
const skyMap=document.createElement('canvas');
skyMap.width=skyMap.height=192;
const skyBrush=skyMap.getContext('2d',{alpha:false});
back.append(skyMap);
// The moving wash only needs the soft falloff. A viewport-sized CSS mask
// with a 34% margin would otherwise allocate almost three full screens.
const wash=document.createElement('canvas');
wash.width=wash.height=256;
sun.append(wash);
function paintWash() {
  const brush=wash.getContext('2d');
  const dx=Math.sin(126*Math.PI/180),dy=-Math.cos(126*Math.PI/180);
  const half=(w*dx+h*dy)/2;
  brush.setTransform(1,0,0,1,0,0);
  brush.clearRect(0,0,256,256);
  brush.globalCompositeOperation='source-over';
  brush.scale(256/w,256/h);
  const gradient=brush.createLinearGradient(w/2-dx*half,h/2-dy*half,w/2+dx*half,h/2+dy*half);
  gradient.addColorStop(.24,'#ffffff00');
  gradient.addColorStop(.37,'#ffffff66');
  gradient.addColorStop(.54,'#ffffff00');
  gradient.addColorStop(.66,'#57759c22');
  gradient.addColorStop(.82,'#57759c00');
  brush.fillStyle=gradient;
  brush.fillRect(0,0,w,h);
  brush.resetTransform();
  const fade=brush.createRadialGradient(128,128,0,128,128,128*Math.SQRT2);
  fade.addColorStop(.4,'#000');
  fade.addColorStop(.72,'#0000');
  brush.globalCompositeOperation='destination-in';
  brush.fillStyle=fade;
  brush.fillRect(0,0,256,256);
}
let lastSky,skyKey;
function paintSky(p) {
  const c=sample(sky,p).map(Math.round);
  const key=c.join(',');
  if (key===skyKey) return;
  skyKey=key;
  const rgb=i=>'rgb('+c.slice(i,i+3).join(' ')+')';
  const x=c[0]/100,y=c[1]/100;
  // CSS radial-gradient(ellipse farthest-corner) in a unit square.
  const rx=Math.max(x,1-x)*Math.SQRT2, ry=Math.max(y,1-y)*Math.SQRT2;
  skyBrush.setTransform(192*rx,0,0,192*ry,192*x,192*y);
  const gradient=skyBrush.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,rgb(2));
  gradient.addColorStop(.51,rgb(5));
  gradient.addColorStop(1,rgb(8));
  skyBrush.fillStyle=gradient;
  skyBrush.fillRect(-2,-2,4,4);
}
paintSky(0);
function light(p,x,y) {
  if(p!==lastSky) {
    paintSky(p);
    lastSky=p;
  }
  sun.style.transform=`translate3d(${x*6}%,${y*5}%,0) rotate(${x*4+p*12}deg)`;
  sun.style.opacity=1-ease(.2,.5,p)*.8+ease(1.35,1.95,p)*.8-ease(2.1,2.6,p)+ease(3.4,3.75,p);
  const dusk=ease(.15,.52,p)*(1-ease(1.21,1.66,p))+ease(2.05,2.58,p)*(1-ease(3.28,3.62,p));
  const [mx,my,diameter]=sample(moonPath,p);
  moon.style.transform=move(mx*w/100-x*9,my*h/100-y*6)+' scale('+diameter+')';
  moon.style.opacity=.74-.5*dusk;
  range.style.transform='translate3d('+px(-x*9)+','+px(4-y*4+unit*.04*dusk)+',0)';
  hills.style.transform='translate3d('+px(-x*20)+','+px(7-y*7+unit*.06*dusk)+',0)';
  range.style.opacity=.79-dusk*.58;
  hills.style.opacity=.71-dusk*.55;
  const clash=ease(2.48,2.92,p)*(1-ease(3.29,3.405,p));
  if (show(seam,clash)) {
    seam.style.transform=move(w*(.5+x*.052),h*.56)+` rotate(${12+x*5-y*6}deg) scaleX(${1+ease(3,3.44,p)*2.5})`;
    seam.firstElementChild.style.transform=move(0,(.08+y*.25)*h)+` scaleX(${1+x*.2})`;
  }
  show(mist,ease(1.47,1.86,p)*(1-ease(2.19,2.45,p)));
  show(nightMist,ease(2.45,2.72,p)*(1-ease(3.24,3.45,p)));
  // Bloom starts along the seam, covering the crossing before either
  // silhouette can pass through its opponent.
  if (show(flare,ease(3.16,3.365,p)*(1-ease(3.365,3.535,p)))) {
    const spread=ease(3.21,3.38,p);
    flare.style.transform=`translateX(${x*5*(1-spread)}%) rotate(${(12+x*5-y*6)*(1-spread)}deg) scale(${.018+spread*2.65},2.9)`;
  }
}

let w,h,unit,portrait,orbits,moonPath,castPath,poolPath;
const actors=[];
let actorIndex=0;
// Paint each soft silhouette once. Scaling an already softened shadow
// avoids a new large blur pass at every camera distance.
const atlas=new Map();
const silhouettes=new WeakMap();
const shadowLayers=['king','queen'].map(name=>{
  const el=$('.cast.'+name);
  const canvas=document.createElement('canvas');
  canvas.width=300;
  canvas.height=540;
  const ctx=canvas.getContext('2d');
  const image=sprite(name);
  image.onload=()=>{
    ctx.filter='blur(4.5px)';
    ctx.drawImage(image,20,20,260,500);
    ctx.filter='none';
    ctx.globalCompositeOperation='source-in';
    const shade=ctx.createLinearGradient(0,0,0,540);
    shade.addColorStop(0,'#3a5477');
    shade.addColorStop(.52,'#203959');
    shade.addColorStop(1,'#0d2341');
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,300,540);
    el.append(canvas);
  };
  return el;
});

function cast(index,alpha,x,y,height,angle,width) {
  const el=shadowLayers[index];
  if(!show(el,alpha)) return;
  el.style.transform=`translate3d(${px(x)},${px(y)},0) translate(-50%,-100%) rotate(${angle}deg) scale(${width*height},${height})`;
}
function ready(){return Promise.all([...atlas.values()].map(img=>img.decode()))}
function sprite(name) {
  if(!atlas.has(name)){
    const image=new Image();
    image.src='assets/menu/'+name+'.webp';
    atlas.set(name,image);
  }
  return atlas.get(name);
}

function createPiece(parent,name,blur,base,lit) {
  const el=layer(parent,'sculpture');
  const image=sprite(name);
  el.style.setProperty('--piece','url("../assets/menu/'+name+'.webp")');
  if(blur){
    // Far and near objects keep their plane of focus as the camera moves.
    const canvas=document.createElement('canvas');
    canvas.width=330;
    canvas.height=378;
    const ctx=canvas.getContext('2d');
    const paint=()=>{
      const width=350*image.naturalWidth/image.naturalHeight;
      ctx.filter='blur('+px(blur*.35/base)+')';
      ctx.drawImage(image,(330-width)/2,14,width,350);
      el.style.background='none';
      el.prepend(canvas);
    };
    if(image.naturalWidth)paint();
    else image.addEventListener('load',paint,{once:true});
  }
  if(lit){
    const shine=document.createElement('canvas');
    shine.className='shine';
    el.append(shine);
    shine.width=252;
    shine.height=300;
    shine.image=image;
  }
  return el;
}

function actor(name,z,depth,frames,blur=0,flip=false) {
  // The cast order is fixed. Reuse painted layers when a mobile browser
  // resizes the viewport as its address bar slides away.
  const base=name==='gem' ? .05 : Math.min(1,Math.max(...frames.map(f=>f[3]))*.01);
  if(!actors[actorIndex]){
    const el=layer(field,name==='gem'?'gem':'actor');
    el.style.zIndex=z;
    const lit=Array.isArray(name)||depth>1.3;
    const pieces=name==='gem'?[]:[].concat(name).map(n=>createPiece(el,n,blur,base,lit));
    const slice=pieces.length>1?layer(el,'slice'):null;
    if(slice){
      const glint=layer(slice,'glint');
      haze(glint,.5,.5,.5,[[0,'#ffffff'],[.08,'#ffffffed'],[.28,'#83daff77'],[1,'#6cd7ff00']]);
      const star=glint.firstElementChild.getContext('2d');
      star.fillStyle='#fff';
      star.fillRect(.04,.495,.92,.01);
      star.fillRect(.495,.26,.01,.48);
      const rim=document.createElement('canvas');
      rim.width=960;
      rim.height=88;
      const ctx=rim.getContext('2d');
      ctx.ellipse(480,44,434,28,0,0,Math.PI*2);
      ctx.shadowBlur=17;
      ctx.shadowColor='#86d8ff';
      ctx.strokeStyle='#ffffffc0';
      ctx.lineWidth=2;
      ctx.stroke();
      slice.append(rim);
    }
    actors.push({el,flip,pieces,slice,depth});
  }
  const item=actors[actorIndex++];
  item.frames=frames;
  item.base=base;
  item.el.style.width=px(unit*base*.84);
  item.el.style.height=px(unit*base);
}

// The low resolution reflection only carries light. The original surface
// beneath remains at full resolution even on high pixel density screens.
function reflect(canvas,step) {
  if(canvas.step===step)return;
  canvas.step=step;
  const ctx=canvas.getContext('2d');
  const img=canvas.image;
  let mask=silhouettes.get(img);
  if (!mask) {
    mask=document.createElement('canvas');
    mask.width=252;
    mask.height=300;
    const width=300*img.naturalWidth/img.naturalHeight;
    mask.getContext('2d').drawImage(img,(252-width)/2,0,width,300);
    silhouettes.set(img,mask);
  }
  ctx.clearRect(0,0,252,300);
  ctx.globalCompositeOperation='source-over';
  ctx.drawImage(mask,0,0);
  ctx.globalCompositeOperation='source-in';
  const x=210-step*2;
  const light=ctx.createLinearGradient(x,100,x+168,180);
  light.addColorStop(0,'#c5e1ff00');
  light.addColorStop(.52,'#dcf3ff20');
  light.addColorStop(.65,'#ffffff55');
  light.addColorStop(1,'#ffffff00');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,252,300);
}

// Open a tilted section of the sculpture to expose the next material.
// The two halves turn away from the moving silver edge in perspective.
function reveal({pieces,slice,base},phase,sheen) {
  const index=Math.floor(phase);
  const t=phase-index;
  const cut=100-100*t, slope=7*Math.sin(t*Math.PI);
  pieces.forEach((part,i)=>{
    if(i!==index && (i!==index+1 || t===0)) {
      if(!part.hidden) part.hidden=true;
      return;
    }
    if(part.hidden) part.hidden=false;
    const upper=i===index;
    const edge=`0 ${cut+slope}%,100% ${cut-slope}%`;
    if(slice) {
      part.style.clipPath=t===0?'none':upper?`polygon(0 0,0 ${cut+slope}%,100% ${cut-slope}%,100% 0)`:`polygon(${edge},100% 100%,0 100%)`;
      part.style.transform=t===0?'none':`translateY(${slope*(upper?-.46:.46)}%) rotateY(${slope*(upper?-3:3)}deg)`;
    }
    const shine=part.lastElementChild;
    if(sheen!==null && shine?.image?.naturalWidth) reflect(shine,Math.round(sheen*2));
  });
  if (slice && show(slice,clamp(slope*.28))) {
    slice.style.translate='0 '+px(cut*.01*unit*base);
    slice.firstElementChild.style.transform='translate('+((mix(10,90,ease(0,1,t))-50)/.21-50)+'%,-50%)';
    slice.style.transform=`rotate(${-slope*1.35}deg) scaleX(${.6+slope*.045})`;
  }
}

// [time, center x, center y, height, angle, opacity]
function layout() {
  const width=field.clientWidth,height=field.clientHeight;
  if(!width || !height || (w===width && h===height))return;
  w=width; h=height;
  paintWash();
  portrait=w<=h;
  unit=Math.min(h,w*(portrait?1.48:.88));
  actorIndex=0;
  shadowLayers.forEach(el=>{
    el.style.width=px(.52*unit);
    el.style.height=px(unit);
  });
  const a=portrait;
  const tablet=a && w/h>=.6;
  const narrow=!a && w/h<1.46;
  moonPath=[[0,a?51:69,a?59:48,a?.74:.64],[1,a?50:71,a?59:48,.81],[2,50,62,.89],[3,50,80,.55],[4,50,a?60:51,.76]];
  castPath=[
    [0,portrait?39:w/h<1.46?64:61,81,portrait?.57:.81,portrait?30:w/h<1.46?26:36,.86,0],
    [.24,portrait?43:61,83,1.06,28,1.1,.74],
    [.46,portrait?48:56,103,1.44,24,1.35,.98],
    [.67,portrait?54:72,82,.72,16,1,.18],
    [1,portrait?46:71,82,portrait?.55:.77,18,.9,.12],
    [1.56,52,77,.52,54,1.4,0]
  ];
  poolPath=[[0,portrait?49:68,portrait?60+unit/h*(w/h>=.6?26:34):87,.28,.65],[.45,67,87,.33,.2],[1,69,89,.23,.55],[2,50,88,.66,1],[3,50,89,.8,.45],[3.55,50,81,.1,.95],[4,50,86,.26,.75]];
  orbits=[
    [0,a?51:69,a?60:50,a?77:98, -27, .52,.98],
    [.46,72,51,118,22,.2,.12],
    [1,a?50:70,a?58:49,a?71:86, 21, .47,.9],
    [1.45,56,55,112,-15,.33,.7],
    [2,50,75,144,-5,.27,.42],
    [2.6,50,62,123,36,.14,0],
    [3.5,50,60,30,-24,.45,0],
    [4,50,a?61:52,a?72:100,-17,.39,.92]
  ];
  orbit.style.width=px(unit);
  moon.style.width=px(unit*(a?.88:1));
  // The lead changes shape and joins the centre rank.
  actor(['knight','bishop','king','rook','queen'],12,1.25,[
    [0,a?49:narrow?71:69,a?60:48,tablet?46:a?58:narrow?62:72,9,1],
    [.14,a?49:narrow?71:69,a?60:47,tablet?51:a?63:narrow?68:79,7,1],
    [.36,a?61:72,54,117,26,1],
    [.46,a?63:74,60,86,32,.04],
    [.6,a?53:71,a?60:54,60,-16,1],
    [.74,a?48:68,a?58:47,67,-9,1],
    [1,a?50:69,a?59:49,tablet?52:a?61:narrow?60:70,-8,1],
    [1.38,a?52:68,a?59:50,60,13,1],
    [1.62,52,57,48,-5,1],
    [2,50,a?55:58,tablet?47:a?54:53,0,1],
    [2.42,40,66,53,-10,1],
    [2.93,a?3:12,65,50,9,1],
    [3.34,21,55,65,19,1],
    [3.4,42,51,80,37,0]
  ]);
  actor(['pawn','queen'],14,1.1,[
    [3.36,50,73,8,-15,0],
    [3.5,50,a?72:68,21,0,1],
    [3.69,50,a?71:67,23,0,1],
    [3.93,50,a?58:50,a?57:66,0,1],
    [4,50,a?59:50,a?55:64,0,1]
  ]);

  // Satellite pieces persist into the ranks. The first four frame the logo.
  const castList=[
    ['night-pawn',16,2.1, [narrow?46:50,76,17,24],[12,68,14,23], [48,76,19,-22], [20,71,23], [78,76,28]],
    ['pawn',4,-.82, [50,17,12,-27],[14,40,10,-27], [91,30,14,30], [80,71,23], [20,76,26]],
    ['night-rook',19,3.2, [narrow?107:102,55,31,-25],[104,62,23,-23], [103,68,30,25], [91,61,33], [100,63,38]],
    ['bishop',6,.65, [87,narrow?67:70,narrow?12:15,28],[87,45,12,25], [42,16,12,-25], [24,52,36], [9,52,35]],
    ['knight',15,1.6, null,null, [89,60,narrow?21:26,20], [66,63,47], [32,62,56],true],
    ['night-knight',15,1.65, null,null, [53,27,narrow?17:22,-24], [34,63,47], [68,62,56],true],
    ['rook',7,-.45, null,null, [62,74,12,31], [9,61,33], [4,72,45]],
    ['king',9,.5, null,null, [77,73,12,-26], [76,52,36], [88,57,47]],
    ['pawn',18,2.4, null,null, [81,41,12,22], [5,78,35], [20,80,31]],
    ['night-pawn',8,-1, null,null, [68,15,9,-15], [60,55,29], [79,50,29]],
    ['bishop',6,-.65, null,null, [98,30,19,28], [42,56,30], [23,49,31]],
    ['pawn',17,2.3, null,null, [48,83,15,31], [58,79,25], [9,74,26]],
    ['night-pawn',17,2, null,null, [88,83,14,-38], [42,79,25], [83,72,25]],
    ['night-rook',4,-1.1, null,null, [88,15,15,29], [26,53,26], [97,42,26]],
    ['rook',5,-.7, null,null, [43,24,10,-21], [88,57,24], [10,41,24]]
  ];
  castList.forEach(([name,z,d,start,mobile,second,rank,fight,flip],j)=>{
    const side=rank[0]<50?-1:1;
    const team=name.startsWith('night')||name==='king'?1:-1;
    const first=a?mobile:start;
    const [sx,sy,sh,sr]=second;
    const [rx,ry,rh]=rank;
    const [fx,fy,fh]=fight;
    const entrance=1.18+(j%5)*.055;
    const lead=j<4;
    // Reserve the larger ensemble for the travelling shots. The still
    // compositions need clear silhouettes, especially on narrow screens.
    const ranked = flip || j===11 || j===12 ||
      (!a && (j<3 || j===6 || (!narrow && (j===3 || j===7))));
    const duelling = flip || j===7 || j===8 || j===12 || (!a && (j===6 || j===2 || j===9 || j===10));
    const approachHeight=fh*(tablet?.76:a?.82:narrow?.91:1);
    const reach=flip?Math.min(a?26:narrow?20:16,approachHeight*unit/w*.416):Math.abs(fx-50)*.75;
    const frames=[];
    if(first) frames.push([0,...first,1],[.47,first[0]+(first[0]>65?31:j===0?16:-12),first[1]-50,first[2]*1.7,first[3]-70,0]);
    const secondX=a?[16,87,105,9,84,17][j]??50+(sx-70)*1.65:sx;
    const secondY=a?[75,47,74,36,65,51][j]??60+(sy-50)*.64:sy;
    frames.push(
      [.55,secondX+12,secondY+42,sh*.4,sr-70,0],
      [1,secondX,secondY,sh*(a?.79:1),sr,j<6?1:0],
      [entrance,secondX+(j===0?-4:2),secondY-(j===0?2:9),sh*(a?.78:1),sr+22,j<6?1:0],
      [1.62+(j%4)*.046,rx+side*9,ry+15,rh*.7,side*26,.85],
      [2,a?50+(rx-50)*(flip?1.87:1.45):rx,a?58+(ry-61)*.88:ry,rh*(a?.85:1),side*(z>12?7:4),+ranked],
      [2.44+(j%3)*.045,50+team*(j%4*9+22),fy+(j%2?12:-12),fh*.82,team*20,1],
      [3,a?50+(fx-50)*(flip?1.54:1.26):narrow&&flip?50+team*21:fx,fy,approachHeight,-team*(flip?13:7),+duelling],
      [3.34,50+team*reach,fy-7,approachHeight*(flip?1.14:1.24),-team*(flip?10:22),1],
      [3.4,50+team*3,fy-21,fh*1.62,-team*39,0]
    );
    if(lead){
      const [x,y,size,angle]=[[a?17:25,74,18,-18],[a?10:14,a?43:21,14,28],[a?103:98,72,29,18],[a?90:80,a?52:21,19,-21]][j];
      frames.push([3.71,50,71,4,0,0],[4,x,y,size,angle,1]);
    }
    actor(name,z,d,frames,j===2?6:j===1?2.7:z<6?3:0,flip);
  });
  for (const [j,[x,y,r]] of [[53,33,2.8],[84,18,4.6],[81,69,2.8],[40,83,1.4],[91,39,1.8],[60,85,1.65]].entries()){
    const dir=j%2?1:-1;
    actor('gem',j%2?3:18,dir*(.9+j*.17),[
      [0,a?50+(x-68)*1.65:x,a?58+(y-50)*.57:y,r,0,1],
      [.53,66+dir*(10+j*2),y-26,r*2,0,.35],
      [1,(a?50:70)+dir*(20-j),a?40+j*8:17+j*12,r*1.2,0,1],
      [1.8,50-dir*37,45+j*9,r,0,.3],
      [2.48,50-dir*33,12+j*7,r,0,0],
      [3.52,50,63,0,0,0],
      [4,50+dir*(16+3*j),a?41+7*j:y-4,r,0,1]
    ]);
  }
}

function render(p,time,x,y,intro,motion,impacts,attention) {
  light(p,x,y);
  const float=Math.sin(time)*motion;
  const [ox,oy,size,tilt,ratio,alpha]=sample(orbits,p);
  if(show(orbit,alpha*intro)) {
    orbit.style.transform=move(ox*w/100-x*14,oy*h/100-y*12)+
      ` rotate(${tilt+x*5+float*2}deg) scale(${size*.01},${size*.01*ratio})`;
  }
  const [cx,cy,ch,angle,cw,opacity]=sample(castPath,p);
  cast(0,opacity*intro,cx*.01*w-x*16,cy*.01*h-y*10,ch,angle+3*x+float,cw);
  cast(1,ease(3.37,3.5,p)*(.52-ease(3.7,4,p)*.48),w*.5-x*17,h*(portrait?.8:.82),portrait?.57:.78,9+5*x+float+ease(3.78,4,p)*13,1.06);
  const [gx,gy,sw,strength]=sample(poolPath,p);
  if(show(pool,strength*intro)) pool.style.transform=move((portrait&&p>.6?50:gx)*w/100-x*10,gy*h/100)+` scale(${sw},.45)`;
  actors.forEach((item,i)=>{
    const {el,depth:d,base,frames,flip}=item;
    if(p>frames.at(-1)[0] && !frames.at(-1)[5]) {show(el,0);return}
    const [u,v,height,r,o]=sample(frames,p);
    const arrival=ease((i%4)*.06,1,intro);
    if(!show(el,o*clamp(arrival*3)))return;
    const t=time*(.71+(i%4)*.14)+i*2.16;
    let dx=d*(x*unit*.017+Math.cos(t)*unit*.003*motion);
    let dy=d*(y*unit*.012+Math.sin(t)*unit*.005*motion);
    // Depth controls both resting drift and the impulse of a click.
    let impulse=0;
    for(const impact of impacts){
      const vx=u*w*.01-impact.x,vy=v*h*.01-impact.y;
      const distance=Math.hypot(vx,vy);
      const age=Math.max(0,time-impact.at-distance/unit*.36);
      const ripple=Math.sin(12*age)*Math.exp(-5*age-distance/unit)*motion;
      impulse+=ripple;
      const push=ripple*unit*.047*(1+Math.abs(d)*.5)/Math.max(18,distance);
      dx+=vx*push;
      dy+=vy*push;
    }
    const lift=attention*ease(.4,0,p)*(i===0?1:i%2?.36:-.36);
    dy-=lift*unit*.023;
    const rot=r-5*lift+x*d*1.67+Math.cos(t)*motion*d*.73-(1-arrival)*(12+12*motion)+impulse*d*5;
    // Knights turn towards one another while passing behind the ranks.
    const facing=flip && p>=2.315?-1:1;
    const scale=height*.01/base*(.55+.45*arrival)*(1+impulse*.08);
    const turn=flip?Math.sin(Math.PI*ease(2.13,2.50,p)):0;
    if(turn) el.style.opacity=o*clamp(arrival*3)*(1-ease(.73,1,turn));
    el.style.transform=move(u*w*.01+dx,v*h*.01+dy+(1-arrival)*unit*(.13+.19*motion))+
      ` rotate(${rot}deg) rotateY(${x*d*3+turn*60}deg) rotateX(${-y*d*2}deg) scale(${scale*facing},${scale})`;
    if(!item.pieces.length)return;
    const phase=i===0?ease(.385,.51,p)+ease(.66,.93,p)+ease(1.08,1.36,p)+ease(1.51,1.83,p):i===1?ease(3.71,3.935,p):0;
    const sheen=i<2 || d>1.3?48+x*39+Math.sin(t)*motion*12+lift*30+Math.sin(phase*Math.PI*2)*29+impulse*50:null;
    reveal(item,phase,sheen);
  });
}


return { layout, ready, render, ease, clamp, mix, createPiece, reflect, sprite };
})();
