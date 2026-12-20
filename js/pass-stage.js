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
  for (const id of ['wX','wY','wZ','wÆ','bÆ','wК','bК','wР','bР','wD','wW','bB','bI','bT','bE','bW','wJ','wM','wA','bA','wV','wE','wF','wS','bD','wO','wП','wR','wN','wB','wK','bK','bR','bN','bP','wT','wL','wI','wQ','wP','bL','bQ']) {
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
  // Show the landing zone separately from the pieces the engine stunned.
  function shock(center,age) {
    if(age<0) return;
    const p=point(center),f=reduced.matches?1:ease(age*2.3);
    for(const i of rules.abilityArea('wT',center)) {
      at(point(i),()=>{
        ctx.beginPath();ctx.roundRect(-46,-46,92,92,12);
        paint('#ffbe4d40','#f7ae32',4);
      },.72+.28*f,0,f);
    }
    if(f<1) at(p,()=>{
      disc([0,0],27+128*f,null,'#ff962f',15);
      disc([0,0],26+128*f,null,'#fff4a4',7);
    },1,0,1-f);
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
    const wind=Math.sin(Math.PI*clamp(u/.15));
    const f=clamp((u-.13)/.39),g=clamp((u-.52)/.39);
    const p=cross?(u<.52?mix(start,mid,f*f*(2-f)):mix(mid,end,g+g*g*(1-g))):
      mix(start,end,ease((u-.1)/.55));
    const landing=cross?.91:.65;
    const bounce=Math.sin(Math.PI*clamp((u-landing)/.19));
    const angle=Math.atan2(end[1]-start[1],end[0]-start[0]);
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
    } else if(id==='wП' && k && u>0 && u<landing) {
      const turn=arc*Math.sign(end[0]-start[0] || end[1]-start[1])*ease(u/landing);
      // The hub is 16 SVG units above centre, drawn at 96/240 scale.
      const hub=[p[0],p[1]-6.4];
      at(hub,()=>man('blade',[0,6.4]),1,turn);
      man('stand',p);
    } else if(morph<1) man(id,p,(1+.05*wind*k)*(1-morph),spin-.09*wind*k,1,(wind*.14+bounce*.1)*k);
    if(m.promo) {
      man(id[0]+m.promo.toUpperCase(),p,morph*(1+.16*Math.sin(Math.PI*morph)));
      burst(m.to,(u-.79)*1.6,gold);
    }
    if(cross) {
      const glow=clamp(1-Math.abs(u-.52)*4);
      if(id==='wП') {
        const tint=m.captured?gold:green;
        at(p,()=>{
          for(const side of [-1,1]) {
            const y=side*34;
            line([[-37,y],[24,y]],tint,7);
            line([[-30,y],[12,y]],'white',3);
          }
        },1,angle,glow*k);
      } else at(p,()=>{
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
  function jokerField(s,t,u) {
    if(s.noField && !s.reach) return;
    const m=s.move;
    let field=fields.get(s);
    if(!field) {
      const from=s.pos.board.lastIndexOf('wJ');
      if(from<0) return;
      const to=m?.from===from?m.to:from;
      const old=rules.jokerDonors(s.pos.board,from);
      const current=m?rules.jokerDonors(s.after.board,to):old;
      const reach=s.reach?rules.legalMoves({...s.pos,turn:'w'}).filter(move=>move.from===from):[];
      fields.set(s,field={from,to,old,current,reach,donors:[...new Set([...old,...current])]});
    }
    const {from,to,old,current,reach}=field;
    const travel=m?.cross!=null?ease((u-.13)/.78):ease((u-.1)/.55);
    const center=mix(point(from),point(to),travel);
    const grow=reduced.matches?1:s.grow?ease(t/.83):s.arrival?ease(t/.55):1;
    const purple='#b28bff';
    const [x,y]=center,radius=250*grow;
    const left=Math.max(5,x-radius),top=Math.max(5,y-radius);
    const right=Math.min(795,x+radius),bottom=Math.min(795,y+radius);
    if(!s.noField && grow>0) at([left,top],()=>{
      ctx.beginPath();
      ctx.roundRect(0,0,right-left,bottom-top,17);
      paint('#8849ff2b','#4b208e',10);
      paint(null,purple,6);
      ctx.setLineDash([13,20]);ctx.lineDashOffset=-clock*27;
      paint(null,'#f2eaff',3);
    },1,0,grow);
    if(s.grow) for(const delta of [[200,0],[-200,0],[0,200],[0,-200]]) {
      const p=[x+delta[0]*grow,y+delta[1]*grow];
      line([center,p],purple,7);
      disc(p,9,'white','#583391',4);
    }
    for(const {to:i} of reach) {
      const distance=Math.hypot(point(i)[0]-x,point(i)[1]-y)/100;
      const amount=reduced.matches?1:ease((t-.32-distance*.075)*4);
      if(s.pos.board[i]) tile(i,blue,amount);
      else target(i,blue,amount*.78);
    }
    if(s.noField) return;
    let ghost=0;
    if(s.whatIf) {
      ghost=s.reject?1-ease((t-2.52)/.65):ease((t-.85)/.78);
      tile('f6',s.reject?red:purple,ghost);
      route('h6','f6',s.reject?red:blue,ghost);
    }
    const gems=[];
    for(const i of field.donors) {
      let amount=old.includes(i)?1-travel:0;
      if(current.includes(i)) amount+=travel;
      if(s.shift && sq(s.shift[1])===i) amount*=ease((t-.84)*5);
      if(s.arrival && !reduced.matches) amount*=ease((t-.55)*4);
      const pos=point(i);
      const pulse=reduced.matches?1:((clock+.18)%2.45)/2.45;
      at(pos,()=>{
        disc([0,0],43+2*beat,'#ab64ff61','#60319b',7);
        disc([0,0],43+2*beat,null,'#ead6ff',4);
      },1,0,amount);
      if(pulse<.54 && amount>.9 && !s.whatIf) {
        const q=pulse/.54;
        at(mix(pos,center,ease(q)),()=>{
          disc([0,0],10,purple,'#56209d',3);
          disc([0,0],5,'white');
        },Math.sin(Math.PI*q));
      }
      gems.push([pos,amount]);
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
      for(const [[cx,cy],amount] of gems) {
        at([cx-32,cy-31-3*beat],()=>{
          const diamond=[[0,-20],[18,0],[0,20],[-18,0],[0,-20]];
          line(diamond,'#462481',8,'#843bf6');
          line(diamond,'#f8edff',3);
          line([[0,-9],[0,9]],'white',4);
          line([[-8,0],[8,0]],'white',4);
        },amount*(.96+.09*beat));
      }
      if(s.stored) at(point(s.stored),()=>{
        disc([32,30],24,'#e9d9ff','#452173',5);
        man('bN',[32,30],.47);
      });
      if(s.outside) s.outside.forEach((i,j)=>badge(i,'no',ease((t-.43-j*.36)*4)));
      if(s.threat) badge(s.threat[1],'danger',s.whatIf?ghost:m?ease((u-.6)*3):1);
    };
  }
  // Draw the same ranks and two independent clocks used by the match board.
  function birdMark(pos,i,amount=1,focus=false,rank=false) {
    const id=pos.board[i],level=rules.birdLevel(id),left=pos.brood?.[i];
    if(!level && id?.[1]!=='E') return;
    const [x,y]=point(i);
    if(level) at([x-32,y-35],()=>{
      const color=[null,blue,green,gold][level];
      for(let n=level-1;n>=0;n--) {
        const dy=n*10;
        const arrow=[[-12,dy],[0,dy-7],[12,dy],[12,dy+7],[0,dy+1],[-12,dy+7],[-12,dy]];
        line(arrow,ink,3,color);
      }
    },(focus&&rank?1.53+.12*beat:1)*amount);
    if(!left) return;
    const turns=level?Math.floor(left/2)+1:left;
    const scale=focus&&!rank?1.5+.1*beat:1;
    at([x+29,y-29],()=>{
      disc([0,0],20,ink,level?gold:'white',3);
      ctx.font='bold 25px Arial';ctx.fillStyle='white';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(turns,0,1);
    },scale*amount);
  }
  function eggSpot(i,amount) {
    at(point(i),()=>{
      disc([0,0],32,'#ffdb718c',ink,6);
      disc([0,0],31,null,gold,4);
      man('wE',[0,-1],.6);
    },amount);
  }
  function birdFlight(s,u) {
    const {move:m,pos,after}=s;
    const from=point(m.from),to=point(m.to),id=pos.board[m.from];
    const v=ease((u-.12)/.56),lift=reduced.matches?0:Math.sin(Math.PI*v);
    const p=mix(from,to,v);
    if(m.lay) {
      man(id,from,1,-.14*lift,1,.13*lift);
      if(u>.12) {
        p[1]-=lift*(s.elbow?95:57);
        man('wE',p,ease((u-.12)*5.5),lift*.52);
      }
      burst(m.to,(u-.66)*1.9,gold);
    } else {
      p[1]-=lift*29;
      const rise=ease((u-.63)*3.8);
      if(rise<1) {
        man(id,to,1-.62*rise,.22*lift,1-rise);
        man(id,p,1-.5*rise,-.29*lift,1-rise);
      }
      const pop=Math.sin(Math.PI*rise);
      if(rise>0) man(after.board[m.to],[to[0],to[1]-17*pop],rise+.42*pop,0,1,.12*pop);
      burst(m.to,(u-.63)*1.35,gold);
    }
  }
  function hatchEgg(i,u) {
    const p=point(i),crack=ease((u-.4)*2.2),rise=ease((u-.85)*3);
    const hop=Math.sin(Math.PI*rise);
    if(crack<1) {
      man('wE',p,1,reduced.matches?0:Math.sin(32*u)*crack*.25,1-rise);
      at(p,()=>line([[-19,-12],[-7,-1],[1,-8],[4,5],[15,3],[21,15]],ink,5),crack);
    }
    if(rise>0) man('wA',[p[0],p[1]-21*hop],rise+.35*hop,.14*hop,1,.09*hop);
    if(u>.84 && u<1.42 && !reduced.matches) {
      const f=clamp((u-.84)/.58);
      for(let k=0;k<8;k++){
        const a=k*arc/8;
        at([p[0]+Math.cos(a)*(22+55*f),p[1]+Math.sin(a)*(20+40*f)-44*f+74*f*f],
          ()=>line([[-8,-5],[0,-10],[11,-2],[1,8],[-8,-5]],ink,2,'#fff7da'),1-f*.62,a+4*f,1-f*f);
      }
    }
    burst(i,(u-.85)*1.62,gold);
  }
  function flockOverlay(s,t,u,extra) {
    const m=s.move,board=s.pos.board;
    const alpha=m?1-ease((u+.1)*3):1;
    const spots=extra.eggs||[];
    if(s.show) {
      const from=board.findIndex(id=>id?.[0]==='w' && rules.birdLevel(id));
      s.options??=rules.legalMoves(s.pos).filter(move=>move.from===from && !!move.lay===(s.show==='eggs'));
      tile(from,gold,alpha);
      s.options.forEach((move,n)=>{
        const f=alpha*ease((t-.067*n)*4);
        if(move.lay) eggSpot(move.to,f);
        else target(move.to,blue,f*.82);
      });
    }
    if(s.elbow && u<.23) {
      route(m.from,s.elbow,gold,ease(t*1.8),false,alpha);
      route(s.elbow,m.to,gold,ease((t-.47)*2),true,alpha);
    }
    const danger=s.shield?(m?1-ease((u-.59)*6):1):0;
    if(s.shield) {
      route('d1','a1',red,1,false,danger);
      tile('a1',red,danger);
      if(m && danger<1) {route('d1','b1',red,1,false,1-danger);tile('a1',green,1-danger)}
    }
    const attack=s.attack?(m?ease((u-.87)*3):1):0;
    if(attack) for(const [a,b] of s.attack) {
      tile(b,red,attack);route(a,b,red,1,false,attack);
    }
    return ()=>{
      const placed=m && u>=(m.merge?.82:.67);
      const view=placed?s.after:s.pos;
      for(const i of spots) eggSpot(i,ease((t-.18)*4)*(.9+.06*beat));
      for(const [i,id] of view.board.entries()) {
        if(!id || !'AFVE'.includes(id[1])) continue;
        if(!placed && m && (i===m.from && !m.lay || m.to===i && (m.merge||m.captured)) && u>.14) continue;
        const birth=placed && board[i]==='wE' && id==='wA';
        const appear=birth?ease((u-.93)*3.4):placed && m.to===i?ease((u-.65)*4):1;
        birdMark(view,i,appear*(s.arrival?ease((t-.42)*4):1),s.focus!=null && sq(s.focus)===i,s.rank);
      }
      if(s.shield) badge('a1',danger>.5?'danger':'ok',Math.abs(2*danger-1));
      if(attack) badge('g7','danger',attack);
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
    if(s.field) {
      at([100,200],()=>{
        ctx.beginPath();ctx.roundRect(0,0,500,500,18);
        paint('#a453ff27','#582583',10);paint(null,'#c897ff',6);
      },1,0,animate);
      tile('f4','#c897ff',animate);
      route('f4','d4','#c897ff',animate);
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
    const {pos,move:m}=s, old=pos.firstWall?.w;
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
    if(s.missing) tile(s.missing,gold,1-ease((t-1.2)*2),true);
    if(s.cage) s.cage.forEach((i,j)=>tile(i,red,ease((t-j*.28)*3)));
    if(old!=null && (moving==='build'||extra.walls?.some(x=>x.to===extra.hover && x.wall==='build'))) {
      tile(old,warm,1-ease((u-.72)*3),true);
    }
    function order(view,amount) {
      if(!view || amount<=0) return;
      const first=view.firstWall?.w;
      view.board.forEach((id,i)=>{
        if(id!=='wW') return;
        const [x,y]=point(i),newer=first!=null && i!==first;
        at([x+(x>700?-29:29),y+(y<90?28:-29)],()=>{
          disc([0,1],23,ink);disc([0,0],20,newer?'#ecfbff':gold,ink,3);
          ctx.font='900 31px Arial';ctx.fillStyle=ink;ctx.textAlign='center';ctx.fillText(newer?'2':'1',0,11);
        },amount);
      });
    }
    return {
      // A dismantled wall disappears on contact. For a third brick, let the
      // new one land before dissolving the old one at the far end of the board.
      brick(i) {
        if(moving==='build' && i===old && u>=.71) {
          shatter('wW',i,(u-.71)/.44);burst(i,(u-.72)*1.65,gold);return true;
        }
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
        if(s.order || (extra.walls && old!=null)) {
          const switchAt=moving==='build'?ease((u-(old!=null ? .89 : .65))*4):0;
          order(pos,fade*(1-switchAt));order(s.after,switchAt);
        }
        if(s.dangerAt) badge(s.dangerAt,'danger',fade);
        if(s.alarm) badge(s.alarm,'danger',changed);
        if(s.expose) badge(s.expose[1],'danger',danger);
        if(s.denied) badge(s.denied,'no',ease((t-.48)*3),!pos.board[sq(s.denied)]);
        if(s.cage) s.cage.forEach((i,j)=>badge(i,'no',ease((t-.38-j*.28)*3),!pos.board[sq(i)]));
        if(s.finishWall && !s.cage) badge('g8','no',changed,true);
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
      route(m.from,corner,blue,ease(t*3),false,1-arrived);
      route(corner,m.to,blue,ease((t-.32)*3),true,1-arrived);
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
    const moving=m && (u>=.65 && rules.isPreziden(pieces[m.from])?s.after.board[m.to]:pieces[m.from]);
    const cross=m?.cross!=null,victim=m?.captured?rules.capturedSquare(s.pos,m):null;
    const death=m?.ep ? .72:cross?1.1:.49;
    const pawnFront=(s.ways || s.threatLine || s.through || s.guard || s.deflect || s.horse || s.alarm) &&
      !pieces.includes('wD') && pawnDiagram(s,t,u);
    const walls=pieces.includes('wD') && wallScene(s,t,u,extra);
    const stationaryWall=m?.wall==='build'||m?.wall==='remove';
    const meal=pieces.includes('wM') && !pieces.includes('wJ') && mezhnikOverlay(s,t,u,extra);
    const feeding=meal && (m?.enter || m?.eat);
    const badges=pieces.includes('wJ') && jokerField(s,t,u);
    const flock=pieces.some(id=>id && 'AFVE'.includes(id[1])) && flockOverlay(s,t,u,extra);
    if(m?.launch) shock(m.to,u-.64);
    if(s.area) shock(sq(s.area),1);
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
    if(s.blind) s.blind.forEach((i,j)=>{
      const f=ease((t-j*.12)*4);
      tile(i,s.royals?green:red,f,true);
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
      if(s.path && !s.elbow && u<.34 && (!s.step || u>=0)) {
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
      if(!extra.bad && !extra.help.length && extra.hover!=null) route(extra.from,extra.hover,blue,1,true,.85);
      const origin=point(extra.from);
      for(const i of extra.dots) if(pieces[i] && !extra.walls?.some(m=>m.to===i && m.wall)) tile(i,extra.merges?.includes(i)?green:blue);
      if (!reduced.matches && !extra.drag && !extra.bad) {
        const pulse=(clock*.65)%1;
        at(origin,()=>disc([0,0],33+29*pulse,null,'#ffdf62',6*(1-pulse)),1,0,1-pulse);
      }
      if (extra.help.length && !extra.bad && !extra.drag) {
        route(extra.from,extra.help.includes(extra.hover)?extra.hover:extra.help[0],green,ease(extra.hintTime*2.2),true,.75);
      }
    }
    const bad=extra.bad||s.bad,stop=extra.stop??s.stop;
    const impact=extra.bad?extra.elapsed*1.9:t-(s.bad?s.at??0:0);
    const approach=ease((impact-.13)*1.8),back=ease((impact-1.05)*1.9);
    if(bad && impact>=0) {
      route(...bad,red,1,false,.8);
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
      const attacker=m && s.check?s.after.board[sq(from)]:pieces[sq(from)];
      if(rules.isPreziden(attacker) && rules.movementType(attacker)==='n') {
        const corner=horseCorner(sq(from),sq(king));
        route(from,corner,red,1,false,showThreat);
        route(corner,king,red,1,false,showThreat,0);
      } else route(from,beyond??king,red,1,false,showThreat);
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
    if(m && !s.horse && !stationaryWall && !feeding && !m.lay && !m.merge) drawMotion(m,u,pieces[m.from],true);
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
      if(!id || i===m?.from || (m?.merge && i===m.to)) return;
      if(id==='wW' && walls && walls.brick(i)) return;
      if(feeding && (i===victim || (m.enter && i===m.to))) return;
      if(id==='wE' && m && s.after.board[i]==='wA' && u>.36) return hatchEgg(i,u);
      let p=point(i),size=1,alpha=id[1]==='K'&&!important ? .39 : 1;
      if(walls && id==='wW') alpha*=walls.opacity(i);
      if(s.whatIf && (i===sq('f6')||i===sq('h6'))) {
        const ghost=s.reject?1-ease((t-2.52)/.65):ease((t-.85)/.78);
        alpha*=1-.86*ghost;
      }
      if(s.swallow && i===victim && u>=.35) return man(id,p,1-ease((u-.35)*2.8));
      if(i===victim && u>=death) return shatter(id,i,(u-death)/(cross?.52:.28));
      if(s.shift && i===sq(s.shift[1])) p=mix(point(s.shift[0]),p,ease((t-.34)*1.5));
      if(s.intro && (rules.isPreziden(id)||id==='wS'||id==='wÆ'||id==='wК'||id==='wР'||id==='wD'||id==='wM'||id==='wA'||id==='wJ'||id==='wO'||id==='wП'||id==='wT'||id==='wI')) size=.78+.22*ease(t*3)+.2*Math.sin(Math.PI*clamp(t*.98));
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
      else if(m.lay || m.merge) birdFlight(s,u);
      else movingPoint=drawMotion(m,u,moving,false,s.horse);
      if(victim!=null && !feeding) burst(victim,(u-death)*1.6,gold);

      if(s.rewind) badge(m.from,'back',ease(t*4));
    }
    if(pawnFront) pawnFront();
    if(walls) walls.front();
    if(badges) badges();
    if(flock) flock();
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
        const diagonal=Math.abs(sq(bad[0])-sq(bad[1]));
        const egg=(id==='wA'||id==='wF') && (diagonal===7||diagonal===9);
        const preview=extra.badWall?'wW':id;
        man(egg?'wE':preview,ghost,egg?.76:1,0,.59);
      }
      if(s.pin) badge(s.pin[1],'danger',approach-back);
      if(s.armor!=null || extra.armor!=null) armour(s.armor??extra.armor,impact-.46);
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
        if(pieces[i] || extra.walls?.some(m=>m.to===i && m.wall==='build') || extra.eggs?.includes(i)) return;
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
