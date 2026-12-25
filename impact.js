// 접촉 연출은 물리 시간과 분리한다. 시간 단위는 밀리초.
window.createImpact = function(G, tone, img, ready, sfx) {
  'use strict';
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const dust=img('fx/wilds-ride');
  let layout, player, now=0, duckEnd=0;
  const lens={x:0,y:0,z:0};
  const velocity={x:0,y:0,z:0};
  const glint=img('fx/wilds-glint');
  let bursts=[], kick=null;
  const reduced=()=>!!motion?.matches;
  function clear() {
    duckEnd=now; bursts=[]; kick=null;
    for(const key in lens) lens[key]=velocity[key]=0;
  }
  function sync() {
    if(layout===G.layout && player===G.player && G.state==='play') return;
    layout=G.layout; player=G.player;
    clear();
  }
  function sound(e) {
    if(sfx.play(e.power>=1?'hit_heavy':'hit_light',Math.min(1.2,.7+.3*e.power))) return;
    const k=.96+.08*Math.random(), maul=e.maul||e.loot;
    const gain=Math.min(1.32,e.power);
    tone((maul?105:94)*k,.19,'sine',.095*gain,.36);
    tone((maul?282:213)*k,.093,'triangle',.051*gain,.54,.006);
    tone((maul?1640:1940)*k,.024,'triangle',.033*gain,.29);
    for(const ratio of [1,1.49,2.16])
      tone((maul?412:735)*ratio*k,maul ? .21 : .17,'sine',.023*gain/ratio,.986,.01);
  }
  // 발음은 시뮬레이션이 보낸 박자에만 시작한다. tone은 본편 음소거와 AudioContext를 공유한다.
  function huntVoice({action,move,index:i,storm,mass=1,dir=1}) {
    const ring=(hz,len=.16,vol=.042,ratio=1)=>tone(hz,len,'sine',vol,ratio);
    const cut=(hz,ratio,len=.09,vol=.044)=>tone(hz,len,'triangle',vol,ratio);
    const snap=(hz,len=.034)=>tone(hz,len,'sawtooth',.021,.32);
    const drum=(hz,len=.19)=>ring(hz,len,.113,.32);
    if(action==='land' || action==='roar') {
      const roar=action==='roar';
      if(roar || !kick || kick.at!==now)
        kick={at:now,dir,power:roar?GAME_CONFIG.roarKick:GAME_CONFIG.landKick*mass};
      if(sfx.play(roar?'phase2_awaken':'ground_slam',roar?1:Math.min(1,.6+.25*mass))) return;
      drum(roar?114:86,.32);
      if(roar) {
        cut(87,2.3,.79,.069);
        tone(131,.84,'triangle',.05,1.86,.07);
        tone(784,.73,'sine',.044,1.49,.24);
      } else snap(246,.125);
      return;
    }
    // 준비, 휘두름, 접촉은 소리 파일이 맡고 준비 박자는 갈수록 커진다.
    const entry={prepare:['windup',.6+.2*(i||0)],attack:['swing_heavy',Math.min(1.1,.7+.2*mass)],
      hit:[mass>=1?'hit_heavy':'hit_light',1],break:['groggy',1],chord:['joint_attack',1],swap:['weapon_swap',.8]}[action];
    if(entry && sfx.play(entry[0],entry[1])) return;
    if(action==='call') { cut(392,1.5,.32); ring(784,.36); return; }
    if(action==='chord') {
      drum(147,.36);
      for(const hz of [294,440,587,880]) ring(hz,.62,.038);
      cut(147,2,.27,.059);
      return;
    }
    if(action==='melody') {
      const hz=[294,370,440][i];
      cut(hz,1.01,.32,.056); ring(hz*1.5,.49,.033); return;
    }
    if(action==='spring') { drum(190,.34); cut(240,3,.22); snap(1440); return; }
    if(action==='echo') { ring(660,.55,.047,.5); cut(330,.5,.34); drum(133); return; }
    if(action==='swap') { snap(490,.075); cut(2370,.64,.051); ring(1540,.1,.022); return; }
    if(action==='storm') { ring(73,.8,.078); cut(110,1.34,.67,.042); return; }
    if(action==='offset') { cut(690,2.5,.32); cut(1725,.4,.41); drum(184); return; }
    if(action==='wound') { snap(3200,.085); cut(1340,.12); return; }
    if(action==='break') { snap(1980,.15); cut(490,.17,.29,.082); drum(121); return; }
    const prep=action==='prepare', hit=action==='hit';
    // 폭우 속에서는 쇳소리 뒤에 낮은 울림과 짧은 빙결음을 따로 붙인다.
    if(storm && (action==='attack'||hit)){
      const hz=147/mass;
      tone(hz,.28,'sine',.038*mass,.54,.026);
      tone(hz*8,.13,'triangle',.019,hit?.55:1.48,.074);
    }
    // 마지막 한 박자는 동작 계열마다 같은 음형을 공유한다.
    const field=G.wx.field;
    if(prep && i===2 && field) {
      const hz={cleave:147,skim:294,high:587,brace:440,drop:220}[field.style];
      cut(hz,field.style==='drop' ? .5:1.5,.068,.05);
      if(field.style==='brace') ring(880,.08,.035);
    }
    if(action==='attack' && field?.style==='drop') {
      drum(102,.26);
      tone(135,.16,'triangle',.045,.38,.057);
    }
    switch(move) {
      case 'greatsword':
        if(prep) { ring([392,294,196][i],.46,.051+i*.012,.89); cut(1480-i*330,.75,.21); }
        else if(hit) { drum(i?106:165,.28); snap(1320,.14); ring(433,.25,.041,.49); }
        else { cut(i?540:870,.13,i ? .27 : .14,.073); drum(i?122:215); }
        break;
      case 'dual-blades':
        if(prep) cut(490+i*210,2,.057);
        else if(hit) { snap(2620-i*380); ring(267+i*50,.069,.073,.33); }
        else { cut(2120-i*270,.22,.078); tone(740+i*160,.062,'triangle',.036,2.4,.036); }
        break;
      case 'bow':
        if(prep) ring(330+i*110,.24,.042,1.12);
        else if(hit) { snap(1040); ring(213,.12,.079,.43); }
        else { cut(i?1190:890,.42,.12); ring(i?740:554,.23,.033,.96); }
        break;
      case 'sword-shield':
        if(prep) { snap(550+140*i); ring(316+i*88,.085); }
        else if(hit) { drum(i?145:247,.1); snap(i?2540:610); }
        else if(i) cut(1540,.16,.17,.059);
        else { cut(329,.52,.048); ring(544,.074); }
        break;
      case 'horn':
        if(prep) cut(147+i*73.5,1.017,.32,.052);
        else if(hit) { drum(147); ring(441,.38,.057); }
        else { ring(i?294:196,.54,.084); ring(i?441:294,.48,.065); }
        break;
      case 'lance':
        if(prep) { snap(840+420*i); ring(196*(i+1),.15); }
        else if(hit) { drum(224,.12); ring(1830,.23,.032,.88); }
        else { cut(352,4,.095); snap(2730,.08); }
        break;
      case 'light-bowgun':
        if(prep) snap([720,1810,1360][i]);
        else if(hit) { cut(i?660:490,.23,.053,.068); snap(2440); }
        else { snap(i?3820:2880,.06); drum(i?316:253,.079); }
        break;
      case 'switch-axe':
        if(prep) { snap(1270+310*i); cut(316,1.5,.07); }
        else if(hit) { drum(i?93:186); cut(1620,.21,.17); }
        else if(i) { snap(3300,.32); ring(194,.31,.071,.31); }
        else cut(1140,.17,.22);
        break;
      case 'glaive':
        if(prep) { if(i<2) tone(211+i*74,.29,'sawtooth',.018,1.54); }
        else if(hit) { drum(154,.23); snap(892,.14); }
        else { cut(1790,.05,.19,.061); ring(612,.21,.036,.31); }
        break;
      case 'gunlance':
        if(prep) { snap(900-i*160); cut(2130,.66,.05); }
        else if(hit) { drum(i?92:198,.25); snap(i?730:2150,.11); }
        else if(i) { drum(155,.35); snap(1570,.23); }
        else cut(1340,.37,.084);
        break;
      case 'longsword':
        if(prep) { cut(733+i*289,1.23,.18,.027); snap(1970,.08); }
        else if(hit) { ring(1175,.35,.05,.96); snap(3420,.065); }
        else { cut(i?2637:1760,.27,.15); ring(i?988:659,.32,.032); }
        break;
      case 'charge-blade':
        if(prep) { ring([294,440,587][i],.29,.049,1.02); snap(813); }
        else if(hit) { drum(158+i*32); cut(2180,.11,.11); }
        else { cut([392,587,784][i],.54,.2,.063); snap(1850,.12); }
        break;
      case 'heavy-bowgun':
        if(prep) cut(98*2**i,1.55,.27,.055);
        else if(hit) { drum(84,.32); snap(1070,.2); }
        else { drum(182,.23); cut(654,.09,.14,.081); snap(2350,.12); }
        break;
      case 'hammer':
        if(prep) cut(i===2?147:314,i===2?1.04:.32,.32,.06);
        else if(hit) { drum(76,.35); cut(248,.22,.18,.083); }
        else { drum(131,.29); snap(480,.14); }
        break;
    }
  }
  function cue(e) {
    if(e.type==='huntVoice' && G.wx?.hunt) huntVoice(e);
    if(e.level && e.type==='clank') {
      const hz=[0,294,440,587][e.level];
      tone(hz,.24,'triangle',.064,1.025);
      tone(hz*1.5,.33,'sine',.043,1,.055);
    }
    if(e.type==='huntRelease') {
      const move=G.wx?.move;
      if(move==='ride') {
        for(const delay of [0,.07,.19,.25]) tone(112,.083,'triangle',.06,.48,delay);
      } else if(move==='bolt') {
        for(const delay of [0,.022,.06]) tone(2250,.057,'triangle',.051,.18,delay);
      } else if(move==='drop'||move==='chop') {
        tone(move==='drop'?78:116,.29,'sine',.12,.4,.045);
        tone(684,.21,'sine',.041,.84,.06);
      } else {
        tone(move==='lift'?280:840,.135,'triangle',.06,move==='lift'?3.2:.22);
      }
    }
    if(e.type==='huntRumble' && e.charge===0) {
      const hz=({ride:98,drop:196,chop:147,lift:247,sweep:330,bolt:494})[e.move]||165;
      tone(hz,.32,'triangle',.06,e.move==='lift'?2:.72);
      tone(hz*1.5,.22,'sine',.052,1,e.move==='ride' ? .09 : .16);
    }
  }
  function receive() {
    sync();
    if(G.state!=='play') return;
    const hits=new Map();
    let last=false;
    for(const e of G.events) {
      if(e.type==='huntKick') {
        kick={at:now,power:e.mass,dir:e.dir,vertical:e.vertical};
        continue;
      }
      cue(e);
      if(e.type==='kill' && !G.waveLeft && !G.foes.some(f=>f.hp>0)) last=true;
      if(e.type!=='contact') continue;
      const old=hits.get(e.target);
      if(!old || e.ms>=old.ms || e.finish) hits.set(e.target,{...e,ms:Math.max(e.ms,old?.ms||0)});
    }
    let peak=null;
    for(const e of hits.values()) {
      const f=e.target;
      if(!f && !e.loot) continue;
      if(G.wx?.hunt && f===player) e.response=window.WILDS_HUNT_VIEW?.response?.(G.wx.move);
      e.at=now; e.dir=Math.sign(e.dir)||1;
      e.x=e.x??f?.x??player.x; e.y=e.y??((f?.y??312)-(f?.h||40)/2);
      e.floor=G.wx?.hunt?312:(f?.y??312);
      e.maul=e.maul??(f!==player && player.maul && !e.chain);
      e.power=(e.ms===70?1.45:e.ms===50?1:.62)+Math.min(5,e.chain||0)*.15;
      if(last || e.finish || e.loot || (G.wx?.hunt && G.wx.homerAt===G.wx.t)) e.power=Math.max(1.6,e.power);
      if(G.wx?.hunt && f===player) e.power=GAME_CONFIG.motion.mass[G.wx.index]||1;
      if(!G.wx?.hunt && !e.sheetHit) bursts.push(e);
      if(!peak || peak.power<=e.power) peak=e;
    }
    G.hitstop=0;
    if(peak) {
      if(!G.wx?.hunt && !peak.sheetHit) kick=peak;
      if(G.wx?.hunt) duckEnd=now+120;
      else if(peak.power>=1) duckEnd=now+225;
      if(!G.wx?.hunt || peak.target!==player) sound(peak);
      if(G.wx?.hunt && peak.power>=1.25) {
        tone(83,.28,'sine',.074,.46,.038);
        tone(peak.maul?554:370,.29,'triangle',.027,.91,.061);
      }
    }
  }
  function advance(ms) {
    now+=ms;
    // 임계 감쇠 스프링의 해를 실제 경과 시간으로 적분한다.
    if(G.wx?.hunt && player && !reduced()) {
      const b=G.foes.find(o=>o.kind==='wilds'||o.boss);
      const m=G.wx, q=m.field;
      const wind=m.stage==='prepare'?Math.max(0,m.age/m.span):0;
      const spread=b?Math.abs(b.x-player.x):640;
      const z=b && !m.ending?Math.min(.05,GAME_CONFIG.follow)*(.55+.45*wind)*(1-spread/720):0;
      const lead=q && !m.ending && m.stage==='attack'?
        Math.min(38,(m.motion?.speed||0)*GAME_CONFIG.huntFX.lead)*(b?.dir||1):0;
      const target={
        x:z*(320-(player.x*.55+(b?.x??320)*.45+lead)),
        y:z*(180-(player.y+(b?.y??312))*.5+68),z
      };
      if(m.scene?.film) target.x=target.y=target.z=0; // 장면은 자기 카메라만 쓴다
      else if(m.scene && b) {
        target.z=.046;
        target.x=target.z*(320-b.x);
        target.y=target.z*(212-b.y);
      }
      const dt=ms*.001, w=Math.max(1,GAME_CONFIG.damping), fall=Math.exp(-w*dt);
      for(const key in lens) {
        const d=lens[key]-target[key], v=velocity[key], a=v+w*d;
        lens[key]=target[key]+(d+a*dt)*fall;
        velocity[key]=(v-w*a*dt)*fall;
      }
    }
    bursts=bursts.filter(e=>now-e.at<300);
  }
  function camera(c,w,h) {
    if(reduced()) return;
    const force=window.SHOW_SAVE?.data.opts.shake ?? 1;   // 방송 설정의 흔들림(0~1)
    const t=kick?(now-kick.at)/1000:1;
    const k=t<.48?force*GAME_CONFIG.shake*Math.min(1.7,kick.power)*Math.exp(-GAME_CONFIG.huntFX.falloff*t):0;
    const dx=Math.min(4,4*k)*Math.sin(54*t)*(kick?.dir||1);
    const dy=-Math.min(2.4,k*2.5)*Math.sin(43*t)*(kick?.vertical??1);
    const zoom=Math.max(0,lens.z)+Math.min(.022,.032*k)*(1-Math.exp(-90*t));
    if(!zoom && !k) return;
    const bound=(x,r)=>Math.max(-r,Math.min(r,x));
    c.translate(w/2+bound(lens.x+dx,w*zoom/2),h/2+bound(lens.y+dy,h*zoom/2));
    c.scale(1+zoom,1+zoom); c.translate(-w/2,-h/2);
  }
  function paint(c,hammer,maul) {
    for(const e of bursts) {
      const t=(now-e.at)*.06;
      if(e.response && !reduced() && ready(glint) && t<6) {
        const w=glint.naturalWidth/8,h=glint.naturalHeight/4;
        const i=6+Math.floor(t), s=.52+.22*e.power;
        c.save(); c.translate(e.x,e.y); c.scale(e.dir*s,s);
        c.globalCompositeOperation='screen';
        c.globalAlpha=.56*(1-t/6)**2;
        c.drawImage(glint,i%8*w,(i>>3)*h,w,h,-56,-48,w,h);
        c.restore();
      }
      if(e.response) continue;
      const size=52+38*e.power;
      c.save();
      c.globalAlpha=Math.max(0,1-t/18)*(reduced() ? .36 : .8);
      if(e.power>=1 && ready(dust) && t>=2) {
        const w=dust.naturalWidth/8,h=dust.naturalHeight/4;
        const frame=12+Math.min(3,Math.floor((t-2)/4));
        c.save(); c.translate(e.x,e.floor); c.scale(-e.dir*.43*e.power,.4);
        c.drawImage(dust,frame%8*w,Math.floor(frame/8)*h,w,h,-174,-80,w,h);
        c.restore();
      }
      if(t<15) {
        if(e.power>=1) hammer(e.x,e.floor,5,t,size,e.dir);
        if(e.loot) maul(1,t,e.x,e.y,size,size,e.dir);
      }
      c.restore();
    }
  }
  return {sync,clear,receive,advance,camera,paint,reduced,
    gain:()=>G.wx?.hunt?1-.18*Math.min(1,Math.max(0,(duckEnd-now)/120)):1-.23*Math.min(1,Math.max(0,(duckEnd-now)/165))};
};
