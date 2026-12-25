'use strict';

// Render any frame directly. Scrubbing, slow motion and the player's move share
// the same choreography. Coordinates below use 100 units per square.
function createPassStage(arena,board,rules,reduced) {
  const canvas=document.createElement('canvas');
  canvas.className='pass-film';
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  // Reuse the shadowed sprite for all instances of a piece, including the
  // stationary armies behind a demonstration. Leave room around it for blur.
  const cached=new Map();
  function stamp(img) {
    if (!cached.has(img)) {
      const tile=document.createElement('canvas');
      tile.width=tile.height=240;
      const brush=tile.getContext('2d');
      brush.shadowColor='#08224675';
      brush.shadowOffsetY=8;
      brush.shadowBlur=8;
      brush.drawImage(img,24,24,192,192);
      cached.set(img,tile);
    }
    return cached.get(img);
  }
  const sprites={};
  for (const id of ['wÆ','bÆ','wК','bК','wР','bР','wD','wW','bB','bI','bT','bW','wJ','bJ','wM','wS','bD','wO','wП','wR','wN','wB','wK','bK','bR','bN','bP','wT','wL','wI','wQ','wP','bL','bQ']) {
    const img=sprites[id]=new Image();
    img.src=board.image(id);
  }
  // SVG fragments share the game's artwork while the axle stays fixed on the stand.
  for (const part of ['blade','stand']) {
    const img=sprites[part]=new Image();
    img.src=sprites.wП.src+'#'+part+'-only';
  }
  const gold='#ffe16a',green='#51ffc3',red='#ff625a',blue='#66eaff',ink='#102e54';
  const clamp=n=>Math.max(0,Math.min(1,n));
  const ease=n=>clamp(n)**2*(3-2*clamp(n));
  const sq=i=>typeof i==='number'?i:rules.sqIndex(i);
  const point=i=>[(sq(i)%8+.5)*100,((sq(i)>>3)+.5)*100];
  const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
  const arc=Math.PI*2;
  let beat=0,clock=0;
  function at([x,y],fn,scale=1,angle=0,alpha=1) {
    if (scale<=0 || alpha<=0) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(scale,scale);
    ctx.globalAlpha*=clamp(alpha);
    fn();
    ctx.restore();
  }
  function paint(fill,stroke,width) {
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function disc(p,r,fill,stroke,width) {
    ctx.beginPath();ctx.arc(...p,r,0,arc);paint(fill,stroke,width);
  }
  function line(points,stroke,width,fill) {
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    paint(fill,stroke,width);
  }
  function tile(i,color,amount=1,dashed=false) {
    at(point(i),()=>{
      ctx.beginPath();ctx.roundRect(-44,-44,88,88,15);
      paint(color+'46',ink+'ad',10);
      if(dashed) ctx.setLineDash([12,10]);
      paint(null,color,6);
    },.93+.06*beat,0,amount);
  }
  function route(a,b,color,amount=1,arrow=false,alpha=1,inset=30) {
    const start=point(a),end=point(b),dx=end[0]-start[0],dy=end[1]-start[1];
    const w=Math.hypot(dx,dy)*clamp(amount);
    if (w<35) return;
    at(start,()=>{
      const path=[[inset,0],[w,0]];
      line(path,ink+'99',20);
      line(path,color,13);
      ctx.setLineDash([5,21]);ctx.lineDashOffset=-clock*85;
      line(path,'#fff',5);ctx.setLineDash([]);
      if(arrow) {
        const tip=[[w-12,-19],[w+11,0],[w-12,19]];
        line(tip,ink,19);line(tip,color,10);
      }
    },1,Math.atan2(dy,dx),alpha);
  }
  function target(i,color,amount=1) {
    at(point(i),()=>{
      disc([0,0],22,ink+'be');
      disc([0,0],15,color,'#fff',4);
    },(.9+.12*beat)*amount);
  }
  function badge(i,kind,amount=1,center=false) {
    const [x,y]=point(i);
    at(center?[x,y]:[x+(x>700?-35:35),y+(y<90?32:-33)-beat*4],()=>{
      const c={ok:green,no:red,question:gold,danger:red,back:blue}[kind];
      disc([0,2],25,ink,ink,5);disc([0,-1],23,c,'white',3);
      if(kind==='ok') line([[-12,-1],[-4,7],[12,-10]],ink,7);
      if(kind==='no') for(const d of [-1,1]) line([[-9,9*d],[9,-9*d]],'white',7);
      if(['question','danger','back'].includes(kind)) {
        ctx.fillStyle=ink;ctx.font='900 34px Arial';ctx.textAlign='center';
        ctx.fillText({question:'?',danger:'!',back:'↶'}[kind],0,11);
      }
    },amount);
  }
  function man(id,p,size=1,rot=0,alpha=1,squash=0) {
    const img=sprites[id];
    if(!img?.naturalWidth) return;
    at(p,()=>{
      ctx.scale(1+squash,1-squash);
      if (motion.phone.matches) {
        ctx.drawImage(stamp(img),-60,-60,120,120);
        return;
      }
      ctx.shadowColor='#08224675';ctx.shadowOffsetY=4;ctx.shadowBlur=4;
      ctx.drawImage(img,-48,-48,96,96);
    },size,rot,alpha);
  }
  function burst(i,t,color) {
    if(t<=0 || t>=1 || reduced.matches) return;
    const radius=1-(1-t)**3;
    at(point(i),()=>{
      disc([0,0],19+60*radius,null,color,7*(1-t));
      for(let j=0;j<16;j++){
        const a=j*arc/16,r=(54+j%4*15)*radius;
        at([Math.cos(a)*r,Math.sin(a)*r+t*t*24],()=>{
          line([[0,-11],[3,-3],[9,0],[3,3],[0,11],[-3,3],[-9,0],[-3,-3],[0,-11]],ink+'aa',2,j%3?color:'white');
        },1-t*.55,a+t*4);
      }
    },1,0,1-t*t);
  }
  // Each fragment retains its own section of the captured sprite.
  function shatter(id,i,t) {
    if(t>=1) return;
    if(reduced.matches) {man(id,point(i),1,0,1-t);return}
    const [x,y]=point(i);
    for(let j=0;j<8;j++){
      const a=j*arc/8,dx=Math.cos(a),dy=Math.sin(a);
      at([x+dx*55*t,y+(dy*45-26)*t+78*t*t],()=>{
        ctx.beginPath();ctx.moveTo(0,0);
        ctx.arc(0,0,75,a-arc/16,a+arc/16);ctx.closePath();ctx.clip();
        man(id,[0,0]);
      },1-.75*t,(j%2?1:-1)*1.6*t,1-t*t);
    }
  }
  // Draw the engine's actual target squares. Keep the outline aligned while the ripple moves.
  function shock(center,age,pulse=0) {
    if (age<0) return;
    const cells=rules.abilityArea('wT',center);
    const alpha=reduced.matches?1:ease(age*3);
    const centerPoint=point(center);
    for (const cell of cells) {
      at(point(cell),()=>{
        ctx.beginPath();
        ctx.roundRect(-48,-48,96,96,7);
        paint('#ffbf5552','#ffce6c',3);
      },1,0,alpha);
    }
    const wave=pulse || (!reduced.matches && age<.55?clamp(age/.55):0);
    if (wave<=0 || wave>=1) return;
    ctx.save();
    ctx.beginPath();
    for (const cell of [...cells,center]) {
      const [x,y]=point(cell);
      ctx.rect(x-50,y-50,100,100);
    }
    ctx.clip();
    at(centerPoint,()=>{
      const radius=28+183*ease(wave);
      disc([0,0],radius,null,'#ffb744',11);
      disc([0,0],radius,null,'#fff0aa',4);
    },1,0,Math.sin(Math.PI*wave)*.72);
    ctx.restore();
  }
  function dizzy(i,age) {
    if(age<0) return;
    const [x,y]=point(i);
    at([x,y-35],()=>{
      ctx.beginPath();ctx.ellipse(0,0,37,9,0,0,arc);paint(null,'#ffe586',4);
      for(let j=0;j<3;j++) {
        const angle=clock*3+j*arc/3;
        at([37*Math.cos(angle),9*Math.sin(angle)],()=>{
          const points=Array.from({length:11},(_,k)=>{
            const r=k%2?7:15,a=k*arc/10-arc/4;
            return [Math.cos(a)*r,Math.sin(a)*r];
          });
          line(points,'#6e3a10',3.4,'#ffda38');
          line([[-5,-2],[-2,-3],[0,-8]],'#fff8c3',2.2);
        },.93+.18*Math.sin(angle),angle*.5);
      }
    },reduced.matches?1:ease(age*5));
  }
  function promotionChoices(t) {
    for(const [j,id] of ['wQ','wR','wB','wN'].entries()) {
      const k=reduced.matches?1:ease((t-.68-j*.63)*4);
      at([250+j*100,420],()=>{
        ctx.beginPath();ctx.roundRect(-45,-45,90,90,18);
        paint('#173760','#ffda60',5);
        man(id,[0,-2],.89);
      },k);
    }
  }
  function drawMotion(m,u,id,trailOnly=false,horse=false) {
    const start=point(m.from),end=point(m.to),cross=m.cross!=null;
    const mid=cross?point(m.cross):null;
    const saw=id==='wП' && !reduced.matches ? motion.sawPose((u-.1)/.55,end[0]-start[0],end[1]-start[1]) : null;
    const wind=Math.sin(Math.PI*clamp(u/.15));
    const f=clamp((u-.13)/.39),g=clamp((u-.52)/.39);
    const p=cross?(u<.52?mix(start,mid,f*f*(2-f)):mix(mid,end,g+g*g*(1-g))):
      mix(start,end,saw?.progress??ease((u-.1)/.55));
    const landing=cross?.91:.65;
    const bounce=Math.sin(Math.PI*clamp((u-landing)/.19));
    const angle=Math.atan2(end[1]-start[1],end[0]-start[0]);
    if(saw) p[1]-=100*saw.lift;
    if (horse && !reduced.matches) p[1]-=48*Math.sin(Math.PI*ease((u-.1)/.55));
    if((id==='wJ'||id==='wM') && !reduced.matches && u>0 && u<.65) {
      const jump=Math.abs((end[0]-start[0])*(end[1]-start[1]))===20000;
      p[1]-=Math.sin(Math.PI*ease((u-.1)/.55))*(jump?56:12);
    }
    if(id==='wI' && !reduced.matches && u>0 && u<.8) {
      // Let the pedestrian lean into each diagonal step, including retreats.
      const stride=Math.sin(Math.PI*ease((u-.1)/.55));
      p[1]-=stride*12;
    }
    if(trailOnly && saw) return;
    if(trailOnly && id[1]!=='К' && !reduced.matches && u>.14 && u<landing+.16) {
      const len=Math.min(Math.hypot(p[0]-start[0],p[1]-start[1]),170);
      at(p,()=>{
        const l=ctx.createLinearGradient(-len,0,0,0);
        l.addColorStop(0,m.launch?'#ff6d0000':'#33ffc200');l.addColorStop(1,m.launch?'#ff8423':'#19ffbbdf');
        ctx.fillStyle=l;ctx.fillRect(-len,-27,len,54);
        for(let j=-1;j<2;j++) line([[-len*(j?.62:1),j*21],[-8,j*21]],j?'white':m.launch?gold:green,6);
      },1,angle,clamp((landing+.16-u)*5));
    }
    if(trailOnly) return;
    const k=reduced.matches?0:1;
    const morph=m.promo?ease((u-.7)*3.6):0;
    const spin=id==='wJ'?Math.sin(arc*ease((u-.05)/.68))*.32*k:0;
    if(id[1]==='К' && k && morph<1) {
      // Shift the boulder's weight before it settles onto its broad face.
      const stride=Math.sin(Math.PI*ease((u-.1)/.55));
      p[1]-=stride*10;
      man(id,p,1-morph,(Math.sign(end[0]-start[0])||1)*(.15*stride-.09*wind-.06*bounce),1,bounce*.05);
    } else if(saw) {
      // Rotate around the blade axle at 104/240 of the image height.
      at(p,()=>{
        at([0,-6.4],()=>man('blade',[0,6.4]),1,arc*saw.turn);
        man('stand',[0,0]);
      },saw.scale);
    } else if(morph<1) man(id,p,(1+.05*wind*k)*(1-morph),spin-.09*wind*k,1,(wind*.14+bounce*.1)*k);
    if(m.promo) {
      man(id[0]+m.promo.toUpperCase(),p,morph*(1+.16*Math.sin(Math.PI*morph)));
      burst(m.to,(u-.79)*1.6,gold);
    }
    if(cross) {
      const glow=clamp(1-Math.abs(u-.52)*4);
      at(p,()=>{
        ctx.beginPath();ctx.moveTo(-17,35);ctx.lineTo(-17,10);
        ctx.arc(0,10,17,Math.PI,arc);ctx.lineTo(17,35);
        ctx.shadowBlur=14;ctx.shadowColor=gold;paint('#ffda6477',gold,6);paint(null,'white',2);
      },1,0,glow);
      burst(m.cross,(u-.48)*2,gold);
    }
    if(id[1]!=='К') burst(m.to,(u-landing)*2.3,green);
    return p;
  }
  // Keep the overlay seekable: recompute its animation from the frame time,
  // but calculate the donors and legal moves only once per position.
  const fields=new WeakMap();
  function quietField([x,y]) {
    const left=Math.max(4,x-250),top=Math.max(4,y-250);
    ctx.beginPath();
    ctx.roundRect(left,top,Math.min(796,x+250)-left,Math.min(796,y+250)-top,17);
    paint('#8849ff14','#7932d598',5);
  }
  function copyBeam(pos,center,amount=1) {
    const control=jokerArc(pos,center);
    const along=t=>mix(mix(pos,control,t),mix(control,center,t),t);
    at([0,0],()=>{
      const stroke=(offset,color,width)=>{
        ctx.beginPath();
        ctx.moveTo(pos[0],pos[1]+offset);
        ctx.quadraticCurveTo(control[0],control[1]+offset,center[0],center[1]+offset);
        paint(null,color,width);
      };
      stroke(3,'#50209932',17);
      stroke(0,'#9139ef85',12);
      stroke(-2,'#edceffb3',4);
      if(!reduced.matches) disc(along(((clock+.18)%1.65)/1.65),6,'#fff9','#b86aff99',3);
    },1,0,amount);
    return along;
  }
  function jokerField(s,t,u) {
    const m=s.move;
    if(m?.captured==='wJ' && u>=.49) return;
    let field=fields.get(s);
    if(!field) {
      const from=s.pos.board.lastIndexOf('wJ');
      if(from<0) return;
      const to=m?.from===from?m.to:from;
      const old=rules.jokerDonors(s.pos.board,from);
      const current=m?rules.jokerDonors(s.after.board,to):old;
      const reach=s.reach?rules.legalMoves({...s.pos,turn:'w'}).filter(move=>move.from===from):[];
      // In the two-Joker example only the right one is the subject of the lesson.
      const others=[];
      s.pos.board.forEach((piece,i)=>{
        if(i!==from && piece==='wJ') others.push({at:point(i),sources:rules.jokerDonors(s.pos.board,i)});
      });
      fields.set(s,field={from,to,old,current,reach,others,donors:[...new Set([...old,...current])]});
    }
    const {from,to,old,current,reach}=field;
    const travel=m?.cross!=null?ease((u-.13)/.78):ease((u-.1)/.55);
    const center=mix(point(from),point(to),travel);
    const grow=reduced.matches?1:s.grow?ease((t-(s.fieldAt??0))/.83):s.arrival?ease(t/.55):1;
    const purple='#b28bff';
    const [x,y]=center,radius=250*grow;
    // Keep the full range readable even before the narrated reveal.
    const gems=new Map();
    for(const other of field.others) {
      quietField(other.at);
      for(const i of other.sources) {
        copyBeam(point(i),other.at);
        gems.set(i,[point(i),1]);
      }
    }
    if(s.noField || grow<1) quietField(center);
    const left=Math.max(5,x-radius),top=Math.max(5,y-radius);
    const right=Math.min(795,x+radius),bottom=Math.min(795,y+radius);
    if(s.study && !s.noField && grow>0) {
      ctx.beginPath();
      ctx.rect(0,0,800,800);
      ctx.rect(left,top,right-left,bottom-top);
      ctx.fillStyle='rgba(16,34,72,'+(.23*grow)+')';
      ctx.fill('evenodd');
    }
    if(!s.noField && grow>0) at([left,top],()=>{
      ctx.beginPath();
      ctx.roundRect(0,0,right-left,bottom-top,17);
      paint('#8849ff2b','#4b208e',10);
      paint(null,purple,6);
      ctx.setLineDash([13,20]);ctx.lineDashOffset=-clock*27;
      paint(null,'#f2eaff',3);
    },1,0,grow);
    if(s.grow && !s.study) for(const delta of [[200,0],[-200,0],[0,200],[0,-200]]) {
      const p=[x+delta[0]*grow,y+delta[1]*grow];
      line([center,p],purple,7);
      disc(p,9,'white','#583391',4);
    }
    for(const {to:i} of reach) {
      const distance=Math.hypot(point(i)[0]-x,point(i)[1]-y)/100;
      if(s.study) {
        // A step is always available. Only the extra destinations depend
        // on nearby pieces, so show those separately as the example unfolds.
        const step=distance<1.5;
        const delay=step ? (s.stepAt??0) : (s.copyAt??.55)+distance*.09;
        const amount=reduced.matches?1:ease((t-delay)*3.5);
        tile(i,step?blue:green,amount*(step ? .76 : 1));
        continue;
      }
      const amount=reduced.matches?1:ease((t-.32-distance*.075)*4);
      if(s.pos.board[i]) tile(i,blue,amount);
      else target(i,blue,amount*.78);
    }
    if(s.askTarget) tile(s.askTarget,gold,ease(t*4));
    if(s.denied) tile(s.denied,red,ease(t*4));
    if(s.jumpTo) {
      const to=sq(s.jumpTo),corner=horseCorner(from,to);
      const elapsed=t-(s.jumpAt??0);
      route(from,corner,green,ease(elapsed*2.3));
      route(corner,to,green,ease((elapsed-.46)*3));
      tile(to,green,ease((elapsed-.7)*4));
    }
    let ghost=0;
    if(s.whatIf) {
      ghost=s.reject?1-ease((t-2.52)/.65):ease((t-.85)/.78);
      tile('f6',s.reject?red:purple,ghost);
      route('h6','f6',s.reject?red:blue,ghost);
    }
    const moving=m && m.from!==from && old.includes(m.from) && current.includes(m.to);
    for(const i of field.donors) {
      // Follow a moving donor instead of drawing a second beam at its destination.
      if(moving && i===m.to && !old.includes(i)) continue;
      let amount=old.includes(i)?1-travel:0;
      if(current.includes(i)) amount+=travel;
      let pos=point(i);
      if(m && i===m.from) {
        pos=mix(pos,point(m.to),travel);
        if(moving) amount=1;
      } else if(m && i===m.to && !old.includes(i)) pos=mix(point(m.from),pos,travel);
      if(s.shift && sq(s.shift[1])===i) pos=mix(point(s.shift[0]),pos,ease((t-.34)*1.5));
      const along=copyBeam(pos,center,amount);
      if(s.copyLine) {
        // The diamond travels from the piece lending its move to the Joker.
        const q=reduced.matches?1:ease((t-.54)/1.15);
        const path=along(q);
        const visible=reduced.matches?1:ease(t*3)*(1-ease((t-2.1)/.55));
        at(path,()=>line([[0,-17],[14,0],[0,17],[-14,0],[0,-17]],'#fff',5,'#873eed'),1,0,visible);
        tile(from,gold,reduced.matches?1:ease((t-1.5)*4));
      }
      if(!gems.has(i)) gems.set(i,[pos,amount]);
    }
    if(s.threat) {
      const alpha=s.whatIf?ghost:m?ease((u-.6)*3):1;
      route(...s.threat,red,1,false,alpha);
      tile(s.threat[1],red,alpha);
    }
    // Draw these badges above the sprites. The illegal rook capture is
    // only a translucent preview: it never changes the engine position.
    return ()=>{
      if(s.whatIf && ghost) {
        man('bR',mix(point('h6'),point('f6'),ghost),1,0,.86);
        if(s.reject) badge('f6','no',ease(t*3));
      }
      for(const [[cx,cy],amount] of gems.values()) {
        at([cx+32,cy-32],()=>{
          const diamond=[[0,-20],[18,0],[0,20],[-18,0],[0,-20]];
          line(diamond,'#462481',8,'#843bf6');
          line(diamond,'#f8edff',3);
          line([[0,-9],[0,9]],'white',4);
          line([[-8,0],[8,0]],'white',4);
        },amount*.76);
      }
      if(s.stored) at(point(s.stored),()=>{
        disc([32,30],24,'#e9d9ff','#452173',5);
        man('bN',[32,30],.47);
      });
      if(s.outside) s.outside.forEach((i,j)=>badge(i,'no',ease((t-.43-j*.36)*4)));
      if(s.denied) badge(s.denied,'no',ease((t-.46)*4),true);
      if(s.askTarget) badge(s.askTarget,'question',ease((t-.35)*4));
      if(s.threat) badge(s.threat[1],'danger',s.whatIf?ghost:m?ease((u-.6)*3):1);
    };
  }
  // The gold rim always belongs to the last piece in the real stack.
  function mealIcons(stack,p,scale=1,age=2) {
    if(!stack?.length) return;
    const end=stack.length-1;
    const x=Math.max(19+end*17,Math.min(781-end*17,p[0]));
    const y=Math.max(19,p[1]-44);
    stack.forEach(({piece},i)=>{
      const top=i===end;
      const jump=top && !reduced.matches?Math.sin(Math.PI*clamp(age*2.3)):0;
      at([x+(i-end/2)*34,y],()=>{
        disc([0,0],18,top?'#fff5ce':'#f7ebff','#47246b',5);
        disc([0,0],17,null,top?'#ffbc27':'#cc99fc',4);
        man(piece,[0,0],.32);
      },scale*(1+.29*jump));
    });
  }
  function drawMeal(s,u) {
    const {pos,move:m,after}=s;
    const a=point(m.from),b=point(m.to),stationary=m.enter;
    const cross=m.cross!=null;
    const source=m.enter?m.to:m.from;
    const dest=m.to;
    const food=m.enter?m.from:cross?m.cross:m.to;
    const id=pos.board[food];
    const start=point(food);
    const k=reduced.matches?0:1;
    const jump=Math.abs((b[0]-a[0])*(b[1]-a[1]))===20000;
    const path=ease((u-.08)/(cross?.82:.56));
    const p=stationary?[...b]:mix(a,b,path);
    if(!stationary) p[1]-=k*Math.sin(Math.PI*path)*(jump?63:cross?3:15);
    const contact=cross?1.01:.55;
    const progress=ease((u-contact+.1)/.49);
    const open=Math.sin(Math.PI*ease((u-contact+.29)/.73));
    const gulp=Math.sin(Math.PI*ease((u-contact-.24)/.27));
    const mouth=[p[0],p[1]+4];
    const fly=m.enter?ease((u-.06)/.77):progress;
    const q=mix(start,mouth,fly);
    q[1]-=Math.sin(Math.PI*fly)*k*(jump||cross?63:29);
    const scale=1-ease((fly-.2)/.8);
    const bite=()=>{
      if(!scale) return;
      man(id,q,scale,Math.sin(fly*Math.PI)*.27*k);
      if(id==='wM') mealIcons(pos.meals?.[food],q,scale);
    };
    if(cross && u<.76) bite();
    man('wM',p,1+.12*open*k,(b[0]-a[0])*.00021*open*k,1,(.17*gulp-.15*open)*k);
    if(!cross || u>=.76) bite();
    if(cross) burst(m.cross,(u-.45)*1.75,gold);
    const changedAt=contact+.3;
    const done=u>=changedAt;
    mealIcons(done?after.meals?.[dest]:pos.meals?.[source],p,1,u-changedAt);
    burst(dest,(u-(contact+.31))*1.8,m.swallow||m.enter?gold:green);
  }

  function mezhnikOverlay(s,t,u,extra) {
    const {pos,move:m}=s;
    const special=m?.enter||m?.eat;
    const phase=m?ease((u-.85)*3.5):1;
    const animate=reduced.matches?1:ease((t-.18)*3);
    if(s.marks) {
      const from=sq(s.marks);
      s.options??=rules.legalMoves({...pos,turn:'w'}).filter(move=>move.from===from);
      tile(from,gold);
      for(const [j,move] of s.options.entries()) {
        const size=reduced.matches?1:ease((t-j*.025)*4);
        if(pos.board[move.to]) tile(move.to,blue,size);
        else target(move.to,blue,.78*size);
      }
    }
    if(s.rays) for(const [j,[from,to]] of s.rays.entries()){
      const color=s.quiet||j?gold:red;
      route(from,to,color,1,false,phase);
      tile(to,color,phase);
    }
    if(s.cover) {
      const blocked=ease((u-.46)*4);
      route('a8','h8',red,1,false,1-blocked);
      route('a8','g8',red,1,false,blocked);
      tile('h8',red,1-blocked);
    }
    return movingPoint=>{
      for(const [key,stack] of Object.entries(pos.meals||{})) {
        const i=+key;
        if(special && (m.from===i||m.to===i)) continue;
        const fade=s.drop?1-ease((u-.44)*3.2):1;
        mealIcons(stack,i===m?.from && movingPoint?movingPoint:point(i),fade*(s.arrival?ease((t-.46)*3):1));
        if(s.inspect) {
          const cx=point(i)[0]>490?242:400, cy=point(i)[1]<260?585:137;
          const w=stack.length*79+34;
          at([cx,cy],()=>{
            ctx.beginPath();ctx.roundRect(-w/2,-46,w,95,34);
            paint('#352052ed','#f1dbff',5);
            for(const [j,{piece}] of stack.entries()) {
              const last=j===stack.length-1;
              const pop=reduced.matches?1:ease((t-.17*j)*4);
              at([(j-(stack.length-1)/2)*79,0],()=>{
                disc([0,0],33,last?'#fff2c5':'#f6eaff',last?'#ffbd21':'#bc88ff',6);
                man(piece,[0,1],.63);
              },pop*(last?1+.05*beat:1));
            }
          },animate);
        }
      }
      if(s.rays && !s.quiet) badge(s.rays[0][1],'danger',phase);
      if(s.trapped) for(const square of ['g8','g7','h7']) tile(square,red,phase*.75);
    };
  }
  // Use the legal moves to distinguish steps from construction, including while in check.
  // Wall animation is computed from local time so that seeking also rewinds the queue.
  function wallScene(s,t,u,extra) {
    const {pos,move:m}=s;
    const moving=m?.wall;
    const center=typeof s.ring==='string'?sq(s.ring):pos.board.indexOf('wD');
    const changed=m?ease((u-(moving==='build' ? .68 : .52))*4.6):0;
    const danger=s.expose?ease((t-1.45)*1.4)*(1-ease((t-4.15)*1.7)):0;
    const fade=reduced.matches?1:ease((t-.1)*3);
    const marking=s.ring||s.walk;
    const moves=extra.walls||(marking?(s.wallMoves??=rules.legalMoves(pos).filter(x=>x.from===center)):[]);
    const show=m && !s.followWall && pos.board[m.from]==='wD'?1-ease((u+.08)*3.8):1;
    const warm='#ffaf63';
    if(s.frame || s.ring) {
      const [cx,cy]=s.followWall?mix(point(center),point(m.to),ease((u-.1)/.55)):point(center);
      at([cx,cy],()=>{
        ctx.beginPath();ctx.roundRect(-246,-246,492,492,20);
        paint('#ffd97514',ink+'9f',12);paint(null,gold,6);
        if(s.ring) {
          ctx.beginPath();ctx.roundRect(-151,-151,302,302,18);
          ctx.setLineDash([14,12]);paint(null,ink+'b5',6);paint(null,gold,3);
        }
      },reduced.matches?1:.6+.4*ease(t*2),0,fade*show);
      if(!s.followWall) for(const i of rules.abilityArea(pos.board[center],center)) {
        at(point(i),()=>{ctx.beginPath();ctx.roundRect(-45,-45,90,90,12);paint('#ffd96447')},1,0,fade*show);
      }
    }
    function rays(list,alpha) {
      if(!list || alpha<=0) return;
      for(const [a,b,tone] of list) {
        const color=tone==='safe'?green:tone==='warn'?gold:red;
        route(a,b,color,reduced.matches?1:ease(t*2.2),false,alpha);
        tile(b,color,alpha);
      }
    }
    rays(s.lines,(1-changed)*(1-danger));
    rays(s.then,changed);
    if(s.expose) rays([s.expose],danger);
    for(const [j,move] of moves.entries()) {
      const i=move.to;
      const f=show*(reduced.matches?1:ease((t-.18-.018*j)*5));
      if(move.wall==='build' && (s.ring || extra.walls)) {
        const hot=extra.hover===i || extra.help?.includes(i);
        at(point(i),()=>{
          disc([0,0],31,hot?green:'#fff5d7',ink,3);
          man('wW',[0,0],.54);
        },(hot?1.13:.84+.055*beat)*f);
      } else if(move.wall==='remove'||move.wall==='step') tile(i,move.wall==='remove'?warm:green,f);
      else if(!move.wall && s.walk) target(i,blue,f*.8);
    }
    if(s.pawnHits) for(const i of ['f1','h1']) route('g2',i,red,ease(t*2.5),true);
    if(s.spot) tile(s.spot,gold,fade,true);
    if(s.denied) tile(s.denied,red,fade);
    if(s.cage) s.cage.forEach((i,j)=>tile(i,red,ease((t-j*.28)*3)));
    return {
      brick(i) {
        if((moving==='remove'||moving==='step') && m.to===i && u>=.44) {
          shatter('wW',i,(u-.44)/.38);burst(i,(u-.44)*1.95,warm);return true;
        }
        return false;
      },
      opacity(i) {return s.expose && i===sq(s.lines[0][1])?1-danger*.88:1},
      action() {
        const k=reduced.matches?0:1;
        const src=point(m.from),dest=point(m.to),wind=Math.sin(Math.PI*clamp((u+.05)*2.1))*k;
        man(pos.board[m.from],src,1,-.1*wind,1,.13*wind);
        if(moving==='remove') {
          route(m.from,m.to,warm,ease(u*2.5),false,1-ease((u-.44)*4));return;
        }
        const v=ease((u-.08)/.6);
        const p=mix(src,dest,v),rise=Math.sin(Math.PI*v)*k;
        p[1]-=Math.min(105,Math.min(src[1],dest[1])*.68)*rise;
        const bounce=Math.sin(Math.PI*clamp((u-.68)/.23))*k;
        at(dest,()=>disc([0,29],28,'#0d204448'),v,0,1-ease((u-.68)*4));
        man('wW',p,.46+.54*v,-.48*rise,ease((u-.04)*6),.2*bounce);
        burst(m.to,(u-.68)*1.9,gold);
      },
      front() {
        if(s.dangerAt) badge(s.dangerAt,'danger',fade);
        if(s.alarm) badge(s.alarm,'danger',changed);
        if(s.expose) badge(s.expose[1],'danger',danger);
        if(s.denied) badge(s.denied,'no',ease((t-.48)*3),!pos.board[sq(s.denied)]);
        if(s.cage) s.cage.forEach((i,j)=>badge(i,'no',ease((t-.38-j*.28)*3),!pos.board[sq(i)]));
      }
    };
  }
  // Directional armour and lines of attack are drawn from the playhead,
  // so a seek and a live attempt show exactly the same collision.
  function armour(square,age) {
    if(age<0) return;
    const [x,y]=point(square);
    const pop=reduced.matches?1:ease(age*5)+.18*Math.sin(Math.PI*clamp(age*3));
    at([x-32,y-28],()=>{
      ctx.beginPath();ctx.moveTo(0,-26);ctx.lineTo(24,-17);
      ctx.quadraticCurveTo(25,15,0,27);ctx.quadraticCurveTo(-25,15,-24,-17);
      ctx.closePath();paint('#ffcb54',ink,6);
      line([[0,-19],[17,-13],[13,6],[0,20],[0,-19]],'#efa332',1,'#efa332');
      line([[-10,-2],[-2,6],[11,-8]],ink,6);
    },pop);
  }
  function horseCorner(from,to) {
    return Math.abs(to%8-from%8)===2 ?
      8*rules.rowOf(from)+to%8 : 8*rules.rowOf(to)+from%8;
  }
  function pawnDiagram(s,t,u) {
    const m=s.move,arrived=m?ease((u-.35)*3.1):0;
    if(s.ways) s.ways.forEach((square,j)=>{
      const f=ease((t-.1-j*.46)*3);
      if(s.pos.board[sq(square)]) tile(square,green,f);
      else target(square,blue,f);
      route(s.aim,square,blue,f*.82,true);
    });
    if(s.horse && m && u<.55) {
      const corner=horseCorner(m.from,m.to);
      const start=s.cornerAt??0;
      if(start) {
        tile(m.to,gold,1-arrived);
        badge(m.to,'question',1-ease(t*.96));
      }
      route(m.from,corner,blue,ease((t-start)*(start?1.7:3)),false,1-arrived);
      route(corner,m.to,blue,ease((t-start-(start?1:.32))*3),true,1-arrived);
    }
    if(s.threatLine || s.guard) {
      const [src,dst]=s.guard||s.threatLine;
      route(src,dst,red,ease(t*1.75),false,1-arrived);
      tile(dst,red,1-arrived);
      if(s.guard && m) {
        route(src,m.to,red,1,false,arrived);
        tile(dst,green,arrived);
      }
    }
    if(s.deflect) route(...s.deflect,red,arrived,false,arrived);
    if(s.through) tile(s.through,gold,1-arrived*.6,true);
    return ()=>{
      if(s.guard || s.threatLine) {
        const dst=(s.guard||s.threatLine)[1];
        badge(dst,'danger',ease((t-.28)*3)*(1-arrived));
        if(s.guard && m) {
          badge(dst,'ok',arrived);
          if(s.pos.board[m.from]==='wР') armour(m.to,u-.45);
        }
      }
      if(s.deflect) armour(s.deflect[1],u-.52);
      if(s.alarm) badge(s.alarm,'danger',ease((u-(m.promo?.91:.6))*4));
      if(s.through && m) badge(s.through,'ok',ease((u-.62)*4));
    };
  }
  function draw(s,t,extra={}) {
    // A fixed backing store also avoids forcing layout after subtitle changes.
    const size=motion.phone.matches?800:Math.max(800,Math.min(1600,Math.round(canvas.clientWidth*devicePixelRatio)));
    if(canvas.width!==size) canvas.width=canvas.height=size;
    ctx.setTransform(size/800,0,0,size/800,0,0);
    ctx.lineJoin=ctx.lineCap='round';
    ctx.clearRect(0,0,800,800);
    clock=reduced.matches?0:t;
    beat=.5+.5*Math.sin(clock*4);
    const pieces=s.pos.board,m=s.move;
    const time=(t-(s.at??0))*(s.speed??1);
    const u=s.rewind?1.78-time:time;
    // At touchdown the engine's next emblem takes over, even after a seek.
    const moving=m && pieces[m.from];
    const cross=m?.cross!=null,victim=m?.captured?rules.capturedSquare(s.pos,m):null;
    const absorb=m?.eat && moving==='wS';
    const death=m?.ep ? .72:cross?1.1:.49;
    const pawnFront=(s.ways || s.threatLine || s.through || s.guard || s.deflect || s.horse || s.alarm) &&
      !pieces.includes('wD') && pawnDiagram(s,t,u);
    const walls=pieces.includes('wD') && wallScene(s,t,u,extra);
    const stationaryWall=m?.wall==='build'||m?.wall==='remove';
    const meal=pieces.includes('wM') && !pieces.includes('wJ') && mezhnikOverlay(s,t,u,extra);
    const feeding=meal && (m?.enter || m?.eat);
    const badges=pieces.includes('wJ') && jokerField(s,t,u);
    if (m?.launch) shock(m.to,u-.68);
    if (s.area) {
      const pulse=s.stunWave==null || reduced.matches?0:clamp((t-s.stunWave)/1.15);
      shock(sq(s.area),1,pulse);
    }
    if(s.advance) {
      const capture=s.capture?ease((t-s.captureAt)*2.4):0;
      s.advance.forEach((cell,j)=>{
        const enter=s.countAt || reduced.matches ? 1 : ease((t-.23*j)*3.5);
        const amount=enter*(1-capture);
        target(cell,green,amount);
        if(s.countAt) tile(cell,green,amount*ease((t-s.countAt[j])*4));
      });
      if(s.capture) {
        route(...s.capture,green,capture);
        tile(s.capture[1],green,capture);
      }
    }
    if(m?.ep) tile(victim,u<.62?gold:green,1,u>.62);
    const aim=s.aim??s.from;
    if(s.empty) tile(s.empty,green,.85,true);
    if(aim!=null) tile(aim,gold);
    if(s.step && u<0) {
      route(m.from,s.step,blue,ease((t+.1)*2),false,clamp(-u*4));
      target(s.step,gold,ease(t*3)*clamp(-u*4));
    }
    if(s.diagonals) {
      s.diagonals.forEach((i,j)=>{
        const appear=ease((t-.14*j)*3.4);
        const active=!s.directions || ((j<2)===(t<1.55));
        route(s.aim,i,active?green:blue,appear,true,active?1:.4);
      });
    }
    if(s.steps) s.steps.forEach((i,j)=>{
      const fade=m?1-ease((u+.1)*3):1;
      tile(i,gold,fade*ease((t-j*.36)*4));
    });
    if(s.amazonGoal) {
      tile(s.amazonGoal,gold,ease(t*3));
      badge(s.amazonGoal,'question',ease((t-.32)*3));
    }
    if(s.range) for(const i of s.range) {
      const distance=Math.max(Math.abs(i%8-s.origin%8),Math.abs((i>>3)-(s.origin>>3)));
      const visible=s.holdRange || reduced.matches ? 1 : ease((t-(distance-2)*.17)*3);
      target(i,green,visible*(.86+.12*beat));
    }
    if(s.blind) s.blind.forEach((i,j)=>{
      const f=s.holdRange && !s.blindAt ? 1 : ease((t-(s.blindAt??0)-j*.12)*4);
      if(s.softRing) {
        at(point(i),()=>{
          ctx.beginPath();ctx.roundRect(-47,-47,94,94,11);
          paint('#ff505033','#c73b425c',3);
        },1,0,f);
      } else tile(i,s.royals?green:red,f,true);
      if(!s.royals) badge(i,'no',f,true);
    });
    const threats=s.fork===true?['e5','f4','d4']:s.fork||s.attackLine;
    const fork=threats?(m?ease((u-.64)*3):1):0;
    if(fork) {
      const [from,...targets]=threats;
      for(const target of targets) {
        tile(target,red,fork);
        route(from,target,red,1,false,fork);
      }
    }
    if(s.fan) {
      tile(s.fan,gold);
      ['d8','d1','a4','h4'].forEach((i,j)=>route(s.fan,i,blue,ease((t-j*.43)*2),true));
    }
    if(s.pair) s.pair.forEach((i,j)=>tile(i,j?red:gold,ease((t-j*.26)*5)));
    if(s.from!=null && s.targets?.length) route(s.from,s.targets.at(-1),green,ease(t*2.2),false,.85);
    for(const [j,i] of (m && u>0?[]:s.targets||[]).entries()) target(i,green,ease((t-j*.09)*5));
    if(m) {
      // Leave the successful line visible for comparison with the blocked diagonal.
      if(s.path && m.captured?.[1]==='Р' && !s.horse) {
        route(m.from,m.to,green,ease((t+.08)*3));
        target(m.from,green,.65*ease((u-.32)*3));
      } else if(s.path && u<.34 && (!s.step || u>=0)) {
        route(m.from,m.to,blue,ease(((s.step?u:t)+.08)*3),false,clamp((.34-u)*4));
        target(m.to,green);
      }
      if(cross) {
        tile(m.cross,u>death?green:gold,u>death?.6:1,u>death && !!m.captured);
        route(m.from,m.to,green,1,false,.6*ease((u-.33)*4));
      }
      tile(m.to,green,ease((u-.46)*3));
    }
    if(extra.from!=null) {
      tile(extra.from,gold);
      if(!extra.cellsOnly && !extra.bad && !extra.help.length && extra.hover!=null) route(extra.from,extra.hover,blue,1,true,.85);
      const origin=point(extra.from);
      for(const i of extra.dots) if(pieces[i] && !extra.walls?.some(m=>m.to===i && m.wall)) tile(i,pieces[extra.from]==='wS' && pieces[i][0]==='w'?gold:blue);
      if (!reduced.matches && !extra.drag && !extra.bad) {
        const pulse=(clock*.65)%1;
        at(origin,()=>disc([0,0],33+29*pulse,null,'#ffdf62',6*(1-pulse)),1,0,1-pulse);
      }
      if (!extra.cellsOnly && extra.help.length && !extra.bad && !extra.drag) {
        route(extra.from,extra.help.includes(extra.hover)?extra.hover:extra.help[0],green,ease(extra.hintTime*2.2),true,.75);
      }
    }
    const bad=extra.bad||s.bad,stop=extra.stop??s.stop;
    const impact=extra.bad?extra.elapsed*1.9:t-(s.bad?s.at??0:0);
    const approach=ease((impact-.13)*1.8),back=ease((impact-1.05)*1.9);
    if(bad && impact>=0) {
      if(!extra.cellsOnly) route(...bad,red,1,false,.8);
      tile(stop,red);
      if(s.edge || extra.edge) {
        const [x,y]=point(stop);
        const dir=x===750?[1,0]:x===50?[-1,0]:y===50?[0,-1]:[0,1];
        at([x,y],()=>line([[34,-46],[44,-46],[44,46],[34,46]],'#db353c',11),1,Math.atan2(dir[1],dir[0]));
      }
      if(s.pin) route(...s.pin,red,1,true,approach-back);
    }
    const danger=s.check||s.block;
    const showThreat=s.block?1-ease((u-.38)*4):s.check&&m?ease((u-(cross?1.49:.62))*3.4):1;
    if(danger) {
      const [from,king,beyond]=danger;
      route(from,beyond??king,red,1,false,showThreat);
      tile(king,red,showThreat);
      if(extra.from==null && beyond!=null) {
        tile(beyond,gold,showThreat,true);
        target(beyond,gold,showThreat);
      }
    }
    const safe=s.safe||(s.block&&u>.64?(s.escape?[m.to]:s.block.slice(1)):null);
    if(safe) safe.forEach(i=>tile(i,green));
    const important=danger||safe||s.pin||s.royals||s.mate||extra.relevantKings;
    const mateLevel=s.mate && m?ease((u-.61)*4):1;
    if(s.mate) {
      route('g7','h8',red,mateLevel);
      tile('h8',red,mateLevel);
      if(s.mate==='svetogor') for(const i of ['g8','h7']) {
        route('g7',i,red,mateLevel);
        tile(i,red,mateLevel);
      }
      if(s.mate==='king'||s.mate==='all') {
        tile('f7',gold,mateLevel);
        route('f7','g7',green,mateLevel);
        route('f7','g8',green,mateLevel*ease(t*1.4));
        tile('g8',red,mateLevel*ease(t*1.4));
      }
      if(s.mate==='bishop'||s.mate==='all') {
        tile('f5',gold,mateLevel);
        route('f5','h7',green,mateLevel*ease(t*1.6));
        tile('h7',red,mateLevel*ease(t*1.6));
      }
    }
    // The wake stays behind the victim, even during the slow close pass.
    if(m && !s.horse && !stationaryWall && !feeding) drawMotion(m,u,pieces[m.from],true);
    const arrival=reduced.matches?null:s.arrival;
    if (arrival && t<.26) {
      const fade=ease(t/.26);
      for (const j of arrival.leaving) man(arrival.before.board[j],point(j),1-fade*.6,.22*fade,1-fade);
    }
    const enter=reduced.matches?1:ease(t/.28);
    if(s.before && enter<1) s.before.board.forEach((id,i)=>{
      if(id && id!==pieces[i]) man(id,point(i),1-enter*.18,0,(1-enter)*(id[1]==='K'?.4:1));
    });
    pieces.forEach((id,i)=>{
      if(!id || i===m?.from) return;
      if(id==='wW' && walls && walls.brick(i)) return;
      if(feeding && (i===victim || (m.enter && i===m.to))) return;
      let p=point(i),size=1,alpha=id[1]==='K'&&!important ? .39 : 1;
      if(walls && id==='wW') alpha*=walls.opacity(i);
      if(s.whatIf && (i===sq('f6')||i===sq('h6'))) {
        const ghost=s.reject?1-ease((t-2.52)/.65):ease((t-.85)/.78);
        alpha*=1-.86*ghost;
      }
      if(absorb && i===victim) {
        const f=ease((u-.12)/.37);
        return man(id,p,1-f,0,1-f*f);
      }
      if(s.swallow && i===victim && u>=.35) return man(id,p,1-ease((u-.35)*2.8));
      if(i===victim && u>=death) return shatter(id,i,(u-death)/(cross?.52:.28));
      if(s.shift && i===sq(s.shift[1])) p=mix(point(s.shift[0]),p,ease((t-.34)*1.5));
      if(s.intro && (id==='wS'||id==='wÆ'||id==='wК'||id==='wР'||id==='wD'||id==='wM'||id==='wJ'||id==='wO'||id==='wП'||id==='wT'||id==='wI')) size=.78+.22*ease(t*3)+.2*Math.sin(Math.PI*clamp(t*.98));
      if(s.through && i===sq(s.through) && m && u>.1 && u<.65) {
        const travel=mix(point(m.from),point(m.to),ease((u-.1)/.55));
        const near=1-ease(Math.hypot(p[0]-travel[0],p[1]-travel[1])/108);
        alpha*=1-.72*near;
        if(!reduced.matches) size*=1-.22*near;
      }
      if(s.before && id!==s.before.board[i]) {
        size*=.78+.22*enter;
        alpha*=.12+.88*enter;
        p[1]+=13*(1-enter);
      }
      if(i===m?.cross && u>.51 && u<1.11 && !reduced.matches) {
        p[0]+=Math.sin(u*54)*4;
        size+=.1*Math.sin((u-.51)*5.2);
      }
      if(bad && !extra.badWall && i===sq(bad[0])) alpha*=1-.65*(approach-back);
      if(extra.drag && i===extra.from && !extra.walls?.some(m=>m.to===extra.hover && m.wall==='build')) alpha=.38;
      let tilt=id[1]==='E'?.08*Math.sin(clock*4):0,flex=0;
      if (arrival && t<.86 && !bad && !extra.drag && !(s.shift && i===sq(s.shift[1]))) {
        const from=arrival.origins[i];
        const delay=i===extra.from?0:.05+(i%4)*.038;
        const r=clamp((t-delay)/.63);
        const hop=Math.sin(Math.PI*r);
        if (from==null) {
          const drop=ease(r/.7);
          p[1]-=68*(1-drop);
          alpha*=ease(r*3.5);
          size*=.63+.37*drop;
          tilt=-.21*(1-drop);
        } else if (i!==from) {
          const start=point(from);
          p=mix(start,p,ease(r));
          p[1]-=42*hop;
          tilt=Math.sign(p[0]-start[0])*.19*hop;
        }
        if (from!==i) flex=.13*Math.sin(Math.PI*clamp((r-.68)/.31));
      }
      if (!reduced.matches && i===extra.from && !extra.drag && !bad) {
        const lift=Math.max(0,Math.sin((clock-.72)*3.9))**3;
        p[1]-=lift*10;
        tilt+=.055*Math.sin(clock*3.9);
        flex-=lift*.055;
      }
      man(id,p,size,tilt,alpha,flex);
      if(i===victim && cross && u>.83 && u<death) {
        at(p,()=>{
          const crack=[[-6,-30],[4,-9],[-8,-4],[6,17],[-3,33]];
          line(crack,'#ff7533',8);line(crack,'#fff4b2',4);
        },ease((u-.83)*8));
      }
    });
    let movingPoint;
    if(m) {
      if(stationaryWall && walls) walls.action();
      else if(feeding) drawMeal(s,u);
      else movingPoint=drawMotion(m,u,moving,false,s.horse);
      if(absorb && u>0 && u<.55 && !reduced.matches) {
        const f=ease(u/.55);
        at(point(m.to),()=>{
          disc([0,0],47*(1-f),null,gold,5);
          for(let j=0;j<6;j++) {
            const a=j*arc/6+f*1.35,r=56*(1-f);
            disc([r*Math.cos(a),r*Math.sin(a)],6,j%2?gold:'#fff','#a65b10',2);
          }
        },1,0,Math.sin(Math.PI*f));
      }
      if(victim!=null && !feeding) burst(victim,(u-death)*1.6,gold);

      if(s.rewind) badge(m.from,'back',ease(t*4));
    }
    if(pawnFront) pawnFront();
    if(walls) walls.front();
    if(badges) badges();
    if(meal) meal(movingPoint);
    if(s.choices) promotionChoices(t);
    const frame=m && u>=.78?s.after:s.pos;
    if(frame.stun) for(const i of Object.keys(frame.stun)) {
      if(rules.visibleStun(frame,i) && (+i!==victim || u<death)) dizzy(+i,m?.launch?u-.78:1);
    }
    if(bad) {
      const start=point(bad[0]),end=point(stop);
      const limit=s.armor!=null||extra.armor!=null?Math.max(0,1-65/Math.hypot(start[0]-end[0],start[1]-end[1])):1;
      const ghost=mix(start,end,(approach-back)*limit);
      if(approach>back) {
        const id=pieces[sq(bad[0])];
        const preview=extra.badWall?'wW':id;
        man(preview,ghost,1,0,.59);
      }
      if(s.pin) badge(s.pin[1],'danger',approach-back);
      if(s.armor!=null || extra.armor!=null) {
        armour(s.armor??extra.armor,impact-.46);
        const hit=clamp((impact-.58)*2);
        if(hit>0 && hit<1 && !reduced.matches) {
          const angle=Math.atan2(start[1]-end[1],start[0]-end[0]);
          at(end,()=>{
            for(const a of [-.7,0,.7]) at([44,0],()=>{
              line([[6+hit*18,0],[21+hit*13,0]],ink,9);
              line([[6+hit*18,0],[21+hit*13,0]],gold,5);
            },1,a);
          },1,angle,1-hit);
        }
      }
      else badge(stop,'no',ease((impact-.47)*6));
    }
    // Keep the solution visible above the error trail and the check line.
    for(const [n,i] of (extra.help||[]).entries()) {
      const enterHint=reduced.matches?1:ease((extra.hintTime-n*.045)*4.5);
      tile(i,green,enterHint);
      const [hx,hy]=point(i);
      at([hx+29,hy-29],()=>{
        disc([0,0],25,'#09634b',ink,4);
        disc([0,-1],21,green,'#fff',3);
        line([[-11,-1],[-3,7],[11,-9]],ink,6);
      },(.74+.11*beat)*enterHint);
    }
    if(extra.from!=null) {
      const origin=point(extra.from);
      extra.dots.forEach(i=>{
        if(pieces[i] || extra.walls?.some(m=>m.to===i && m.wall==='build')) return;
        const [x,y]=point(i);
        const distance=Math.hypot(x-origin[0],y-origin[1])/100;
        const enter=reduced.matches?1:ease((t-.32-distance*.058)*5.8);
        const ripple=reduced.matches?0:Math.max(0,Math.sin(clock*3.3-distance*.94))**5;
        target(i,blue,(.63+.24*ripple)*enter);
      });
    }
    if(extra.drag) man(extra.walls?.some(m=>m.to===extra.hover && m.wall==='build')?'wW':pieces[extra.from],extra.drag,1.1,0,.94);

    if(s.mate) {
      badge('h8','danger',mateLevel);
      if(s.mate==='svetogor') for(const i of ['g8','h7']) badge(i,'no',mateLevel,true);
      if(s.mate==='king'||s.mate==='all') badge('g8','no',mateLevel*ease(t*1.4),true);
      if(s.mate==='bishop'||s.mate==='all') badge('h7','no',mateLevel*ease(t*1.6),true);
    }
    if(fork) badge(threats[1],'danger',fork);
    if(danger) badge(danger[1],s.question?'question':'danger',showThreat);
    if(safe) badge(safe[0],'ok',s.block?1-showThreat:1);
    if(s.empty && !s.targets) badge(s.empty,'question',ease(t*4));
    if(s.question) tile('a8',blue,ease(t*2));
    if(s.reset) badge(s.reset===true?'b4':s.reset,'back',ease(t*5)*(1-ease(t*3-1)));
    if(s.end) burst(s.aim,t*.86,gold);
    if(extra.celebrate) {
      for(let j=0;j<3;j++) burst(['b6','g3','e5'][j],(t-1.59-j*.14)*1.3,[gold,blue,green][j]);
    }
    return moving;
  }
  return {canvas,draw,ready:Promise.allSettled(Object.values(sprites).map(img=>img.decode()))};
}
