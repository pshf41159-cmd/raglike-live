// 들판 → 각성. 두 체력을 모두 소진한 뒤에만 정산한다.
(function (root) {
  'use strict';
  const {GAME_CONFIG:C,PLAYER_SIZE,combatSize,tellTicks,weaponMotion,groundStride}=typeof module!=='undefined'?require('./game-config.js'):root;
  const FILMS=typeof module!=='undefined'?require('./wilds-film.js'):root.WILDS_FILMS;
  const M=C.motion, K=C.clash, V=C.huntFX, H=C.sprites.hunterFrames, Y=C.fury, W=C.blow;
  const F=312, L=36, R=604, HP=C.huntHP[0];
  const clamp=(v,l=L,r=R)=>Math.max(l,Math.min(r,v));
  const mix=(a,b,k)=>a+(b-a)*k;
  const easeOut=k=>1-(1-k)**3;
  const unit=k=>clamp(k,0,1);
  const cross=(p,z)=>p.x+p.w/2>z.x && p.x-p.w/2<z.x+z.w && p.y>z.y && p.y-p.h<z.y+z.h && (!z.intersects || z.intersects(p));
  const patterns=[
    'cleave','skim','high','brace','drop','brace','high',
    'cleave','drop','brace','skim','skim','high','drop'
  ];
  const beats={
    cleave:[50,6,21,16], skim:[-100,12,16,11], high:[0,18,19,10],
    brace:[-50,6,18,14], drop:[125,5,23,17]
  };
  function weapon(id,mark,name,skill) {
    const index=bookIndex++,style=patterns[index];
    const [delta,end]=beats[style];
    return {id,mark,name,skill,style,wind:[C.hunter.wind[index],tellTicks(C.rainMs+delta*.45)],windows:[[0,end]],rest:[C.hunter.rest[index],C.recover[style]]};
  }
  let bookIndex=0;
  const book=[
    weapon('greatsword',0,'대검','설산 가르기'),
    weapon('dual-blades',3,'쌍검','눈밭 난무'),
    weapon('bow',13,'활','바람깃'),
    weapon('sword-shield',2,'한손검','방패 밀치기'),
    weapon('horn',5,'수렵피리','종소리 낙하'),
    weapon('lance',6,'랜스','서리 말뚝'),
    weapon('light-bowgun',11,'라이트보우건','한 발 먼저'),
    weapon('switch-axe',8,'슬래시액스','빙벽 쪼개기'),
    weapon('glaive',10,'조충곤','잠자리 급습'),
    weapon('gunlance',7,'건랜스','용항 쐐기'),
    weapon('longsword',1,'태도','발목 베기'),
    weapon('charge-blade',9,'차지액스','빙판 쓸기'),
    weapon('heavy-bowgun',12,'헤비보우건','뇌관 저격'),
    weapon('hammer',4,'해머','벼락 방아')
  ];
  const MOVES=book.map(w=>w.id);
  const leads=[0,2,4,6,8,10,12];
  // 음수는 앞 무기로 날리는 지면파(-1), 검기(-2).
  const {chains,finale}=C.rain;
  const ACTS=['처음부터',...book.map(w=>w.name+' · '+w.skill),
    ...chains.map((seq,j)=>C.rain.names[j]+' · '+seq.map(i=>i===-1?'빙뢰':i===-2?'잔광':book[i].name).join(' → ')),
    '뇌각추 강탈','정산서','무릎 · 포효 · 각성','마지막 승부','격파 후 계약',
    '2페이즈 · 솔 등장 (늦지 않았다)','협공 · 한 박자 늦게',
    '이빨 악물기 (대검)','거기서 기다릴게 (태도)','한 번 더 뛰어봐 (랜스)','1페이즈 분노','등장 장면','협공 · 하늘을 사냥하다'].map(name=>({name}));

  function install(G, rng = Math.random, {story=false} = {}) {
    let m, b, p, introduced=false; // 테스트창에서는 등장 장면을 처음 한 번만 튼다
    const emit = (type, extra) => G.events.push({ type, ...extra });
    const say = (text, n=104) => { m.say = { text, until:m.t+n }; };
    function voice(action,index=0) {
      emit('huntVoice',{action,move:m.move,index,dir:b.dir,storm:!!m.phase,mass:M.mass[m.index]});
    }
    function contactFX(x,y,big,kind,dir=1) {
      if(kind==='ground') fx(m.phase?'rift':'impact',x,F,0,dir);
      else fx('flash',x,y,0,dir,big?1:V.light);
    }
    function smack(x,y,dir,pow,strong=false) {
      m.jolt={dir,pow,t:m.t};
      emit('ridgeImpact',{strong:pow>1});
      const loot=!!m.bat && m.bat.t===m.bat.def.wind;
      const id=p.hammers[p.active];
      const tool=p.maul?C.sprites.hammers.maul:C.sprites.hammers[id]||C.sprites.hammers.blade;
      const mass=p.maul?M.mass[13]:M.hammer[id]||pow;
      // 라그가 때린 빛은 라그의 망치 그림(ragLayer)이 맡는다. 여기서는 전리품과 별 터뜨리기만 그린다.
      if(loot || m.homerAt===m.t) fx('flash',x,y,0,dir,V.light,tool.length);
      if(!loot && strong) emit('huntKick',{dir,mass,vertical:V.low});
      if(!loot && m.stage==='rest') m.staggerAt=m.t;
      emit('contact',{target:loot?null:b,x,y,dir,ms:loot||strong?70:pow>1?50:40,maul:p.maul,loot});
    }
    function reset(quiet) {
      b = G.foes.find(f=>f.kind==='wilds'); p = G.player;
      if (!b) return;
      G.paused = false;
      G.encoreOffer=G.practiceContract=false;
      G.skills.clear();
      if(story) { enter(); if(quiet!==true) introduce(); return; }
      G.resetGame();
      // 점검용 jump도 진행 중인 전투의 장판과 공격 잔상을 이어받지 않는다.
      Object.assign(G,{ state:'play',fx:[],waves:[],shots:[],zones:[],roomHurt:false,justs:0,hitstop:0,quake:0, layout:{width:640,plats:[],pads:[]}, voted:true, donateT:1e9,
        clearTimer:0, roomMod:null, mission:null, hits:0, hitT:0, hype:0, tension:0, wet:0,
        frame:0, time:0, viewers:1, peakViewers:1, kills:0, reflects:0, bestHits:0, supers:0, chain:0, clips:[],
        beaten:[], rewards:[], talk:null, hitSrc:null });
      G.concept=null; p.max=100;
      Object.assign(p,{ x:242,y:F,h:PLAYER_SIZE,vx:0,vy:0,hp:p.max,onGround:true,facing:1,attack:null,cast:null,
        plunge:false,prev:{},invuln:0,dash:0,dashCd:0,hurtPose:0,attackBuf:0,jumpBuf:0,skillCd:{},jumps:0,justT:0,guardAura:0,coyote:0,airT:0,combo:0,comboWindow:0,padT:0,
        encore:-1,curse:-1,ownsMaul:false,maul:false,maulBase:0,boostUntil:0,justDone:false, dashStrike:0, drop:0, swapCd:0, shieldUp:false });
      ready(HP);
      if(quiet!==true && !introduced) introduce();
    }
    function introduce() {
      introduced=true;
      playFilm('entrance',()=>{ m.stage='draw'; });
    }
    // 본편: 진행 중인 방송을 이어받는다. 고인물 모드·회차에 따른 체력 배율도 그대로 반영한다.
    function enter() {
      const base=root.DATA.BOSSES.wilds.hp*3.2;
      Object.assign(G,{ fx:[],waves:[],shots:[],zones:[],hitstop:0,quake:0,
        layout:{width:640,plats:[],pads:[]},voted:true,clearTimer:0,roomMod:null,mission:null });
      Object.assign(p,{ x:242,y:F,h:PLAYER_SIZE,vx:0,vy:0,onGround:true,facing:1,attack:null,cast:null,
        plunge:false,dash:0,dashCd:0,hurtPose:0,attackBuf:0,jumpBuf:0,jumps:0,combo:0,comboWindow:0 });
      ready(Math.round(HP*Math.max(1,b.max/base)));
    }

    function ready(hp) {
      Object.assign(b,{x:360,y:F,vx:0,vy:0,w:78,h:82,p2:false,hp,max:hp,state:'rest',killed:false,dir:-1,
        rot:0,sq:0,stride:0,forceHide:false,forcePose:'normal',onGround:true,flash:0,stun:0,poise:0,hurt:0,
        chain:0,chainT:0,lastHitF:0,t:70});
      Object.assign(p,{recoil:null,pending:{},motion:null,stride:0,walking:false,roll:0,drop:0,blinkTicks:0,coast:0,diveMotion:null,loading:null,brake:0,charge:0,charged:0,prev:{},sliding:0,afterSpot:null,lastSwing:null,
        stop:0,stopHeld:null,stopTaps:null,stopUnlock:0,actionStart:G.frame,landAt:-Infinity});
      C.spriteTick(p,p.maul?'maul':'rag','idle',0,null,null,'enter');
      G.delayed=[]; G.circuit=[]; G.pulses=[];
      // practice 플래그를 켜서 sim.updatePlayer의 본편의 망치·진화·모아치기를 그대로 사용한다.
      m=G.wx={hunt:true,ally:null,secondHP:Math.round(hp*C.huntHP[1]/HP),story,practice:true,donateT:Math.max(2,G.donateT||2),t:0,phase:0,
        song:'wildsHunt',weather:0,act:{id:0,place:''},stage:'draw',ending:0,
        impacts:[],effects:[],zones:[],hitsTaken:0,breaks:0,offsets:0,swaps:0,
        cuts:[0,0],wound:0,wear:0,scar:false,extra:0,seen:[],queue:leads.slice(1),
        fieldQueue:C.hunter.pairs.flat().slice(1),rounds:0,stars:0,habit:{dash:0,jump:0,from:null,peak:0,x:p.x},grit:null,rage:false,shown:{},films:0,face:null,loot:[],honed:0,crit:null,opened:0,clean:true,forced:null,index:0,weapon:book[0],age:-1,span:book[0].wind[0],dir:-1,pose:0,lock:0,bat:null};
      animate('idle',0);
    }
    // 매 회전마다 쌍의 순서만 바꾼다. 첫 수를 읽으면 짝을 늦게 회수한다.
    function nextField(last) {
      const bag=C.hunter.pairs.slice(),order=[];
      while(bag.length){
        const n=Math.floor(rng()*bag.length);
        order.push(...bag.splice(n,1)[0]);
      }
      if(order[0]===last) order.push(...order.splice(0,2));
      return order;
    }
    function driveAt(q,t){
      return weaponMotion(q.mass,1,unit((t+1)/q.brake),q.travel);
    }
    // 판정이 시작되기 전 정해진 틱에 늘 같은 신호를 낸다. 받아칠 수 있는 공격과 비켜야 하는 공격을 가른다.
    const clashable=q=>!q.red && (q.style==='skim' || !q.echo && K.styles.includes(q.style));
    // 무기, 거리, 방향을 정한다. 신호가 뜨는 순간 한 번 더 겨누고 그 뒤로는 바꾸지 않는다.
    function aim(q,limit) {
      if(q.point!=null) { aimPoint(q); return; }
      let d=Math.sign(p.x-b.x)||b.dir;
      if(limit==null && !q.counter && !q.step) {
        if((p.x<125 && d>0)||(p.x>515 && d<0)) d=-d;
        d=p.x<230?-1:p.x>410?1:d;
      }
      const {style,mass}=q,target=clamp(p.x),next=q.step>0 && !q.counter;
      let {travel}=q;
      b.dir=m.dir=d;
      // 이어지는 수는 지금 쥔 날이 실제로 닿는 길이로 간격을 잡는다.
      const close=next && style!=='high',gap=close?reachOf(q)*Y.gap:C.hunter.gap[q.index];
      // 내디딘 뒤에도 칼끝을 화면 안에 둔다. 돌진은 뒤쪽 출발점부터 물린다.
      const stride=style==='drop'?0:close?K.approach:travel*mass;
      let base=clamp(target-d*(gap+stride));
      const near=q.counter?K.approach:next?Y.lunge:limit;
      if(near!=null && style!=='drop') base=clamp(b.x+clamp(base-b.x,-near,near));
      if(close && style!=='drop') travel=q.travel=clamp((target-base)*d-gap,K.approach,q.most)/mass;
      const reach=style==='drop'?base:clamp(base+d*travel*mass);
      const shot=combatSize('projectile');
      Object.assign(q,{target,base,reach,shot,line:q.air?F-q.air-PLAYER_SIZE/2:F-PLAYER_SIZE*.61-shot/2});
      if(style==='high') {
        const w=C.sprites.weapons[m.weapon.id];
        const {anchor,weaponFrame}=toolPose({state:q.anim,frame:V.fire});
        const {tip,grip}=w.onFrame[weaponFrame];
        q.origin=reach+d*(anchor.x+tip[0]-grip[0]);
        return;
      }
      const zones=[],motion=C.ANIM_STATES.wilds[q.anim];
      for(let t=0;t<=q.end;t++){
        const i=motion.frameAt(t+q.lead,q.duration),s=motion.onFrame[i];
        if(!s.active) continue;
        const drive=driveAt(q,t);
        const foot=style==='drop'||t+1>=q.brake?reach:clamp(base+d*drive.offset);
        zones.push(bladeZone(toolPose({...s,state:q.anim,frame:i}),foot));
      }
      q.low=Math.min(...zones.map(z=>z.x)); q.high=Math.max(...zones.map(z=>z.x+z.w));
    }
    // 지금 자세로 휘두를 때 발끝에서 날의 가장 먼 점까지의 거리.
    function reachOf(q) {
      const motion=C.ANIM_STATES.wilds[q.anim];
      let far=60;
      motion.onFrame.forEach((s,i)=>{
        if(!s.active) return;
        const z=bladeZone(toolPose({...s,state:q.anim,frame:i}),0);
        far=Math.max(far,b.dir>0?z.x+z.w:-z.x);
      });
      return far;
    }
    // 기억해 둔 대시의 끝자리로 미끄러져 들어가 그 자리만 벤다.
    function aimPoint(q) {
      const d=Math.sign(q.point-b.x)||b.dir,W=Y.wait;
      b.dir=m.dir=d;
      Object.assign(q,{target:q.point,base:q.from,reach:clamp(q.point-d*W.gap),line:F-40,shot:0,low:q.point-W.half,high:q.point+W.half});
    }
    // 첫 수 뒤에 무엇이 이어질지 고른다. 처음 두 무기는 짧게, 분노하면 한 수 더, 2페이즈는 연계의 마지막 무기만 길게.
    function pickString(weapon) {
      if(m.forced) { const s=m.forced; m.forced=null; return s; }
      const list=Y.strings[weapon.id],n=Math.floor(rng()*list.length),steps=list[n].slice();
      if(m.phase) return m.finale || m.chainStep+1<m.steps.length?steps.slice(0,m.finale?0:1):steps;
      if(m.opened++<Y.warmup) return steps.slice(0,1);
      if(m.rage) steps.push(list[(n+1)%list.length][0]);
      return steps;
    }
    // 연속기의 다음 수. 이을 것이 없으면 false.
    function follow(q,rally=0,recoil=0) {
      const pace=Y.quick[m.phase?2:m.rage?1:0],H0=m.habit;
      let token=q.steps?.shift();
      // 힘겨루기는 맞부딪쳤을 때만 시작한다. 그냥 피했으면 다음 수로 넘어간다.
      while(token==='grit') token=q.steps.shift();
      if(!token) return false;
      let [,mark,style,prize]=/^([!~]*)([a-z]+)(\*?)$/.exec(token);
      const opt={step:(q.step||0)+1,steps:q.steps,rally,recoil,red:mark.includes('!'),prize:!!prize};
      if(style==='wait') {
        style='cleave';
        if(Math.abs(H0.dash)>=Y.wait.least) { opt.point=clamp(p.x+H0.dash); opt.red=true; }
      } else if(style==='air') {
        style=H0.jump?'high':'skim';
        if(H0.jump) { opt.air=clamp(H0.jump,...Y.jump); opt.red=true; }
      } else if(Math.abs(p.x-b.x)>Y.far && (style==='cleave' || style==='brace')) style='skim';
      const span=Math.max(Y.min,Math.round(Y.span[style]*pace));
      opt.hold=mark.includes('~')?Y.hold:0;
      opt.style=style;
      opt.span=(recoil?Math.max(span,Y.bounce):span)+opt.hold;
      startField(q.index,opt);
      if(opt.point!=null) {
        fx('footmark',opt.point,F);
        G.fx.push({type:'num',x:b.x,y:b.y-104,text:'또 그쪽이지?',t:40,color:'#e8edf5'});
      }
      if(opt.air) G.fx.push({type:'num',x:b.x,y:b.y-104,text:'또 뛰어 봐',t:40,color:'#e8edf5'});
      return true;
    }
    // opt: 되받아치는 수는 무기를 그대로 쥐고 자세만 바꾼다.
    // {counter,style,span,rally,recoil,flinch, step,steps,red,hold,prize,point,air}
    function startField(index,opt={}) {
      m.sequence=(m.sequence||0)+1;
      const weapon=book[index],counter=!!opt.counter,style=opt.style||weapon.style;
      const [,,,damage]=beats[style],duration=C.hunter.swing[index];
      // 첫 유효 칸이 전조 종료와 일치한다. 들기와 내리기도 예고 시간 안에서 재생한다.
      const lead=style==='high'?V.fire:Math.ceil(duration*(style==='drop'?H.impact:H.contact)/H.count);
      const end=duration-lead-1;
      const step=opt.step||0,chained=counter||step>0;
      const steps=opt.steps||(counter?[]:pickString(weapon));
      if(!chained) {
        m.clean=true;
        if(!m.phase && !m.fieldQueue.length) m.fieldQueue=nextField(index);
        if(m.t>1) { m.swaps++; voice('swap'); }
        if(!m.seen.includes(index)) m.seen.push(index);
        m.next=m.phase?null:m.fieldQueue[0];
      }
      const mass=M.mass[index];
      const travel=counter?K.approach/mass:style==='skim'?M.rush/Math.sqrt(mass):style==='high'?M.shotStep:M.step;
      const q={index,style,counter,end,lead,duration,brake:Math.max(1,Math.round((end+1)*(C.hunter.brake[index]||.7))),
        rest:weapon.rest[m.phase?1:0],damage:Math.round(damage*Y.damage[m.phase?1:0]),won:false,
        step,steps,red:!!opt.red,hold:opt.hold||0,prize:!!opt.prize,point:opt.point,air:opt.air,most:travel*mass,from:b.x,mass,travel,tell:0,
        rally:opt.rally||0,recoil:opt.recoil||0,flinch:opt.flinch||'clash'};
      q.anim=style==='high'?'swing_active':
        style==='drop'?'phase2_slam':style==='skim'?'phase2_slash':
        style==='brace'?'joint_attack':m.phase && !counter?'phase2_slash':'swing_active';
      Object.assign(m,{index,weapon,move:weapon.id,stage:'prepare',age:0,pose:0,
        marked:m.scar,touched:false,landed:false,blocked:false,cancelled:false,front:false,back:false,
        contacts:new Set(),active:-1,windowEnd:end,pairHurt:m.chainStep>0 && m.pairHurt,field:q});
      if(!chained) m.say=null;
      aim(q);
      // 걸어오는 시간만 거리에 따라 달라지고, 멈춰 서서 겨누는 시간은 모든 무기가 같다.
      const far=Math.abs(q.from-q.base);
      q.walk=chained || style==='drop' || far<K.stepIn?0:clamp(Math.ceil(far/K.pace),...K.walk[m.phase?1:0]);
      m.span=opt.span??Math.round(K.pose*Y.quick[m.phase?2:m.rage?1:0])+(q.walk || K.settle);
      m.accents=[0,Math.floor(m.span*.52),m.span-7];
      q.ready=m.span-lead;
      // 되받아칠 때는 부딪친 자세를 정지 동안 그대로 두고, 풀린 다음 틱부터 튕겨 나간다.
      if(counter || q.recoil) return;
      if(q.walk) animate('walk',0,q.walk);
      else animate('windup',0,q.ready);
    }
    function toolPose(s) {
      const w=C.sprites.weapons[m.weapon.id];
      if(w.track?.[s.state]){
        const own=m.field?.anim===s.state && !m.field.echo && !m.field.counter && m.field.style===m.weapon.style;
        Object.assign(s,(own?w.use:w.track[s.state])[s.frame]);
        if(own){
          s.body=C.sprites.bodyTracks[m.weapon.id];
          s.contactHand=s.body.onFrame[s.frame].contactHand;
        }
        if(m.field?.style==='high' && !m.field.echo && s.state==='swing_active'){
          s.slash=s.frame===V.fire; s.impact=false; s.smear=false;
        }
      }
      return s;
    }
    function animate(state,age,duration) {
      return C.spriteTick(m,'wilds',state,age,duration,s=>{
        toolPose(s);
        const q=m.field;
        if(q && m.stage==='prepare'){
          q.aura=V.phases[+!!m.phase]+'-tell';
          const count=C.sprites.vfx[q.aura].frames;
          q.tell=Math.min(count-1,Math.floor(count*m.age/m.span));
        }
        if(s.cue>=0) voice('prepare',s.cue);
        if(s.awaken) fx(s.awaken,b.x,F);
        const release=q?.echo?(q.edge?'phase2_slash':'phase2_slam'):q?.anim;
        if(q && state===release && !q.cut && (q.echo?m.age>=m.span:q.style==='high'||s.smear)) {
          q.cut=true;
          voice(q?.echo?'echo':'attack',0);
          fx(m.phase?'storm':'arc',b.x+b.dir*s.anchor.x,b.y+s.anchor.y);
          q.projectile=q.echo?(q.edge?'crest':'frost'):q.style!=='high'?null:C.sprites.vfx[m.weapon.id] && !q.air?m.weapon.id:'crest';
          if(q.echo || q.style==='high') {
            q.fired=true;
            fx('flash',q.echo?q.reach:q.origin,q.line,0,b.dir,V.light);
          }
        }
        if(s.impact && q && !q.echo && q.style!=='high') {
          const blade=bladeZone(s,b.x);
          groundHit(blade.tip);
          voice('land');
        }
      },m.sequence);
    }
    function groundHit(x) {
      fx(m.phase?'rift':'impact',x,F);
      if(m.finale) {
        fx('pulse',x,F,V.pulseDelay);
        fx('burst',x,F,C.sword.echoDelay);
      }
    }
    function fx(id,x,y,delay=0,dir=b.dir,gain=1,sourceLength) {
      const length=sourceLength??(id==='resonance'?C.actorTiming.sol:C.sprites.weapons[m.weapon.id].length);
      // 생성 순간에 막과 원화를 고정한다. 다음 무기로 넘어가도 잔향은 기존 칸을 쓴다.
      if((id==='footmark' || id==='crit') && !C.sprites.vfx[id]) return;
      const layer={arc:'arc',storm:'arc',impact:'ground',rift:'ground',flash:'flash'}[id];
      const sheet=layer?V.phases[+!!m.phase]+'-'+layer:id;
      const def=C.sprites.vfx[sheet];
      const life=(id==='arc'||id==='storm') && m.field ? Math.max(def.frames,Math.ceil((m.field.duration||m.field.end+1)*(H.impact-H.sweep)/H.count)) :
        Math.ceil(60*def.frames/def.fps);
      (m.layers??=[]).push({id,sheet,x,y:layer==='ground'?F:y,dir,t:m.t+delay,length,gain,life,sequence:m.sequence});
      if(m.layers.length>C.engine.maxLayers) m.layers.shift();
    }
    function heavy(x,y,dir=b.dir,mass=M.mass[m.index],length) {
      fx('flash',x,y,0,dir,1,length);
      if(m.stop>0) return;
      m.stop=clamp(Math.round(C.sword.stop*mass),V.minStop,V.maxStop);
      emit('huntKick',{dir,mass,vertical:m.field?.style==='drop'?V.vertical:V.low});
    }
    function bladeZone(s,foot) {
      const w=C.sprites.weapons[m.weapon.id],i=s.weaponFrame,dir=b.dir;
      const {spans,left,right,top,bottom}=w.blades[i];
      // 중간 그림에서 손이 움직여도 기존 네 칸의 공격 거리와 높이를 유지한다.
      const grip=s.contactHand||s.anchor;
      const x=foot+dir*grip.x,y=F+grip.y;
      const cx=x+dir*(left+right)/2,cy=y+(top+bottom)/2;
      // 바닥을 가로지르는 날 중 가장 먼 점. 공중에 남은 날은 최하단을 지면으로 투영한다.
      let tip=left,dist=Infinity;
      for(const [row,,end] of spans){
        const gap=Math.abs(y+row-F);
        if(gap<dist || gap===dist && end>tip){dist=gap;tip=end;}
      }
      return {x:x+(dir>0?left:-right),y:y+top,w:right-left,h:bottom-top,
        cx,cy,tip:x+dir*tip,i:0,damage:m.field.damage,
        // 손잡이와 날 끝은 연속 판정의 두 끝점이다.
        hx:x,hy:y,tx:x+dir*(w.tips[i][0]-w.grips[i][0]),ty:y+w.tips[i][1]-w.grips[i][1],
        intersects(actor){
          const u=(actor.x-x)*dir,v=actor.y-y,r=actor.w/2;
          return spans.some(([row,l,h])=>row<v && row+1>v-actor.h && l<u+r && h>u-r);
        }};
    }
    // 두 틱의 손과 날 끝을 이은 부채꼴을 짧게 나눠 읽는다.
    function sweepBlade(from,to) {
      const hits=to.intersects;
      const reach=Math.hypot(to.tip-from.tip,to.cy-from.cy);
      const steps=Math.min(8,Math.ceil(reach/C.engine.sweepStep/2));
      return {...to,intersects(actor){
        if(hits(actor)) return true;
        const r=actor.w/2;
        for(let i=1;i<steps;i++){
          const k=i/steps,hx=mix(from.hx,to.hx,k),hy=mix(from.hy,to.hy,k);
          const tx=mix(from.tx,to.tx,k),ty=mix(from.ty,to.ty,k);
          for(let n=1;n<=6;n++){
            const u=n/6,x=mix(hx,tx,u),y=mix(hy,ty,u);
            if(x>actor.x-r && x<actor.x+r && y>actor.y-actor.h && y<actor.y) return true;
          }
        }
        return false;
      }};
    }
    function plant(q) {
      if(q.planted) return;
      q.planted=true;
      q.stop=b.x;
      const pose=m.motion || weaponMotion(q.mass,1,1);
      m.motion={...pose,speed:0,roll:0};
    }
    function driveBody(q,t,k) {
      if(q.planted) return;
      const drop=!q.echo && q.style==='drop';
      const firing=q.echo || q.style==='high';
      const load=unit(k/M.load);
      const flight=unit((k-M.load)/(1-M.load));
      const swing=drop?unit((flight-C.peakAt)/(1-C.peakAt)):
        firing?unit(1+t/M.release):unit((t+1)/q.end);
      const pose=t>=0 && !drop && !firing?driveAt(q,t):weaponMotion(q.mass,load,swing,q.travel);
      const before=b.x;
      if(q.point!=null) {
        b.x=mix(q.from,q.reach,easeOut(unit(1+t/Y.wait.slide))); b.y=F; b.onGround=true;
        pose.roll=groundStride(b,b.x-before,b.h);
        m.motion=pose;
        if(t>=0) plant(q);
        return;
      }
      if(drop) {
        const back=clamp(q.from-b.dir*M.back*q.mass);
        // 도약 후 정점까지 접근하고, 무기 중심이 앞으로 넘어갈 때 표식에 착지한다.
        const approach=unit(flight/C.peakAt);
        const progress=C.peakAt*approach+(1-C.peakAt)*pose.drive;
        b.x=flight?mix(back,q.reach,progress):clamp(q.from+b.dir*pose.offset);
        b.y=F-C.fallHeight*(1-((flight-C.peakAt)/(flight<C.peakAt?C.peakAt:1-C.peakAt))**2);
      } else {
        // 걸어오는 동안 거리를 다 좁히고, 겨눈 뒤에는 짧게 한 발만 맞춘다.
        const from=q.aimAt ?? (q.walk?0:M.load*m.span);
        const until=q.aimAt!=null?q.aimAt+K.adjust:q.walk || m.span-(firing?M.release:0);
        const approach=unit((m.age-from)/(until-from));
        const base=mix(q.from,q.base,approach*approach*(3-2*approach));
        b.x=clamp(base+b.dir*pose.offset);
        b.y=F;
      }
      b.onGround=b.y===F;
      pose.roll=groundStride(b,b.x-before,b.h);
      m.motion=pose;
      if(t>=0 && !firing && !drop && t+1>=q.brake) { b.x=q.reach; plant(q); }
      if(t>=0 && (drop || firing)) plant(q);
    }
    function shotZone(q,t) {
      const d=b.dir,speed=M.range/q.end,head=q.origin+d*t*speed,travel=t?speed:0;
      return {x:head-d*travel/2-(q.shot+travel)/2,y:q.line-q.shot/2,w:q.shot+travel,h:q.shot,
        cx:head,cy:q.line,shot:true,angle:0,i:0,damage:q.damage};
    }
    function fieldStep() {
      if(m.stage==='grit') { gritStep(); return; }
      if(m.stage==='roar') {
        if(++m.roar<Y.roar) animate('windup',m.roar,Y.roar);
        else startField(m.fieldQueue.shift());
        return;
      }
      if(m.stage==='face') { faceStep(); return; }
      if(m.stage==='draw') startField(m.index);
      else if(m.stage==='rest') {
        if(--m.left>0) {
          const q=m.field;
          if(q.homer) b.x=mix(q.homer.x,q.settle,easeOut(unit((m.t-q.homer.t)/C.homerBrake)));
          const stagger=m.t-(m.staggerAt??-Infinity);
          if(q.dazed) animate('dazed',m.t-q.restAt);
          else if(stagger<C.sword.staggerTicks) animate('hit',stagger,C.sword.staggerTicks);
          else animate('recovery_groggy',m.t-q.restAt,m.t-q.restAt+m.left);
          return;
        }
        if(m.phase) {
          if(m.field.follow && !m.field.sealed){ m.chainStep++; beginBeat(); }
          else nextBeat();
          return;
        }
        if(!m.rage && b.hp<=b.max*Y.rage) { roar(); return; }
        if(!m.fieldQueue.length) m.fieldQueue=nextField(m.index);
        startField(m.fieldQueue.shift());
      } else m.age++;
      const q=m.field, t=m.age-m.span, k=unit((m.age-(q.walk||0))/(m.span-(q.walk||0)));
      if(m.stage==='prepare' && t>=-K.cue && !q.readAt) {
        if(!q.echo) {
          const back=m.motion?.offset||0;
          aim(q,K.turn);
          if(q.point==null) { q.from=b.x-b.dir*back; q.aimAt=m.age; }
        }
        q.readAt=m.t; q.read=clashable(q)?0:4;
        emit('clash',{sfx:q.read?'read_avoid':'read_clash'});
      }
      if(!m.cancelled && t<=q.end) driveBody(q,t,k);
      if(t<0){
        const ready=q.ready??m.span,stride=(q.walk||0)+(q.recoil||0);
        if(m.age>=ready) animate(q.anim,m.age-ready,q.duration);
        else if(m.age<=q.recoil) animate(q.flinch,m.age-1,q.recoil);
        else if(m.age<stride){
          animate('walk',m.age,stride);
        } else {
          // 엇박은 다 들어 올린 칸에서 멈춰 기다린다. 신호가 뜨는 시점은 다른 수와 같다.
          const raise=Math.max(1,(q.echo?m.span:ready-stride)-(q.hold||0));
          animate('windup',Math.min(m.age-stride,raise-1),raise);
        }
        const count=C.sprites.vfx[q.aura].frames;
        q.tell=Math.min(count-1,Math.floor(k*count));
      }
      else if(t<=q.end && !m.cancelled) animate(q.anim,t+q.lead,q.duration);
      if(q.echo) { echoStep(q,t); return; }
      if(t<0) {
        if(t>=-10 && p.dash && p.facing===-b.dir) q.crossing=true;
        return;
      }
      if(t>q.end || m.cancelled) {
        finishBeat(q);
        return;
      }
      m.stage='attack'; m.pose=1; m.active=0;
      if(q.point!=null) {
        if(m.sprite.active) m.zones.push({x:q.low,y:F-66,w:q.high-q.low,h:66,cx:q.point,cy:F-34,i:0,damage:q.damage});
      } else if(q.style==='high') {
        if(q.fired && !m.landed) {
          const z=shotZone(q,t);
          m.zones.push(z);
          if(m.sprite.impact && !q.waveHit && z.cx>=L && z.cx<=R) { q.waveHit=true; groundHit(z.cx); }
        }
      } else if(m.sprite.active) {
        // 지난 틱의 날과 이번 틱의 날 사이도 판정해 큰 무기가 상대를 뚫고 지나가지 않게 한다.
        const zone=bladeZone(m.sprite,b.x),before=q.blade;
        m.zones.push(before?sweepBlade(before,zone):zone);
        q.blade=zone;
      }
    }
    function earnStar() {
      m.stars++;
      m.rewardAt=m.t;
      if(m.stars>=5) { m.stars=0; dropLoot(); }
    }
    // 와일즈가 물건을 흘린다. 라그에게서 조금 떨어진 화면 안쪽으로 날아가므로 주우러 가야 한다.
    function dropLoot() {
      const to=clamp(p.x+(p.x<320?1:-1)*W.throwTo,60,580);
      m.loot.push({from:b.x,x:b.x,y:F-60,to,t:0});
      emit('clash',{sfx:'loot_drop'});
    }
    function lootStep() {
      for(const o of m.loot) {
        const k=unit(++o.t/W.flight);
        o.x=mix(o.from,o.to,k);
        o.y=k<1?mix(F-60,F,k)-W.rise*4*k*(1-k):F;
        if(o.t===W.flight) emit('clash',{sfx:'loot_land'});
        if(k<1 || Math.abs(p.x-o.x)>W.reach || F-p.y>58 || p.hp<=0) continue;
        o.taken=true;
        m.honed=Math.min(W.most,m.honed+W.charges); m.honedAt=m.t;
        emit('clash',{sfx:'loot_take'});
      }
      m.loot=m.loot.filter(o=>!o.taken && o.t<W.life);
    }
    function rewardRead(q) {
      q.won=true;
      earnStar();
      p.dashCd=0;
      p.justT=Math.max(p.justT,28);
      contactFX(p.x,p.y-p.h,true,'gold',-b.dir);
      voice('offset');
    }
    function readField() {
      const q=m.field,z=m.zones[0];
      if(!q || !z || m.touched || q.won) return;
      const dx=Math.abs(p.x-z.cx), height=F-p.y;
      const overlap=dx<(z.w+p.w)/2;
      const a=p.attack;
      const swing=a && !a.landed && a.t>=C.heavy.reflectFrom && a.t<a.def.wind+a.def.active;
      switch(q.style) {
        case 'cleave':
          if(q.crossing && (p.x-b.x)*b.dir<0 && Math.abs(p.x-b.x)<105) break;
          if(!cross(p,z) || !p.dash || p.facing!==-b.dir) return;
          break;
        case 'skim':
          if(q.stomp && m.t-q.stomp<=12) break;
          if(q.echo && swing && p.facing===-q.dir && (z.cx-p.x)*p.facing>=-15 && dx<a.def.reach+z.w/2 && height<z.h) {
            m.returnWave={x:z.cx,t:m.t};
            m.offsets++; m.cancelled=true; m.zones=[];
            rewardRead(q); voice('break');
            if(m.finale) dropLoot();
            G.debug.damageFoe(b,a.level?C.chargedReturn:C.returnDamage,Math.sign(b.x-z.cx)||-q.dir,0);
            return;
          }
          if(!overlap || height<F-z.y || p.onGround) return;
          break;
        case 'high':
          if(!overlap || (q.air?!p.onGround:!m.duck)) return;
          break;
        case 'drop':
          if(p.x+p.w/2>q.low && p.x-p.w/2<q.high) return;
          if(Math.min(Math.abs(p.x-q.low),Math.abs(p.x-q.high))>56 || !p.onGround) return;
          break;
        case 'brace':
          // 힘을 모으며 버티면 막아 낸다. 휘둘러 맞부딪치는 것은 meet이 맡는다.
          if(!cross(p,z) || p.charge<M.chargeStart || a && !a.holding || p.facing!==-b.dir) return;
          m.offsets++; m.cancelled=true;
          if(m.finale && m.chainStep===m.steps.length-1) {
            dropLoot();
            emit('thunder');
          }
          p.charge=Math.max(42,p.charge); p.attack=null; p.vx=0;
          p.loading={offset:-M.back*M.hammer[p.maul?'maul':p.hammers[p.active]]};
          plant(q);
          break;
      }
      m.contacts.add(0);
      if(q.style==='cleave') {
        if(p.dash) G.debug.justDodge(z.cx);
        p.invuln=Math.max(p.invuln,8);
      }
      rewardRead(q);
    }
    // 휘두른 망치와 보스의 날이 만났는지 본다. 곧 닿을 망치가 있으면 그 두 틱만 피해를 미룬다.
    function meet() {
      const q=m.field,z=m.zones[0],a=p.attack;
      if(!q || !z || q.echo || q.won || m.cancelled || m.touched || !clashable(q)) return false;
      if(!a || a.landed || a.holding || p.facing!==-b.dir || (p.x-b.x)*b.dir<=0) return false;
      const since=a.t-a.def.wind,r=K.tolerance;
      if(since<-K.late || since>K.early) return false;
      const hammer={x:p.x+p.facing*a.def.reach/2,y:p.y+r,w:a.def.reach+r*2,h:p.h+r*2};
      if(!q.met && !cross(hammer,z) && !cross({x:p.x,y:p.y+r,w:p.w+r*2,h:p.h+r*2},z)) return false;
      q.met=true;
      if(since>=0) clash(q,z,since<=K.perfect);
      return true;
    }
    // 쇠와 쇠가 부딪친다. 둘 다 튕기고, 보스가 되받아치거나 끝내 무너진다.
    function clash(q,z,perfect) {
      const phase=m.phase?1:0,result=perfect?K.good:K.soon,n=q.rally+1;
      const x=mix(p.x+p.facing*p.attack.def.reach*.7,b.x,.25),y=clamp(z.cy,F-70,F-24);
      q.won=true; m.offsets++; m.cancelled=true; m.zones=[]; m.contacts.add(0);
      earnStar();
      if(m.finale && !q.counter && m.chainStep===m.steps.length-1) { dropLoot(); emit('thunder'); }
      Object.assign(p,{attack:null,motion:null,loading:null,vx:0,invuln:Math.max(p.invuln,K.safe),
        recoil:{t:K.body,lock:K.free,dir:b.dir,push:result.push}});
      if(perfect) p.dashCd=0;
      m.stop=result.stop;
      // 가장 크게 터진 칸이 정지 동안 멈춰 있도록 두 틱 앞에서 시작한다.
      // 딱 맞으면 조각이 보스 쪽으로, 빨랐으면 라그 쪽으로 튄다.
      fx('clash',x,y,-2,perfect?-b.dir:b.dir,1,result.size);
      G.fx.push({type:'ragLayer',id:'flash',x,y,at:G.frame-1,dir:-b.dir,length:result.size*.5,t:17});
      emit('clash',{sfx:'clash_hit',volume:perfect?1:.75});
      emit('huntKick',{dir:-b.dir,mass:perfect?1.15:.75,vertical:V.low});
      if(perfect) G.fx.push({type:'num',x,y:y-26,text:'딱!',t:26,color:'#dff3ff'});
      const locked=q.steps[0]==='grit';
      const won=!locked && (q.prize || n>=K.win[phase]+(m.rage && !phase?1:0));
      if(locked) beginGrit(q);
      else if(won) breakGuard(q);
      else if(follow(q,n,K.body)) ;
      else startField(m.index,{counter:true,style:K.counter[n-1],span:K.after[n-1],rally:n,recoil:K.body});
      if(perfect || won) G.debug.damageFoe(b,(perfect?K.damage:0)+(won?K.winDamage:0),-b.dir,0);
    }
    // 마지막까지 받아 내면 보스가 밀려나 휘청인다. 이어지던 연계도 여기서 끊긴다.
    function breakGuard(q) {
      q.steps=[];
      dropLoot();
      p.hp=Math.min(p.max,p.hp+Y.heal);
      finishBeat(q);
      q.follow=false; q.bonus=K.bonus; m.left=K.groggy; m.staggerAt=m.t;
      q.homer={x:b.x,t:m.t}; q.settle=clamp(b.x-b.dir*K.knock);
      emit('clash',{sfx:'clash_win'});
      G.fx.push({type:'num',x:b.x,y:b.y-104,text:'이겼다!',t:44,color:'#dff3ff'});
    }
    // 1페이즈 체력이 반으로 줄면 라그를 밀쳐 내고 그때부터 몰아친다.
    function roar() {
      m.rage=true; m.stage='roar'; m.roar=0; m.zones=[]; m.say=null; m.sequence++;
      b.dir=m.dir=Math.sign(p.x-b.x)||b.dir;
      voice('roar'); emit('huntKick',{dir:b.dir,mass:C.roarKick,vertical:V.vertical});
      fx('frost',b.x,F);
      if(Math.abs(p.x-b.x)<130) {
        Object.assign(p,{attack:null,cast:null,motion:null,loading:null,charge:0,invuln:Math.max(p.invuln,Y.roar),
          recoil:{t:K.body,lock:K.free,dir:b.dir,push:54}});
      }
      say('이제 안 봐준다',Y.roar);
    }
    // 이빨 악물기. 무기를 맞댄 채 신호를 보고 한 번씩 밀어붙인다. 세 번 밀면 이기고, 두 번 밀리면 나가떨어진다.
    function beginGrit(q) {
      const S=Y.grit,d=b.dir;
      m.sequence++;
      m.grit={q,dir:d,n:0,lost:0,start:m.t,gap:Math.abs(p.x-b.x),goal:b.x,markAt:null,held:{attack:true,dash:true},tap:false,
        next:m.t+S.gaps[0]};
      m.stage='grit'; m.zones=[]; q.steps=[];
      Object.assign(p,{recoil:null,attack:null,cast:null,dash:0,charge:0,charged:0,attackBuf:0,hurtPose:0});
      animate('grit',0);
      emit('clash',{sfx:'grit_push'});
    }
    const gritPoint=g=>({x:b.x+g.dir*g.gap*.55,y:F-46});
    function gritStep() {
      const g=m.grit,S=Y.grit,d=g.dir,since=m.t-g.next;
      animate('grit',m.t-g.start);
      if(since===0) { g.markAt=m.t; emit('clash',{sfx:'read_clash'}); }
      const tap=g.tap; g.tap=false;
      if(tap && since>=0 && since<=S.late) shove(g,since<=S.sharp);
      else if(tap && since>=-S.early || since>S.late) slip(g);
      if(m.grit!==g) return;
      g.gap+=(S.gap-g.gap)*S.ease;
      g.goal=clamp(g.goal+d*S.press,d>0?L:L+S.gap,d>0?R-S.gap:R);
      b.x+=(g.goal-b.x)*S.ease;
      b.y=F; b.onGround=true;
    }
    function nextShove(g) {
      const S=Y.grit;
      g.next=m.t+S.gaps[Math.min(g.n,S.gaps.length-1)]+Math.floor(rng()*S.spread);
      emit('clash',{sfx:'grit_push'});
    }
    function shove(g,sharp) {
      const S=Y.grit,{x,y}=gritPoint(g),last=++g.n>=S.need;
      m.stop=sharp?K.good.stop:K.soon.stop;
      p.recoil={t:K.body,lock:0,dir:-g.dir,push:0};
      g.goal-=g.dir*S.push*(sharp?1.3:1);
      fx('clash',x,y,-2,-g.dir,1,last?K.good.size*1.15:K.good.size);
      emit('clash',{sfx:'clash_hit',volume:sharp?1:.8});
      emit('huntKick',{dir:-g.dir,mass:last?1.5:1,vertical:V.low});
      earnStar();
      if(last) {
        m.grit=null;
        breakGuard(g.q);
        g.q.dazed=true; m.left=Y.grit.open; m.sequence++;
        emit('clash',{sfx:'grit_win'});
      } else nextShove(g);
      G.debug.damageFoe(b,last?S.win:S.damage,-g.dir,0);
    }
    function slip(g) {
      const S=Y.grit;
      if(++g.lost<S.fail) {
        g.goal+=g.dir*S.push*1.3;
        emit('huntKick',{dir:g.dir,mass:.7,vertical:V.low});
        nextShove(g);
        return;
      }
      m.grit=null; m.clean=false;
      const hp=p.hp;
      p.invuln=0;
      G.debug.hurtPlayer(S.toss,b.x,b);
      if(p.hp<hp) { m.hitsTaken++; m.landed=true; }
      p.vx=g.dir*9;
      contactFX(p.x,p.y-p.h/2,true,'hit',g.dir);
      voice('hit',0);
      finishBeat(g.q);
    }
    // 대시로 빠져나오면 보스가 바로 쫓아 벤다.
    function leaveGrit() {
      const q=m.grit.q;
      m.grit=null; q.steps=['skim'];
      finishBeat(q);
    }
    // 라그의 버릇을 외운다: 마지막 대시가 옮긴 거리와 마지막 점프의 꼭대기.
    function remember() {
      const h=m.habit;
      if(p.dash) h.from??=h.x;
      else if(h.from!=null) {
        const dx=p.x-h.from;
        if(Math.abs(dx)>=Y.wait.least) h.dash=dx;
        h.from=null;
      }
      h.peak=Math.max(h.peak,F-p.y);
      if(p.onGround && h.peak) { if(h.peak>30) h.jump=h.peak; h.peak=0; }
    }
    function nextCycle(last) {
      const adjacent=(a,b)=>a===b || (a===2&&b===6) || (a===6&&b===2);
      const pool=leads.slice(), order=[];
      while(pool.length) {
        const choices=pool.filter(i=>!adjacent(order.at(-1)??last,i));
        if(!choices.length) {
          const start=leads.indexOf(last)+1;
          return leads.slice(start).concat(leads.slice(0,start));
        }
        const chosen=choices[Math.floor(rng()*choices.length)];
        pool.splice(pool.indexOf(chosen),1);
        order.push(chosen);
      }
      return order;
    }
    // 각 수의 예고가 다음 수의 이동 시간이다. 마지막 타격에만 긴 반격 틈을 둔다.
    function clearCombat() {
      G.skills.clear();
      Object.assign(G,{waves:[],shots:[],zones:[],delayed:[],circuit:[],pulses:[],linked:null,fx:[],hitstop:0,quake:0});
      Object.assign(p,{attack:null,cast:null,pending:{},motion:null,diveMotion:null,loading:null,brake:0,walking:false,roll:0,drop:0,padT:0,coyote:0,airT:0,hurtPose:0,dash:0,plunge:false,sliding:0,charge:0,
        charged:0,attackBuf:0,jumpBuf:0,combo:0,blinkTicks:0,coast:0,dashStrike:0,recoil:null,
        vx:0,vy:0,h:PLAYER_SIZE,afterSpot:null,lastSwing:null,prev:{}});
    }
    function awaken() {
      if(m.phase || m.scene || b.hp>0) return;
      m.layers=[];
      clearCombat();
      Object.assign(m,{stage:'awaken',scene:{age:0,from:b.y,playerY:p.y},field:null,
        zones:[],effects:[],impacts:[],active:-1,pose:2,next:null,say:null,duck:false,
        returnWave:null,scar:false,wear:0,marked:false,motion:null,cancelled:false,grit:null,
        rewardAt:null,homerAt:null});
      Object.assign(b,{hp:0,state:'rest',vx:0,vy:0,flash:0,hurt:0,dir:b.x>320?-1:1});
    }
    function sceneStep() {
      const s=m.scene,t=++s.age,fill=C.knee+C.roar;
      clock();
      // 포효와 점화가 시작되는 틱에 각각 두 번째와 네 번째 핵심 자세를 맞춘다.
      const pose=t<C.knee?H.sweep*t/C.knee:t<fill?
        H.sweep+(H.impact-H.sweep)*(t-C.knee)/C.roar:
        H.impact+(H.count-H.impact)*(t-fill)/C.refill;
      animate('phase2_awaken',Math.floor(pose),H.count);
      C.spriteTick(p,p.maul?'maul':'rag','idle',t,null,null,'scene');
      
      
      if(t===1) clearCombat(); // 경계 타격의 후속탄과 예약 판정까지 비운다.
      b.y=mix(s.from,F,unit(t/12)**2);
      p.y=mix(s.playerY,F,unit(t/16)**2);
      b.onGround=b.y===F; p.onGround=p.y===F;
      if(t===12) { voice('land'); contactFX(b.x,F,true,'ground'); }
      if(t===C.knee) {
        voice('roar'); m.song='wildsHunt2';
        m.weapon=book[13]; m.index=13; m.move=m.weapon.id;
        toolPose(m.sprite);
        emit('huntKick',{dir:b.dir,mass:C.roarKick,vertical:V.vertical});
        fx('frost',b.x,F);
      }
      m.weather=unit((t-C.knee)/C.roar);
      if(t<fill) return;
      if(t===fill) {
        m.phase=1; b.p2=true; b.max=m.secondHP;
        fx('crest',b.x,F,0,1); fx('crest',b.x,F,0,-1);
        voice('storm');
      }
      b.hp=Math.round(b.max*unit((t-fill)/C.refill));
      if(t<fill+C.refill) return;
      clearCombat();
      p.jumps=0; p.dashCd=0; p.hp=Math.min(p.max,p.hp+Y.second);
      m.scene=null; m.queue=leads.slice(1);
      joinSol();
      playFilm('save',()=>beginRain(0));
    }
    function joinSol() {
      const dir=p.x<320?1:-1;
      m.ally={x:dir>0?L:R,y:F,onGround:true,dir,since:m.t,mood:'idle'};
    }
    // ---------- 장면 ----------
    // 대본(wilds-film.js)을 한 틱씩 읽는다. 라그가 오른쪽에 있으면 좌우를 뒤집는다.
    function playFilm(name,then) {
      const film=FILMS[name];
      m.shown[name]=true;
      if(!C.sprites.film.ready) { then(); return; }
      const side=p.x<=b.x?1:-1;
      clearCombat();
      m.layers=[];
      Object.assign(m,{stage:'film',field:null,zones:[],say:null,motion:null,grit:null,duck:false,cancelled:false,returnWave:null,active:-1,
        scene:{film,name,part:film,t:0,side,then,cam:null,camKey:-1,show:{},hide:{},held:true,slow:false,markAt:null,burst:null,waited:0}});
      if(film.reel) {                       // 도입곡이 끝나는 틱에 큰 컷이 꽂힌다
        const cue=window.BGM_SONGS?.gate_in||{beats:12,bpm:140},beat=3600/cue.bpm;
        Object.assign(m.scene,{mood:'enter',cue:'gate_in',reel:{art:'gate',beat,at:Math.round(cue.beats*beat)}});
        m.scene.hide.b=true;
      }
      b.flash=b.hurt=0; G.hits=G.hitT=0;
    }
    const mirrored=(s,x)=>s.side>0?x:640-x;
    function filmActor(s,who,actor,keys,t) {
      let i=keys.length-1;
      while(i && keys[i][0]>t) i--;
      const [at,pose,from,to,opt={}]=keys[i];
      const over=opt.over||(keys[i+1]?.[0]??s.part.length)-at,k=unit((t-at)/Math.max(1,over-1));
      const e=opt.e==='out'?easeOut(k):opt.e==='in'?k*k:opt.e==='io'?k*k*(3-2*k):k;
      s.hide[who]=!pose; s.show[who]=null;
      actor.x=mirrored(s,mix(from,to,e));
      actor.y=F-(opt.y?mix(opt.y[0],opt.y[1],e):0)-(opt.hop?4*opt.hop*k*(1-k):0);
      actor.onGround=actor.y===F;
      if(who==='p') actor.facing=s.side; else actor.dir=who==='b'?-s.side:s.side;
      if(!pose) return;
      if(pose[0]!=='@') {
        const [sheet,cell]=pose.split(':');
        s.show[who]={def:C.sprites.film[sheet],cell:+cell};
        return;
      }
      const state=pose.slice(1);
      if(who==='b') { animate(state,t-at); return; }
      const id=who==='a'?'sol':p.maul?'maul':'rag';
      if(state!=='smash') { C.spriteTick(actor,id,state,t-at,null,null,s.name+at); return; }
      // 정점에서 시작해 hit 틱에 닿고, 눌렸다가 되찾는다.
      const hit=s.part.at,cell=t<hit?4+Math.min(2,Math.floor(3*t/hit)):t<hit+9?7:Math.min(11,8+Math.floor((t-hit-9)/6));
      C.spriteTick(actor,id,'overhead',cell,12,null,s.name+'smash');
    }
    function filmCue(s,[,kind,a,h,size]) {
      const x=typeof a==='number'?mirrored(s,a):0;
      if(kind==='sfx') emit('clash',{sfx:a,volume:h??1});
      else if(kind==='clash') fx('clash',x,F-h,-2,s.side,1,size);
      else if(kind==='kick') emit('huntKick',{dir:s.side,mass:a,vertical:V.low});
      else if(kind==='stop') m.stop=a;
      else if(kind==='dust') G.fx.push({type:'dust',x,y:F,t:20,life:20,big:true});
      else if(kind==='burst') s.burst={x,at:m.t};
      else if(kind==='hush') m.hush=a;
    }
    function filmCam(s,t) {
      const keys=s.part.cam;
      let i=keys.length-1;
      while(i && keys[i][0]>t) i--;
      const [at,x,y,z,over]=keys[i];
      if(s.camKey!==keys[i]) { s.camKey=keys[i]; s.camFrom=s.cam||{x:mirrored(s,x),y,z}; }
      const k=over?unit((t-at+1)/over):1,e=k*k*(3-2*k),c=s.camFrom;
      s.cam={x:mix(c.x,mirrored(s,x),e),y:mix(c.y,y,e),z:mix(c.z,z,e)};
    }
    function filmStep(input) {
      const s=m.scene,{film}=s;
      if(s.reel && s.t===0 && s.waited++<150 && !(window.CUT.ready('gate') && (window.BGM?.cueReady(s.cue,m.song) ?? true))) return;   // 큰 컷과 도입곡을 읽는 동안
      clock();
      G.fx=G.fx.filter(e=>--e.t>0);
      const pressed=!!(input.taps?.has('attack') || input.attack && !s.held);
      s.held=input.attack;
      // 등장은 점프나 공격으로 넘긴다. 처음 누르면 큰 컷으로, 큰 컷부터는 바로 싸움으로
      const leap=s.reel && s.t>18 && (pressed || input.taps?.has('jump')),cut=s.reel?s.reel.at+window.CUT.plan(s.reel).wipe-5:0;
      if(leap && s.t<cut) { s.t=cut; m.hush=false; s.burst=null; }
      else if(leap) { endFilm(s,input,true); return; }
      const t=s.t++,part=s.part;
      filmActor(s,'p',p,part.p,t);
      filmActor(s,'b',b,part.b,t);
      if(m.ally && part.a) filmActor(s,'a',m.ally,part.a,t);
      filmCam(s,t);
      for(const cue of part.cues) if(cue[0]===t) filmCue(s,cue);
      if(part===film && film.ask) {
        const [from,until]=film.ask;
        if(t===from) {
          s.slow=true; s.markAt=m.t; s.mark=[mirrored(s,film.mark[0]),F-film.mark[1]];
          emit('clash',{sfx:'read_clash'});
        }
        if(t>=from && (pressed || t>=until)) {
          s.slow=false; s.markAt=null;
          s.part=pressed?film.hit:film.miss; s.t=0; s.camKey=-1;
        }
        return;
      }
      if(part===film.hit && t===part.at) filmHit(s);
      if(t>=part.length || film.skip && !s.reel && t>18 && pressed) endFilm(s,input,t<part.length);
    }
    // 협공의 마지막 한 방. 체력을 정해진 만큼 깎고 부적을 떨어뜨린다.
    function filmHit(s) {
      const dmg=Math.min(b.hp-1,Math.round(b.max*W.film)),x=b.x-s.side*16,y=F-52;
      b.hp-=dmg; b.flash=8; m.films++; s.won=true;
      m.crit={x,y,dir:s.side,dmg,t:m.t};
      fx('crit',x,y,-1,s.side);
    }
    function endFilm(s,input,cut) {
      clearCombat();
      if(cut) { p.x=mirrored(s,s.film.end.p); b.x=mirrored(s,s.film.end.b); }
      p.y=b.y=F; p.onGround=b.onGround=true; p.jumps=0; p.dashCd=0; p.invuln=Math.max(p.invuln,24);
      p.prev={...input};
      p.facing=s.side; b.dir=m.dir=-s.side;
      if(m.ally) { m.ally.y=F; m.ally.since=m.t; m.ally.mood='idle'; C.spriteTick(m.ally,'sol','idle',0,null,null,'cut'); }
      m.scene=null; m.hush=false;
      C.spriteTick(p,p.maul?'maul':'rag','idle',0,null,null,'cut');
      animate('idle',0);
      s.then();
      if(s.won) dropLoot();
    }
    // 연계 사이의 숨 고르기. 한 걸음 물러나 라그를 노려본 뒤에 다음 연계를 시작한다.
    function face(go) {
      const d=Math.sign(b.x-p.x)||-b.dir;
      m.stage='face';
      m.face={t:0,from:b.x,to:clamp(p.x+d*Y.face.gap),go};
    }
    function faceStep() {
      const f=m.face,{time,walk}=Y.face;
      if(++f.t>time) { m.face=null; f.go(); return; }
      const k=unit(f.t/walk);
      b.x=mix(f.from,f.to,k*k*(3-2*k)); b.y=F; b.onGround=true;
      b.dir=m.dir=Math.sign(p.x-b.x)||b.dir;
      if(k<1 && Math.abs(f.to-f.from)>12) animate('walk',f.t); else animate('idle',f.t);
    }
    // 장면이 아닐 때 솔은 라그 뒤에서 지켜보기만 한다. 망치로 못 받는 공격이 오면 피리를 들어 알린다.
    function solStep() {
      const a=m.ally,q=m.field,S=C.sol;
      if(!a) return;
      const away=Math.sign(p.x-b.x)||-b.dir;
      let spot=clamp(p.x+away*S.back);
      if(Math.abs(spot-p.x)<S.near) spot=clamp(p.x-away*S.back*1.6);
      const dx=spot-a.x,warn=q && m.stage==='prepare' && q.read===4 && m.t-q.readAt<S.warn;
      const mood=warn?'warn':Math.abs(dx)>(a.mood==='walk'?6:S.slack)?'walk':'idle';
      if(a.mood!==mood) { a.mood=mood; a.since=m.t; if(warn) emit('clash',{sfx:'horn_toot',volume:.45}); }
      const age=m.t-a.since;
      a.roll=0; a.y=F;
      if(mood==='walk') {
        const step=clamp(dx,-S.speed,S.speed);
        a.x+=step; a.dir=Math.sign(step)||a.dir;
        a.roll=groundStride(a,step,C.solGap);
      } else a.dir=Math.sign(b.x-a.x)||a.dir;
      if(warn) C.spriteTick(a,'sol','windup',age,S.warn,null,a.since);
      else C.spriteTick(a,'sol',mood,age,null,null,a.since);
    }
    function beginRain(i) {
      m.finale=i===-1;
      m.score=m.finale?'종장 · 일곱 번의 천둥':C.rain.names[leads.indexOf(i)];
      if(m.finale) { m.finalPlayed=true; m.song='wildsHunt3'; }
      if(!m.queue.length) m.queue=m.finale?nextCycle(m.index):[-1,...nextCycle(i)];
      startChain(m.finale?finale:chains[leads.indexOf(i)]);
    }
    function startChain(steps) {
      m.steps=steps; m.chainStep=0; m.pairHurt=false;
      beginBeat();
    }
    function beginBeat() {
      const i=m.steps[m.chainStep], next=m.steps[m.chainStep+1];
      if(i>=0) startField(i);
      else {
        // 팔을 뒤로 당기며 거리를 벌린다. 예고한 방향은 발사 뒤 고정.
        const edge=i===-2, d=Math.sign(p.x-b.x)||b.dir;
        const mass=M.mass[m.index], travel=M.shotStep;
        const base=clamp(b.x-d*C.retreat);
        const reach=clamp(base+d*travel*mass), limit=d>0?R:L;
        const size=combatSize(edge?'projectile':'wave');
        const end=Math.max(H.beats-1,Math.ceil(Math.abs(limit-reach)/(edge?C.edgeSpeed:C.surgeSpeed)));
        const span=tellTicks(edge?C.edgeMs:C.surgeMs);
        // 건너편에 꽂힌 잔뢰는 벽에서 추랑이 쪽으로 돌아온다.
        const returning=!edge && (m.index===7 || m.finale);
        b.dir=d;
        Object.assign(m,{age:0,span,stage:'prepare',pose:0,dir:d,active:-1,
          contacts:new Set(),touched:false,cancelled:false,landed:false,windowEnd:end,
          accents:[0,Math.floor(span/2),span-6],
          field:{echo:true,edge,returning,style:edge?'high':'skim',dir:returning?-d:d,base,mass,travel,reach,limit,from:b.x,end,
            size,line:edge?F-PLAYER_SIZE*.61-size/2:F-size/2,rest:C.recover[m.weapon.style],
            damage:edge?C.edgeDamage:C.surgeDamage}});
      }
      m.motion=weaponMotion(m.field.mass,0,0);
      m.frameAge=0;
      m.next=next<0?m.index:next??null;
      if(m.field.echo) {
        // 벽 앞에서 파동이 일찍 끝나면 부족한 그림만 전조 끝에 먼저 보여 준다.
        const q=m.field,travelTicks=q.end+1;
        q.anim=q.edge?'phase2_slash':'phase2_slam';
        q.lead=Math.max(0,H.count-travelTicks);
        q.ready=m.span-q.lead;
        q.duration=travelTicks+q.lead;
        q.impactTick=Math.ceil(travelTicks*H.impact/H.count);
        m.sequence=(m.sequence||0)+1;
        animate('windup',0,m.span);
      }
    }
    function finishBeat(q) {
      m.active=-1; m.pose=2;
      if(m.marked) m.scar=false;
      m.marked=false;
      m.layers=(m.layers||[]).filter(e=>!['arc','storm'].includes(e.id));
      if(m.landed) m.clean=false;
      // 버릇을 바꿔 헛방을 치게 했다.
      if(q.point!=null && !m.touched && !q.won) {
        rewardRead(q);
        G.fx.push({type:'num',x:b.x,y:b.y-104,text:'어?',t:34,color:'#dff3ff'});
      }
      if(follow(q,m.landed?0:q.rally)) return;
      q.follow=m.phase && m.chainStep+1<m.steps.length;
      if(q.follow && !q.echo && !C.rain.heavy.includes(m.index) && !m.cancelled) {
        m.chainStep++; beginBeat();
        return;
      }
      m.stage='rest'; q.restAt=m.t;
      const pair=C.hunter.pairs.find(([lead])=>lead===m.index);
      if(!m.phase && q.won && pair && m.fieldQueue[0]===pair[1]){
        const lost=m.fieldQueue.shift();
        m.fieldQueue.splice(C.hunter.defer,0,lost);
        m.next=m.fieldQueue[0]; q.rest=C.hunter.open;
        voice('break');
        say('어? 내 거!',32);
      }
      m.left=Math.max(C.recovery_groggy[0],Math.min(m.clean?Y.clean:Y.tired,q.rest+(m.clean?12:0)));
      if(!m.pairHurt && p.curse===4) m.insured=true;
      plant(q);
      q.settle=b.x;
      animate('recovery_groggy',0,m.left);
    }
    // 협공은 특별한 순간이다. 전투마다 한 번씩만 보여 준다.
    function nextBeat() {
      const film=!m.shown.trick && m.rounds>=1?'trick':!m.shown.sky && b.hp<=b.max*Y.sky?'sky':null;
      if(film) playFilm(film,()=>face(nextScore)); else face(nextScore);
    }
    function nextScore() {
      if(!m.finalPlayed && ++m.rounds>=C.rain.finalAfter && b.hp<=b.max*Y.last){
        m.queue=m.queue.filter(i=>i!==-1);
        beginRain(-1);
      } else beginRain(m.queue.shift());
    }
    function echoStep(q,t) {

      if(t<0) return;
      if(t>q.end || m.cancelled) { finishBeat(q); return; }

      m.stage='attack'; m.pose=1;
      const x=mix(q.reach,q.limit,q.returning?1-t/q.end:t/q.end), size=q.size;
      if(!q.fired) return;
      if(t===q.impactTick && !q.waveHit) { q.waveHit=true; groundHit(x); }
      m.zones.push({x:x-size/2,y:q.line-size/2,w:size,h:size,cx:x,cy:q.line,i:0,damage:q.damage});
    }
    function advance() {
      m.zones=[];
      if(m.phase && m.stage==='draw') { beginRain(m.index); return; }
      fieldStep();
    }
    function collide() {
      for(const z of m.zones) {
        if(m.contacts.has(z.i) || !cross(p,z)) continue;
        if(m.field?.won) continue;
        if(m.touched) {
          m.contacts.add(z.i);
          voice('hit',z.i);
          p.vx=(m.field.dir??b.dir)*2;
          contactFX(p.x,p.y-18,false,'gold',b.dir);
          continue;
        }
        const before=p.hp, dodges=G.justs;
        G.debug.hurtPlayer(z.damage+(m.marked?4:0),z.cx,b);
        if(p.hp<before) {
          voice('hit',z.i);
          if(z.shot && !m.field.waveHit) { m.field.waveHit=true; groundHit(p.x); }
          if(!m.field.echo && C.rain.heavy.includes(m.index)) heavy(p.x,p.y-p.h/2);
          else contactFX(p.x,p.y-p.h/2,false,'hit',b.dir);
          plant(m.field);
          m.hitsTaken++; m.pairHurt=m.landed=m.touched=true;
          if(m.ally && cross({x:m.ally.x,y:F,w:32,h:56},z)) m.ally.recoil=m.t;
          m.contacts.add(z.i);

          if(m.marked) { m.scar=m.marked=false; m.wear=0; }
          else if(++m.wear>=2) { m.scar=true; m.wear=0; }
          if(p.curse===4) m.debt=true;

        } else if(G.justs>dodges || p.invuln>0) {
          m.contacts.add(z.i);
          if(m.phase && G.justs>dodges && !m.field.won) rewardRead(m.field);
        }
      }
    }
    function offset(level) {
      if(m.move!=='heavy-bowgun'||m.active!==0||m.cancelled||m.landed) return false;
      m.cancelled=true; m.offsets++; m.zones=[]; m.field.steps=[];
      earnStar();

      m.pose=2; m.field.rest+=level>=2?24:10;
      m.windowEnd=m.age-m.span;
      plant(m.field);
      if(level<2) p.vx=b.dir*6;
      contactFX((b.x+p.x)/2,F-31,true,'gold',b.dir);
      voice('offset');
      if(m.offsets===1) say('손맛 좋네.',26);
      return true;
    }
    function takeHit(f,dmg) {
      if(!m||G.wx!==m) reset();
      if(m.ending || m.scene) return 0;
      if(m.raw) return Math.min(b.hp,m.raw);      // 시청자 추랑이의 물건이 되돌아왔을 때. 정해진 만큼만 깎는다
      const a=p.attack;
      const direct=a && a.hitTargets.has(f) && !a.huntCounted && !G.hitSrc;
      if(direct) a.huntCounted=true;
      const level=direct?a.level:0;
      const side=p.x<b.x?-1:1, front=side===b.dir;
      if(m.phase && level && front && offset(level)) return 0;
      if(m.phase && m.move==='lance' && m.stage==='prepare' && m.age>=m.span-24 && front) {
        m.blocked=true; emit('clank'); return 0;
      }
      const light=direct && !level && !a.finished;
      if(light && (m.debt || (p.curse===2 && front && !m.front))) {
        if(m.debt) m.debt=false; else m.front=true;
        emit('clank'); return 0;
      }
      if(direct) {
        dmg*=level?C.huntDamage.charge:a.finished?C.huntDamage.finish:C.huntDamage.hit;
        if(level && p.curse===1) dmg*=level===1?0:1.35;
        if(light && !front && p.curse===2 && !m.back) { dmg*=2; m.back=true; }
        if(p.sliding>0) { p.sliding=0; p.dashCd=0; p.vx=side*7; emit('bounce'); }
      }
      if(!dmg) return 0;
      if(m.insured && direct) { dmg*=1.5; m.insured=false; }
      if(m.swapping && p.curse===5) dmg*=2;
      if(m.wound===side && (level || m.swapping)) {
        dmg*=1.6; m.breaks++; m.wound=0; m.cuts=[0,0];
        if(m.field) {
          if(m.stage==='rest') m.left=Math.max(m.left,Math.min(C.recovery_groggy[1]-(m.t-m.field.restAt),m.left+8));
          else m.field.rest+=8;
        }
        voice('break');
        if(p.curse!==0) p.hp=Math.min(p.max,p.hp+3);
        else dmg*=1.25;
        if(m.breaks===1 && m.stage==='rest') say('그건 새 옷인데.',36);
      } else if(!m.wound && ++m.cuts[side<0?0:1]>=3) {
        // 상처는 생긴 순간 한 번만 번쩍이고 글자로 알린다. 몸에 붙어 다니는 그림은 두지 않는다.
        m.wound=side; voice('wound');
        G.fx.push({type:'ragLayer',id:'flash',x:b.x+side*24,y:b.y-40,at:G.frame,dir:-side,length:70,t:17});
        say('상처! 세게 쳐라',40);
      }
      if(direct && m.stage==='rest' && m.field?.bonus) { dmg+=m.field.bonus; m.field.bonus=0; }
      // 겨누기 전에 먼저 맞으면 움찔한 뒤 그 자리에서 바로 무기를 맞대 온다.
      const q=m.field;
      if(direct && dmg<b.hp && m.stage==='prepare' && !q.echo && !q.counter && !q.step && !q.readAt && q.style!=='high' &&
         !(m.phase && m.chainStep) && m.t-(m.answerAt??-Infinity)>=K.cooldown && Math.abs(p.x-b.x)<=K.range) {
        m.answerAt=m.t;
        startField(m.index,{counter:true,style:'brace',span:K.pose,recoil:K.flinch,flinch:'hit',steps:q.steps});
      }
      m.lastDir=-side;
      // 벼린 망치로 직접 때릴 때만 치명타. 나머지 피해는 모두 흠집이다.
      const crit=direct && m.honed>0,share=crit?W.critCap:W.chipCap;
      if(m.skipTo) dmg=b.hp; else dmg=Math.min(dmg*(crit?W.crit:W.chip),b.max*share); // skipTo: 점검용 막 건너뛰기
      if(crit) critical(side,a.contactPoint,Math.max(1,Math.round(dmg)));
      const point=direct && a.contactPoint;
      const strong=!!(crit || level || direct && (a.finished || a.def.slam));
      smack(point?point.x:b.x+side*24,point?point.y:b.y-42,-side,strong||m.swapping?1.5:.65,strong);
      return Math.min(b.hp,Math.max(1,Math.round(dmg)));
    }
    function critical(side,point,dmg) {
      const x=point?point.x:b.x+side*24,y=point?point.y:b.y-42;
      m.honed--; m.stop=W.stop;
      m.crit={x,y,dir:-side,dmg,t:m.t};
      fx('crit',x,y,-1,-side);
      emit('clash',{sfx:'crit'});
      emit('huntKick',{dir:-side,mass:1.5,vertical:V.low});
      if(m.stage==='rest' && m.field) {
        m.staggerAt=m.t;
        m.field.homer={x:b.x,t:m.t}; m.field.settle=clamp(b.x-side*26);
      }
    }
    function swapHit(dir) {
      if(!m||m.scene||m.ending||b.hp<=0) return;
      m.swapping=true;
      try { const {MASTERY,TENSION}=root.DATA;
        const mastered=p.mastery[p.hammers[p.active]]>=MASTERY.at?MASTERY.mul:1;
        const concept=G.concept?.id==='glass'?1.3:G.concept?.id==='skill'?.9:1;
        G.debug.damageFoe(b,54*G.viewerBonus()*mastered*concept*(G.hype>0?TENSION.hypeMul:1),dir,0); }
      finally { m.swapping=false; }
    }
    // 궤적은 날이 실제로 지나가는 칸에서만 보인다. 회수하거나 멈추면 바로 지운다.
    function liveLayer(e) {
      if(m.t-e.t>=e.life) return false;
      if(e.id!=='arc' && e.id!=='storm') return true;
      const s=m.sprite;
      return !!m.field && e.sequence===m.sequence && !m.cancelled && m.stage!=='rest' && s.state===m.field.anim && s.frame<H.impact;
    }
    function clock() {
      m.t++; m.layers=(m.layers||[]).filter(liveLayer);

      if(m.say && m.say.until<=m.t) m.say=null;
      G.hitstop=0; G.donateT=story?m.donateT:1e9;
      G.fx=G.fx.filter(e=>!['banner','cine','cutin'].includes(e.type));
    }
    // sim은 filter → 라그 공격 → tick → update 순서로 호출한다.
    function filter(input) {
      if(!m || G.wx!==m) reset();
      if(m.scene) return {taps:new Set()};
      if(m.ending) {
        if(m.practice) return {...input,skill:false,skill2:false,
          taps:new Set([...(input.taps||[])].filter(k=>k!=='skill' && k!=='skill2'))};
        if(input.attack || input.taps?.has('attack')) m.wantsLoot=true;
        return {taps:new Set()};
      }
      if(b.hp<=0) return {taps:new Set()};
      clock();
      if(m.phase) m.weather=Math.min(1,m.weather+1/48);

      m.habit.x=p.x;
      lootStep();
      if(m.grit) {
        const g=m.grit,pressed=k=>!!(input.taps?.has(k) || input[k] && !g.held[k]);
        g.tap=pressed('attack');
        const quit=pressed('dash');
        g.held={attack:input.attack,dash:input.dash};
        if(quit) leaveGrit();
      }
      advance();
      solStep();
      m.duck=!!(m.field && !m.grit && input.down && p.onGround && !p.dash);
      p.h=m.duck?PLAYER_SIZE*.52:PLAYER_SIZE;
      m.frameAge=m.age;

      return m.grit?{taps:new Set()}:input;
    }
    function tick() {
      G.hitstop=0;
      if(!m || m.scene || m.ending || b.hp<=0) return;
      const a=p.attack;
      if(m.grit) {
        const g=m.grit;
        Object.assign(p,{x:clamp(b.x+g.dir*g.gap,16,624),y:F,vx:0,vy:0,onGround:true,facing:-g.dir});
        return;
      }
      remember();
      if(m.duck && (!p.onGround || p.dash)) { m.duck=false; p.h=PLAYER_SIZE; }
      readField();
      if(m.phase && a?.level && a.t>=a.def.lift && a.t<a.def.wind+a.def.active &&
         (b.x-p.x)*p.facing>=0 && m.zones.some(z=>cross(p,z))) offset(a.level);
      if(b.hp>0 && !meet()) collide();
      G.hitstop=0;
    }
    function receipt() {
      const title=!m.hitsTaken?'무결점':m.breaks>=3?'재단사':m.offsets>=2?'대장장이':'열다섯 번째 무기';
      return {title,quip:m.films?'솔과 협공 '+m.films+'회':m.returnWave?'내 파도까지 돌려주네.':'망치도 배워야겠네.'};
    }
    function souvenirs(t) {
      if(t===1) {
        p.maulBase=p.active; p.maul=false; p.curse=-1;
        p.motion=p.loading=p.diveMotion=null; p.brake=0;
        p.cast=p.attack=null; p.combo=p.dash=p.charge=p.charged=p.attackBuf=p.sliding=0;
        p.plunge=false; p.vx=p.blinkTicks=p.coast=p.jumpBuf=p.hurtPose=0;
        p.facing=p.x<320?1:-1;
        m.lootX=clamp(p.x+p.facing*46);
        m.lootDir=p.facing;
        m.props=[]; G.zones=[];
        G.skills.clear(); G.delayed=[]; G.shots=[]; G.waves=[];
      }
      if(!m.swingAt && t>=87 && (m.wantsLoot || t>=147)) {
        m.swingAt=t;
        const combo=root.DATA.HAMMERS[p.hammers[p.active]].combo;
        const {lift,fall,active,sink,recover,ticks}=C.heavy.swing.maul[2],ends=[];
        ticks.reduce((sum,n)=>(ends.push(sum+n),sum+n),0);
        m.bat={heavy:true,dir:p.facing,t:0,ends,def:{...combo[combo.length-1],lift,wind:lift+fall,active,rec:sink+recover,reach:75}};
      }
      if(!m.swingAt) return;
      const age=t-m.swingAt;
      if(m.bat) {
        m.bat.t=age;
        // 전리품도 싸울 때와 똑같이 들어 올렸다가 한 번에 찍는다.
        const {ends,def}=m.bat,cell=ends.findIndex(end=>age<end);
        C.spriteTick(p,'rag','heavy',cell<0?ends.length-1:cell,ends.length,s=>{
          if(s.slash) emit('swing',{heavy:true});
          if(s.impact){
            smack(m.lootX,F-46,p.facing,1.6); emit('glass');
            m.flightAt=t;
          }
        },m.swingAt);
        const mass=M.hammer[p.hammers[p.active]]+M.heavy;
        const pose=weaponMotion(mass,unit(age/def.lift),unit((age-def.lift)/(def.wind-def.lift)),M.strideBase);
        p.x=clamp(p.x+p.facing*(pose.offset-(m.bat.offset||0)),p.w/2,640-p.w/2);
        m.bat.offset=pose.offset;
        p.motion=pose;
        if(age>=def.wind+def.active+def.rec) { m.bat=null; p.motion=null; }
      }
      // 튕겨 오른 뇌각추는 23틱 뒤 손에 들어온다.
      if(m.flightAt && !m.freeAt && t-m.flightAt===23) {
        m.bat=null; p.motion=null;
        emit('clank'); emit('swap');
        p.ownsMaul=p.maul=m.practice=true; p.swapCd=0; p.attackBuf=Math.round(C.inputMs*.06);
        C.spriteTick(p,'maul','idle',0,null,null,'catch');
        fx('frost',p.x,F,0,p.facing,V.bright,C.sprites.weapons.hammer.length);
        p.swapAt=-100; m.freeAt=t;
        G.fx.push({type:'maulSwap',x:p.x,y:p.y-22,dir:p.facing,t:15});
      }
      if(!m.freeAt) return;
      const elapsed=t-m.freeAt;
      if(elapsed<480) {
        if(elapsed%160===0) {
          const set=Math.floor(elapsed/160);
          const center=set===0?clamp(p.x+p.facing*64,105,535):set===1?320:clamp(p.x+p.facing*72,90,550);
          m.props=Array.from({length:5},(_,i)=>({
            x:center+(i-2)*[41,76,24][set],base:F-(set===1?i*17:set===2?(i%2)*24:0),
            y:F,net:i===2,born:t
          }));
        }
        const a=p.attack;
        for(const o of m.props) {
          const life=t-o.born;
          if(life<0) continue;
          o.y=o.base;
          const dx=(o.x-p.x)*p.facing;
          const strike=a && a.t>=a.def.wind && a.t<a.def.wind+a.def.active &&
            dx>=-14 && dx<=a.def.reach+12 && p.y>o.y-46 && p.y-p.h-a.def.up<o.y;
          if(strike || (G.frame===p.swapAt && Math.abs(dx)<72 && Math.abs(o.y-p.y)<64)) {
            o.born=t+36;
            if(p.maul) {
              const chain=a?.level===3 || (o.marks||0)>=2;
              o.marks=chain?0:(o.marks||0)+1;
              if(chain) {
                emit('bolt');
                for(const other of m.props) {
                  if(other===o || Math.abs(other.x-o.x)>112) continue;
                  G.fx.push({type:'wire',x:o.x,y:o.y-18,x2:other.x,y2:other.y-18,t:15});
                  other.born=t+36; other.marks=1;
                }
              }
            } else { contactFX(o.x,o.y-18,true,'gold',p.facing); emit('bonk'); }
            emit('contact',{target:o,x:o.x,y:o.y-18,dir:p.facing,maul:p.maul,ms:a?.level?70:a?.finished?50:40});
          }
        }
      } else {
        m.practice=false; m.props=[];
        if(elapsed===480) {
          m.paper=t; emit('paper'); p.attack=p.cast=null; p.charge=p.charged=p.attackBuf=0;
        }
        if(elapsed>=610) m.settled=true;
      }
    }
    function update(f) {
      if(!m||G.wx!==m) reset();
      f.stun=f.poise=f.chain=f.hurt=0;
      if(f.flash>0) f.flash--;
      f.sq=0;
      if(f.state!=='down') return;
      if(!m.ending) {
        emit('contact',{target:f,dir:f.x<320?1:-1,ms:50,finish:true});
        m.time=m.time??m.t; m.startY=b.y; m.startX=b.x; m.result=receipt();
        p.h=PLAYER_SIZE; m.duck=false; m.field=m.grit=null;
        p.pending={}; m.stage='end'; m.practice=false; m.bat=m.say=null;
        m.loot=[]; m.effects=[]; m.zones=[]; m.impacts=[]; m.scar=false; m.wound=0; m.extra=0; m.queue=[];
        emit('glass'); emit('thunder');
      }
      clock(); const t=++m.ending;
      if(m.ally) { // 솔은 두 팔을 들어 이긴 것을 기뻐한다
        if(t<=70) C.spriteTick(m.ally,'sol','phase2_awaken',t-1,70,null,'win');
        else C.spriteTick(m.ally,'sol','idle',t-71,null,null,'rest');
      }
      animate('dead',t-1,C.sword.death);
      f.t=60; f.rot=0;
      if(t===1) { m.downX=f.x; m.downTo=clamp(f.x+64*(m.lastDir||1)); }
      f.x=mix(m.downX,m.downTo,easeOut(Math.min(1,(t-1)/26)));
      f.y=mix(m.startY,F,unit(t/27)**2);
      if(t===27) { contactFX(f.x,F-5,true,'ground'); emit('boom'); emit('squish'); }
      if(t===53) { emit('bonk'); contactFX(f.x,F-24,false,'gold'); }
      if(t===87) emit('paper');
      if(!m.receiptOnly || t===1) souvenirs(t);
      if(t===1 && m.receiptOnly) {
        p.ownsMaul=p.maul=true; m.paper=1; m.props=[]; m.freeAt=1; m.swingAt=1;
      }
      if(m.receiptOnly && t>=131) m.settled=true;
      m.weather=Math.max(0,m.weather-.018);
      if(!m.settled) G.clearTimer=0;
    }
    function jump(i) {
      reset(true);
      if(i===33) { introduce(); return; }
      if(i===24) { b.hp=0; awaken(); return; }
      if(i>=29 && i<33) {
        m.index=[0,10,5,8][i-29]; m.weapon=book[m.index];
        m.habit.dash=p.x<320?123:-123; m.habit.jump=74;
        m.forced=[['grit','cleave','grit'],['wait','cleave*'],['skim','air','brace*'],null][i-29];
        m.opened=Y.warmup;
        const order=C.hunter.pairs.flat(),at=order.indexOf(m.index);
        m.fieldQueue=order.slice(at+1).concat(order.slice(0,at));
        if(i===32) { b.hp=Math.round(b.max*Y.rage); roar(); }
        return;
      }
      if(i>=15) {
        m.phase=1; m.song='wildsHunt2'; m.weather=1;
        b.p2=true; b.hp=b.max=m.secondHP;
        if(i===26) {
          p.maulBase=p.active; p.ownsMaul=p.maul=true;
          joinSol(); beginRain(0); G.offerEncore(true); return;
        }
        if(i===27 || i===28 || i===34) {
          joinSol(); playFilm(i===27?'save':i===28?'trick':'sky',()=>beginRain(0)); return;
        }
        if(i<22 || i===25) joinSol();
        if(i===25) { beginRain(-1); return; }
        if(i>=22) {
          m.receiptOnly=i===23;
          m.skipTo=true; G.debug.damageFoe(b,b.hp*4,1,0);
          return;
        }
        const start=i-15;
        m.index=leads[start];
        m.weapon=book[m.index]; m.span=m.weapon.wind[1];
        m.queue=leads.slice(start+1).concat(leads.slice(0,start));
      } else if(i>0) {
        m.index=i-1;
        m.weapon=book[m.index]; m.span=m.weapon.wind[0];
        m.fieldQueue=C.hunter.pairs.flat();
        const pos=m.fieldQueue.indexOf(m.index);
        m.fieldQueue=m.fieldQueue.slice(pos+1).concat(m.fieldQueue.slice(0,pos));
      }
    }
    if(story) G.wilds.enter=reset;
    Object.assign(G.wilds,{tick,filter,update,takeHit,jump,swapHit,awaken,
      locked:()=>!!G.wx?.scene,lockedStep(input){ if(m?.scene?.film) filmStep(input); else if(m?.scene) sceneStep(); }});
    return reset;
  }
  const api={install,MOVES,ACTS,book,cross};
  if(typeof module!=='undefined') module.exports=api; else root.WILDS_HUNT=api;
})(this);
