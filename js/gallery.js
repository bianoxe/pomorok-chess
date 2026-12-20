'use strict';
// A single cast travels between three arrangements. Coordinates are relative
// to a square stage, with its centre at (0,0) and a side length of 1000.
function createGallery({letters}) {

const {mix, clamp, ease, createPiece, reflect, sprite} = introStage;
const $ = s => document.querySelector(s);
const root = $('.gallery'), field = $('.display'), floor = $('.floor');
const beam = $('.beam'), wash = $('.wash'), ribbon = $('.ribbon');
const cast = [];
function add(parent, name, type='div') {
  const el = document.createElement(type);
  el.className = name;
  parent.append(el);
  return el;
}

// Each pose is [x, y, height, roll, pitch, swivel, opacity].
// The same poses run backwards. Hidden poses are also departure routes.
function place(type, z, depth, poses, ratio=1) {
  const el = add(field,type);
  const base = Math.max(...poses.filter(p=>p[6]!==0).map(p=>p[2]));
  el.style.width = base*ratio/10+'%';
  el.style.height = base/10+'%';
  el.style.zIndex = z;
  el.style.left = el.style.top = '50%';
  const stops = poses.map(([x,y,h,r=0,a=0,b=0,o=1])=>[x,y,h,r,a,b,o]);
  const item = {el, depth, base, ratio, stops, i:cast.length, pose:stops[0]};
  cast.push(item);
  return item;
}
function piece(name,z,d,play,puzzles,army,blur=0) {
  const item=place('form',z,d,[play,puzzles,army],.84);
  const lit=!blur && item.base>250;
  const model=createPiece(item.el,name,blur,item.base/1000,lit);
  if(lit) item.shine=model.querySelector('.shine');
  return item;
}
function shade(side) {
  const king=place('king-shadow',1,-.8,[
    [side*108,-52,660,side*33,0,0,.34],
    [side*196,126,218,side*46,0,0,0],
    [side*32,-25,735,side*28,0,0,side>0?.22:0]
  ],.59);
  const img=sprite('king'), canvas=add(king.el,'','canvas');
  canvas.width=270; canvas.height=520;
  const ctx=canvas.getContext('2d');
  img.decode().then(()=>{
    ctx.filter='blur(6px)';
    ctx.drawImage(img,20,23,230,474);
    ctx.filter='none';
    ctx.globalCompositeOperation='source-in';
    ctx.fillStyle='#203b5e';
    ctx.fillRect(0,0,270,520);
  });
  king.shadow=true;
}
shade(-1); shade(1);

const dark=piece('night-knight',14,.85,
  [-187,-77,535,-8,0,-11],[-395,-185,204,-23,9,-23,0],[-231,50,352,0,0,-6]);
const ivory=piece('knight',16,1.4,
  [159,24,600,7,0,8],[641,341,914,32,-9,29,0],[231,79,379,0,0,6]);
dark.horse=-1; ivory.horse=1;
piece('queen',9,.65,
  [15,-231,115,-30,0,55,0],[2,-77,526,0],[165,-89,420,0]);
piece('king',11,.95,
  [-13,512,947,26,0,-42,0],[-365,-121,184,-17,0,-18,.78],[0,-99,568,0]);
piece('bishop',7,-.5,
  [404,-76,113,27],[353,-4,170,14],[-165,-88,399,0],1.4);
piece('pawn',6,-1.1,
  [-36,-312,93,-26],[191,-249,96,28],[405,-26,234,8,0,0,0],3);
piece('night-pawn',20,1.95,
  [-358,250,168,-21],[-249,270,132,21],[-117,199,229,0]);
piece('pawn',21,2.18,
  [26,485,310,23,0,0,0],[329,380,85,-42,0,0,0],[120,228,230,0]);
piece('night-rook',5,-.95,
  [520,63,192,-29,0,0,0],[422,-165,106,21,0,0,0],[330,-41,302,0],2);
piece('rook',5,-1.1,
  [-368,245,101,29,0,0,0],[-379,143,92,28,0,0,0],[-327,-53,297,0],2.4);
piece('night-rook',24,3,
  [522,221,299,25],[570,322,329,-22],[645,427,563,39,0,0,0],6);

// Bake the four materials once. A gradient on every moving face otherwise
// forces dozens of gradient paints on the first flip in Chromium.
const textures={};
function texture(name,size,height,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=size;
  canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.scale(size,height);
  function fill(gradient,stops) {
    for(const [at,color] of stops) gradient.addColorStop(at,color);
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,1,1);
  }
  paint(ctx,fill);
  textures[name]=canvas;
}
for(const slate of [false,true]) {
  const material=slate?'graphite':'porcelain';
  texture(material,384,384,(ctx,fill)=>{
    fill(ctx.createLinearGradient(0,0,1,1),slate
      ? [[0,'#192535'],[.34,'#435b76'],[.54,'#233953'],[1,'#112034']]
      : [[0,'#acbed6'],[.34,'#edf4ff'],[.72,'#f9fcff'],[1,'#b1c4df']]);
    ctx.lineWidth=.012;
    ctx.strokeStyle=slate?'#e7f4ff90':'#ffffffca';
    ctx.strokeRect(0,0,1,1);
  });
  texture(material+'-edge',384,52,(ctx,fill)=>{
    fill(ctx.createLinearGradient(0,0,1,0),slate
      ? [[0,'#0b1929'],[.43,'#415573'],[.98,'#0d2038'],[1,'#91adcd']]
      : [[0,'#94a9c1'],[.28,'#e4edf6'],[.4,'#fff'],[.97,'#b1c0d6'],[1,'#e8f6ff']]);
    fill(ctx.createLinearGradient(0,0,0,1),[
      [0,'#ffffffa0'],[.1,'#ffffff00'],[.6,'#06142400'],[.64,'#07172dc7'],
      [.68,'#faffff'],[.77,'#a0b5d3'],[.81,'#07172da6'],[.86,'#06142400'],[1,'#07172d52']
    ]);
  });
}
texture('contact-shadow',128,128,(ctx,fill)=>{
  fill(ctx.createRadialGradient(.5,.5,0,.5,.5,.5),[[0,'#081528de'],[.57,'#19314f55'],[1,'#19314f00']]);
});
texture('reflection',96,96,(ctx,fill)=>{
  fill(ctx.createLinearGradient(0,.36,1,.64),[[.22,'#ffffff00'],[.51,'#ffffff85'],[.78,'#ffffff00']]);
});

// Silver-edged porcelain slabs. All six faces participate in a flip.
function tile(slate,z,d,puzzle,pedestal,contact) {
  const side=Math.sign(puzzle[0]);
  const item=place('tile'+(slate?' slate':''),z,d,[
    [side*65,-30+puzzle[1]*.22,15,side*50,side*215+60,side*96,0],
    puzzle,pedestal
  ]);
  const canvas=add(item.el,'block','canvas');
  item.block=canvas.getContext('2d',{willReadFrequently:true});
  item.material=slate?'graphite':'porcelain';
  item.contact=contact;
  return item;
}
tile(false,8,.65,[2,194,300,0,69,33],[165,124,218,0,75,32],true);
tile(true,10,.95,[-236,20,171,-11,57,33],[0,189,313,0,73,32]);
tile(false,13,.85,[-304,147,151,9,68,42],[-231,227,233,0,74,32]);
tile(true,15,1.4,[312,145,144,13,62,36],[231,270,248,0,74,32]);
tile(false,18,1.95,[207,-66,154,-13,61,25],[-117,315,175,0,73,32]);
tile(true,19,2.18,[-81,347,177,6,68,30],[120,346,178,0,73,32]);
tile(true,4,-.95,[327,-187,124,-22,52,33],[330,111,191,0,76,32]);
tile(false,4,-1.1,[-177,-193,134,17,49,34],[-327,98,188,0,76,32]);
tile(true,6,-.5,[-256,-299,94,29,42,23],[-165,113,210,0,75,32]);

const details=[
  [[-389,-68,17],[-129,-304,19],[-272,-218,22]],
  [[-78,322,29],[353,272,31],[-384,303,26]],
  [[205,-309,26],[116,-224,24],[267,-249,24]],
  [[352,284,13],[-345,283,14],[375,205,17]],
  [[376,12,22],[-387,41,18],[-379,-132,16]],
  [[-225,298,9],[94,-311,9],[86,-342,10]],
  [[-400,33,11],[308,91,10],[-225,-302,11]]
];
details.forEach((poses,i)=>place('gem form',i%2?23:6,i%2?2.3:-1.3,poses));
// Orthographic projection of the slab. A single bitmap per slab lets the
// compositor move it between repaints, even when the pieces are in motion.
function paintBlock(item,pitch,yaw,shine,contact) {
  const ctx=item.block;
  const id=[pitch,yaw,shine,contact].map(v=>v.toFixed(2)).join('/');
  if(item.frame===id) return;
  item.frame=id;
  const size=ctx.canvas.width, unit=size/1.6;
  ctx.resetTransform();
  ctx.clearRect(0,0,size,size);
  const turn=yaw*Math.PI/180, tilt=pitch*Math.PI/180;
  const cos=Math.cos(turn),sin=Math.sin(turn),flat=Math.cos(tilt);
  const height=.136*Math.sin(tilt);
  const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>
    [cos*x-sin*y,(sin*x+cos*y)*flat]);
  function basis(a,b,c,d,x,y) {
    ctx.setTransform(a*unit,b*unit,c*unit,d*unit,size/2+unit*x,size/2+unit*y);
  }
  for(let i=0;i<4;i++) {
    const [x,y]=corners[i], [u,v]=corners[(i+1)%4];
    if((u-x)*height>=0) continue;
    basis(u-x,v-y,0,height,x,y);
    ctx.drawImage(textures[item.material+'-edge'],0,-.01,1,1.01);
    ctx.fillStyle='rgba(11,30,56,'+Math.max(0,(x+u)*.14)+')';
    ctx.fillRect(0,0,1,1);
    ctx.fillStyle='#ffffff94';
    ctx.fillRect(0,0,.006,1);
  }
  const [x,y]=corners[0];
  basis(cos,sin*flat,-sin,cos*flat,x,y+(flat<0?height:0));
  ctx.drawImage(textures[item.material],0,0,1,1);
  ctx.globalAlpha=.4;
  ctx.drawImage(textures.reflection,.18+shine,0,.64,1);
  ctx.globalAlpha=contact;
  if(contact>0 && flat>0) ctx.drawImage(textures['contact-shadow'],.05,.05,.9,.9);
  ctx.globalAlpha=1;
}
function sizeBlocks() {
  const unit=field.clientWidth/1000;
  if(!unit) return;
  for(const item of cast) if(item.block) {
    const canvas=item.block.canvas;
    const pixels=Math.min(720,Math.ceil(item.base*unit*Math.max(2.35,devicePixelRatio*1.6)));
    if(canvas.width===pixels) continue;
    canvas.width=canvas.height=pixels;
    item.frame=null;
  }
}
new ResizeObserver(sizeBlocks).observe(field);

// Floor position and width, ribbon tilt, shape, visibility and base contact.
const lights=[
  [0,369,.94,-24,1,.8,1,0],
  [15,375,.68,32,.87,.57,.64,0],
  [0,385,1.08,-5,1.03,.58,.78,1]
];
let selected=0, lighting=lights[0], change, pulse=0, sweep=0;
function arrange(to,now,enter=false) {
  if(!enter && selected===to) return;
  const duration=enter?1180:1080;
  change={start:now,duration,from:lighting,glow:enter?0:sweep};
  for(const item of cast) {
    const {i,stops,horse,block}=item;
    const end=stops[to];
    const side=Math.sign(end[0])||1;
    const from=enter ? [end[0]*1.29,end[1]+(i%2?87:68),end[2]*(i%2?.56:1.22),
      end[3]+side*26,0,-side*49,0] : item.pose;
    const vanishing=end[6]===0, arriving=from[6]<.02;
    const lag=vanishing ? 0 : (arriving && !enter ? .07 : .005)+(i%5)*.034;
    if(enter) item.pose=from;
    item.path={
      from,end,lag,finish:vanishing ? .65+i%4*.05 : 1-(i%3)*.033,
      // Preserve a short tangent on interruption, then join the new arc.
      tangent:enter?null:item.velocity,
      arc:(horse?horse*52:block?side*49:side*(32+i%4*16))*Math.min(1,
        Math.hypot(from[0]-end[0],from[1]-end[1],from[2]-end[2])/300)
    };
    if(item.tangent?.some(v=>Math.abs(v)>.01)) item.path.lag=0;
    item.velocity=null;
  }
  selected=to;
}
function advance(item,u,dt) {
  const {from,end,lag,finish,tangent,arc}=item.path;
  const t=clamp((u-lag)/(finish-lag)), smooth=ease(0,1,t);
  const arch=16*t*t*(1-t)*(1-t);
  const amplitude=1;
  const inertial=t*Math.pow(1-t,6)*change.duration*(finish-lag)*amplitude;
  const p=from.map((v,k)=>mix(v,end[k],smooth)+(tangent?.[k]||0)*inertial);
  if(!tangent && from[6]===0) p[6]=end[6]*ease(0,.68,t);
  if(!tangent && end[6]===0) p[6]=from[6]*(1-ease(.03,.88,t));
  p[6]=clamp(p[6]);
  const lift=arch*amplitude*arc;
  p[0]+=lift*.64;
  p[1]-=Math.abs(lift)*(item.block ? .82 : 1.12)*ease(-310,-130,p[1]);
  p[2]+=lift*(item.horse ? .96 : .5);
  p[3]+=lift*.29;
  p[4]+=item.block?lift*.83:0;
  p[5]+=item.horse?lift*.31:0;
  if(t===1) item.velocity=null;
  else item.velocity=p.map((v,k)=>(v-item.pose[k])/dt);
  item.pose=p;
}
function draw(now,dt,time,x,y) {

  const u=change?clamp((now-change.start)/change.duration):1;
  const peak=Math.sin(Math.PI*u)**2;
  sweep=peak+(change?.glow||0)*(1-peak)*(1-ease(0,.5,u));
  if(change) lighting=change.from.map((v,i)=>mix(v,lights[selected][i],ease(0,1,u)));
  const [cx,cy,width,angle,wide,high,alpha,anchored]=lighting;
  const motion=1;
  const sway=Math.sin(time*.53)*motion;
  const drift=angle+x*4+sway*2;
  wash.style.transform=`translate3d(${-50+x*9+angle*.47}%,${-50+y*8}%,0) scale(${1.2+sweep*.54})`;
  beam.style.transform=`translate3d(${-50+x*18+sway*4+angle*.74}%,-50%,0) rotate(${31+drift*.64}deg)`;
  floor.style.transform=`translate3d(${-50+cx/10-x*1.35}%,${-50+cy/1.9}%,0) scale(${width},${.67+sweep*.3})`;
  ribbon.style.transform=`translate3d(${-50-x*1.1}%,${-50-y*1.2}%,0) rotate(${angle+sway*3+x*4}deg) scale(${wide},${high})`;
  ribbon.style.opacity=alpha*(1-sweep*.82);
  const age=Math.max(0,now-pulse);
  const tap=Math.sin(age*.014)*Math.exp(-age/280);
  for(const item of cast) {
    if(change) advance(item,u,dt);
    const {el,base,i,ratio,depth,block,shadow,shine}=item;
    let [px,py,h,r,pitch,turn,o]=item.pose;
    if(o<.002 || h<1) {if(!el.hidden) el.hidden=true;continue}
    if(el.hidden) el.hidden=false;
    const phase=time*(.66+(i%4)*.104)+i*2.4;
    // The paired bases lock to the pieces as the collection comes together.
    const bob=motion*(1-anchored*.76);
    const offset=depth*(1+tap*.08);
    px+=offset*(x*12+Math.cos(phase)*bob*2.1)+tap*item.depth*5;
    py+=offset*(y*8+Math.sin(phase)*bob*(block?5:3.5))-tap*item.depth*7;
    r+=depth*bob*(x*1.35+Math.sin(phase)*.83);
    if(shadow) r+=x*6+sway*2;
    const scale=h/base;
    const pos=`translate3d(${px/(base*ratio)*100-50}%,${py/base*100-50}%,0)`;
    el.style.transform=pos+` rotate(${r}deg) scale(${scale})`+
      (block?'':` perspective(1500px) rotateY(${turn+x*depth*3}deg) rotateX(${pitch-y*depth*1.4}deg)`);
    el.style.opacity=o.toFixed(3);
    if(block) {
      paintBlock(item,pitch-y*2.8,turn+x*2.4,x*.13+sweep*.05,
        (item.contact?1:anchored)*(1-sweep));
    }
    if(shine && shine.image.naturalWidth)
      reflect(shine,Math.round(87+x*73+Math.sin(phase)*motion*36+sweep*95+tap*22));
  }
  if(u===1) change=null;
}

const chapters=$('.chapters'), action=$('.action'), caption=$('.caption');
const modes=['Найти игру','Создать комнату','Выбрать бота','Настроить партию'];
const sections=[
  ['Играть','Онлайн','С другом','Против бота','На одном устройстве'],
  ['Задачи','Задача дня','Рейтинговые задачи','Тренировка'],
  ['Коллекция','Мои фигуры','Мои армии','Создать армию']
];
const entries=sections.map(([title,...items],i)=>{
  const section=add(chapters,'chapter');
  const heading=add(section,'heading','button');
  heading.textContent=title;
  heading.setAttribute('aria-label',title);
  const chars=letters(heading);
  chars.forEach((el,k)=>el.style.setProperty('--lag',k*21+'ms'));
  const fold=add(section,'fold');
  fold.id='group-'+i;
  heading.setAttribute('aria-controls',fold.id);
  heading.onclick=()=>expand(i);
  const list=add(fold,'choices');
  const choices=items.map((label,k)=>{
    const b=add(list,'choice','button');
    add(b,'','span').textContent=label;
    b.style.setProperty('--lag',95+58*k+'ms');
    b.setAttribute('aria-pressed',false);
    b.onclick=()=>{
      for(const btn of choices) btn.setAttribute('aria-pressed',b===btn);
      if(i===0) showAction(modes[k]);
      accent(b,k);
    };
    return b;
  });
  return {section,heading,fold,choices,chars};
});
function showAction(text) {
  action.inert=!text;
  action.classList.toggle('visible',!!text);
  if(!text || text===action.getAttribute('aria-label')) return;
  action.setAttribute('aria-label',text);
  const prev=caption.lastElementChild;
  const next=add(caption,'','span');
  next.textContent=text;
  const duration=460;
  caption.style.width=next.offsetWidth+'px';
  if(prev) prev.animate([{transform:'translateY(-105%)',opacity:0}],
    {duration:duration*.72,easing:'ease-in',fill:'forwards'}).onfinish=()=>prev.remove();
  next.animate([{transform:'translateY(105%)',opacity:0},{transform:'none',opacity:1}],
    {duration,easing:'cubic-bezier(.21,.76,.23,1)'});
}
new ResizeObserver(()=>{
  if(caption.lastElementChild) caption.style.width=caption.lastElementChild.offsetWidth+'px';
}).observe(action);

let open=-1;
function expand(index,reset=false) {
  open=open===index?-1:index;
  root.classList.toggle('expanded',open>=0);
  entries.forEach(({section,fold,heading,choices},i)=>{
    const active=open===i;
    heading.setAttribute('aria-expanded',active);
    section.classList.toggle('open',active);
    fold.inert=!active;
    if(!active) for(const b of choices) b.setAttribute('aria-pressed',false);
  });
  showAction(null);
  if(reset) return;
  if(open>=0) arrange(index,performance.now());
}
function accent(button,i) {
  pulse=performance.now();
  const el=button.querySelector('svg,span:not(.fill,.caption)')||button;
  el.animate([{scale:'.88'},{scale:'1.06',offset:.54},{scale:'1'}],
    {duration:420,easing:'cubic-bezier(.22,.68,.22,1)'});
}
document.querySelectorAll('.tools button').forEach((btn,i)=>btn.onclick=()=>accent(btn,i));
action.onclick=()=>accent(action,4);
function enter(now) {
  root.hidden=false;
  expand(-1,true);
  sizeBlocks();
  pulse=-10000;
  arrange(0,now,true);
  entries.forEach(({chars},i)=>chars.forEach((el,k)=>{
    el.animate([
      {transform:'translateY(76%) rotate(8deg) scaleY(.52)',opacity:0},
      {transform:'translateY(-3%) rotate(-.5deg)',opacity:1,offset:.72},
      {transform:'none',opacity:1}
    ],{duration:610,delay:140+i*93+k*26,fill:'backwards',easing:'cubic-bezier(.19,.74,.24,1)'});
  }));
  [...root.querySelectorAll('.brand,.tools button'),$('.audio')].forEach((btn,i)=>{
    btn.animate([{opacity:0,translate:'0 '+(i===5?'14px':'-14px')},{opacity:1,translate:'none'}],
      {duration:575,delay:340+i*53,fill:'backwards',easing:'cubic-bezier(.19,.87,.22,1)'});
  });
}
function key(e) {
  if(e.key==='Escape' && open>=0) {
    entries[open].heading.focus({preventScroll:true});
    expand(open);
    return true;
  }
  const focus=document.activeElement;
  const buttons=[...chapters.querySelectorAll('button')].filter(b=>!b.closest('[inert]'));
  const index=buttons.indexOf(focus);
  const next={ArrowDown:index+1,ArrowUp:index<0?-1:index-1,Home:0,End:buttons.length-1}[e.key];
  if(next!==undefined) {
    e.preventDefault();
    buttons[(next+buttons.length)%buttons.length].focus({preventScroll:true});
    return true;
  }
  return false;
}
return {enter,draw,key,root,impact:()=>{pulse=performance.now()}};
}
