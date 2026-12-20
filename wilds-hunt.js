// 본편 1장과 테스트창이 함께 쓴다. 준비 자세부터 공격 방향을 고정한다.
// 본편은 install(G, Math.random, {story:true}): 생명·장비·시청자 같은 진행 상태를 건드리지 않는다.
(function (root) {
  'use strict';
  const F = 312, L = 36, R = 604, HP = 8000;
  const READ = [
    {chop:48,sweep:44,ride:46,lift:42,drop:61,bolt:69},
    {chop:34,sweep:31,ride:32,lift:30,drop:46,bolt:48}
  ];
  const MOVES = ['chop', 'sweep', 'ride', 'lift', 'drop'];
  const ACTS = ['처음부터', '풀 베기', '뚱발이', '올려베기', '낙하', '폭우 · 대검', '폭우 · 풀 베기',
    '폭우 · 뚱발이', '폭우 · 올려베기', '폭우 · 낙하', '셀프 포획', '토벌',
    '벼락 가로채기', '마지막 승부', '끝내기 포획'].map(name => ({ name }));
  const payouts = [9, 32, 68, 116, 184, 315];
  const clamp = (v, l = L, r = R) => Math.max(l, Math.min(r, v));
  const cross = (p,z) => p.x+p.w/2>z.x && p.x-p.w/2<z.x+z.w && p.y>z.y && p.y-p.h<z.y+z.h;
  const mix = (a,b,k) => a + (b-a)*k;
  const easeOut = k => 1-(1-k)**3;
  const smooth = k => k*k*(3-2*k);
  const lines = {
    chop: ['이거 벽에 기대 놓으면 안 된대.', '설명서는 박스에 있나 봐.','한 손으로도 돼. 내려놓는 건.'],
    sweep: ['발목까지만 쓸게.', '잔디는 내가 깎고 갈게.'],
    ride: ['면허는 얘가 있어.', '얘도 출근은 하더라.', '브레이크는 따로 주문했어.'],
    lift: ['한 번만 더 뛰어 봐.', '공중은 내 구역이야.'],
    drop: ['이건 내려가는 법을 몰라.', '착지는 영상에 없던데.'],
    bolt: ['피뢰침 옵션은 뺐는데.', '접지까지 완벽해.', '손잡이는 고무겠지.'],
    crash: ['헬멧 값은 뽑았다.', '나 방금 벽 안쪽 봤어.', '이거 산재 되나.', '클립은 내 목소리만 빼 줘.'],
    net: ['포획은 성공으로 쳐 줘.', '설치 위치는 정확했어.'],
    miss: ['칼 빼는 것도 기술이더라.', '일단 여기 꽂아 둘게.'],
    lose: ['그 별 원래 내 거야.', '방송 켜. 방금 잘 나왔어.']
  };

  function install(G, rng = Math.random, {story=false} = {}) {
    let m, b, p;
    const emit = (type, extra) => G.events.push({ type, ...extra });
    const pick = a => a[Math.floor(rng()*a.length)];
    const say = (text, n=104) => { m.say = { text, until:m.t+n }; };
    function spark(x,y,big,kind,dir=1) {
      m.impacts.push({ x,y,t:m.t,big,kind,dir,seed:m.t*7%97 });
    }
    function smack(x,y,dir,pow) {
      m.jolt = { dir,pow,t:m.t };
      emit('ridgeImpact',{strong:pow>1});
      const loot=!!m.ending && !!m.swingAt && m.ending-m.swingAt===7;
      emit('contact',{target:loot?null:b,x,y,dir,ms:loot||m.bat?.level?70:pow>1?50:40,steel:p.steel,loot});
      spark(x,y,pow>1,pow>1?'mint':'hit',dir);
    }
    function reset() {
      b = G.foes.find(f=>f.kind==='wilds'); p = G.player;
      if (!b) return;
      G.paused = false;
      G.skills.clear();
      if(story) { enter(); return; }
      G.events.length=0;
      // 점검용 jump도 진행 중인 전투의 장판과 공격 잔상을 이어받지 않는다.
      Object.assign(G,{ state:'play',fx:[],waves:[],shots:[],zones:[],roomHurt:false,justs:0,hitstop:0,quake:0, layout:{width:640,plats:[],pads:[]}, voted:true, donateT:1e9,
        clearTimer:0, roomMod:null, mission:null, hits:0, hitT:0, hype:0, tension:0, wet:0,
        frame:0, time:0, viewers:1, peakViewers:1, kills:0, reflects:0, bestHits:0, supers:0, chain:0, clips:[],
        beaten:[], rewards:[], talk:null, hitSrc:null });
      G.concept=null; p.max=100;
      Object.assign(p,{ x:242,y:F,h:38,vx:0,vy:0,hp:p.max,onGround:true,facing:1,attack:null,cast:null,
        plunge:false,prev:{},invuln:0,dash:0,dashCd:0,hurtPose:0,attackBuf:0,jumpBuf:0,skillCd:{},jumps:0,justT:0,guardAura:0,coyote:0,airT:0,combo:0,comboWindow:0,padT:0,
        justDone:false, dashStrike:0, drop:0, swapCd:0, shieldUp:false });
      ready(HP);
    }
    // 본편: 진행 중인 방송을 이어받는다. 고인물 모드·회차에 따른 체력 배율도 그대로 반영한다.
    function enter() {
      const base=root.DATA.BOSSES.wilds.hp*3.2;
      Object.assign(G,{ fx:[],waves:[],shots:[],zones:[],hitstop:0,quake:0,
        layout:{width:640,plats:[],pads:[]},voted:true,clearTimer:0,roomMod:null,mission:null });
      Object.assign(p,{ x:242,y:F,h:38,vx:0,vy:0,onGround:true,facing:1,attack:null,cast:null,
        plunge:false,dash:0,dashCd:0,hurtPose:0,attackBuf:0,jumpBuf:0,jumps:0,combo:0,comboWindow:0 });
      ready(Math.round(HP*Math.max(1,b.max/base)));
    }
    function ready(hp) {
      Object.assign(b,{ x:300,y:F,vx:0,vy:0,w:46,h:62,hp,max:hp,state:'rest',killed:false,dir:-1,
        rot:0,sq:0,forceHide:false,forcePose:'windup',onGround:true,flash:0,stun:0,poise:0,hurt:0,
        chain:0, chainT:0, lastHitF:0, t:70 });
      m = G.wx = { hunt:true,story,donateT:Math.max(2,G.donateT||2),t:0,phase:0,song:'wildsHunt',weather:0,waited:0,act:{id:0,place:''},
        zones:[],impacts:[],stars:0,best:0,lost:0,hitsTaken:0,homers:0,nets:0,unseats:0,
        turn:0,age:0,span:1,opening:['chop','sweep','ride','lift','drop'],bag:[],stage:'start',move:'',left:0,
        cd:0,buffer:0,bat:null,ending:0,net:R,netTurn:0,trail:[],rage:false,
        finale:false,finish:false,steals:0,healed:0,loose:[],recovered:0,
        cue:null,seen:{},next:null,second:false,air:false,duck:false,parry:false };
      m.dir=b.dir;
      m.hush=true; m.sequence=[]; m.chainIndex=0;
      stage('tension',72);
      attackCue();
      say('석 달 휴방. 토벌 허가 났어.',100);
    }
    function cue(id,dir=0,next=null) {
      m.cue={id,dir,turn:m.turn,next,ready:false};
    }
    function attackCue() {
      const id=m.stage==='finale'?'finish':m.stars>=(m.stage==='lesson'?5:3)?'cash':'build';
      const dir=Math.abs(p.x-b.x)>=(id==='build'?74:86)?Math.sign(b.x-p.x):0;
      if(m.cue?.id===id) m.cue.dir=dir;
      else cue(id,dir);
    }
    function releasePose() {
      m.parry=m.duck=m.air=false;
      p.h=38;
    }
    function stage(id,n) {
      if(id!=='strike') { releasePose(); m.cue=null; }
      m.stage=id; m.left=m.span=n; m.age=0;
    }
    function warning(id,dir) {
      stage('wind',READ[m.phase][id]);
      cue(id,dir);
      if(!m.seen[id] && !m.phase) m.hint={id,t:m.t};
      m.seen[id]=true;
    }
    function pose(id,y=F,rot=0) {
      b.forcePose=id; b.y=y; b.rot=rot;
    }
    function nextMove() {
      if(m.phase && !m.force && !m.solo && !m.sequence.length) {
        if(!m.chainIndex && G.hard) m.reverseOrder=rng()<.5;
        const first=(m.chainIndex++%2===0)!==!!m.reverseOrder;
        m.sequence=first?['ride','sweep','lift']:['drop','chop','bolt'];
        m.chainStart=m.sequence[0]; m.inChain=true;
        return m.sequence.shift();
      }
      if(m.phase && m.solo) {
        m.solo=false;
        if(G.hard) {
          const pool=MOVES.filter(id=>id!=='drop' && id!=='ride' && id!==m.move && id!==m.lastSolo);
          return m.lastSolo=pick(pool);
        }
      }
      if (m.force) { const a=m.force; m.force=null; return a; }
      if (m.opening.length) return m.opening.shift();
      if (!m.bag.length) {
        m.bag = m.phase ? ['chop','sweep','lift','drop','ride','sweep','chop'] : MOVES.slice();
      }
      const different = m.bag.filter(x=>x!==m.move);
      const a=pick(different.length?different:m.bag);
      m.bag.splice(m.bag.indexOf(a),1);
      return a;
    }
    // 그물을 옮길 때는 접근 동작부터 착지까지 보여 준다. 별을 쌓아 조준한 도중엔 바꾸지 않는다.
    function castNet(to) {
      if (to===m.net) return;
      m.netMove={from:m.net,to,t:m.t,span:24};
      m.net=to; m.netTurn=m.turn;
      emit('swipe');
    }
    function start(follow=null) {
      const released=m.stage==='crash' && m.caught;
      m.finale=false;
      if (!m.phase && b.hp<=b.max*0.5) {
        m.phase=1; m.song='wildsHunt2'; m.opening=[]; m.bag=[]; m.force='chop';
        m.say=null;
        emit('thunder'); emit('rage'); m.storm=m.t;
      }
      m.rage=b.hp<b.max*0.17;
      m.conducted=false; m.autoCash=false; m.move=follow||nextMove(); m.turn++; m.back=false; m.landed=false; m.evaded=false;
      m.next=m.sequence.shift()||null;
      if(lines[m.move] && (!m.seen[m.move] || rng()<.28)) say(pick(lines[m.move]),54);
      m.second=!!follow;
      m.from=b.x; m.dir=b.x>p.x?-1:1; b.dir=m.dir;
      if (m.move==='ride') {
        m.dir=b.x>320?-1:1; m.to=m.dir>0?L:R;
      } else if (m.move==='drop') m.to=clamp(p.x);
      else {
        const dist=m.move==='chop'?58:m.move==='lift'?42:62;
        let side=m.dir;
        if (p.x-side*dist<L || p.x-side*dist>R) side=-side;
        m.to=clamp(p.x-side*dist);
        if (Math.abs(b.x-p.x)<74 && m.turn>1) m.to=b.x;
        // 구석에서도 대검 끝은 닿지만, 몸을 치려면 벽에서 한 걸음 나와야 한다.
        m.to=clamp(m.to,112,528);
      }
      if (released) castNet(640-m.net);
      else if (!follow && m.stars<3 && !m.finale) {
        if (m.move==='ride') castNet(640-m.to);
        else if (m.turn-m.netTurn >= (m.phase?3:4)) castNet(640-m.net);
      }
      const travel=Math.ceil(Math.abs(m.from-m.to)/18);
      stage('approach',Math.max(travel,m.netMove?m.netMove.span:0,m.move==='drop'?23:m.phase?12:21));
    }
    // 폭우에 땅에 박힌 대검이 피뢰침이 된다. 예고 동안 Z로 전기를 빼앗아 홈런을 노린다.
    function lightning() {
      m.landed=m.evaded=false; m.turn++; m.anchor=b.x; m.move='bolt'; m.back=m.landed=false; m.next=null;
      if(!m.seen.bolt || rng()<.3) say(pick(lines.bolt),45);
      warning('bolt',0);
      emit('huntRumble',{move:'bolt',charge:0});
      emit('lock');
    }
    // 예고가 시작되는 순간 방향과 끝점을 함께 고정. 달리는 몸만 경로를 따라 이동한다.
    function wind() {
      const a=m.move;
      b.dir=m.dir=a==='ride'?m.dir:(p.x<b.x?-1:1);
      m.anchor=b.x;
      const side=p.x<m.anchor?-1:1;
      const exit=m.anchor<135?1:m.anchor>505?-1:side;
      warning(a,a==='chop'||a==='ride'?-m.dir:a==='drop'?exit:0);
      emit('huntRumble',{move:a,charge:0});
      if(a==='chop') p.dashCd=0;
      emit(a==='ride'?'rev':a==='drop'?'lock':'clank');
      if (a==='ride') { m.mount={x:b.x,dir:b.dir}; pose('ride',F-33); }
    }
    function release() {
      const a=m.move;
      // 지면과 공중에 남는 공격은 대시 무적(14f)보다 길다. 벽을 향한 제자리 대시로는 통과할 수 없다.
      stage('strike',a==='ride'?Math.ceil((R-L)/(m.phase?10:7.6)):a==='chop'?7:16);
      emit('huntRelease');
      emit('huntBeat');
      emit('swing',{heavy:true});
      // 판정이 끝나거나 다음 동작으로 넘어가도 파편은 발동 지점에 남는다.
      if (a!=='ride') m.impacts.push({sheet:a,x:m.anchor,dir:m.dir,t:m.t});
      if (a==='bolt') emit('thunder');
      else if (a==='drop'||a==='chop') emit('boom');
      else emit(a==='ride'?'dash':'swipe');
    }
    function rest(afterHit=false) {
      if(m.inChain && !afterHit && !m.next && p.curse===4 && !m.landed) scatter(p.x,2,20);
      cutChain();
      m.front=false; m.back=false; m.blockDebt=m.debt; m.debt=false;
      m.zones=[]; m.next=null;
      if(afterHit) { b.dir=m.dir=p.x<b.x?-1:1; m.back=true; }
      // 맞힌 기수는 빨리 일어난다. 회수한 별이 있으면 이 짧은 틈에도 홈런을 노릴 수 있다.
      stage('rest',afterHit?46:m.phase?88:123);
      pose('pant');
      attackCue();
    }
    function cutChain() {
      if(m.inChain) m.solo=true;
      m.inChain=false; m.sequence=[]; m.next=null;
    }
    function scatter(x,n,dx) {
      for(let i=0;i<n;i++) m.loose.push({x,y:F-24,y0:F-24,from:x,t:m.t,
        life:100,dx:clamp(x+(i%2?dx:-dx))-x});
    }
    function recover() {
      if(m.move==='ride') { m.mount.solo=true; b.dir=-m.dir; emit('bounce'); }
      if(m.landed && !m.evaded) {
        // 회수할 동안 다른 예고를 내지 않는다. 빗맞은 연속기는 여기서 끊긴다.
        m.next=null;
        stage('find',Math.max(1,m.pickupLife-(m.t-m.sting)));
      } else if(m.unseated) {
        m.unseated=false; rest();
        if(m.autoCash) { m.down=true; m.buffer=12; m.cd=0; m.autoCash=false; }
      } else if(m.next==='bolt') lightning();
      else if(m.next) start(m.next);
      else if(m.phase && m.move==='chop' && !m.finale && !m.solo && !m.chainIndex) lightning();
      else rest();
    }
    function danger() {
      const a=m.move, x=m.anchor, d=m.dir, active=m.stage==='strike';
      const q=active?1:m.age/m.span;
      const rect=(x,y,w,h)=>m.zones.push({ x,y,w,h,active,q,kind:a,dir:d,turn:m.turn });
      if (a==='chop') rect(x+(d>0?-5:-202),F-182,207,182);
      if (a==='bolt') rect(x+(d>0?-75:-205),F-232,280,232);
      if (a==='sweep') rect(x-178,F-37,356,37);
      if (a==='lift') rect(x-134,F-204,268,178);
      if (a==='drop') rect(x-108,F-232,216,232);
      if (a==='ride') {
        if (active) rect(b.x-39,F-49,78,49);
        else rect(L-39,F-49,R-L+78,49);
      }
    }
    function stepBoss() {
      if (!m.left) {
        switch(m.stage) {
          case 'tension': m.hush=false; stage('lesson',132); attackCue(); break;
          case 'approach': wind(); break;
          case 'wind': release(); break;
          case 'strike': recover(); break;
          case 'find': rest(true); break;
          case 'fly': crash(); break;
          case 'crash': if(m.finish) { deal(b.hp); return; }
            if(m.phase) rest(); else start();
            break;
          default: start();
        }
      }
      const k=++m.age/m.span, a=m.move, d=m.dir;
      m.left--; b.dir=d;
      if(m.stage==='tension') {
        pose(k<.5?'look':'focus',F-4*Math.sin(k*Math.PI));
        if(m.age===24 || m.age===54) emit('clank');
      } else if (m.stage==='approach') {
        if(a==='drop') m.to=clamp(p.x);
        b.x=mix(m.from,m.to,smooth(k));
        pose(a==='drop'?'windup':'lunge',F-(a==='drop'?158*(1-(1-k)**2):28*Math.sin(Math.PI*k)),a==='drop'?d*k*6.28:0);
      } else if (m.stage==='wind') {
        if(m.left===9) emit(a==='bolt'?'lock':a==='ride'?'thud':'clank');
        if(a==='ride' && (m.age===6 || m.age===16)) emit('thud');
        if(m.left!==9 && m.age%9===0) emit('huntRumble',{move:a,charge:k});
        if(a==='drop') {
          const fall=Math.max(0,1-m.left/7);
          pose(fall?'swing':'windup',F-158+Math.sin(m.t*.3)*3+133*fall*fall);
          if(m.left===7) emit('swipe');
        }
        else if (a==='ride') pose('ride',F-33+6*k,d*(.06+.24*k));
        else if (a==='bolt') pose('squat',F,Math.sin(m.t*1.5)*.035);
        else {
          const snap=Math.max(0,1-m.left/7);
          const coil=Math.sin(k*Math.PI*.7);
          pose(a==='sweep'?'squat':a==='lift'?'focus':'windup',F-(a==='lift'?12*snap:0),
            d*((a==='sweep' ? .31:a==='lift' ? .22:-.25)*coil+(a==='lift'?-.43:.34)*snap));
        }
        danger();
      } else if(m.stage==='strike') {
        if(a==='ride') {
          b.x=mix(m.anchor,d>0?R:L,k); m.mount.x=b.x;
          pose('ride',F-33,0.12*d);
          if (m.age%7===0) spark(b.x-d*26,F,false,'dust',-d);
        } else if (a==='bolt') pose('hurt',F-9*Math.sin(k*Math.PI),-.16*d);
        else pose('swing',F,a==='sweep'?0.24*d:0);
        danger();
      } else if(m.stage==='rest' || m.stage==='find') {
        pose(a==='chop'?'squat':m.landed?'cheer':'pant');
      } else if(m.stage==='lesson') {
        pose('beckon');
      } else if(m.stage==='finale') {
        pose('flop');
      } else if(m.stage==='fly') {
        m.trail.push({x:b.x,y:b.y,rot:b.rot,dir:b.dir});
        if(m.trail.length>5) m.trail.shift();
        b.x=mix(m.from,m.to,k);
        const rise=Math.min(m.finish?143:83,m.y0-124);
        pose('hurt',mix(m.y0,F-26,k)-rise*Math.sin(k*Math.PI),d*(m.finish?12.57:6.28)*k);
      } else if(m.stage==='crash') {
        if(m.caught) {
          const swing=Math.sin(k*Math.PI*3)*(1-k);
          b.x=m.to-d*(19+17*swing);
          pose('hurt',F-35-10*Math.abs(swing),Math.PI+d*swing*.7);
        } else {
          b.x=m.to-d*(m.finish?35:94)*smooth(k);
          pose('flop',F-42*(1-k)*Math.abs(Math.sin(k*6.28)),d*(1-k)*1.1);
        }
      }
    }

    function launch(dir,finish=false) {
      cutChain();
      if(m.mount) m.mount.solo=true;
      m.finish=finish;
      if(finish) { m.time=m.t; emit('thunder'); emit('glass'); }
      m.homers++; m.zones=[]; m.from=b.x; m.y0=b.y; m.to=dir>0?R:L; m.dir=dir;
      m.caught=m.net===m.to;
      stage('fly',Math.max(finish?30:14,Math.ceil(Math.abs(m.to-b.x)/16)));
      m.trail=[]; b.forcePose='hurt'; m.say=null;
      emit('reflect'); emit('swell');
      m.swordFly={x:b.x,y:b.y-38,dir,t:m.t};
    }
    function crash() {
      m.stagger=m.t; m.trail=[]; stage('crash',m.finish?26:m.caught?36:23);
      b.x=m.to; emit('drumrip'); emit('thud');
      smack(b.x,F-45,-m.dir,1.6);
      if(m.caught) {
        m.nets++;
        if(m.finish||m.nets===1) say(m.finish?'사이즈는 맞네.':pick(lines.net));
        if(p.curse===0 && !m.finish) scatter(b.x,2,34);
        const heal=p.curse===0?0:Math.min(3,p.max-p.hp);
        if (heal>0) {
          p.hp+=heal; m.healed+=heal; m.heal={n:heal,t:m.t}; emit('bell');
        }
        if(!m.finish) deal(Math.min(120,b.hp-1));
      } else {
        if(m.homers%4===1) say(pick(lines.crash));
      }
    }
    // 일반 공격과 스킬 모두 sim의 처치·보상 처리를 공유한다.
    let handDamage=null;
    function deal(value) {
      if(value<=0) return;
      handDamage=value;
      try { G.debug.damageFoe(b,value,0,0); } finally { handDamage=null; }
    }
    function takeHit(f,dmg) {
      if(!m || G.wx!==m) reset();
      if(handDamage!==null) return handDamage;
      if(m.finish || m.stage==='fly') return 0;
      smack(f.x,f.y-30,Math.sign(f.x-p.x)||1,1.1);
      return Math.min(f.hp-1,65,Math.max(1,Math.round(dmg*.75)));
    }
    function gain(n) {
      const prev=m.stars;
      m.stars=Math.min(5,m.stars+n); m.best=Math.max(m.best,m.stars);
      if(prev!==m.stars) { emit(['','tap','tag','ding','focus','encore'][m.stars]); m.starT=m.t; }
    }
    // 마지막 갑옷이 깨진 뒤에는 공격을 멈추고 끝내기 홈런 전용 시간을 준다.
    function lastStand() {
      if(m.finish || !m.phase || b.hp>payouts[5] || m.stage!=='rest') return;
      m.finale=true; m.rage=true; m.charged=m.t;
      stage('finale',270);
      gain(5); emit('glass');
      attackCue();
      spark(b.x,b.y-32,true,'gold');
      say('잠깐. 이거 할부야.',100);
    }
    function current() {
      G.fx.push({type:'wire',x:b.x+m.dir*150,y:F-10,x2:b.x,y2:b.y-31,t:15});
      G.debug.damageFoe(b,38,0,0); emit('bolt');
    }
    function swapHit(dir) {
      if(!m.ending && !m.finish && m.stage!=='fly' && m.stage!=='crash' && !m.autoCash)
        hit({dir,heavy:false,open:open()},false);
    }
    function hit(a,blade) {
      const dir=a.dir, rear=(p.x-b.x)*b.dir < -9 && !m.back;
      const n=m.stars;
      a.hit=true;
      // 검을 들었을 때는 가벼운 공격이 튕긴다. 빈틈의 끝에 이미 휘두른 망치와 모아 둔 별은 유효하다.
      if(!a.heavy && !a.open && !open()) {
        const x=b.x-dir*17, y=b.y-31;
        m.guard={x,y,dir,t:m.t};
        spark(x,y,false,'hit',-dir); emit('clank');
        return;
      }
      const liveBolt=m.move==='bolt' && m.stage==='wind';
      if(!a.heavy && !liveBolt && !m.finale && p.curse===2 && !rear && !m.front && (p.x-b.x)*b.dir>=-9) {
        m.front=true; m.guard={x:b.x,y:b.y-27,dir,t:m.t}; emit('clank'); return;
      }
      if(p.sliding>0) { p.sliding=0; p.vx=-dir*7; p.dashCd=0; emit('bounce'); }
      if(p.steel && (liveBolt || m.move==='chop' && m.stage==='rest') && !m.conducted && !m.finale) {
        m.conducted=true; current();
      }
      smack(blade?p.x+dir*29:b.x-dir*12,blade?F-14:b.y-35,dir,a.heavy?1.5:.65);
      if(a.heavy) {
        m.stars=0;
        const damage=p.curse===1 && n<=2 && !m.finale?0:payouts[n]+(blade?45:0);
        if(p.curse===1 && n>=3 && !m.finale) m.echoAt=m.t+6;
        if(a.dive && p.evolutions?.includes(4)) {
          for(const dir of [-1,1]) G.waves.push({x:p.x,dir,speed:7,dmg:14,friendly:true,bell:true,w:14,h:26,life:110,hit:new Set()});
        }
        if (a.dive) {
          p.vy=-7.6; p.onGround=false; p.jumps=0; p.dashCd=0; emit('pogo');
          p.invuln=Math.max(p.invuln,10);
        }
        if(n===5) {
          const bonus=dir===Math.sign(m.net-320)?120:0;
          launch(dir,b.hp<=damage+bonus);
        }
        else {
          emit('clank'); m.squeeze=m.t;
        }
        m.biggest=Math.max(m.biggest||0,damage);
        // 결승 홈런은 벽까지 날아간 다음에 처치한다. 그 전에 sim이 비행을 끊지 않게 한다.
        if(!m.finish) deal(Math.min(damage,b.hp-1));
      } else {
        if(rear) m.back=true;
        const live=m.move==='bolt' && m.stage==='wind';
        if (live) {
          m.steals++; m.charged=m.t; spark(b.x,b.y-29,true,'gold'); emit('bolt');
          rest();
        }
        gain(live||m.finale?5:m.blockDebt?0:rear && p.curse===2?3:rear||a.rush?2:1);
        m.blockDebt=false;
        emit('hit',{heavy:false});
        deal(Math.min(rear?13:8,b.hp-1));
      }
    }
    function filter(input) {
      if (!m || G.wx!==m) reset();
      if(m.ending) {
        if(m.practice) return {...input,skill:false,skill2:false,
          taps:new Set([...(input.taps||[])].filter(k=>k!=='skill' && k!=='skill2'))};
        if(input.attack || input.taps?.has('attack')) m.wantsLoot=true;
        return {taps:new Set()};
      }
      if(m.stage==='tension') {
        if(m.left<=18 && (input.left||input.right)) m.walk=input.left?-1:1;
        return {taps:new Set()};
      }
      if(m.walk) { input={...input,left:m.walk<0,right:m.walk>0}; m.walk=0; }
      const taps=new Set(input.taps);
      const c=m.cue;
      // 준비 동작부터 입력을 받는다. 자세와 실제 피격 크기가 함께 바뀐다.
      if(c && !m.landed) {
        if(c.id==='chop' && (input.dash||taps.has('dash')) && !c.ready) {
          c.ready=true;
          p.dashCd=0; p.facing=c.dir;
          taps.add('dash');
          input={...input,left:false,right:false};
          // 구석에서 대검을 통과할 거리도 보장한다. 입력 후 방향을 바꾸면 다시 움직일 수 있다.
          m.pass=Math.min(25,Math.ceil(((b.x-p.x)*c.dir+34)/8.4));
        }
        if(c.id==='sweep' && (input.jump||taps.has('jump')) && !m.air) {
          c.ready=m.air=true;
          p.dash=0; p.jumps=0; p.cast=null; taps.add('jump');
          m.bat=null; m.buffer=0;
        }
        if(c.id==='lift' && (input.down||taps.has('down'))) {
          c.ready=m.duck=true; p.h=20;
          if(!p.onGround) p.vy=8;
        }
        if(c.id==='ride' && !input.down && (input.attack||taps.has('attack'))) {
          if(!m.parry) emit('clank');
          c.ready=m.parry=true;
          m.bat=null; m.buffer=0;
        }
      }
      if(m.air) {
        input={...input,jump:true};
        // 베기 직전 검풍을 타고, 칼이 지나간 다음 내려온다.
        if(p.vy>0 && p.y>F-86) p.vy=-.36;
      }
      const press=input.attack && (!m.heldZ || input.down && !p.prev.down) || input.taps?.has('attack');
      const release=!input.attack && p.charge>=18;
      if(!open() || input.down || m.parry || p.hurtPose>8 || input.dash || input.swap || p.cast || m.finish || input.steelSlot || input.mainSlot) {
        p.charge=0; m.load=0;
      } else if(input.attack) {
        p.charge=(p.charge||0)+1;
        if([18,42,72].includes(p.charge)) emit('clank',{level:p.charge===18?1:p.charge===42?2:3});
      } else {
        if(release && !m.ending) {
          m.load=p.charge>=72?3:p.charge>=42?2:1;
          m.down=true; m.buffer=m.cd+8;
        }
        p.charge=0;
      }
      m.heldZ=!!input.attack;
      if((press || input.attack && !input.down && !m.cd && !open()) && !m.ending && !m.finish && !m.parry && !(m.duck&&input.down)) {
        m.buffer=8; m.down=!!input.down;
        // 별이 뜬 직후 바로 강타로 잇는다. Z를 누른 채 ↓만 눌러도 된다.
        if(m.down && m.bat && !m.bat.heavy) {
          if(m.bat.hit) m.cd=Math.min(m.cd,2);
          else m.buffer=Math.max(m.buffer,m.cd+1);
        }
        if (press && p.dash>0 && !m.cd) { p.dash=0; m.rush=6; }
      }
      if(m.bat?.dive && !m.bat.hit && !p.onGround) p.vy=8;
      taps.delete('attack');
      return {...input,attack:false,taps};
    }
    function open() {
      return m.stage==='lesson' || m.stage==='rest' || m.stage==='finale' || m.cue?.id==='bolt';
    }
    function swing() {
      if (m.cd) m.cd--;
      if (m.rush) m.rush--;
      if (p.dash>0 || p.cast || p.hurtPose>8) {
        m.bat=null;
        if (m.buffer) m.buffer--;
        return;
      }
      if(m.buffer && !m.cd) {
        const heavy=m.down, dive=heavy&&!p.onGround;
        const dir=p.facing=Math.sign(b.x-p.x)||p.facing;
        const level=heavy?m.load||0:0;
        m.load=0;
        const wind=dive?1:heavy?9-level*2:3, active=dive?36:heavy?6+level:5;
        const def={wind,active,reach:(heavy?70+level*14:58)+(p.relics.includes('spotlight')?30:0),frames:heavy?[15,16,17]:[0,1,2],motion:heavy?'slam':'swing'};
        if(p.steel) {
          const step=m.cutUntil>m.t?m.cut:0;
          def.steel=true;
          def.motion=heavy?(level===1?'thrust':level===2?'rise':'slam'):['cut','rise','slam'][step];
          def.reach+=level===1?57:19;
          if(!heavy) { m.cut=(step+1)%3; m.cutUntil=m.t+38; p.vx+=dir*2; }
        }
        m.bat={t:0,dir,def,level,heavy,dive,rush:m.rush>0,hit:false,finished:heavy,open:open()};
        m.cd=heavy?27:18; m.buffer=0;
        if (dive) p.vy=8;
        emit('swing',{heavy});
      } else if (m.buffer) m.buffer--;
      const a=m.bat; if (!a) return;
      const t=++a.t, d=a.def;
      if(!a.hit && t>=d.wind && t<d.wind+d.active && m.stage!=='fly') {
        if(t===d.wind) {
          const id=p.hammers[p.active];
          const step=a.heavy?(globalThis.DATA?.HAMMERS?.[id]?.combo.length||1)-1:0;
          p.lastSwing={id,step,def:{...d,dmg:16,up:18},facing:a.dir,h:p.h};
          if(p.afterSpot) {
            (G.delayed ||= []).push({...p.afterSpot,...p.lastSwing,delay:24});
            p.afterSpot=null;
          }
        }
        const dx=(b.x-p.x)*a.dir, dy=p.y-b.y;
        const close=a.dive ? Math.abs(dx)<44 && dy>=-b.h-14 && dy<20 :
          dx>=-30 && dx<d.reach+16 && dy>=-b.h-5 && dy<p.h+26;
        const live=m.move==='bolt' && m.stage==='wind';
        const blade=(a.heavy && m.move==='chop' && m.stage==='rest' || live) &&
          (p.x-b.x)*m.dir>(live?-87:0) && dx>=0 && dx<205 && p.y>F-28;
        if (close || blade) hit(a,!close && blade);
      }
      if (a.dive && (p.onGround||a.hit||t>32)) {
        a.dive=false; a.t=d.wind; d.active=5; m.cd=16;
        if(!a.hit) { spark(p.x,F-4,false,'dust'); emit('thud'); a.hit=true; }
      }
      if (a.t>=d.wind+d.active+7) m.bat=null;
    }
    function spill(z) {
      m.pickupLife=m.phase?54:72; m.dropped=m.stars; m.stars=0; m.sting=m.t; m.hitsTaken++;
      cutChain(); m.debt=p.curse===4; m.autoCash=false;
      m.cue=null; m.left=0;
      m.landed=true; m.buffer=m.cd=0; m.bat=null;
      const side=p.x<125?1:p.x>515?-1:0;
      for(let i=0;i<m.dropped;i++) {
        const d=side || (i%2?1:-1);
        const dx=d*(46+21*(side?i:Math.floor(i/2)));
        m.loose.push({x:p.x,y:p.y-26,t:m.t,from:p.x,y0:p.y-26,dx});
      }
      spark(p.x,p.y-24,true,'red',Math.sign(p.x-b.x));
    }
    function gather() {
      m.loose=m.loose.filter(s=>{
        const age=m.t-s.t;
        const k=Math.min(1,age/27);
        s.x=s.from+s.dx*k;
        s.y=mix(s.y0,F-10,k)-4*k*(1-k)*42-7*Math.max(0,1-(age-27)/17)*Math.abs(Math.sin(Math.max(0,age-27)*.29));
        if(age>=(s.life||m.pickupLife)) { m.lost++; return false; }
        if(age>=16 && Math.abs(s.x-p.x)<15 && s.y>p.y-p.h-12 && s.y<p.y+12 && m.stars<5) {
          gain(1); m.recovered++; spark(s.x,s.y,false,'gold');
          return false;
        }
        return true;
      });
    }
    function collide() {
      for(const z of m.zones) {
        if(!z.active || !cross(p,z) || m.landed) continue;
        if(m.parry && z.kind==='ride') {
          // 준비한 망치를 안장에 건다. 뚱발이만 그대로 달려가고 기수는 망치 앞에 떨어진다.
          m.mount.solo=true; m.landed=m.evaded=true; m.unseats++; m.unseated=true; m.stagger=m.t; cutChain();
          m.left=0; m.parry=false; m.cd=0; m.buffer=0; m.bat=null;
          pose('hurt',F-33,-1.1*m.dir);
          gain(2); smack(b.x,F-36,-m.dir,1.6); emit('reflect');
          deal(Math.min(70,b.hp-1));
          break;
        }
        // 저스트 보상은 칼날을 통과한 대검에만. 나머지는 대시로 공격 범위를 벗어나야 한다.
        if(z.kind!=='chop' && p.dash>0 && p.invuln>0) continue;
        const before=p.hp, just=G.justs||0;
        G.debug.hurtPlayer(z.kind==='lift'?8:z.kind==='bolt'?12:z.kind==='ride'?13:10,b.x);
        if (p.hp<before) {
          spill(z);
        } else if((G.justs||0)>just) { gain(2); m.evaded=m.landed=true; emit('reflect'); }
      }
    }
    function clock() {
      m.t++; m.zones=[];
      
      if(m.guard && m.t-m.guard.t>12) m.guard=null;
      if(m.loose.length) gather();
      if(m.pass) { p.dash=clamp(m.pass,2,25); m.pass=0; }
      m.impacts=m.impacts.filter(x=>m.t-x.t<26);
      if(m.say && m.say.until<=m.t) m.say=null;
      if(m.hint && m.t-m.hint.t>=28) m.hint=null;
      if(m.swordFly && m.t-m.swordFly.t>50) m.swordFly=null;
      if(m.netMove && m.t-m.netMove.t>=m.netMove.span) m.netMove=null;
      if(m.mount?.solo) {
        const u=m.mount; u.x+=u.dir*9;
        if(u.x<-60||u.x>700) m.mount=null;
      }
      // 사냥 중에는 후원을 멈춘다. 본편은 남은 시간을 그대로 들고 다음 방으로 간다.
      G.hitstop=0; G.donateT=story?m.donateT:1e9;
      G.fx=G.fx.filter(e=>!['banner','cine','cutin'].includes(e.type));
    }
    function tick() {
      if (!m||G.wx!==m) reset();
      G.hitstop=0;
      if(!b||b.hp<=0) return;
      if(G.huntReady && !G.huntReady() && m.waited++<180) return;
      clock();
      m.weather=clamp(m.weather+(m.phase ? .021 : 0),0,1);
      stepBoss();
      if(b.hp>0 && !m.finish) {
        if(m.echoAt && m.t>=m.echoAt) {
          m.echoAt=0;
          if(!m.finale) current();
        }
        swing();
        lastStand();
        collide();
        if(m.stage==='rest'||m.stage==='lesson'||m.stage==='finale') attackCue();
        if(m.cue?.id==='drop') m.cue.ready=!cross(p,m.zones[0]);
      } else if(m.finish && m.bat && ++m.bat.t>=m.bat.def.wind+10) m.bat=null;
      G.hitstop=0;
    }
    function receipt() {
      if(m.preview) return {title:'토벌 완료',quip:'이거 경력으로는 쳐 주지?'};
      if(!m.hitsTaken) return {title:'무결점',quip:'너 휴방 중에 연습했지.'};
      if(p.hp<=12) return {title:'구사일생',quip:'다음엔 할부 말고 일시불.'};
      if(m.nets>=5) return {title:'포획 전문가',quip:'그물값도 청구할게.'};
      if(m.unseats>=2) return {title:'면허 취소',quip:'뚱발이는 무사고야.'};
      if(m.steals>=3) return {title:'인간 피뢰침',quip:'전기료는 네가 내.'};
      if(m.time<60*75) return {title:'칼퇴근',quip:'방송도 이 길이로 하지.'};
      if(m.lost>=15) return {title:'별똥별',quip:'별은 내가 더 많이 봤어.'};
      return {title:m.caught?'포획 성공':'토벌 완료',quip:m.caught?'일단 뭘 잡긴 잡았네.':'이거 경력으로는 쳐 주지?'};
    }
    function souvenirs(t) {
      if(t===1) {
        p.steelBase=p.active; p.steel=false; p.curse=-1;
        p.cast=p.attack=null; p.combo=p.dash=p.charge=p.attackBuf=p.sliding=0;
        p.facing=p.x<320?1:-1;
        m.lootX=clamp(p.x+p.facing*46);
        m.props=[]; m.loose=[]; m.hush=false;
        G.skills.clear(); G.delayed=[]; G.shots=[]; G.waves=[];
      }
      if(!m.swingAt && t>=87 && (m.wantsLoot || t>=147)) {
        m.swingAt=t;
        const combo=root.DATA.HAMMERS[p.hammers[p.active]].combo;
        m.bat={heavy:true,dir:p.facing,t:0,def:{...combo[combo.length-1],wind:7,active:6,reach:75}};
        emit('swing',{heavy:true});
      }
      if(!m.swingAt) return;
      const age=t-m.swingAt;
      if(m.bat) { m.bat.t=age; if(age>=20) m.bat=null; }
      if(age===7) {
        smack(m.lootX,F-46,p.facing,1.6); emit('glass');
        m.flightAt=t;
      }
      if(age===30) {
        emit('shutter'); emit('clank'); emit('swap');
        p.ownsSteel=p.steel=m.practice=true; p.swapCd=0; p.attackBuf=8;
        p.swapAt=-100; m.freeAt=t;
        G.fx.push({type:'steelSwap',x:p.x,y:p.y-22,dir:p.facing,t:15});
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
          o.y=o.base-22*Math.sin(Math.PI*Math.min(1,life/25));
          const dx=(o.x-p.x)*p.facing;
          const slash=a && a.t>=a.def.wind && a.t<a.def.wind+a.def.active &&
            dx>=-14 && dx<=a.def.reach+12 && p.y>o.y-46 && p.y-p.h-a.def.up<o.y;
          if(slash || (G.frame===p.swapAt && Math.abs(dx)<72 && Math.abs(o.y-p.y)<64)) {
            o.born=t+36; spark(o.x,o.y-18,true,'gold',p.facing); emit('bonk');
            emit('contact',{target:o,x:o.x,y:o.y-18,dir:p.facing,steel:p.steel,ms:a?.level?70:a?.finished?50:40});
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
      f.sq=m.squeeze && m.t-m.squeeze<12 ? .76*(1-(m.t-m.squeeze)/12):0;
      if(f.state!=='down') return;
      if(!m.ending) {
        emit('contact',{target:f,dir:f.x<320?1:-1,ms:50,finish:true});
        m.time=m.time??m.t; m.startY=b.y; m.startX=b.x; m.result=receipt();
        stage('end',1); m.mount=m.bat=m.say=null; m.trail=[]; m.stars=0;
        m.swordFly={x:b.x,y:b.y-24,dir:b.x>320?-1:1,t:m.t};
        emit('glass'); emit('thunder');
      }
      clock(); const t=++m.ending;
      f.t=60; f.rot=0;
      if(t===1) { m.downX=f.x; m.downTo=clamp(f.x+(f.x<320?64:-64)); }
      f.x=mix(m.downX,m.downTo,easeOut(Math.min(1,(t-1)/26)));
      f.y=mix(m.startY,F,Math.min(1,t/27))-Math.max(0,1-t/27)*90*Math.sin(t/27*Math.PI);
      f.sq=t>=27?Math.max(.55,1.14-(t-27)*.045):0;
      if(t===27) { spark(f.x,F-5,true,'ground'); emit('boom'); emit('squish'); }
      if(t===53) { emit('bonk'); spark(f.x,F-24,false,'gold'); }
      if(t===87) emit('paper');
      souvenirs(t);
      m.weather=Math.max(0,m.weather-.018);
      if(!m.settled) G.clearTimer=0;
    }
    function jump(i) {
      reset();
      if(i>0) m.hush=false;
      if(i>=5) { m.phase=1; m.song='wildsHunt2'; m.weather=1; b.hp=HP/2; }
      if(i===10) { launch(1); return; }
      if(i===11) { m.preview=true; m.cue=null; deal(b.hp); return; }
      if(i===12) { p.x=160; m.dir=b.dir=-1; lightning(); return; }
      if(i===13) { b.hp=payouts[5]; m.dir=b.dir=-1; rest(); lastStand(); return; }
      if(i===14) { b.hp=payouts[5]; m.hitsTaken=2; p.hp=60; launch(1,true); return; }
      if(i>0) { m.opening=[]; m.force=MOVES[i%5]; say(pick(lines[m.force]),95); start(); }
    }
    if(story) G.wilds.enter=reset;   // 등장 대사 전에 제자리에 세운다
    Object.assign(G.wilds,{tick,filter,update,takeHit,jump,swapHit,locked:()=>false,lockedStep(){}});
    return reset;
  }
  const api={install,MOVES,ACTS,payouts,cross};
  if(typeof module!=='undefined') module.exports=api; else root.WILDS_HUNT=api;
})(this);
