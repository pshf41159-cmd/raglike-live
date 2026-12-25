// 본편과 테스트창 공통. 공격 자세와 지형 반응으로 예고한다.
(function () {
  'use strict';
  const W = 640, H = 360, FLOOR = 312, TAU = Math.PI * 2;
  const INK = '#172339', NAVY = '#0F172A', IVORY = '#F8FAFC', GOLD = '#eac580', MINT = '#a4dacb';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const ready = (i) => i && i.complete && i.naturalWidth > 0;
  const E = window.ENGINE;
  const img = path => E.loadImage(ASSET_BASE_URL + path + '.png');


  const {book}=window.WILDS_HUNT;
  const foe=g=>g.foes.find(f=>f.kind==='wilds');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function sheet(c,name,index,w,h,x,y,width,height) {
    const image=img('master/'+name);
    if(ready(image)) c.drawImage(image,index*w,0,w,h,x-width/2,y-height/2,width,height);
  }
  function mark(c,index,x,y,size) {
    if(index!=null) sheet(c,'marks',book[index].mark,256,256,x,y,size,size);
  }
  function ink(c,index,x,y,w,h) {
    sheet(c,'lettering',index,1024,300,x,y,w,h);
  }
  const C=window.GAME_CONFIG;
  const sheets=new Map(), previous=new WeakMap();
  function loadSheet(def) {
    if(!sheets.has(def.path)) sheets.set(def.path,E.loadImage(def.path));
    return sheets.get(def.path);
  }
  function cell(c,def,index,x,y,w=def.sw,h=def.sh) {
    const image=loadSheet(def);
    if(!ready(image)) return;
    const {sx,sy,sw,sh}=C.spriteRect(def,index);
    c.drawImage(image,sx,sy,sw,sh,x,y,w,h);
  }
  // 규격표의 피벗으로 한 칸을 놓는다. 몸은 발바닥 중앙, 무기는 손잡이 중심이 (x,y)에 온다.
  function body(c,def,index,x=0,y=0,k=1) {
    const {sw,sh,anchorX=.5,anchorY=1,groundOffsetY=12}=def;
    cell(c,def,index,x-sw*k*anchorX,y+(groundOffsetY-sh*anchorY)*k,sw*k,sh*k);
  }
  function tool(c,def,index,x,y,k=1) {
    const [gx,gy]=def.grips?def.grips[index]:[def.weaponPivotX,def.weaponPivotY];
    const w=(def.size||def.sw)*k,h=(def.size||def.sh)*k;
    cell(c,def,index,x-gx*k,y-gy*k,w,h);
  }
  // 앞쪽 무기를 그린 뒤 손가락만 다시 덮어 자루를 쥔 모양을 지킨다.
  function fingers(c,def,index,x,y,w,h) {
    const image=loadSheet(def);
    if(!ready(image)) return;
    const {sx,sy}=C.spriteRect(def,index),ox=def.sw/2,oy=def.sh-(def.groundOffsetY??12),q=1/(def.k||1);
    c.drawImage(image,sx+ox+(x-w/2)*q,sy+oy+(y-h/2)*q,w*q,h*q,x-w/2,y-h/2,w,h);
  }
  // part가 없으면 전부, 있으면 뒤쪽 무기(back), 몸(body), 앞쪽 무기(front) 중 하나만 그린다.
  function huntPair(m) {
    const s=m.sprite,skin=s?.body||C.ANIM_STATES.wilds[s?.state||'idle'];
    const weapon=C.sprites.weapons[m.weapon.id];
    if(s && ready(loadSheet(skin)) && ready(loadSheet(weapon))) {
      const pair={s,body:skin,weapon};
      previous.set(m,pair);
      return pair;
    }
    return previous.get(m);
  }
  // 장면 시트 한 칸을 발 기준으로 놓는다. 무기까지 함께 그려져 있다.
  function filmCell(c,actor,dir,shot,k=shot.def.k||1) {
    c.save(); c.translate(actor.x,actor.y); c.scale(dir<0?-1:1,1); if(shot.def.k) c.imageSmoothingEnabled=true;
    body(c,shot.def,shot.cell,0,0,k);
    c.restore();
  }
  function link(c,m,b,part) {
    const s=m.scene?.film?m.scene:null;
    if(s && (s.hide.b || s.show.b)) {
      // 부르는 쪽이 이미 보스 발밑으로 옮겨 두었다.
      if(!s.hide.b && (!part || part==='body')) filmCell(c,{x:0,y:0},b.dir,s.show.b);
      return true;
    }
    const focus=m.stage==='prepare', k=clamp(m.age/m.span,0,1);
    const pair=huntPair(m);
    if(!pair) return true;
    const {s:pose,body:skin,weapon}=pair,index=pose.cell??pose.frame;
    const armed=!pose.release && !(m.scene && !s && m.scene.age<C.knee),{x,y}=pose.anchor;
    c.save();
    c.scale(b.dir,1);
    if((!part || part==='back') && armed && pose.z==='back') tool(c,weapon,pose.weaponFrame,x,y);
    if(!part || part==='body') body(c,skin,index);
    if((!part || part==='front') && armed && pose.z==='front') {
      tool(c,weapon,pose.weaponFrame,x,y);
      fingers(c,skin,index,x,y,20,12);
    }
    c.restore();
    if(part && part!=='front') return true;
    if(m.trace || m.scene || m.ending) return true;
    if(m.next!=null && (m.stage==='rest'||m.stage==='storm'||(m.phase && m.stage==="prepare"))) {
      const q=m.stage==='storm'?m.left/48:1;
      mark(c,m.next,-b.dir*58*q,-108*q-40*(1-q),32);
    }
    if(focus) {
      const pulse=Math.max(0,1-Math.abs(k-.5)*7);
      if(pulse) {
        c.save(); c.globalAlpha=pulse*.86;
        mark(c,m.index,b.dir*12,-66,56-18*pulse);
        c.restore();
      }
    }
    return true;
  }
  function stance() {}
  function actorBody(c,p,id,size,part) {
    const s=p.sprite?.actor===id?p.sprite:{state:'idle',frame:0,...C.ANIM_STATES[id].idle.onFrame[0]};
    const skin=C.ANIM_STATES[id][s.state];
    const gear=id==='sol'?C.sprites.gear.sol:id==='churang' && C.sprites.gear[p.kind];
    if(ready(loadSheet(skin)) && (!gear || ready(loadSheet(gear)))) previous.set(p,{body:skin,pose:s,gear});
    const pair=previous.get(p);
    if(!pair) return;
    const {pose}=pair,frame=pose.cell,anchor=pose.anchor||{x:9,y:-10},k=size/pair.body.sw;
    const slot=id==='sol'||['bow','noter','carrier'].includes(p.kind)?pose.weaponFrame:frame;
    const behind=p.kind==='runner'||pose.z==='back';
    const equipment=()=>{
      if(!pair.gear || pose.release) return;
      if(id==='sol'){ tool(c,pair.gear,slot,anchor.x*k,anchor.y*k,k); return; }
      const w=pair.gear.size;
      cell(c,pair.gear,slot,p.kind==='runner'?-w:anchor.x-w/2,anchor.y-w/2,w,w);
    };
    c.save(); c.translate(p.x,p.y); c.scale(p.dir<0?-1:1,1);
    if((!part || part==='back') && behind) equipment();
    if(!part || part==='body') body(c,pair.body,frame,0,0,k);
    if((!part || part==='front') && !behind) equipment();
    c.restore();
  }
  function ragPair(p) {
    const actor=p.maul?'maul':'rag',group=C.ANIM_STATES[actor];
    let pose=p.sprite?.actor===actor?p.sprite:null;
    pose??={state:'idle',frame:0,...group.idle.onFrame[0]};
    const skin=group[pose.state],hammer=p.maul?C.sprites.hammers.maul:
      C.sprites.hammers[p.hammers[p.active]]||C.sprites.hammers.blade;
    if(ready(loadSheet(skin)) && ready(loadSheet(hammer))) previous.set(p,{pose,body:skin,tool:hammer});
    return previous.get(p);
  }
  function ragPose(p) {
    const pair=ragPair(p),scene=window.RAG?.wx?.scene,shot=scene?.film && !p.trace?scene.show.p:null;
    if(!pair || !shot) return pair;
    const e=shot.def.cells[shot.cell];
    return {...pair,body:shot.def,pose:{state:'film',cell:shot.cell,anchor:{x:e.hand[0],y:e.hand[1]},weaponFrame:e.hammer??0,z:e.z||'front'}};
  }
  // 망치 머리가 지금 화면 어디에 있는지. 부적을 매달 자리다.
  function hammerHead(p) {
    const pair=ragPose(p);
    if(!pair || pair.pose.release) return null;
    const {anchor,weaponFrame:i}=pair.pose,{grips,tips}=pair.tool;
    if(!grips?.[i] || !tips?.[i]) return null;
    return {x:p.x+(p.facing<0?-1:1)*(anchor.x+(tips[i][0]-grips[i][0])*.84),y:p.y+anchor.y+(tips[i][1]-grips[i][1])*.84};
  }
  function maulBody(c,p,part) {
    const pair=ragPose(p);
    if(!pair) return;
    const s=pair.pose,{x,y}=s.anchor,armed=!s.release;
    c.save(); c.translate(p.x,p.y); c.scale(p.facing<0?-1:1,1);
    if(p.invuln>0 && !p.dash) c.globalAlpha*=.8;
    if((!part || part==='back') && armed && s.z==='back') tool(c,pair.tool,s.weaponFrame,x,y);
    const k=pair.body.k||1;
    if(k!==1) c.imageSmoothingEnabled=true;   // 두 배로 그린 장면 그림
    if(!part || part==='body') body(c,pair.body,s.cell,0,0,k);
    if((!part || part==='front') && armed && s.z!=='back') {
      tool(c,pair.tool,s.weaponFrame,x,y);
      fingers(c,pair.body,s.cell,x,y,10,8);
    }
    c.restore();
  }
  // 궤적은 낙하 첫 틱에 켜져 접촉 칸이 끝날 때 흩어진다. 되찾는 동안에는 남지 않는다.
  function ragStroke(c,p) {
    const a=p.attack,pair=ragPair(p);
    if(!a || !pair || !['heavy','whirl','lunge'].includes(pair.pose.state) || a.landed || reduced.matches) return;
    const {lift,wind,active}=a.def,def=C.sprites.vfx['rag-arc'];
    const k=(a.t-lift)/(wind+active-lift);
    if(k<0 || k>=1) return;
    const frame=1+Math.floor(k*(def.frames-1)),size=pair.tool.length*C.sword.ragArc;
    c.save(); c.translate(p.x,p.y); c.scale(p.facing<0?-1:1,1);
    c.globalCompositeOperation='lighter';
    c.globalAlpha*=C.sword.ragOpacity[p.maul?'storm':'arc'];
    // 회전 중심은 어깨에 고정한다. 망치 칸이 바뀌어도 호가 튀지 않는다.
    c.translate(7,-25);
    cell(c,def,frame,-size*def.anchorX,-size*def.anchorY,size,size);
    c.restore();
  }
  function hammerFX(c,e,t){
    const def=C.sprites.vfx['rag-'+e.id];
    const frame=Math.floor((t-e.at)*def.fps/60);
    if(frame<0 || frame>=def.frames) return;
    const flash=e.id==='flash',size=e.length*(flash?C.sword.flash:C.sword.ragGround);
    c.save(); c.translate(e.x,e.y); c.scale(e.dir<0?-1:1,1);
    if(flash) c.globalCompositeOperation='lighter';
    c.globalAlpha*=C.sword.ragOpacity[e.id]*(reduced.matches?.5:1);
    cell(c,def,frame,-size*def.anchorX,-size*def.anchorY,size,size);
    c.restore();
  }
  // 발을 차고 나가거나 내려앉을 때 이는 흙먼지. 손그림 충격 시트의 먼지 네 칸만 쓴다.
  function footDust(c,x,y,k,size) {
    const def=C.sprites.vfx.impact;
    c.save(); c.globalAlpha*=.62*(1-k*k);
    cell(c,def,Math.min(7,4+Math.floor(k*4)),x-size/2,y-size*.82,size,size);
    c.restore();
  }
  // 발밑의 부드러운 그림자. 높이 뜰수록 옅어지고 크기는 그대로다.
  function groundShadow(c,x,y,width,height=0) {
    const def=C.sprites.shadow,h=width*def.sh/def.sw;
    c.save(); c.globalAlpha*=Math.max(.22,1-height/150);
    cell(c,def,0,x-width*def.anchorX,y-h*def.anchorY,width,h);
    c.restore();
  }
  function put(c, name, x, y, w) {
    const i = img('foes/' + name); if (!ready(i)) return;
    const h = w * i.height / i.width;
    c.drawImage(i,x-w/2,y-h,w,h);
  }
  function label(c, t, x, y, size, col, align, edge) {
    c.font = '900 ' + size + 'px "Malgun Gothic",sans-serif'; c.textAlign = align || 'center'; c.lineJoin = 'round';
    c.lineWidth = Math.max(3, size * 0.2); c.strokeStyle = edge || INK; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y);
  }
  // 1344x744 원화의 바닥선(636px)이 y=312에 오도록 놓는다. 폭우는 같은 구도의 그림을 겹쳐 바꾼다.
  function backdrop(c,m) {
    const field=img('bg_hunt_field'),storm=img('bg_hunt_storm');
    c.save();
    if(ready(field) && m.weather<1) c.drawImage(field,-16,-6,672,372);
    if(ready(storm) && m.weather>0) {
      c.globalAlpha*=Math.min(1,m.weather);
      c.drawImage(storm,-16,-6,672,372);
    }
    c.restore();
  }
  const FX={ride:[174,80],glint:[56,48],homer:[96,88],crash:[182,94]};
  function cel(c,name,index,x,y,dir=1,size=1,height=size) {
    const i=img('fx/wilds-'+name);
    if(!ready(i))return;
    const w=i.naturalWidth/8,h=i.naturalHeight/4,[ox,oy]=FX[name];
    const sx=(index%8)*w,sy=(index>>3)*h;
    c.save();
    c.imageSmoothingEnabled=false;
    c.translate(x,y);
    c.scale(dir,1);
    c.drawImage(i,sx,sy,w,h,-ox*size,-oy*height,w*size,h*height);
    c.globalCompositeOperation='lighter';
    c.drawImage(i,sx,sy+2*h,w,h,-ox*size,-oy*height,w*size,h*height);
    c.restore();
  }
  function landing(c,m,e) {
    const frame=clamp(Math.floor(4*(1-e.t/e.life)),0,3);
    const size=C.sprites.weapons[m.weapon.id].length*C.sword.ground;
    drawLayer(c,C.huntFX.phases[+!!m.phase]+'-ground',frame,e.x,FLOOR,1,size,size*.55,C.huntFX.groundBase,C.sword.opacity.ground);
  }
  function lootCell(c,row,age,x,y,w,h=w) {
    const sheet=img('master/hammer/fx');
    if(!ready(sheet)) return;
    const col=age<2?0:age<7?1:2;
    c.drawImage(sheet,col*256,row*256,256,256,x-w/2,y-h*.93,w,h);
  }
  function loot(c,m,b,p) {
    const t=m.ending;
    if(t>=27 && t<42) lootCell(c,1,t-27,b.x,FLOOR,161);
    if(!m.freeAt) {
      const k=clamp(t/87,0,1),q=ease(k);
      const flight=m.flightAt?clamp((t-m.flightAt)/23,0,1):0;
      const catchPose=C.ANIM_STATES.maul.idle.onFrame[0];
      const x=(m.startX+(m.lootX-m.startX)*q)*(1-flight)+(p.x+p.facing*catchPose.anchor.x)*flight;
      const y=(m.startY-28+(FLOOR-46-m.startY+28)*q-110*Math.sin(Math.PI*k))*(1-flight)
        +(p.y+catchPose.anchor.y)*flight-68*Math.sin(Math.PI*flight);
      if(t>64) {
        c.save(); c.globalAlpha=clamp((t-64)/18,0,1)*(1-flight);
        lootCell(c,2,(t-64)%15,m.lootX,FLOOR,96,112); c.restore();
      }
      // 맞고 튀어 오를 때부터 라그가 드는 크기의 그림으로 바뀐다.
      const prize=m.flightAt?C.sprites.hammers.maul:C.sprites.weapons.hammer;
      const i=m.flightAt?Math.min(3,Math.floor(flight*4)):Math.min(4,Math.floor(k*5));
      c.save(); c.translate(x,y); c.scale(m.flightAt?p.facing:m.lootDir,1);
      tool(c,prize,i,0,0); c.restore();
    } else {
      for(const o of m.props) {
        if(o.born>t) continue;
        for(let i=0;i<(o.marks||0);i++) cel(c,'glint',4,o.x+i*12-5,o.y-40,1,.16);
        put(c,o.net?'wh-net':'wh-shard',o.x,o.y,o.net?40:15);
      }
      if(!m.paper && t-m.freeAt<106)
        label(c,'교환인 줄 알았는데.',320,112,13,GOLD);
    }
  }
  // 예고와 실제 타격은 착지점과 사선을 공유한다.
  function drawLayer(c,id,frame,x,y,d,w,h,base,alpha,extent=w) {
    c.save();
    c.translate(x,y); c.scale(d,1);
    c.globalAlpha*=alpha;
    if(id!=='impact' && id!=='clash' && id!=='crit' && id!=='read' && id!=='footmark' && !id.endsWith('-ground')) c.globalCompositeOperation='lighter';
    const def=C.sprites.vfx[id];
    if(extent>=w) cell(c,def,frame,-w/2,-h*base,w,h);
    else if(extent>0 && ready(loadSheet(def))){
      const {sx,sy,sw,sh}=C.spriteRect(def,frame),crop=sw*extent/w;
      c.drawImage(loadSheet(def),sx+(sw-crop)/2,sy,crop,sh,-extent/2,-h*base,extent,h);
    }
    c.restore();
  }
  // 땅에 깔리는 것과 몸 앞에서 터지는 것을 나눈다.
  const above=new Set(['flash','arc','storm','burst','duet','resonance','clash','crit']);
  function layers(c,m,front,b) {
    for(const e of m.layers||[]) {
      if(above.has(e.id)!==front || m.t<e.t) continue;
      const def=C.sprites.vfx[e.sheet];
      const tracking=(e.id==='arc'||e.id==='storm') && m.sequence===e.sequence;
      const frame=Math.floor((m.t-e.t)*((e.id==='arc'||e.id==='storm')?def.frames/e.life:def.fps/60));
      if(frame>=def.frames) continue;
      if(e.id==='footmark') {
        drawLayer(c,'footmark',frame,e.x,FLOOR,e.dir,def.sw,def.sh,1-def.groundOffsetY/def.sh,1);
        continue;
      }
      if(e.id==='clash') {
        drawLayer(c,'clash',frame,e.x+e.dir*e.length*.08,e.y,e.dir,e.length,e.length,.6,reduced.matches?.6:1);
        continue;
      }
      if(e.id==='crit') {
        // 굵은 세 줄은 오래, 조각은 빠르게 넘긴다.
        const slash=C.blow.slash.findIndex(end=>m.t-e.t<end);
        if(slash>=0) drawLayer(c,'crit',slash,e.x+e.dir*10,e.y,e.dir,190,190,.5,1);
        continue;
      }
      const arc=e.id==='arc'||e.id==='storm',pulse=e.id==='pulse',flash=e.id==='flash';
      const size=e.length*(flash?C.sword.flash:pulse?C.huntFX.pulse:
        e.id==='storm'||e.id==='burst'?C.sword.storm:arc?C.sword.arc:C.sword.ground);
      const fade=m.stage==='prepare' && e.sequence!==m.sequence ? C.huntFX.light : 1;
      const strength=C.sword.opacity[arc?e.id:flash?'flash':pulse?'pulse':'ground'];
      const alpha=fade*strength*(frame<2?1:.72*(def.frames-frame)/(def.frames-2))*e.gain*(reduced.matches?.44:1);
      const follow=tracking;
      const x=follow?b.x+e.dir*m.sprite.anchor.x:e.x;
      const y=follow?b.y+m.sprite.anchor.y:e.y;
      const base={duet:.92,frost:.88,crest:.91,unison:C.huntFX.groundBase}[e.id];
      drawLayer(c,e.sheet,frame,x,y,e.dir,size,arc||flash||base?size:size*.55,
        base??(arc||flash?.5:pulse?(frame<4?.61:.53):.82),alpha);
    }
  }
  function fieldWind(c,m,b) {
    const q=m.field,d=q?.dir??b.dir;
    if(!q?.aura || m.ending || m.stage!=='prepare') return;   // 되받아치는 수는 멈춤이 풀린 뒤에야 전조가 정해진다
    const frame=q.tell,k=clamp(m.age/m.span,0,1);
    const w=C.sprites.weapons[m.weapon.id],shot=q.echo||q.style==='high';
    const start=q.echo?q.reach:shot?q.origin:q.low;
    const end=q.echo?q.limit:shot?q.origin+d*C.motion.range:q.high;
    const length=Math.abs(end-start),width=clamp(length,w.length*C.huntFX.tell,w.length*C.huntFX.maxSpan);
    // 여백을 잘라 표시 구역은 실제 회피 경계에 한정한다.
    const y=shot?q.line:FLOOR;
    const phase=C.huntFX.phases[+!!m.phase];
    if(q.returning){
      drawLayer(c,'frost',Math.min(2,Math.floor(k*3)),end,FLOOR,d,width,width*.5,.88,.28+.42*k);
    }
    if(shot && !q.air){
      drawLayer(c,q.aura,frame,(start+end)/2,FLOOR,d,length,52,C.huntFX.groundBase,.26+.24*k);
    }
    drawLayer(c,q.aura,frame,(start+end)/2,y,d,width,
      shot?(q.size||q.shot)*1.6:94,C.huntFX.groundBase,.55+.4*k,length);
  }
  // 전조가 차오르는 동안 날 끝에 모이는 빛. 몸보다 앞에 놓인다.
  function chargeLight(c,m,b) {
    const q=m.field;
    if(!q || m.ending || m.stage!=='prepare' || q.tell==null) return;
    const w=C.sprites.weapons[m.weapon.id],{anchor,weaponFrame:i}=m.sprite,k=clamp(m.age/m.span,0,1);
    const [gx,gy]=w.grips[i],[tx,ty]=w.tips[i],size=w.length*C.huntFX.charge;
    drawLayer(c,C.huntFX.phases[+!!m.phase]+'-flash',Math.min(1,q.tell),b.x+b.dir*(anchor.x+(tx-gx)*.68),
      b.y+anchor.y+(ty-gy)*.68,q.dir??b.dir,size,size,.5,C.sword.opacity.charge*(.3+.5*k));
  }
  // 읽기 신호. 은청색 쐐기는 망치로 맞받고, 붉은 삼각형은 비킨다. 무기 끝에서 잠깐 번쩍이고 사라진다.
  function readMark(c,m,b) {
    const g=m.grit,s=m.scene;
    if(s?.film) {
      if(s.markAt==null) return;
      // 느려진 동안 마지막 칸을 남겨 둔다. 이 표시가 떠 있을 때 한 번 치면 된다.
      const t=m.t-s.markAt,i=Math.min(2,Math.max(0,C.clash.markTicks.findIndex(end=>t<end))),size=C.clash.markSize[0]*1.2;
      drawLayer(c,'read',t>=C.clash.markTicks[2]?2:i,s.mark[0],s.mark[1],s.side,size,size,.5,1);
      label(c,'Z',s.mark[0],s.mark[1]+7,20,IVORY);
      return;
    }
    if(g) {
      // 힘겨루기 신호는 두 무기가 맞닿은 곳에서 터진다.
      const t=m.t-(g.markAt??-1e9),size=C.clash.markSize[0]*1.25;
      if(t>=0 && t<C.clash.markTicks[3]) drawLayer(c,'read',C.clash.markTicks.findIndex(end=>t<end),b.x+g.dir*g.gap*.55,FLOOR-52,b.dir,size,size,.5,1);
      return;
    }
    const q=m.field,K=C.clash,t=m.t-(q?.readAt??-1e9);
    if(!q || m.ending || t<0 || t>=K.markTicks[3]) return;
    let x=q.reach,y=q.line;
    const size=K.markSize[q.read?1:0];
    if(q.point!=null) { x=q.point; y=FLOOR-26; }
    else if(q.air) x=q.origin+b.dir*70;
    else if(!q.echo && q.style==='drop') { x=(q.low+q.high)/2; y=FLOOR-20; }
    else if(!q.echo) {
      const w=C.sprites.weapons[m.weapon.id],{anchor,weaponFrame:i}=m.sprite;
      x=b.x+b.dir*(anchor.x+w.tips[i][0]-w.grips[i][0]);
      y=b.y+anchor.y+w.tips[i][1]-w.grips[i][1];
    }
    drawLayer(c,'read',q.read+K.markTicks.findIndex(end=>t<end),clamp(x,30,W-30),clamp(y,44,FLOOR-14),b.dir,size,size,.5,1);
  }
  // 베는 순간의 잔상. 날이 움직이는 칸에서만 나온다.
  function smear(c,m,b) {
    const pair=huntPair(m);
    if(!pair || !pair.s.smear || m.stage==='rest' || m.cancelled || m.field?.echo || m.field?.style==='high' || reduced.matches) return;
    const {s,weapon}=pair,size=weapon.length*C.huntFX.smear;
    c.save(); c.translate(b.x,b.y); c.scale(b.dir,1); c.globalAlpha*=C.huntFX.smearAlpha;
    cell(c,C.sprites.vfx.smear,s.frame,s.anchor.x-size/2,s.anchor.y-size/2,size,size);
    c.restore();
  }
  // 솔의 빛은 몸과 따로 그려 층 순서를 지킨다.
  function partnerLight(c,m) {
    const a=m.ally;
    if(!a || m.scene) return;
    const s=a.sprite,size=C.sprites.gear.sol.length*C.sword.arc;
    if(s?.tell) drawLayer(c,'charge',s.frame,a.x+a.dir*21,a.y-40,a.dir,size,size,.5,.35);
    if(s?.smear) drawLayer(c,'arc',s.frame,a.x+a.dir*20,a.y-21,a.dir,size,size,.5,.4);
  }
  // 1 배경 → 2 전조와 그림자 → 3 땅의 충격파. 4~6(뒤 무기, 몸, 앞 무기)은 view.js가 배우별로 부른다.
  function under(c,g,helpers) {
    const m=g.wx,b=foe(g),p=g.player;
    if(!b) return;
    c.save(); backdrop(c,m);
    const film=m.scene?.film?m.scene:null;
    if(!m.ending && !film && g.state==='play') title(c,m,g,b);
    fieldWind(c,m,b);
    if(film) filmProps(c,m,film,false);
    if(film?!film.hide.b:b.hp>0 || m.scene || m.ending<42) groundShadow(c,b.x,FLOOR,104,FLOOR-b.y);
    if(m.ally && (film?film.part.a && !film.hide.a:!m.scene)) groundShadow(c,m.ally.x,FLOOR,58,FLOOR-m.ally.y);
    groundShadow(c,p.x,FLOOR,50,FLOOR-p.y);
    layers(c,m,false,b);
    if(m.ending && m.props && !m.receiptOnly) loot(c,m,b,p);
    c.restore();
  }
  // 동료의 몸과 피리. 보스, 라그와 같은 층에서 함께 그린다.
  function allyBody(c,g,part) {
    const a=g.wx?.ally,s=g.wx?.scene;
    if(!a || s && !s.film) return;
    if(!s) { actorBody(c,a,'sol',C.actorTiming.sol,part); return; }
    if(!s.part.a || s.hide.a) return;
    if(!s.show.a) actorBody(c,a,'sol',C.actorTiming.sol,part);
    else if(!part || part==='body') filmCell(c,a,a.dir,s.show.a,C.actorTiming.sol/C.ANIM_STATES.sol.idle.sw);
  }
  // 장면 소품. 그림자와 폭발은 몸 뒤, 풀숲은 몸 앞.
  function filmProps(c,m,s,front) {
    const F=C.sprites.film,t=s.t,place=(def,i,x,dir=1)=>{ c.save(); c.translate(x,FLOOR); c.scale(dir,1); body(c,def,i); c.restore(); };
    const flip=x=>s.side>0?x:W-x;
    if(s.part===s.film) for(const o of s.film.props||[]) {
      if(t<o.at || t>=o.until || (o.id==='grass')!==front) continue;
      const k=(t-o.at)/(o.until-o.at),x=flip(o.x[0]+(o.x[1]-o.x[0])*k);
      if(o.id==='grass') place(F.grass,t<o.open?Math.floor(t/7)%4:Math.min(7,4+Math.floor((t-o.open)/6)),x);
      else {
        const shade=img('prop_swordshade');
        if(ready(shade)) { c.save(); c.globalAlpha*=Math.min(1,3.2*k,4*(1-k)); c.translate(x,FLOOR-2); c.scale(s.side,1); c.drawImage(shade,-256,-44,512,96); c.restore(); }
      }
    }
    if(!front && s.burst) {
      const i=Math.floor((m.t-s.burst.at)/5);
      if(i<F.burst.frames) place(F.burst,i,s.burst.x);
    }
  }
  // 주울 수 있는 부적, 망치에 매달린 부적, 치명타 숫자.
  function claws(c,m,p) {
    const {item,tied}=C.sprites.claw,B=C.blow;
    if(item) for(const o of m.loot||[]) {
      const left=B.life-o.t;
      if(left<B.fade && Math.floor(left/6)%2) continue;
      const air=o.t<B.flight,i=air?Math.floor(o.t/5)%4:4+Math.floor(o.t/9)%4;
      if(!air) groundShadow(c,o.x,FLOOR,30);
      cell(c,item,i,o.x-item.sw/2,(air?o.y:FLOOR-15)-item.sh/2);
    }
    if(tied && m.honed>0 && !m.ending) {
      const at=hammerHead(p),n=Math.min(3,m.honed);
      if(at) cell(c,tied,(3-n)*2+Math.floor(m.t/14)%2,at.x-32,at.y-14);
    }
  }
  function critText(c,m) {
    const e=m.crit,life=46;
    if(!e || m.t-e.t>=life) return;
    const t=m.t-e.t,k=t/life,pop=1+.55*Math.exp(-t/2.6),x=clamp(e.x+e.dir*18*ease(k),60,W-60),y=Math.max(64,e.y-34-20*ease(k));
    c.save(); c.globalAlpha*=Math.min(1,(1-k)*3); c.translate(x,y); c.scale(pop,pop);
    label(c,'치명타',0,-24,13,'#ffd9de','center','#4b0d22');
    label(c,String(e.dmg),0,2,30,'#ffffff','center','#a3123a');
    c.restore();
  }
  // 접촉 원화 유지 시간, 잔상 벡터, 파편 폭·각도, 흙먼지 폭.
  function profile(hold,dx,dy,spread,angle,dust) {
    return {hold,dx,dy,spread,angle,dust};
  }
  const responses={
    greatsword:profile(4,12,-24,138,-.63,135),
    'dual-blades':profile(1,-18,9,71,.68,0),
    bow:profile(1,-12,0,55,-.19,0),
    'sword-shield':profile(2,-8,-8,76,.45,47),
    horn:profile(3,0,0,120,0,75),
    lance:profile(2,-32,0,130,-.06,0),
    'light-bowgun':profile(1,-7,0,48,.14,0),
    'switch-axe':profile(3,-19,16,139,-.39,82),
    glaive:profile(3,0,-35,94,-1.4,108),
    gunlance:profile(3,-21,-3,151,-.21,86),
    longsword:profile(2,6,-28,102,1.21,60),
    'charge-blade':profile(3,-8,18,110,-.89,128),
    'heavy-bowgun':profile(4,18,0,145,.08,72),
    hammer:profile(5,0,-19,155,-1.56,168)
  };
  const response=id=>responses[id];
  function projectile(c,m,z) {
    c.save();
    const tool=C.sprites.weapons[m.weapon.id],span=m.field.air?C.fury.crest:tool.length*C.hunter.shotScale;
    const def=C.sprites.vfx[m.field.projectile];
    const frame=Math.min(def.frames-1,Math.floor(def.frames*(m.age-m.span)/(m.field.end+1)));
    c.translate(z.cx,z.cy); c.scale(m.dir,1);
    cell(c,def,frame,-span*C.huntFX.shotHead,-span/2,span,span);
    c.restore();
  }
  function over(c,g) {
    const m=g.wx,b=foe(g),p=g.player;
    if(!b) return;
    c.save();
    if(m.zones[0]?.shot && !m.landed) projectile(c,m,m.zones[0]);
    if(m.field?.echo && m.zones[0]) {
      const z=m.zones[0];
      const span=C.sprites.weapons[m.weapon.id].length*C.hunter.shotScale;
      const edge=m.field.edge;
      const frame=Math.min(3,Math.floor(4*(m.age-m.span)/(m.field.end+1)));
      drawLayer(c,m.field.projectile,frame,z.cx,edge?z.cy:FLOOR,m.field.dir,
        span,z.h*1.65,edge?.68:.88,.83);
    }
    if(m.returnWave && m.t-m.returnWave.t<12) {
      const u=(m.t-m.returnWave.t)/12, x=m.returnWave.x;
      const span=C.sprites.weapons[m.weapon.id].length*C.hunter.shotScale;
      drawLayer(c,'crest',Math.floor(4*u),x+(b.x-x)*u,FLOOR,Math.sign(b.x-x)||1,span,span*.5,.91,.85);
    }

    smear(c,m,b);
    chargeLight(c,m,b);
    partnerLight(c,m);
    layers(c,m,true,b);
    if(m.scene?.film) filmProps(c,m,m.scene,true);
    claws(c,m,p);
    readMark(c,m,b);
    critText(c,m);
    if(m.homerAt && m.t-m.homerAt<16) {
      const size=C.sprites.weapons[m.weapon.id].length*C.sword.flash;
      drawLayer(c,C.huntFX.phases[+!!m.phase]+'-flash',Math.floor((m.t-m.homerAt)/4),b.x,b.y-40,-b.dir,size,size,.5,C.sword.opacity.flash);
    }
    if(m.rewardAt && m.t-m.rewardAt<18) {
      const u=ease((m.t-m.rewardAt)/18);
      cel(c,'glint',7+Math.floor(u*8),p.x+(320-p.x)*u,(p.y-p.h-10)*(1-u)+22*u,1,.54);
    }
    if(m.ending) {
      const u=Math.min(1,m.ending/53);
      put(c,'mw-helmet',b.x,b.y-20-604*u*(1-u),61);
      if(!m.freeAt && m.ending>=65 && !m.paper) label(c,m.flightAt?'뇌각추!':'손잡이만 달면…',320,112,15,IVORY);
    }
    c.restore();
  }

  // 기술 시계만 사용한다. 상처로 늦어진 박자와 일시정지 중에는 활자도 그대로 멎는다.
  function title(c,m,g,b) {
    if(m.scene) {
      const t=m.scene.age;
      if(t>=C.knee) label(c,t<C.knee+C.roar?'뇌각 각성':'Ⅱ  ·  폭우',320,106,20,GOLD);
      return;
    }
    if(m.say && m.stage!=='prepare') {
      label(c,m.say.text,320,113,20,IVORY);
      return;
    }
    if(m.cancelled || (m.stage!=='prepare' && m.stage!=='attack')) return;
    if(m.field?.echo) {
      label(c,m.field.edge?'잔광 · 가로섬광':m.field.returning?'잔뢰 · 되감기':'빙뢰 · 얼음물결',320,106,17,GOLD);
      return;
    }
    const w=m.weapon, age=m.frameAge??m.age, t=age-m.span;
    const i=m.field?0:w.windows.findIndex(([start,end])=>start<=m.windowEnd && t<=end);
    if(i<0 || (w.id==='longsword' && i && !m.landed)) return;
    const [start,end]=m.field?[0,m.windowEnd]:w.windows[i];
    const since=t-start, last=end===m.windowEnd;
    const k=clamp(age/m.span,0,1);
    const press=clamp(1+since/10,0,1), q=1-press;
    const pulse=since<0?0:1-clamp(since/5,0,1);
    const opening=ease(age/9);
    const exit=last?clamp((since-2)/Math.max(1,Math.min(7,end-start-2)),0,1):0;
    const still=reduced.matches;
    const motion=still?0:1;
    const airborne=Math.min(b.y-130,g.player.y-59);
    const actorX=b.y-130<g.player.y-59?b.x:g.player.x;
    const center=320+142*clamp((320-actorX)/96,-1,1);
    const wide=w.id==='greatsword';
    const x=wide||still?320:320+(center-320)*clamp((172-airborne)/45,0,1);
    const space=Math.min(x,W-x);
    const sizeLimit=Math.min(1,space/212);
    c.save();
    c.textBaseline='middle';
    c.translate(x,m.field?111:132);
    c.scale(sizeLimit*(m.field?.69:1),sizeLimit*(m.field?.69:1));
    c.globalAlpha*=1-exit;
    const inkWidth=wide?Math.min(632,282+335*k):394;
    ink(c,0,0,-8,inkWidth*(1-motion*.26*(1-opening)),wide?103:91);
    const caption=m.phase?m.score+'  /  '+w.name:w.name+'  ·  '+w.skill;
    const captionWidth=measure(c,caption,13);
    mark(c,m.index,-captionWidth/2-17,-45,24);
    label(c,caption,0,-45,13,GOLD);
    if(!still && pulse) {
      c.save();
      c.globalAlpha*=pulse;
      ink(c,1,0,1,inkWidth,64);
      c.restore();
    }
    const word=(s,x=0,y=0,size=36,sx=1,sy=1,angle=0,alpha=1,color=IVORY)=>{
      c.save();
      c.globalAlpha*=alpha;
      c.translate(x,y*motion);
      c.rotate(angle*motion);
      c.scale(1+(sx-1)*motion,1+(sy-1)*motion);
      label(c,s,0,0,size,pulse>.6?GOLD:color);
      c.restore();
    };
    const direction=m.dir*motion;
    const spill=(text,gap,height,tilt)=>{
      [...text].forEach((s,j)=>{
        const offset=j-(text.length-1)/2;
        word(s,offset*(38+gap*motion),height*(j%2?1:-1),36,1,1,tilt*offset);
      });
    };
    switch(w.id) {
      case 'greatsword': {
        const step=m.accents.filter(f=>age>=f).length-1;
        if(step<0) { word('참 모아베기',0,0,23,.8+.2*opening); break; }
        const words=['눈 한 줌','산 한 채','통째로!!!'];
        const sizes=[24,36,62], a=ease((age-m.accents[step])/9);
        if(step && a<1 && !still) {
          word(words[step-1],-330*a,0,sizes[step-1],1,1,-.12*a,1-a);
          ink(c,1,-153*a,0,360,77);
        }
        if(step<2) {
          const grow=.56+.44*a;
          word(words[step],(1-a)*motion*110,0,sizes[step],grow,grow,0,1,step? '#ffad52':GOLD);
        } else {
          const body='통째로', tail='!!!';
          const bodyWidth=measure(c,body,62), tailWidth=measure(c,tail,62);
          const stretch=still?1:600/(bodyWidth+tailWidth)*(.56+.36*a+.08*(i?1:press));
          const height=.57+.43*a;
          word(body,-tailWidth*stretch/2,3,62,stretch,height);
          word(tail,bodyWidth*stretch/2,i?-10*q:3,62,stretch,height+(i ? .24*pulse:0),0,1,'#ffb349');
        }
        break;
      }
      case 'dual-blades': {
        const swing=(i%2?-1:1)*(1-2*press);
        for(const side of [-1,1]) {
          const distance=still?side*24:side*swing*(105-24*i);
          word(side<0?'난':'무',distance,side*18*Math.sin(press*Math.PI),38,1+pulse*.22,1,side*swing*.38);
        }
        break;
      }
      case 'bow':
        if(!i) spill(m.field?'화살':'유도',65*q,-9*q,.4*q);
        else for(const side of [-1,1])
          word(side<0?'화':'살',side*(21+16*q*motion)-direction*q*125,side*20*Math.sin(Math.PI*q),36,1+.35*pulse);
        break;
      case 'sword-shield':
        if(!i) word('밀쳐',0,-14*Math.sin(press*Math.PI),29,1+.32*pulse,1-.26*pulse);
        else word('베어내리기',-52*q*direction,-14*q,35,.75+.38*press,.47+.59*press,-.17*q);
        break;
      case 'horn': {
        const swell=.78+.55*press;
        if(i && !still) word('울려',0,0,32,1.6+press,1.6+press,0,.29*q);
        word(i?'또 울려':'울려',0,0,34,swell,swell);
        break;
      }
      case 'lance':
        if(k<.6) spill('받고…',-5,12*(1-k/.6),0);
        else word('찌른다',direction*(press-.5)*72,0,35,.71+1.36*press,1-.17*press);
        break;
      case 'light-bowgun':
        word(i?'따라탕':'탕',-direction*(pulse*47+q*14),0,38,1-(i ? .38:.2)*pulse,1+.18*pulse);
        break;
      case 'switch-axe':
        if(k<.6) {
          word('각',-22-motion*(54-94*k),0,36,Math.cos(k*TAU/.6));
          word('성',22+motion*(54-94*k));
        } else if(!i) word('각성',0,0,38,1+.65*press);
        else spill('전부해방',press*43,0,.11*press);
        break;
      case 'glaive': {
        const rise=Math.sin(Math.PI*k);
        if(!still) for(const side of [-1,1]) word('급습',side*75*q,-13*rise,30,.86,.86,side*.19*q,.42*q);
        word('급습',0,-15*rise,36,1-.26*q,.78+.48*press);
        break;
      }
      case 'gunlance':
        if(!i) word('꽂고',direction*(press-.5)*58,0,36,.65+.48*press,1.13);
        else [...'전탄발사'].forEach((s,j)=>word(s,(j-1.5)*(still?38:25+45*press),0,38,.48+.61*press,1.16-.3*pulse));
        break;
      case 'longsword':
        if(i) {
          if(!still) for(let j=0;j<3;j++) {
            const fall=clamp(press*1.6-j*.3,0,1);
            word('해방',0,-24*(1-fall),38,1,1,0,.18*fall,'#ec533a');
          }
          word('해방',0,-15*q,38,1,1+.21*q,0,1,'#ff7856');
        } else { word('발목',-39,-14*q); word('베기',39,14*q); }
        break;
      case 'charge-blade':
        if(!i) spill('빙판쓸기',23*q,12*q,.32*q);
        else {
          if(i===2) word('해',-28,0,39,1,1,0,.62);
          word(i===1?'해':'방',i===1?-28:28,14*q,39,1,.36+.74*press);
        }
        break;
      case 'heavy-bowgun':
        for(const side of [-1,1]) word(side<0?'뇌':'관',side*(22+motion*(82*(1-k)+pulse*88)),0,39,1-.37*k*q,1+.22*k);
        break;
      case 'hammer':
        if(k<.75) word('혼신',0,0,32,1,1,2*TAU*k/.75);
        else word('내려쳐',0,-17*q,39,1+pulse*.38,1-.51*pulse);
        break;
    }
    c.restore();
  }
  function measure(c,s,size) {
    c.font='900 '+size+'px "Malgun Gothic",sans-serif';
    return c.measureText(s).width;
  }

  function fieldHUD(c,g) {
    const m=g.wx,p=g.player,b=foe(g);
    if(!b||m.ending||g.state==='dead'||m.scene?.film) return;
    c.save(); c.textBaseline='alphabetic';
    for(let i=0;i<5;i++) {
      const x=286+i*17, lit=i<m.stars;
      label(c,'★',x,26,15,lit?IVORY:'#687890');
    }
    for(const [actor,x,name,color] of [[p,138,'라그',MINT],[b,502,'와일즈 추랑이'+(m.finale?' Ⅱ · 결전':m.phase?' Ⅱ · 폭우':' Ⅰ'),GOLD]]) {
      const fraction=clamp(actor.hp/actor.max,0,1);
      ink(c,0,x,19,296,45);
      label(c,name,x-105,21,12,IVORY,'left');
      label(c,actor===p?Math.ceil(p.hp)+' / '+p.max:Math.ceil(fraction*100)+'%',x+105,21,12,color,'right');
      c.font='bold 12px monospace'; c.textAlign='left';
      const bar='━'.repeat(28);
      c.fillStyle='#586275'; c.fillText(bar,x-105,33,210);
      c.fillStyle=color; c.fillText(bar.slice(0,Math.ceil(fraction*28)),x-105,33,210*fraction);
    }

    c.restore();
  }
  function time(t) { return Math.floor(t/3600)+':'+String(Math.floor(t/60)%60).padStart(2,'0'); }
  // 장면 동안 위아래를 좁힌 띠와 이름.
  function filmFrame(c,m) {
    const s=m.scene,open=s.part===s.film?ease(s.t/10):1,close=s.part!==s.film || !s.film.ask?clamp((s.part.length-s.t)/10,0,1):1,h=27*open*close;
    c.save();
    c.fillStyle=NAVY; c.fillRect(0,0,W,h); c.fillRect(0,H-h,W,h);
    const t=s.film.title && s.part===s.film?s.t-s.film.title.at:-1;
    if(t>=0) {
      const k=ease(t/12),x=s.side>0?226:414;
      c.globalAlpha=Math.min(1,t/5,(s.part.length-s.t)/8);
      ink(c,0,x-(1-k)*50*s.side,120,392,108);
      label(c,s.film.title.small,x+(1-k)*34*s.side,98,15,'#c9d6e6');
      label(c,s.film.title.big,x-(1-k)*22*s.side,134,34,IVORY);
    }
    c.restore();
    if(!s.reel) return;
    window.CUT.draw(c,s);
    if(s.t>20 && s.t<s.reel.at+window.CUT.plan(s.reel).wipe) { c.save(); c.globalAlpha=.7*Math.min(1,(s.t-20)/10); label(c,'점프로 넘기기',W-14,350,10,'#c9d6e6','right'); c.restore(); }
  }
  // 장면의 카메라. 화면 밖이 보이지 않게 가장자리에서 멈춘다.
  function camera(c,g) {
    const cam=g.wx?.scene?.cam;
    if(!cam) return;
    const z=Math.max(1,cam.z),x=clamp(cam.x,W/2/z,W-W/2/z),y=clamp(cam.y,H/2/z,H-H/2/z);
    c.translate(W/2,H/2); c.scale(z,z); c.translate(-x,-y);
  }
  function top(c,g) {
    const m=g.wx, loss=g.state==='dead';
    if(m.scene?.film) { filmFrame(c,m); return; }
    if(!loss && !m.paper) return;
    if(m.story && g.state!=='play') return;
    const b=foe(g);
    c.save();
    c.textBaseline='alphabetic';
    const reveal=loss?1:ease((m.ending-m.paper+1)/17);
    c.globalAlpha=reveal;
    c.translate(0,(1-reveal)*14);
    ink(c,0,320,174,580,290);
    label(c,loss?'토벌 실패':'토벌 정산서',183,108,19,IVORY,'left');
    label(c,loss?'재도전':m.result.title,457,107,14,GOLD,'right');
    const rows=[['사냥 시간',time(loss?m.t:m.time)],['피격',m.hitsTaken+'회'],
      ['상처 파괴',m.breaks+'회'],['상쇄',m.offsets+'회'],
      loss?['추랑이 남은 체력',Math.ceil(b.hp/b.max*100)+'%']:['무기 교체 · 추랑이',m.swaps+'회']];
    rows.forEach(([key,value],i)=>{
      label(c,key,187,136+i*21,12,IVORY,'left');
      label(c,value,453,136+i*21,13,GOLD,'right');
    });
    label(c,loss?'한 판 더?':m.result.quip,320,254,14,IVORY);
    c.restore();
  }
  // 공용 메뉴의 재개 버튼, 기술, 계약, 유물 목록은 그대로 둔다.
  function pauseControls(game) {
    const ui=document.getElementById('ui');
    if(!ui) return;
    const observer=new MutationObserver(()=>{
      if(!game.wx?.hunt) return;
      const pane=ui.querySelector('.huntPause');
      if(!pane) return;
      const nodes=document.createTreeWalker(pane,NodeFilter.SHOW_TEXT);
      for(let n=nodes.nextNode();n;n=nodes.nextNode()) {
        if(n.data.includes('↓ 숙이기')) n.data='← → 이동　 ↓ 숙이기　 Space 점프　 Ctrl 대시';
        if(n.data.includes('Z 별 모으기')) n.data='Z 내려찍기·길게 모아치기　 공중 ↓+Z 강타';
        if(n.data.includes('별 다섯 개로 홈런')) n.data='★ × 5　 부적이 떨어진다　　 M 소리';
      }
    });
    observer.observe(ui,{childList:true});
  }
  function install(game) {
    pauseControls(game);
    const all=['master/awakening','master/marks','master/lettering','bg_hunt_field','bg_hunt_storm','master/hammer/fx',
      'foes/mw-helmet','prop_swordshade','foes/wh-net','foes/wh-shard','fx/wilds-glint'];
    all.forEach(img);
    for(const group of [...Object.values(C.ANIM_STATES),C.sprites.gear,C.sprites.hammers,C.sprites.bodyTracks,C.sprites.weapons,C.sprites.vfx,C.sprites.film,C.sprites.claw,{shadow:C.sprites.shadow}])
      for(const def of Object.values(group)) loadSheet(def);
    game.huntReady=()=>all.every(n=>img(n).complete) && [...sheets.values()].every(s=>s.complete);
    const old = Object.assign({}, window.WILDS_VIEW), mine = { under, over, top, fieldHUD, stance, camera };
    for (const name in mine) window.WILDS_VIEW[name] = function (c, g) { return (g.wx && g.wx.hunt ? mine : old)[name].apply(this, arguments); };
  }
  window.WILDS_HUNT_VIEW = { install, landing, link, response, maulBody, ragStroke, actorBody, allyBody, hammerFX, footDust, groundShadow, ragPair, huntPair };
})();
