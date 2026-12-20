// 접촉 연출은 물리 시간과 분리한다. 시간 단위는 밀리초.
window.createImpact = function(G, tone, img, ready) {
  'use strict';
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const dust=img('fx/wilds-ride');
  let layout, player, now=0, until=0, slowEnd=0, duckEnd=0, remainder=0;
  let bursts=[], kick=null;
  const reduced=()=>!!motion?.matches;
  function sync() {
    if(layout===G.layout && player===G.player && G.state==='play') return;
    layout=G.layout; player=G.player;
    until=slowEnd=duckEnd=now; remainder=0; bursts=[]; kick=null;
  }
  function sound(e) {
    const k=.96+.08*Math.random(), steel=e.steel||e.loot;
    const gain=Math.min(1.32,e.power);
    tone((steel?134:94)*k,.19,'sine',.095*gain,.36);
    tone((steel?470:213)*k,.093,'triangle',.051*gain,.54,.006);
    tone((steel?3240:1940)*k,.024,'triangle',.033*gain,.29);
    for(const ratio of [1,1.49,2.16])
      tone((steel?1210:735)*ratio*k,steel ? .36 : .17,'sine',.023*gain/ratio,.986,.01);
  }
  function cue(e) {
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
      cue(e);
      if(e.type==='kill' && !G.waveLeft && !G.foes.some(f=>f.hp>0)) last=true;
      if(e.type!=='contact') continue;
      const old=hits.get(e.target);
      if(!old || e.ms>=old.ms || e.finish) hits.set(e.target,{...e,ms:Math.max(e.ms,old?.ms||0)});
    }
    if(last) slowEnd=now+240;
    let peak=null;
    for(const e of hits.values()) {
      const f=e.target;
      e.at=now; e.dir=Math.sign(e.dir)||1;
      e.x=e.x??f.x; e.y=e.y??(f.y-(f.h||40)/2);
      e.floor=G.wx?.hunt?312:(f?.y??312);
      e.steel=e.steel??(f!==player && player.steel && !e.chain);
      e.power=(e.ms===70?1.45:e.ms===50?1:.62)+Math.min(5,e.chain||0)*.15;
      if(last||e.finish||e.loot) e.power=Math.max(1.6,e.power);
      if(e.loot||e.finish) slowEnd=now+(e.loot?280:320);
      until=Math.max(until,now+e.ms);
      bursts.push(e);
      if(!peak || peak.power<=e.power) peak=e;
    }
    // 이전 틱 단위 정지는 여기서 한 번만 소비한다.
    if(G.hitstop>0 && (!G.isBossRoom()||G.wx?.hunt)) {
      if(!peak) until=now+(G.hitstop>=8?70:G.hitstop>=5?50:40);
      G.hitstop=0;
    }
    if(peak) {
      kick=peak;
      if(peak.power>=1) duckEnd=now+225;
      sound(peak);
    }
  }
  function advance(ms,held) {
    now+=ms;
    bursts=bursts.filter(e=>now-e.at<300);
    if(held) {
      remainder+=ms;
      while(remainder>=1000/60) {
        remainder-=1000/60;
        G.fx=G.fx.filter(e=>--e.t>0);
        for(const q of G.wx?.impacts||[]) q.t--;
      }
    }
  }
  function camera(c,w,h) {
    if(!kick || reduced()) return;
    const t=(now-kick.at)/1000;
    if(t>.48) return;
    const k=Math.min(1.7,kick.power)*Math.exp(-12*t);
    const dx=Math.min(4,4*k)*Math.sin(54*t)*kick.dir;
    const z=1+Math.min(.025,.032*k)*(1-Math.exp(-90*t));
    c.translate(w/2+dx,h/2); c.scale(z,z); c.translate(-w/2,-h/2);
  }
  function recoil(f) {
    if(reduced()) return 0;
    for(let i=bursts.length-1;i>=0;i--) {
      const e=bursts[i];
      if(e.target!==f) continue;
      const u=(now-e.at)/e.ms;
      return u>=1?0:e.dir*Math.min(4,3*e.power)*Math.sin(u*Math.PI*3)*(1-u);
    }
    return 0;
  }
  function paint(c,hammer,steel) {
    for(const e of bursts) {
      const t=(now-e.at)*.06;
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
        if(t>=2 && t<5 && e.power>=1 && !reduced()) c.globalCompositeOperation='lighter';
        if(e.loot) steel(4,t,e.x,e.floor,size,size*1.4,e.dir);
        else if(e.finish) steel(5,t,e.x,e.floor,size*1.3,size*1.3,e.dir);
        else if(e.steel) steel(1,t,e.x,e.y,size,size,e.dir);
        else hammer(e.x,e.y,0,t,size,e.dir);
      }
      c.restore();
    }
  }
  return {sync,receive,advance,camera,recoil,paint,reduced,
    hold:()=>Math.max(0,until-now), slow:()=>Math.max(0,slowEnd-now),
    gain:()=>1-.23*Math.min(1,Math.max(0,(duckEnd-now)/165))};
};
