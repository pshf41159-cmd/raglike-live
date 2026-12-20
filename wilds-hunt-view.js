// 본편과 테스트창 공통. 공격 자세와 지형 반응으로 예고한다.
(function () {
  'use strict';
  const W = 640, H = 360, FLOOR = 312, TAU = Math.PI * 2;
  const INK = '#1b1430', NAVY = '#13202e', IVORY = '#fff3d6', GOLD = '#ffd45e', MINT = '#7dffdc';
  const POSES = ['normal', 'note', 'look', 'cheer', 'lunge', 'windup', 'focus', 'swing', 'pant', 'flop', 'down', 'dead', 'hurt', 'beckon', 'squat', 'ride', 'potion'];
  const PROPS = ['mw-sword','mw-board','mw-trap','mw-mount1','mw-mount2','mw-mount3','mw-helmet','wh-net','wh-paper','wh-shard'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const ready = (i) => i && i.complete && i.naturalWidth > 0;
  const art = {};
  function img(path) { if (!art[path]) { art[path] = new Image(); art[path].src = 'assets/' + path + '.png'; } return art[path]; }

  // ---------- 붓 ----------
  function line(c, x0, y0, x1, y1, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  function link(c,m,b) {
    const s=img('remake/wilds-link');
    if(!ready(s)) return false;
    let cell=-1;
    const age=m.t-m.stagger;
    if(m.ending && m.ending<53) cell=m.ending<9?6:m.ending<27?7:8;
    else if(m.stage==='approach' && m.left<12) cell=clamp(2-Math.floor(m.left/4),0,2);
    else if(age>=0 && age<12) cell=age<3?3:age<7?4:5;
    if(cell<0) return false;
    c.save(); c.scale(b.dir,1);
    c.drawImage(s,cell%3*72,Math.floor(cell/3)*72,72,72,-36,-68,72,72);
    c.restore(); return true;
  }
  function put(c, name, x, y, w, rot, flip) {          // 아래 가운데 기준
    const i = img('foes/' + name); if (!ready(i)) return;
    const h = w * i.height / i.width;
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1); c.drawImage(i, -w / 2, -h, w, h); c.restore();
  }
  function label(c, t, x, y, size, col, align, edge) {
    c.font = '900 ' + size + 'px "Malgun Gothic",sans-serif'; c.textAlign = align || 'center'; c.lineJoin = 'round';
    c.lineWidth = Math.max(3, size * 0.2); c.strokeStyle = edge || INK; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y);
  }
  function plain(c, t, x, y, size, col, align) { c.font = 'bold ' + size + 'px "Malgun Gothic",sans-serif'; c.textAlign = align || 'left'; c.fillStyle = col; c.fillText(t, x, y); }
  function backdrop(c,m) {
    const sky=img('bg/hunt-three');
    if(!ready(sky)) return;
    c.save();
    if(m.weather>0) c.filter='brightness('+(1-.36*m.weather)+') saturate('+(1-.24*m.weather)+')';
    c.drawImage(sky,0,1,sky.width,508,-16,-6,672,372); c.restore();
  }
  function rain(c,m) {
    if(!m.weather) return;
    const age=(m.t-(m.storm||0))%162;
    if(age<23) {
      c.save(); c.globalAlpha=m.weather*.32;
      cel(c,'bolt',impactFrame(age),m.net,215,1,1.25); c.restore();
    }
  }
  // 각 8열 × 2행. 위쪽은 원색, 아래쪽은 발광부. 좌표는 셀 안의 발동점.
  const FX = {
    lift:[152,210], chop:[122,188], sweep:[190,74], ride:[174,80],
    drop:[122,238], bolt:[153,326], glint:[56,48], homer:[96,88], crash:[182,94]
  };
  function cel(c,name,index,x,y,dir=1,size=1,height=size) {
    const i=img('fx/wilds-'+name);
    if(!ready(i))return;
    const w=i.naturalWidth/8,h=i.naturalHeight/4,[ox,oy]=FX[name];
    const sx=(index%8)*w,sy=(index>>3)*h;
    c.save();
    c.imageSmoothingEnabled=false;
    c.translate(x,y);
    c.scale(dir*size,height);
    c.drawImage(i,sx,sy,w,h,-ox,-oy,w,h);
    c.globalCompositeOperation='lighter';
    c.drawImage(i,sx,sy+2*h,w,h,-ox,-oy,w,h);
    c.restore();
  }
  // 판정 첫 틱부터 3틱 유지. 잔해는 26틱까지 노출을 늘린다.
  const exposure=[0,3,5,7,9,11,13,16,19,23];
  function impactFrame(age) {
    let f=0;
    while(f+1<exposure.length && age>=exposure[f+1]) f++;
    return 6+f;
  }
  function motion(c,z,m) {
    // 검에 붙는 전조는 blade에서 검의 회전과 함께 그린다.
    if(z.active||z.kind==='bolt'||z.kind==='chop')return;
    const f=Math.min(5,Math.floor(z.q*6));
    const mount=z.kind==='ride'&&m.mount;
    cel(c,z.kind,f,mount?mount.x-20*mount.dir:m.anchor,FLOOR,mount?mount.dir:z.dir);
  }
  function landing(c,m,e) {
    const f=Math.min(3,Math.floor(4*clamp(1-e.t/e.life,0,1)));
    cel(c,'ride',12+f,e.x,e.y,1,e.big?1.2:.7);
    cel(c,'ride',12+f,e.x,e.y,-1,e.big?1:.55);
  }
  function groundEffects(c,m) {
    for(const q of m.impacts) {
      const age=m.t-q.t;
      if(q.sheet) {
        // 벼락 판정 중심은 검을 향해 65px 앞이다.
        const bolt=q.sheet==='bolt';
        const frame=bolt?(age<6?6+age:age<12?10+age%2:Math.max(12,impactFrame(age))):impactFrame(age);
        const offset=bolt?65:q.sheet==='chop'?98:0;
        cel(c,q.sheet,frame,q.x+offset*q.dir,FLOOR,q.dir);
      } else if(q.kind==='dust'&&age<15) {
        cel(c,'ride',12+(age>>2),q.x,FLOOR,-q.dir);
      } else if(q.kind==='ground') {
        cel(c,'drop',impactFrame(age),q.x,FLOOR,1,.62,.32);
      }
    }
  }
  function blows(c,m) {
    for(const q of m.impacts) {
      if(q.sheet||q.kind==='dust'||q.kind==='ground')continue;
      const a=m.t-q.t;
      if(!q.big&&a>=15)continue;
      const scale=q.big?(m.finish?1:.76):q.kind==='gold' ? .24 : .39;
      const wall=q.kind==='mint'&&q.x===m.to&&q.y===FLOOR-45;
      const red=q.kind==='red';
      const dir=wall?-q.dir:(q.dir||1);
      cel(c,wall||red?'crash':'homer',impactFrame(q.big?a:a*1.7),q.x,q.y,dir,scale);
    }
  }

  function blade(c,x,y,d,angle,length,glow,charge) {
    const i=img('foes/mw-sword'); if(!ready(i))return;
    c.save(); c.translate(x,y); c.scale(d,1); c.rotate(angle);
    const h=i.height*length/i.width;
    c.drawImage(i,-15,-h/2,length,h);
    const frame=Math.min(5,Math.floor(glow*6));
    if(charge==='bolt')cel(c,'bolt',frame,length/2-15,0);
    else if(charge==='chop')cel(c,'chop',frame,length-17,0);
    else if(glow>0)cel(c,'glint',frame,length-17,-h*.2);
    c.restore();
  }
  function lootCell(c,row,age,x,y,w,h=w) {
    const sheet=img('remake/steel');
    if(!ready(sheet)) return;
    const col=age<2?0:age<5?1:age<7?2:age<10?3:4;
    c.drawImage(sheet,col*104,row*104,104,104,x-w/2,y-h*(row===4?95:99)/104,w,h);
  }
  function loot(c,m,b) {
    const t=m.ending;
    if(t>=27 && t<42) lootCell(c,5,t-27,b.x,FLOOR,161);
    if(!m.freeAt) {
      const k=clamp(t/87,0,1),q=ease(k);
      const flight=m.flightAt?clamp((t-m.flightAt)/23,0,1):0;
      const x=(m.startX+(m.lootX-m.startX)*q)*(1-flight)+260*flight;
      const y=(m.startY-28+(FLOOR-52-m.startY+28)*q-118*Math.sin(Math.PI*k)+5*Math.sin(t*.12))*(1-flight)+62*flight-77*Math.sin(Math.PI*flight);
      if(t>64) {
        c.save(); c.globalAlpha=clamp((t-64)/18,0,1)*(1-flight);
        lootCell(c,4,(t-64)%15,m.lootX,FLOOR,121,156); c.restore();
      }
      c.save(); c.translate(x,y); c.rotate(t*.064+flight*6.28);
      c.scale(1-.76*flight,1-.76*flight);
      blade(c,-49,0,1,0,123,.84); c.restore();
    } else {
      for(const o of m.props) {
        if(o.born>t) continue;
        put(c,o.net?'wh-net':'wh-shard',o.x,o.y,o.net?40:15,.14*Math.sin((t-o.born)*.17));
      }
      if(!m.paper && t-m.freeAt<106)
        label(c,'할부도 같이 넘어갔어.',320,112,13,GOLD);
    }
  }
  function sword(c,m,b) {
    if(m.ending && m.props) loot(c,m,b);
    const d=b.dir, a=m.move, t=m.t, k=m.age/m.span;
    if(m.swordFly) {
      const u=m.swordFly, q=(t-u.t)/50;
      const x=clamp(u.x+u.dir*120*q,40,600);
      c.save(); c.globalAlpha=clamp((1-q)*5,0,1);
      c.translate(x,u.y-144*4*q*(1-q)+30*q);
      if(m.ending || m.finish) {
        // 파편 원화는 폭보다 높이가 세 배 길다.
        put(c,'wh-shard',-u.dir*45*q,10,24,q*10);
        put(c,'wh-shard',u.dir*38*q,18+32*q,17,1.4-q*14);
        put(c,'wh-shard',u.dir*57*q,-8,11,-.9+q*9);
      } else {
        c.rotate(q*13); blade(c,-58,0,1,0,143,0);
      }
      c.restore();
    }
    if(m.ending||m.stage==='fly'||m.stage==='crash'||m.stage==='start'||m.stage==='finale') return;
    const wind=m.stage==='wind', on=m.stage==='strike', recover=m.stage==='rest'||m.stage==='find';
    const j=m.jolt, recoil=j?Math.max(0,1-(t-j.t)/11)*j.pow:0;
    let angle=-1.98, length=130, x=b.x+12*d, y=b.y-28;
    if(m.stage==='tension') {
      angle=-.8+.52*ease(k); length=134;
      const age=m.age<54?m.age-24:m.age-54;
      if(age>=0 && age<15) cel(c,'glint',impactFrame(age),x+d*118*Math.cos(angle),y+118*Math.sin(angle),d,.72);
    } else if(m.stage==='lesson') {
      angle=-.28; length=134; y-=4;
    } else if(a==='bolt') {
      angle=.105; length=205; y=FLOOR-20+Math.sin(t*.55)*1.5;
    } else if(a==='chop') {
      if(wind) {
        length=144+61*ease(k); angle=-1.46-1.03*ease(k);
        if(m.left<8) angle=mixAngle(angle,-.04,1-m.left/8);
      } else if(on||recover) {
        angle=on ? .065 : .105; length=205; y=FLOOR-20+(recover?Math.sin(t*.55)*2:0);
      }
    } else if(a==='sweep') {
      angle=wind?-2.95+.18*k:on?Math.PI*(1-k):.16;
      y=b.y-19; length=185;
      if(on) {
        length*=Math.max(.16,Math.abs(Math.cos(k*Math.PI))); angle=k<.5?Math.PI:0;
      }
    } else if(a==='lift') {
      length=145; y=FLOOR-39;
      angle=wind?-.75+.77*ease(k):on?-Math.PI*ease(k*1.45):-2.12;
      if(wind&&m.left<6)angle-=.54*(1-m.left/6);
    } else if(a==='drop') {
      length=wind?105:132; angle=wind?1.34:on?-1.42:-2.25;
    } else if(a==='ride') { angle=-2.95; length=116; }
    if(wind && a==='chop') {
      const point=length*(.18+.72*k);
      cel(c,'glint',Math.floor(k*5),x+d*point*Math.cos(angle),y+point*Math.sin(angle),d,.55);
    }
    const buried=a==='bolt'||a==='chop'&&(on||recover);
    blade(c,x+recoil*6*d,y,d,angle-recoil*(buried ? .025 : .32),length,wind?k:0,wind?a:null);
    if(buried)cel(c,'glint',10,x+124*d,FLOOR,d,1.48,1);
  }
  const mixAngle=(from,to,q)=>from+(to-from)*q*q;
  function stance(c,g,b,pose) {
    const m=g.wx, j=m.jolt;
    if(j) {
      const k=Math.max(0,1-(m.t-j.t)/13), w=k*j.pow, v=Math.sin(7*(1-k))*w;
      c.translate(j.dir*7*w,0); c.transform(1,0,-j.dir*.18*w,1,0,0);
      c.scale(1+.17*v+.1*w,1-.21*v-.09*w);
    }
    if(m.stage==='wind' && m.left<=9 && m.move!=='drop') return;
    if(pose==='windup') { c.rotate(-b.dir*.12); c.translate(Math.sin(m.t*2)*m.age/m.span,0); }
    if(pose==='swing') c.rotate(b.dir*.17);
    if(pose==='squat') c.scale(1.1,.9+Math.sin(m.t*.46)*.05);
    if(pose==='ride') c.translate(0,Math.sin(m.t*.56)*2);
    if(pose==='cheer') c.translate(0,-Math.abs(Math.sin(m.t*.22))*9);
  }
  function sack(c,b,front) {
    c.save(); c.translate(b.x,b.y-32); c.rotate((b.rot-Math.PI)*.47);
    if(front)c.globalAlpha=.52;
    put(c,'wh-net',0,48,79);
    c.restore();
  }
  function trap(c,m,b) {
    if(m.ending)return;
    const n=m.net, d=n>W/2 ? 1 : -1;
    put(c,'mw-trap',n,FLOOR+6,53);
    if(m.stage==='crash'&&m.caught) { sack(c,b,false); return; }
    const u=m.netMove, k=u?clamp((m.t-u.t)/u.span,0,1):1;
    const x=u?u.from+(u.to-u.from)*k:n, lift=Math.sin(Math.PI*k);
    c.save();
    put(c,'wh-net',x,FLOOR-3-113*lift,53-lift*9,-d*lift*.74);
    c.restore();
  }
  function comet(c,m,b) {
    const trail=m.trail,n=trail.length;
    if(!n)return;
    c.save();
    const tail=trail[0];
    if(m.stage==='fly'&&m.left<=6) {
      cel(c,'crash',Math.floor(clamp(6-m.left,0,5)),b.x+18*m.dir,b.y-30,m.dir,.83);
    } else {
      cel(c,'homer',(m.t>>1)%3,(tail.x+b.x)/2,(tail.y+b.y)/2-30,
        m.dir,Math.max(.2,Math.abs(b.x-tail.x)/164),m.finish?1.65:1);
    }
    for(let i=0;i<n;i++) {
      const q=trail[i];
      c.save(); c.globalAlpha=(i+1)*.065; c.translate(q.x,q.y-30);
      c.rotate(q.rot); put(c,'wilds-hurt',0,30,55,0,q.dir<0); c.restore();
    }
    c.restore();
  }
  function answerPose(c,m,p) {
    if(m.guard&&m.t-m.guard.t<11) {
      const a=m.guard;
      c.save(); c.globalAlpha=1-(m.t-a.t)/11;
      cel(c,'homer',3,a.x,a.y,-a.dir,.7); c.restore();
    }
    if(m.air&&!p.onGround) {
      cel(c,'sweep',7+(m.t>>1)%3,p.x,p.y+9,1,.24,.36);
    }
    if(m.parry)cel(c,'homer',3,p.x-9*m.dir,p.y-26,-m.dir,.87);
  }
  function looseStars(c,m) {
    if(!m.loose?.length)return;
    for(const s of m.loose) {
      const age=m.t-s.t, a=age<27?age*.15:-Math.PI/2;
      c.save(); c.globalAlpha=clamp(((s.life||m.pickupLife)-age)/13,0,1);
      c.translate(s.x,s.y); c.rotate(a);
      cel(c,'glint',5,0,0,1,.23);
      c.restore();
    }
  }
  const foe=g=>g.foes.find(f=>f.kind==='wilds');
  function under(c,g) {
    const m=g.wx,b=foe(g); if(!b)return;
    c.save(); backdrop(c,m);
    trap(c,m,b);
    for (const z of m.zones) {
      motion(c,z,m);
    }
    if(m.stage==='wind') {
      const q=Math.min(5,Math.floor(m.age*6/m.span)),d=m.dir;
      if(m.move==='ride') cel(c,'glint',q,b.x+d*6,b.y-17,d,.5);
      if(m.move==='lift') cel(c,'glint',q,m.anchor,FLOOR-29-q*16,d,.6);
      if(m.move==='sweep') for(const side of [-1,1])
        cel(c,'ride',12+q%4,m.anchor+side*120,FLOOR,side,.45);
      if(m.move==='drop') for(const side of [-1,1])
        cel(c,'glint',q,m.anchor+side*108,FLOOR,side,.34);
    }
    groundEffects(c,m);
    comet(c,m,b);
    if(m.mount) {
      const u=m.mount,run=u.solo||m.stage==='strike';
      if(run)cel(c,'ride',6+Math.floor(m.t/2)%6,u.x,FLOOR,u.dir);
      put(c,'mw-mount'+(run?2+(m.t>>2)%2:1),u.x,FLOOR+1,87,run?0:-u.dir*.09*Math.sin(m.t*.53),u.dir<0);
    }
    sword(c,m,b);
    c.restore();
  }
  function over(c,g) {
    const m=g.wx,b=foe(g),p=g.player,t=m.t; if(!b)return;
    c.save(); c.textBaseline='alphabetic'; rain(c,m);
    if(m.stage==='crash'&&m.caught) sack(c,b,true);
    if(m.bat?.dive) {
      c.save(); c.translate(p.x,p.y-32); c.rotate(Math.PI/2);
      cel(c,'homer',m.t%3,0,0,1,.46,.85); c.restore();
    }
    answerPose(c,m,p);
    blows(c,m);
    if(g.state==='play')looseStars(c,m);
    if(m.ending) {
      const u=Math.min(1,m.ending/53);
      put(c,'mw-helmet',b.x,b.y-14-151*Math.sin(u*Math.PI),42,u*TAU*2);
    } else if(g.state!=='talk' && m.say && (['lesson','crash','finale','approach','wind','tension'].includes(m.stage))) {
      c.save(); c.globalAlpha=clamp((m.say.until-t)/10,0,1);
      label(c,m.say.text,clamp(b.x,104,536),Math.max(94,b.y-94),11,IVORY); c.restore();
    }
    c.restore();
  }

  function time(t) { return Math.floor(t/3600)+':'+String(Math.floor(t/60)%60).padStart(2,'0'); }
  // 시간 눈금은 예고와 똑같이 진행된다. 들리는 두 박자에 맞춰 하나씩 불이 켜진다.

  function fieldHUD(c,g) {
    const m=g.wx,p=g.player,b=foe(g); if(!b||m.ending||g.state==='dead')return;
    c.save(); c.textBaseline='alphabetic';
    const f=clamp(p.hp/p.max,0,1),q=clamp(b.hp/b.max,0,1);
    c.fillStyle='#16232eda'; c.fillRect(14,7,612,27);
    plain(c,'라그',23,21,11,IVORY);
    plain(c,Math.ceil(p.hp)+' / '+p.max,246,21,11,'#bbd7ce','right');
    plain(c,'와일즈 추랑이'+(m.phase?'   ·   폭우':''),394,21,11,IVORY);
    plain(c,Math.ceil(q*100)+'%',617,21,11,'#e4b8a7','right');
    for(const [x,r,col] of [[23,f,m.t-m.sting<9?IVORY:'#93bea9'],[394,q,'#ce8b77']]) {
      c.fillStyle='#48505a'; c.fillRect(x,26,223,3);
      c.fillStyle=col; c.fillRect(x,26,223*r,3);
    }
    for(let i=0;i<5;i++) {
      const pop=i===m.stars-1?clamp(1-(m.t-(m.starT??-20))/10,0,1):0;
      c.save(); c.globalAlpha=i<m.stars?1:.22;
      cel(c,'glint',5,280+i*20,21,1,.24+.06*pop); c.restore();
    }
    if(m.heal&&m.t-m.heal.t<38) {
      c.save(); c.globalAlpha=clamp((38-m.t+m.heal.t)/14,0,1);
      label(c,'+'+m.heal.n,23+223*f,51-(m.t-m.heal.t)*.2,11,'#bfdebf'); c.restore();
    }

    c.restore();
  }
  function top(c,g) {
    const m=g.wx,loss=g.state==='dead',t=loss?150:m.paper?87+m.ending-m.paper:0;
    if(t<87)return;
    if(m.story&&g.state!=='play')return;   // 본편: 보상·방송 실패 화면에 자리를 비켜 준다
    const b=foe(g),gold='#dec698',ash='#b4c2c6';
    c.save(); c.textBaseline='alphabetic';
    const fade=ease((t-87)/17);
    c.globalAlpha=fade; c.translate(0,9*(1-fade));
    c.fillStyle='#15222df5'; c.fillRect(113,62,414,222);
    line(c,113,62,527,62,gold,1);
    plain(c,loss?'토벌 실패':'토벌 정산서',137,97,18,IVORY);
    plain(c,loss?'라그':t>=117?m.result.title:'와일즈 추랑이',503,96,12,gold,'right');
    line(c,137,111,503,111,'#41505b',1);
    const rows=loss?
      [['남은 체력 · 추랑이',Math.ceil(b.hp/b.max*100)+'%'],['회수한 별',m.recovered+'개'],['잃은 별',m.lost+'개']]:
      [['토벌 보수','50,000원'],['대검 수리비','−50,000원'],['실수령액','0원']];
    rows.forEach(([name,value],i)=>{
      const y=140+33*i;
      plain(c,name,137,y,12,ash);
      if(loss||i===0||t>=117) plain(c,value,306,y,i===2?15:13,i===2?gold:IVORY,'right');
    });
    line(c,322,126,322,214,'#41505b',1);
    const records=[['사냥 시간',time(loss?m.t:m.time)],['홈런',m.homers+'회'],
      ['셀프 포획',m.nets+'회'],['벼락 가로채기',m.steals+'회']];
    records.forEach(([name,value],i)=>{
      plain(c,name,340,138+i*24,12,ash);
      plain(c,value,503,138+i*24,12,IVORY,'right');
    });
    line(c,137,228,503,228,'#41505b',1);
    const quip=loss?'석 달 만에 켜서 이걸 보여 주네.':m.result.quip;
    plain(c,quip,137,259,12,ash);
    if(!loss) put(c,'wh-paper',487,273,30,-.1);
    c.restore();
  }
  function install(game) {
    const all = POSES.map((n) => 'foes/wilds-' + n).concat(PROPS.map((n) => 'foes/' + n), 'bg/hunt-three','remake/steel','remake/wilds-link','remake/greatsword');
    for(const name of Object.keys(FX))all.push('fx/wilds-'+name);
    all.forEach(img);
    game.huntReady = () => all.every((n) => ready(art[n]));
    const old = Object.assign({}, window.WILDS_VIEW), mine = { under, over, top, fieldHUD, stance };
    for (const name in mine) window.WILDS_VIEW[name] = function (c, g) { return (g.wx && g.wx.hunt ? mine : old)[name].apply(this, arguments); };
  }
  window.WILDS_HUNT_VIEW = { install, landing, link };
})();

