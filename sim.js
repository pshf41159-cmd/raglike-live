// 게임 규칙. 화면·소리·입력 장치를 모르기 때문에 Node에서도 그대로 돌아갑니다.
(function (root) {
'use strict';
const D = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
const GAMBLER = typeof module !== 'undefined' ? require('./gambler.js') : root.GAMBLER;
const GAMER = typeof module !== 'undefined' ? require('./gamer.js') : root.GAMER;
const CIRCUS = typeof module !== 'undefined' ? require('./circus.js') : root.CIRCUS;
const SPONSOR_BOSS = typeof module !== 'undefined' ? require('./sponsor.js') : root.SPONSOR_BOSS;
const SKILLS = typeof module !== 'undefined' ? require('./skills.js') : root.SKILLS;
// 막이 있는 보스: 2페이즈 전환을 자기 규칙 안에서 처리합니다.
const MAGICIAN = typeof module !== 'undefined' ? require('./magician.js') : root.MAGICIAN;
const SNS = typeof module !== 'undefined' ? require('./sns.js') : root.SNS;
const WILDS = typeof module !== 'undefined' ? require('./wilds.js') : root.WILDS;
const BARD = typeof module !== 'undefined' ? require('./bard.js') : root.BARD;
  const OWN_PHASES = ['gambler', 'gamer', 'circus', 'magician', 'sns', 'wilds', 'bard'];
const { HAMMERS, RELICS, FOES, BOSSES, CHAPTERS, ROOMS_PER_CHAPTER, GROUND, LAYOUTS, BOSS_LAYOUT, MESSAGES, TALK, TENSION, FAN, MASTERY, HAMMER_QUOTE, CHAT, TAUNT, HITS, PAD, ELITE, BOSS_RAGE, SUPER, HARD, JUST, MISSIONS, CONCEPTS, foeTierRange, DONOR, SPONSOR, HEIRS } = D;

// 2~6장의 보스도 와일즈와 같은 자리에서 돈다. 규칙은 chapters/ 폴더에 있다.
const star=kind=>kind==='wilds'||!!BOSSES[kind]?.duel;
const {GAME_CONFIG:C,PLAYER_SIZE,combatSize,tellTicks,groundStride,weaponMotion}=typeof module!=='undefined'?require('./game-config.js'):root;
const BUFFER=Math.max(1,Math.round(C.inputMs*.06));
const GRAVITY = 0.36, MAX_FALL = 8, JUMP_V = 9.4;
const ENGINE = typeof module !== 'undefined' ? require('./engine.js') : root.ENGINE;
const DASH_TIME = C.dodge.frames, DASH_SPEED = C.dashSpeed, DASH_CD = C.footwork.dashCd;
const SWAP_CD = 240;
const MISSION_CHANCE = 0.5;
const EVENT_CHANCE = 0.22, RISKY_COST = 25;
// 방송 사고: 일반 방에 가끔 붙는 방 전체 규칙. 위험한 만큼 보상이 있습니다.
const ROOM_MOD_CHANCE = 0.3;
const ROOM_MODS = [
  { id: 'blackout', name: '정전', desc: '클리어 시청자 +80', color: '#9fb4ff' },
  { id: 'donor', name: '도네 소나기', desc: '후원이 쏟아진다', color: '#ffd36b' },
  { id: 'goldrush', name: '황금 소동', desc: '황금 추랑이 난입', color: '#ffe45c' },
  { id: 'lag', name: '렉 걸림', desc: '추랑이들이 가끔 굳는다', color: '#b8f0ff' },
  { id: 'cheer', name: '응원 폭주', desc: '생명 +20, 시청자 +60', color: '#8be8a8' },
  { id: 'trolls', name: '악플 소나기', desc: '클리어 시청자 +40', color: '#ff8b9f' },
];
const NO_INPUT = { left: false, right: false, down: false, jump: false, attack: false, skill: false, skill2: false, swap: false, mainSlot:false, maulSlot:false, dash: false, keyf: false };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const body = (e) => ({ x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h });
const circleHits = (cx, cy, r, b) => {
  const dx = cx - clamp(cx, b.x, b.x + b.w), dy = cy - clamp(cy, b.y, b.y + b.h);
  return dx * dx + dy * dy <= r * r;
};

function createGame(rng = Math.random) {
  const G = {
    state: 'title', frame: 0, events: [], hitSerial: 0,
    chapter: 0, room: 0, layout: BOSS_LAYOUT, player: null,
    foes: [], shots: [], waves: [], zones: [], fx: [],
    waveLeft: 0, clearTimer: 0, rewards: [], talk: null, offer: [], hitstop: 0,
    viewers: 1, peakViewers: 1, time: 0, kills: 0, reflects: 0,
    tension: 0, hype: 0, chain: 0, quake: 0, hits: 0, hitT: 0, bestHits: 0,
  };
  const emit = (type, extra) => G.events.push(Object.assign({ type }, extra));
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const has = (id) => G.player.relics.includes(id);
  const hammer = () => HAMMERS[G.player.hammers[G.player.active]];

  function newPlayer(first) {
    return {
      x: 60, y: GROUND, w: 18, h: PLAYER_SIZE, vx: 0, vy: 0, facing: 1, onGround: true,
      hp: 100, max: 100, invuln: 0, coyote: 0, jumpBuf: 0, jumps: 0, drop: 0,
      dash: 0, dashCd: 0, attack: null, attackBuf: 0, combo: 0, comboWindow: 0,
      encore:-1, ownsMaul:false, maul:false, maulBase:0, curse:-1, hammers: [first], active: 0, skillCd: {}, swapCd: 0, cast: null, guardAura: 0, plunge: false,
      relics: [], shieldUp: false, hurtPose: 0, prev: Object.assign({}, NO_INPUT),
      mastery: {}, evolutions: [],
    };
  }

  // ---------- 진행 ----------
  function openPick() {
    G.offer = shuffle(Object.keys(HAMMERS)).slice(0, G.show?.wide?.() ? 8 : 3);
    G.state = 'pick';
  }
  // 재시작의 모든 초기화는 여기 한 곳에서 한다.
  // first가 있으면 새 방송, 없으면 지금 든 망치와 강화만 남기고 같은 싸움을 처음으로 돌린다.
  function resetGame(first) {
    const kept = first === undefined ? G.player : null;
    const fresh = newPlayer(first === undefined ? kept.hammers[0] : first);
    if (kept) {
      // 규칙과 화면이 같은 객체를 보고 있으므로 새로 만들지 않고 속만 비운다.
      const { hammers, relics, mastery, evolutions } = kept;
      for (const key in kept) if (!(key in fresh)) delete kept[key];
      Object.assign(kept, fresh, { hammers, relics, mastery, evolutions });
    } else {
      G.player = fresh;
      // 적, 페이즈, 빈틈, 보스 기믹
      Object.assign(G, { foes: [], layout: BOSS_LAYOUT, waveLeft: 0, chapter: 0, room: 0, bossAt: 0, bossQueue: [], loop: 0, heirSeen: {},
        gm: null, gx: null, cx: null, sp: null, mg: null, sx: null, wx: null, bd: null, mail: null, heat: 1 });
    }
    Object.assign(G, {
      // 투사체, 충격파, 활성 이펙트
      shots: [], waves: [], zones: [], fx: [], fields: [], events: [], delayed: [], circuit: [], pulses: [], linked: null, relay: {},
      // 히트스톱, 화면 흔들림
      hitstop: 0, quake: 0, hitSrc: null,
      // 저주 계약과 앙코르
      encoreOffer: false, practiceContract: false,
      // 방송 기록과 이번 판의 진행
      frame: 0, time: 0, viewers: 1, peakViewers: 1, kills: 0, reflects: 0, tension: 0, hype: 0, chain: 0,
      hits: 0, hitT: 0, bestHits: 0, supers: 0, justs: 0, clips: [], beaten: [], rewards: [], talk: null,
      donateT: 1500, clearTimer: 0, roomHurt: false, roomMod: null, mission: null, wet: 0, hitSerial: 0, firstBlowUsed: false,
    });
    skills.clear();
    G.show?.clear();
    G.onReset?.();
  }
  function start(first) {
    resetGame(first);
    G.chapter=G.show?.startAt||0;   // 가 본 장에서 시작할 수 있다
    G.mail=newMail();
    G.concept = pick(CONCEPTS);
    if (G.concept.id === 'tank') { G.player.max += 25; G.player.hp = G.player.max; }
    G.show?.begin();
    enterRoom();
    saveChapter();
    G.chapterCard=(G.chapterCard||0)+1;
    openTale(G.chapter && CHAPTERS[G.chapter].talk || TALK.start);
  }
  // 장이 열릴 때. 이야기 장면이 먼저, 그다음 대사, 그다음 알림함
  function openTale(lines) {
    if(CHAPTERS[G.chapter].hidden) { nextMail(); return; }      // 숨은 장의 장면은 막이 오르기 직전에 나온다
    if(G.tale?.open(nextMail)) return;
    if(lines) say(lines,nextMail); else nextMail();
  }
  // 방송실에서 미니게임 하나만 다시 할 때. 하던 방송의 저장(checkpoint)은 건드리지 않는다.
  function solo(chapter,card) {
    resetGame('blade');
    G.chapter=chapter; G.mail=newMail(); G.concept=null;
    G.show.begin(); G.run.solo=true;
    G.mail.card=card; G.room=card.room;
    enterRoom();
  }
  // 골라야 할 코너가 남았으면 그것부터, 아니면 알림함을 연다.
  const nextMail=()=>{ if(!G.next?.extra() && !G.show?.draft()) openInbox(); };      // 옆집 소파에서 하나 더 꺼냈으면 그것부터
  // ---------- 부재중 알림함 ----------
  // 장마다 자기 알림함을 연다. 장에 적힌 값이 공통 값을 덮는다.
  let T=D.MAIL;
  const newMail=()=>{
    T={...D.MAIL,...CHAPTERS[G.chapter].mail};
    return {left:T.total,total:T.total,opened:0,rests:0,used:[],offer:[],card:null,cleared:0};
  };
  const between=([a,b])=>a+Math.floor(rng()*(b-a+1));
  function dealMail() {
    if(G.show) return G.show.deal(T);
    const m=G.mail,p=G.player,[lo,hi]=T.tiers[Math.min(m.opened,T.tiers.length-1)];
    const fresh=T.fights.filter(f=>f.tier>=lo && f.tier<=hi && !m.used.includes(f.line));
    const pool=shuffle(fresh.length>=3?fresh:T.fights.filter(f=>f.tier>=lo-1 && f.tier<=hi));
    // 보상 종류는 셋이 겹치지 않는다. 진화는 늘 하나 끼어 있다.
    const gifts=['evolution',...shuffle(['relic','hammer','maxhp',...(m.opened?['evolution']:[])])].slice(0,3);
    const cards=pool.slice(0,3).map((f,i)=>{
      const mod=f.tier>1 && rng()<.4?pick(ROOM_MODS):null;
      return {...f,mod,gift:gifts[i],count:between(T.count[f.tier])+(mod?T.twist:0)};
    });
    if(p.hp<p.max*T.restAt && m.rests<T.restMax) {
      const [from,line]=T.rests[(m.opened+m.rests)%T.rests.length];
      cards[2]={from,line,rest:true,gift:'heal',count:T.rest};
    }
    return shuffle(cards);
  }
  function openInbox() {
    const m=G.mail;
    Object.assign(G,{foes:[],shots:[],waves:[],zones:[],fields:[],roomMod:null,mission:null,job:null,shop:null});
    G.player.hidden=false;
    if(m.left<=1) {
      // 남은 하나는 그 장의 보스. 다음 장 조건이 모자라면 문 앞에 마지막 방이 하나 더 있다.
      m.left=1; m.card=null;
      if(CHAPTERS[G.chapter].hidden && G.tale?.open(openInbox)) return;
      if(G.tale?.hold(m)) { saveChapter(); G.room=0; enterRoom(); return; }
      G.room=ROOMS_PER_CHAPTER-1;
      saveChapter(true);
      if([].concat(bossRooms()[0])[0]==='wilds') G.offerContract(false);
      else { G.room=ROOMS_PER_CHAPTER; enterRoom(); }
      return;
    }
    m.offer=dealMail(); m.card=null;
    if(G.show) saveChapter();
    G.state='inbox';
    emit('clash',{sfx:'notify'});
  }
  function openMail(i) {
    const m=G.mail,c=m?.offer[i],p=G.player;
    if(G.state!=='inbox' || !c) return;
    emit('select');
    m.opened++;
    if(c.kind==='ad') { G.show.openShop(c); return; }
    if(c.rest) {
      m.rests++; if(G.run) G.run.stats.mails+=c.count;
      m.left=Math.max(1,m.left-c.count);
      p.hp=Math.min(p.max,p.hp+T.restHeal);
      openInbox();
      return;
    }
    m.used.push(c.line); m.card=c; G.room=c.room;
    enterRoom();
  }
  // 다음 장. 들고 있는 것은 그대로, 알림함만 새로 연다. 쓰러지면 여기서 다시 시작한다.
  const KEEP=['hammers','active','relics','evolutions','max','mastery','ownsMaul','maulBase','encore'];
  function saveChapter(boss=false) {
    const p=G.player,kept={};
    for(const key of KEEP) kept[key]=p[key];
    G.checkpoint=JSON.parse(JSON.stringify({boss,chapter:G.chapter,concept:G.concept?.id,viewers:G.viewers,loop:G.loop||0,kept,...G.show?.keep(boss)}));
    emit('checkpoint');
  }
  function openChapter(boss=false,mail=null) {
    G.room=0; G.bossAt=0; G.mail=newMail();
    if(boss) G.mail.left=1;
    if(mail) Object.assign(G.mail,mail);   // 쓰러진 자리의 알림함부터
    enterRoom();
    if(boss) { openInbox(); return; }
    if(mail) { nextMail(); return; }
    saveChapter();
    G.chapterCard=(G.chapterCard||0)+1;
    openTale(CHAPTERS[G.chapter].talk);
  }
  function retryChapter(from=G.checkpoint) {
    if(!from || !CHAPTERS[from.chapter]) return false;
    resetGame(from.kept.hammers[0]);
    const kept=JSON.parse(JSON.stringify(from.kept));
    Object.assign(G.player,kept,{hp:kept.max});
    G.concept=CONCEPTS.find(c=>c.id===from.concept)||pick(CONCEPTS);
    G.viewers=G.peakViewers=from.viewers||1;
    G.loop=from.loop||0;
    G.chapter=from.chapter;
    G.show?.restore(from);
    G.duelJump=from.boss?1:0;   // 다시 싸울 때는 등장 장면을 건너뛴다
    openChapter(!!from.boss,from.mail);
    return true;
  }
  // 알림 하나를 다 지웠다. 건수를 빼고 약속한 보상을 고르게 한다.
  function settleMail() {
    const m=G.mail,c=m.card,p=G.player,clean=!G.roomHurt;
    if(c.kind==='gate') { openInbox(); return; }
    const n=G.show?.tally(c,clean,T.noHit) ?? c.count+(clean?T.noHit:0);
    m.left=Math.max(1,m.left-n); m.cleared=n;
    p.hp=Math.min(p.max,p.hp+T.heal);
    G.next?.settle(c);
    G.rewards=G.show?.gifts(c) || giftsOf(c.gift);
    if(!G.rewards.length) { nextMail(); return; }
    G.state='reward';
    emit('clear');
  }
  function giftsOf(kind) {
    const p=G.player,relics=shuffle(Object.keys(RELICS).filter(id=>!p.relics.includes(id)));
    const evos=shuffle(D.EVOLUTIONS.map((_,i)=>i).filter(i=>!evolved(i))).map(id=>({type:'evolution',id}));
    const hammers=shuffle(Object.keys(HAMMERS).filter(id=>!p.hammers.includes(id))).map(id=>({type:'hammer',id}));
    if(kind==='evolution' && evos.length) return evos.slice(0,3);
    if(kind==='hammer' && hammers.length) return hammers.slice(0,3);
    const out=relics.slice(0,kind==='maxhp'?1:3).map(id=>({type:'relic',id}));
    if(kind==='maxhp') { out.push({type:'maxhp'}); if(relics[1]) out.push({type:'risky',id:relics[1]}); }
    return out;
  }
  // 고른 알림의 무리를 세운다. 두 번째 무리부터는 라그의 반대편에서 온다.
  function mailWave(card) {
    const list=card.waves[G.formation++],W=G.layout.width,flip=G.formation>1 && G.player.x>W/2;
    let last=null;
    for(const [kind,x,wait,y=GROUND] of list) {
      const f=last=spawnFoe(kind,flip?W-x:x,y);
      Object.assign(f,{t:wait,dir:flip?1:-1});
    }
    if(G.formation===card.waves.length) {
      if(card.elite) makeElite(last);
      if(G.hard) spawnFoe('bow',flip?45:635,GROUND).t=110;
      if(rng()<(has('goldbell')?.35:.12)) spawnFoe('gold',flip?60:620,GROUND).life=480;
    }
  }
  function say(lines, after) {
    G.talk = { lines, at: 0, after };
    G.state = 'talk';
  }
  function advanceTalk(skipAll) {
    if (G.state !== 'talk') return;
    if (!skipAll && G.talk.at + 1 < G.talk.lines.length) { G.talk.at++; return; }
    const after = G.talk.after;
    G.talk = null;
    G.state = 'play';
    if (after) after();
  }

  const isBossRoom = () => G.room === ROOMS_PER_CHAPTER;
  // 장의 boss는 차례대로 나오는 보스 방 목록입니다. 안쪽 배열은 한 방에서 이어 싸우는 조(앞이 쓰러지면 다음이 등장).
  const bossRooms = () => [].concat(CHAPTERS[G.chapter].boss);
  const lastBossRoom = () => (G.bossAt || 0) >= bossRooms().length - 1;
  const LAST_CHAPTER = () => D.LAST_CHAPTER ?? CHAPTERS.length - 1;   // 이야기가 끝나는 장. 뒤에 숨은 장이 붙어도 그대로다

  // ---------- 하이라이트 클립(끝 화면에 보여 줄 방송 명장면) ----------
  function clip(kind, text) {
    if (!G.clips) G.clips = [];
    if (G.clips.some((c) => c.kind === kind)) return;   // 종류마다 첫 장면만 남김
    if (G.clips.length >= 6) return;
    G.clips.push({ kind, text, at: G.time });
  }
  // ---------- 후원 ----------
  const DONATIONS = [
    { name: '간식 후원', text: '응원 후원! 생명 +12', apply: () => { G.player.hp = Math.min(G.player.max, G.player.hp + (has('magnet') ? 22 : 12)); } },
    { name: '텐션 후원', text: '텐션 후원! 하이라이트 게이지 +30', apply: () => addTension(30) },
    { name: '큰손 후원', text: '큰손 후원!! 시청자 +80', apply: () => addViewers(80) },
    { name: '방패 후원', text: '방패 후원! 잠시 무적', apply: () => { G.player.invuln = Math.max(G.player.invuln, 180); } },
    { name: '쿨타임 후원', text: '쿨타임 후원! 스킬이 다시 준비됐다', apply: () => { G.player.skillCd = {}; } },
    { name: '폭죽 후원', text: '폭죽 후원! 추랑이들이 움찔한다', apply: () => { for (const f of G.foes) if (f.hp > 0 && !f.boss) damageFoe(f, 14, 0, 0); } },
    { name: '운동화 후원', text: '운동화 후원! 잠시 대시가 바로 준비된다', apply: () => { G.player.sneakerT = 600; } },
    { name: '구독 폭탄', text: '구독 폭탄!! 시청자 +40, 텐션 +15', apply: () => { addViewers(40); addTension(15); } },
  ];
  G.donations = DONATIONS;
  G.roomMods = ROOM_MODS;
  function donate() {
    const d = pick(DONATIONS);
    d.apply();
    G.fx.push({ type: 'banner', text: d.text, t: 80, life: 80, color: '#ffd36b' });
    emit('donate', { name: d.name });
  }
  // ---------- 관객 투표(보스 체력 절반) ----------
  const VOTES = [
    { id: 'cheer', name: '응원 합창', desc: '생명 25 회복', color: '#8be8a8' },
    { id: 'weak', name: '약점 공개', desc: '보스가 잠시 굳음', color: '#9ff3ff' },
    { id: 'frenzy', name: '시청자 폭주', desc: '하이라이트 즉시 발동', color: '#ffe45c' },
    { id: 'shield', name: '방패 이모티콘', desc: '잠시 무적', color: '#ffb3d9' },
  ];
  function startVote() {
    G.voteOpts = shuffle(VOTES.slice()).slice(0, 2).map((v) => Object.assign({ pct: 35 + Math.floor(rng() * 30) }, v));
    G.state = 'vote';
    emit('vote');
  }
  function chooseVote(i) {
    if (G.state !== 'vote' || !G.voteOpts[i]) return;
    const v = G.voteOpts[i], p = G.player;
    if (v.id === 'cheer') p.hp = Math.min(p.max, p.hp + 25);
    if (v.id === 'weak') for (const f of G.foes) if (f.boss && f.hp > 0) { f.stun = 180; f.state = 'rest'; f.t = 180; }
    if (v.id === 'shield') p.invuln = Math.max(p.invuln, 240);
    if (v.id === 'frenzy') { G.hype = TENSION.hypeFrames; G.tension = 0; emit('hype'); }
    G.fx.push({ type: 'banner', text: '관객 선택: ' + v.name, t: 80, life: 80, color: v.color });
    G.state = 'play';
    emit('select');
  }
  // ---------- 시청자 요청(방마다 가끔 나오는 작은 미션) ----------
  function startMission() {
    G.mission = null; G.voted = false;
    if (isBossRoom() || (G.chapter === 0 && G.room === 0) || G.mail?.card?.job || rng() > MISSION_CHANCE) return;
    const def = pick(MISSIONS);
    G.mission = { id: def.id, text: def.text, state: 'on', t: 0, n: 0 };
  }
  function missionDone() {
    const m = G.mission;
    if (!m || m.state !== 'on') return;
    m.state = 'done';
    const k = has('clipper') ? 2 : 1;
    addViewers(40 * k);
    G.player.hp = Math.min(G.player.max, G.player.hp + 12 * k);
    G.fx.push({ type: 'banner', text: '시청자 요청 달성!', t: 70, life: 70, color: '#9ff3ff' });
    emit('mission');
  }
  function missionFail() {
    const m = G.mission;
    if (!m || m.state !== 'on') return;
    m.state = 'fail';
  }

  function enterRoom() {
    const p = G.player;
    const own=!isBossRoom() && CHAPTERS[G.chapter].rooms?.[G.room];
    G.layout = isBossRoom() ? BOSS_LAYOUT : own ? {width:680,plats:own.plats,pads:[]} : {
      width: 680, plats: [
        [[100,216,120],[430,216,140]],
        [[230,276,240],[50,196,110],[510,196,110]],
        [[70,220,110],[485,220,110],[280,146,120]]
      ][G.room]
    };
    if(!isBossRoom() && !own) G.layout.pads=[[104,544],[105,565],[78,588]][G.room];
    if(!isBossRoom() && !own && G.mail?.card?.next) G.layout.width=640;      // 옆방이 붙은 방은 양쪽 벽이 한 화면에 보인다
    Object.assign(G,{circuit:[], pulses:[], formation:0, delayed:[], linked:null, relay:{}, roomTitle:G.mail?.card?G.mail.card.from:D.WALL_ROOMS[G.room]});
    G.heat=(CHAPTERS[G.chapter].heat||1)+(G.mail?T.heat*(1-G.mail.left/T.total):0);
    Object.assign(p,{motion:null,loading:null,diveMotion:null,brake:0,stride:0,walking:false,pending:{},jumpBuf:0,swapAt:-100,swapCd:0,shieldSwapUntil:0,sliding:0,boostUntil:0,charge:0,charged:0,attackBuf:0,coast:0,blinkTicks:0,stored:null,afterSpot:null,lastSwing:null});
    Object.assign(G, { foes: [], shots: [], waves: [], zones: [], fx: [], fields: [], clearTimer: 0, hitstop: 0, roomHurt: false, gm: null, gx: null, cx: null, sp: null, mg: null, sx: null, wx: null, bd: null });
    G.show?.clear();
    Object.assign(p, { x: 60, y: GROUND, vx: 0, vy: 0, facing: 1, onGround: true, attack: null, cast: null, dash: 0, plunge: false, guardAura: 0, invuln: 40, combo: 0, hidden: false });      // 미니게임의 마무리 자세나 장면이 숨긴 몸을 새 맵에서는 반드시 되돌린다
    if (G.room === 2 && !own) p.x = 274;
    G.gadgets=[]; G.openRoom?.(own);
    p.shieldUp = has('shield');
    if(has('thick')) p.hoodReady=true;
    G.state = 'play';
    startMission();
    if (has('mic')) { addTension(18); p.micReady=true; }
    if (has('thermos')) { p.hp=Math.min(p.max,p.hp+6); p.warm=true; }
    if (has('finale') && isBossRoom()) addTension(60);
    if (has('kettle') && isBossRoom()) addTension(40);
    if (has('cheerbox')) { addViewers(12); p.cheerReady=true; }
    G.firstBlowUsed = false;
    G.roomMod = null; G.modT = 0; G.wet = 0; G.scene = null; G.povTalk = false;
    if (has('bell') && isBossRoom()) G.player.hp = Math.min(G.player.max, G.player.hp + 15);
    if (isBossRoom()) {
      G.waveLeft = 0;
      const team = [].concat(bossRooms()[G.bossAt || 0]);
      G.bossQueue = team.slice(1);
      summonBoss(team[0]);
    } else if (G.mail) {
      // 알림을 고르기 전에는 빈 방만 보인다.
      const card=G.mail.card;
      G.bossQueue=[]; G.waveLeft=card?card.waves.length:0;
      if(card && !G.show?.enter(card)) {
        spawnWave();
        if(card.mod) applyRoomMod(card.mod);
      }
    } else {
      G.bossQueue = [];
      G.waveLeft = conceptIs('horde') ? 3 : 2;
      spawnWave();
      if (!(G.chapter === 0 && G.room === 0) && rng() < ROOM_MOD_CHANCE) applyRoomMod(pick(ROOM_MODS));
    }
    G.show?.arrive();
    G.party?.room();
    emit('room');
  }

  // 큰손 후원 추랑이 등장 장면. 대사는 키를 눌러야 넘어갑니다.
  //  look: 텅 빈 방 → fly: 후원 알림이 날아와 화면에 콱 박힘(그 그림이 큰손) → burst: 그림에서 튀어나옴
  //  → climb: 웃으며 발판을 밟고 꼭대기로 → povLow/povHigh: 올려다보기·내려다보기 → 대사(말하는 쪽의 상대 시점)
  const HOP = 46, HOP_WAIT = 22;
  function startSponsorScene() {
    const p = G.player;
    G.scene = { id: 'sponsor', step: 'look', t: 0 };
    G.povTalk = false;
    G.state = 'scene';
    p.x = Math.round(G.layout.width * 0.5); p.facing = 1; p.vx = 0; p.invuln = 99999;
  }
  function sceneStep(step) { G.scene.step = step; G.scene.t = 0; }
  function sceneSay(lines, next) { say(lines, () => { G.state = 'scene'; sceneStep(next); }); }
  function updateScene() {
    const sc = G.scene, p = G.player, t = ++sc.t;
    G.frame++;
    if (G.quake > 0) G.quake--;
    for (const e of G.fx) e.t--;
    G.fx = G.fx.filter((e) => e.t > 0);
    if (p.hurtPose > 0) p.hurtPose--;
    const boss = G.foes.find((f) => f.boss);
    if (sc.step === 'look') {
      // 두리번두리번: 55프레임마다 고개를 돌리며 조금씩 걷습니다.
      p.facing = Math.floor(t / 55) % 2 === 0 ? 1 : -1;
      if (t % 55 > 12 && t % 55 < 42) p.x = clamp(p.x + p.facing * 0.5, 60, G.layout.width - 60);
      if (t >= 170) { p.facing = 1; sceneSay([['라그', '…아무도 없네?'], ['라그', '분명 여기가 맞는데… 다들 어디 갔지?']], 'fly'); }
    } else if (sc.step === 'fly') {
      if (t === 12) { emit('donate', { name: '후원' }); G.fx.push({ type: 'num', x: p.x, y: p.y - 70, text: '띠링~ ♪', t: 60, color: '#ffe45c' }); }
      if (t === 66) { emit('boom'); G.quake = 18; }
      if (t === 74) { p.hurtPose = 24; G.fx.push({ type: 'num', x: p.x, y: p.y - 70, text: '!?', t: 70, color: '#ff9db5' }); }
      if (t >= 160) sceneSay([['라그', '어… 뭐지?'], ['라그', '내가 아는 후원 이미지랑… 많이 다른데?']], 'burst');
    } else if (sc.step === 'burst') {
      if (t === 6 || t === 34) G.fx.push({ type: 'num', x: p.x + 40, y: p.y - 120, text: t === 6 ? '후후…' : '후후후후!', t: 40, color: '#ffe45c' });
      if (t === 70) {
        const b = spawnBoss('sponsor', clamp(p.x + 150, 110, G.layout.width - 110));
        b.y = GROUND - 110; b.onGround = false; b.dir = -1; b.state = 'rest'; b.t = 90;
        sc.from = { x: b.x, y: b.y };
        G.fx.push({ type: 'ring', x: b.x, y: b.y - 30, r: 110, t: 24, color: '#ffe45c' });
        emit('boom'); G.quake = 14;
      }
      if (t >= 110) {
        sceneStep('climb');
        // 맨 아래 발판부터 가장 높은 발판까지 차례로.
        sc.path = G.layout.plats.slice().sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([x, y, w]) => ({ x: x + w / 2, y }));
        sc.path = [{ x: sc.from.x, y: GROUND }].concat(sc.path);
        sc.hop = 0;
      }
    } else if (sc.step === 'climb') {
      // 폴짝폴짝: 한 칸 뛰고 잠깐 웃고 다음 칸.
      const i = sc.hop, last = sc.path.length - 1;
      const from = i === 0 ? sc.from : sc.path[i - 1], to = sc.path[i];
      const k = Math.min(1, t / HOP), arc = i === 0 ? 20 : 70;
      boss.x = from.x + (to.x - from.x) * k;
      boss.y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * arc;
      boss.dir = to.x >= from.x ? 1 : -1;
      boss.state = k < 1 ? 'tell' : 'rest';
      p.facing = boss.x >= p.x ? 1 : -1;
      if (t === HOP) {
        G.fx.push({ type: 'dust', x: boss.x, y: boss.y, t: 18, life: 18, big: true });
        G.fx.push({ type: 'num', x: boss.x, y: boss.y - 78, text: ['호호!', '후후후~', '호호호홋!', '아하하하!'][i % 4], t: 44, color: '#ffe45c' });
        G.quake = 4; emit('bounce');
      }
      if (t >= HOP + HOP_WAIT) {
        if (i < last) { sc.hop++; sc.t = 0; }
        else {
          boss.state = 'rest'; boss.t = 90; boss.onGround = true; boss.dir = p.x >= boss.x ? 1 : -1;
          // 꼭대기에 서자 추랑이들이 우르르 나타납니다.
          for (let n = 0; n < 6; n++) spawnFoe(['guard', 'runner', 'bow'][n % 3], clamp(boss.x - 330 + n * 62, 40, G.layout.width - 40), GROUND);
          sceneStep('povLow');
        }
      }
    } else if (sc.step === 'povLow') {
      if (t >= 170) sceneStep('povHigh');
    } else if (sc.step === 'povHigh') {
      if (t >= 170) {
        G.scene = null; p.invuln = 90; p.facing = boss.x >= p.x ? 1 : -1;
        G.povTalk = true;
        say(TALK.sponsor, () => { G.povTalk = false; });
      }
    }
  }
  function skipScene() {
    while (G.scene && (G.state === 'scene' || G.state === 'talk')) {
      if (G.state === 'talk') advanceTalk(true); else updateScene();
    }
  }

  function applyRoomMod(m) {
    G.roomMod = m; G.modT = 0;
    if (m.id === 'donor') G.donateT = 90;
    if (m.id === 'cheer') { G.player.hp = Math.min(G.player.max, G.player.hp + 20); addViewers(60); }
    if (m.id === 'goldrush') for (let i = 0; i < 2; i++) { const g = spawnFoe('gold', clamp(G.layout.width - 80 - i * 120, 60, G.layout.width - 30), GROUND); g.life = 480; }
    G.fx.push({ type: 'banner', text: '방송 사고: ' + m.name + '! ' + m.desc, t: 120, life: 120, color: m.color });
  }

  // BOSSES.sponsor.show: 방송 화면 조작형 새 후원 보스. 끄면 예전 규칙(시험에서 사용).
  const showKind = (kind) => kind === 'sponsor' && !!BOSSES.sponsor.show;
  function summonBoss(key) {
    if (showKind(key)) spawnBoss(key, G.layout.width - 150);   // 새 후원 보스는 개막 장면에서 대사를 합니다
    else if (key === 'sponsor') startSponsorScene();
    else { spawnBoss(key, G.layout.width - 150); if (star(key) && wilds.enter) wilds.enter(key); if (!G.wx?.hunt) say(TALK[key]); }   // 와일즈는 말 대신 등장 장면으로 들어온다
  }
  // 한 조의 다음 보스: 보상 화면 없이 같은 방을 비우고 바로 이어 싸웁니다.
  function handOff(gone) {
    const p = G.player, key = G.bossQueue.shift();
    G.layout = BOSS_LAYOUT;
    Object.assign(G, { foes: [], shots: [], waves: [], zones: [], fx: [], fields: [], clearTimer: 0, hitstop: 0, gm: null, gx: null, cx: null, sp: null, mg: null, sx: null, wx: null, bd: null, wet: 0, voted: false });
    Object.assign(p, { x: 60, y: GROUND, vx: 0, vy: 0, facing: 1, onGround: true, attack: null, cast: null, dash: 0, plunge: false, guardAura: 0, invuln: 90, combo: 0, hidden: false });
    p.hp = Math.min(p.max, p.hp + 40);
    skills.clear();
    summonBoss(key);
    G.fx.push({ type: 'banner', text: BOSSES[gone.kind].name + ' 퇴장! 다음 손님: ' + BOSSES[key].name, t: 120, life: 120, color: '#ffe45c' });
    emit('room');
  }

  function spawnWave() {
    const ch = CHAPTERS[G.chapter];
    G.waveLeft--;
    if(G.mail?.card) { mailWave(G.mail.card); return; }
    const round = G.formation++;
    if (round < 2 && G.room < 3) {
      const place = (kind,x,wait,y=GROUND,dir=-1) => Object.assign(spawnFoe(kind,x,y),{t:wait,dir});
      const cue = (kind,x,wait,y,dir) => Object.assign(place(kind,x,wait,y,dir),{cue:true});
      if (G.room === 0) {
        const x = round ? clamp(G.player.x + 95,185,438) : 186;
        place('guard',x,36); place('guard',x+72,36); place('runner',x+170,56);
      } else if (G.room === 1) {
        place('guard',round ? 172 : 295,42);
        cue('bow',round ? 438 : 448,22,276,-1);
        cue('bow',round ? 580 : 250,76,round ? GROUND : 276,-1);
      } else {
        const side = round ? -1 : 1;
        place('shieldy',340,100,GROUND,-side);
        cue('runner',340-side*143,54,GROUND,side);
        // 돌진 26틱, 비행 48틱. 사수는 중앙 도착보다 18틱 늦게 맞춘다.
        cue('bow',340+side*192,45,GROUND,-side);
      }
      if(round && G.hard) cue('bow',G.player.x<340?635:45,105,GROUND,G.player.x<340?-1:1);
      if (round && G.room && rng()<ELITE.chance[G.chapter]+(G.hard?HARD.eliteAdd:0)) makeElite(G.foes[G.foes.length-1]);
      if (round && G.room && rng()<(has('goldbell')?.35:.12)) spawnFoe('gold',620,GROUND).life=480;
      if (round && G.beaten?.length) {
        const id=G.beaten.find(k=>!G.heirSeen[k])||pick(G.beaten);
        G.heirSeen[id]=true;
        spawnFoe(HEIRS[id],605,GROUND);
      }
      return;
    }
    const count = 3 + (G.chapter > 0 ? 1 : 0) + (G.room === 2 ? 1 : 0) - (G.chapter === 0 && G.room === 0 ? 1 : 0);
    // 첫 방은 두 종류만 내보내 배우는 시간을 줍니다.
    let pool = G.chapter === 0 && G.room === 0 ? ['guard', 'bow'] : ch.pool;
    if (!(G.chapter === 0 && G.room === 0)) {
      const [lo, hi] = foeTierRange(G.chapter, G.room, G.loop || 0);
      // 등급 범위 안의 추랑이만 쓰되, 종류가 너무 적으면 범위를 넓혀 채웁니다.
      for (let w = 0; w < 4 && pool === ch.pool; w++) {
        const f = ch.pool.filter((k) => FOES[k].tier >= lo - w && FOES[k].tier <= hi + w);
        if (f.length >= 3) pool = f;
      }
    }
    // 잡은 보스의 후배가 무리마다 한 마리 섞입니다. 처음 나오는 후배가 먼저입니다.
    const beaten = G.beaten || [];
    const heirOf = beaten.length ? beaten.find((k) => !G.heirSeen[k]) || pick(beaten) : null;
    for (let i = 0; i < count; i++) {
      let kind = i === 0 && pool.includes('bow') ? 'bow' : pick(pool);
      if (heirOf && i === count - 1) {
        kind = HEIRS[heirOf];
        if (!G.heirSeen[heirOf]) {
          G.heirSeen[heirOf] = true;
          G.fx.push({ type: 'banner', text: '후배 등장: ' + FOES[kind].name + ' (' + BOSSES[heirOf].name + '의 기술을 배워 왔다)', t: 120, life: 120, color: '#ffb3d9' });
        }
      }
      const x = clamp(G.layout.width * (0.45 + 0.5 * (i + rng() * 0.6) / count), 60, G.layout.width - 30);
      spawnFoe(kind, x, GROUND);
    }
    // 가끔 도망 다니는 황금 추랑이가 끼어듭니다.
    if (!(G.chapter === 0 && G.room === 0) && rng() < (has('goldbell') ? 0.35 : 0.12)) { const g = spawnFoe('gold', G.layout.width - 60, GROUND); g.life = 480; }
    // 첫 방을 지나면 무리마다 엘리트가 하나 섞일 수 있습니다.
    if (!(G.chapter === 0 && G.room === 0) && rng() < ELITE.chance[G.chapter] + (G.hard ? HARD.eliteAdd : 0)) makeElite(G.foes[G.foes.length - 1]);
  }

  function makeElite(f) {
    const fac = pick(ELITE.factions);
    Object.assign(f, { elite: fac.name, hp: Math.round(f.hp * ELITE.hpMul), w: Math.round(f.w * ELITE.size), h: Math.round(f.h * ELITE.size), scale: ELITE.size });
    f.max = f.hp;
    G.fx.push({ type: 'num', x: f.x, y: f.y - f.h - 26, text: fac.name + ': ' + fac.line, t: 110, color: '#ffcf6b' });
    emit('elite', { name: fac.name });
    return f;
  }

  function spawnFoe(kind, x, y) {
    const s = FOES[kind], hp = Math.round(s.hp * CHAPTERS[G.chapter].hpMul * (G.hard ? HARD.hpMul : 1) * (conceptIs('tank') ? 1.25 : 1) * loopMul());
    const foe = {
      kind, art: s.art || kind, boss: false, x, y, w: s.w, h: s.h, scale: s.scale || 1, vx: 0, vy: 0, onGround: false,
      hp, max: hp, state: 'spawn', t: 36 + Math.floor(rng() * 30), dir: -1, flash: 0, stun: 0, hitDone: false,
    };
    if (s.name) foe.tag = s.name;
    if (s.brain) { foe.brain=s.brain; foe.drive=G.brains?.[s.brain]; }   // 장마다 하나씩 있는 새 졸개는 chapters/rooms.js가 움직인다
    if (kind === 'bystander') { foe.bg = true; foe.bgT = 230 + Math.floor(rng() * 60); }   // 처음엔 배경에서 구경하며 팝콘만 던집니다
    G.foes.push(foe);
    return foe;
  }

  // 보스 체력 배율: 하드·회차·컨셉, 그리고 4장 이후 재등장 보스는 더 단단합니다.
  const bossMul = () => (G.hard ? HARD.hpMul : 1) * loopMul() * (conceptIs('tank') ? 1.15 : 1) * (3.2 + 0.8 * G.chapter);
  function spawnBoss(key, x) {
    const s = BOSSES[key];
    const boss = {
      kind: key, art: s.art, boss: true, x, y: GROUND, w: s.w, h: s.h, scale: s.scale, vx: 0, vy: 0, onGround: true,
      hp: Math.round(s.hp * bossMul()), max: Math.round(s.hp * bossMul()), state: 'rest', t: 70, dir: -1, flash: 0, stun: 0, hitDone: false,
      moveAt: 0, move: null, poise: 0, count: 0,
    };
    G.foes.push(boss);
    return boss;
  }

  // ---------- 시청자 ----------
  function addViewers(n) {
    G.viewers = Math.min(99999, G.viewers + (n > 0 ? Math.round(n * (has('sub') ? 1.5 : 1) * (conceptIs('rush') ? 1.3 : 1) * (conceptIs('chill') ? 0.8 : 1)) : n));
    G.peakViewers = Math.max(G.peakViewers, G.viewers);
  }
  function viewerBonus() {
    return G.viewers >= 600 ? 1.5 : G.viewers >= 300 ? 1.3 : G.viewers >= 100 ? 1.15 : 1;
  }
  const loopMul = () => 1 + 0.4 * (G.loop || 0);
  const conceptIs = (id) => !!G.concept && G.concept.id === id;
  const power = () => {
    const h = G.player ? G.player.hammers[G.player.active] : null;
    const mastered = h && G.player.mastery[h] >= MASTERY.at ? MASTERY.mul : 1;
    return (conceptIs('glass') ? 1.3 : 1) * (conceptIs('skill') ? 0.9 : 1) * viewerBonus() * mastered * (G.hype > 0 ? TENSION.hypeMul : 1) * (G.show?.power() ?? 1);
  };

  // ---------- 방송 텐션 ----------
  function addTension(n) {
    if (G.hype > 0) return;
    G.tension = Math.min(TENSION.max, G.tension + (has('amp') ? n * 1.5 : n));
    if (G.tension >= TENSION.max) {
      G.tension = 0;
      G.hype = TENSION.hypeFrames;
      G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 60, text: '하이라이트!', t: 70, color: '#ffe45c' });
      clip('hype', '하이라이트 폭발');
      emit('hype');
    }
  }

  // ---------- 피해 ----------
  const P2_DMG = 6;
  const evolved = i => G.player.evolutions?.includes(i);
  function flare(x,y,row,size,dir=1) {
    G.fx.push({type:'hammerSheet',x,y,row,size,dir,t:15,life:15});
  }
  function relay(kind) {
    if(G.room!==2 || !G.relay || G.relay.done) return;
    const other=kind==='body'?'reply':'body';
    if(G.frame-G.relay[other]<=90) {
      G.relay.done=true;
      addTension(TENSION.perReflect);
      G.fx.push({type:'banner',text:'반송비는 착불!',t:65,life:65,color:'#ffdf87'});
    }
    G.relay[kind]=G.frame;
  }
  function launch(f,vx,chain={pairs:new Map()},pull=false) {
    if(f.boss || f.heavy || f.bg || !vx) return;
    f.flight={chain,left:24,wall:false,pull};
    f.vx=vx; f.vy=-1.8; f.onGround=false; f.cue=false;
    if(f.hp>0) { f.stun=24; f.state='rest'; f.t=12; }
  }
  function fly(f) {
    const a=f.flight, p=G.player;
    if(a.pull) {
      const gap=p.x+p.facing*34-f.x;
      f.vx=clamp(gap*.32,-13,13);
      if(Math.abs(gap)<4) a.left=1;
    }
    const vx=f.vx;
    physics(f);
    f.vx*=Math.exp(-.029);
    if(f.hp>0) f.stun=Math.max(6,a.left);
    if(a.left%5===0) flare(f.x-vx,f.y,5,38,Math.sign(vx));
    if(!a.wall && (f.x<=f.w/2 || f.x>=G.layout.width-f.w/2)) {
      a.wall=true; a.left=18; a.pull=evolved(0);
      if(a.pull && evolved(4) && !a.bellBorn) bellWaves(f,true);
      f.vx=-vx*.72; f.vy=-3; f.stun=18;
      emit('contact',{target:f,dir:Math.sign(vx),ms:50,chain:a.chain.count=(a.chain.count||0)+1});
      flare(f.x,f.y,5,110); G.quake=7; emit('boom');
      G.next?.wall(f,Math.sign(vx));
    }
    for(const o of G.foes) {
      if(o===f || o.boss || o.hp<=0 || o.bg || (o.x-f.x)*vx<0 || !overlap(body(f),body(o))) continue;
      const seen=a.chain.pairs;
      if(seen.get(f)?.has(o)) continue;
      for(const [from,to] of [[f,o],[o,f]]) {
        if(!seen.has(from)) seen.set(from,new Set());
        seen.get(from).add(to);
      }
      o.openGuard=f.openGuard=60;
      const bump=G.show?.bump(o)||{dmg:12,keep:.75,self:.3,hop:-3};
      damageFoe(o,bump.dmg,0,0);
      if(f.hp>0) damageFoe(f,12,0,0);
      launch(o,vx*bump.keep,a.chain);
      f.vx=vx*bump.self; f.vy=bump.hop;
      if(bump.roll) a.left=Math.max(a.left,16);   // 볼링 신발은 부딪혀도 안 멈춘다
      G.show?.bumped(a.chain,o.x);
      if(o.kind==='shieldy') o.dir=Math.sign(vx)||1;
      flare(o.x,o.y,5,105,Math.sign(vx)); flare(o.x,o.y-16,0,68);
      if(evolved(6)) {
        if(G.player.ownsMaul) { mark(f,true); mark(o,true); wire(f,o); }
        G.linked=[f,o];
        f.linkUntil=o.linkUntil=G.frame+120;
      }
      relay('body'); G.quake=7; emit('boom');
      emit('contact',{target:o,dir:Math.sign(vx),ms:50,chain:a.chain.count=(a.chain.count||0)+1});
      break;
    }
    if(--a.left<=0 && !G.next?.help(f,a)) { f.flight=null; f.vx*=.3; }
    return true;
  }
  function damageFoe(f, amount, kbDir, kb) {
    if (G.wx?.scene || f.hp <= 0 || f.state === 'down') return false;
    if (f.liveHit && f.liveHit(f, amount, kbDir) === false) return false;   // 조종모드: 양동이, 택배 반송(live-play.js)
    if (f.cine) { G.fx.push({ type: 'num', x: f.x, y: f.y - f.h - 14, text: '무적!', t: 24, color: '#ffe45c' }); return false; }
    if (f.bg && star(f.kind)) return false;         // 마지막 보스: 지금은 칠 수 있는 손이 없다
    if (f.bg) { if (G.frame - (f.bgMsgF || -99) > 40) { f.bgMsgF = G.frame; G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 70, text: '배경이라 못 때려!', t: 36, color: '#cfd6ff' }); } return false; }
    if (f.kind === 'critic') {
      if (G.hitSrc === 'shot') amount *= 5;
      else { amount *= 0.15; if (G.frame - (f.critMsgF || -99) > 90) { f.critMsgF = G.frame; G.fx.push({ type: 'num', x: f.x, y: f.y - f.h * f.scale - 12, text: '말풍선을 되받아쳐!', t: 50, color: '#ffe9a8' }); } }
    }
    if (f.boss && !f.cine && G.hitSrc !== 'ghost' && G.hitSrc !== 'echo') {   // 남은 장판의 재타격은 연타로 세지 않음   // 연타 감지: 서서 계속 때리면 보스가 반격합니다.
      if (G.frame - (f.lastHitF || -99) > 7) f.chain = (f.chain || 0) + 1;
      f.lastHitF = G.frame; f.chainT = 90;
    }
    let dmg = Math.round(amount * (f.p2 && !star(f.kind) ? P2_DMG : 1) * (f.stun > 0 && f.boss ? 1.5 : 1) * (G.player.bPower > 0 ? 1.4 : 1) * (G.player.dWeak > 0 ? 0.7 : 1) * (G.show?.marked(f) ?? 1));
    // 방패 막내: 앞에서 맞으면 거의 막습니다. 뒤로 돌아가 치거나 범위 기술로 노리세요.
    if(f.kind==='shieldy' && (has('armband') || G.hitSrc==='shot')) f.openGuard=60;
    if (f.kind === 'shieldy' && !(f.openGuard>0) && kbDir === -f.dir && f.state !== 'tell') {
      dmg = Math.max(1, Math.round(dmg * 0.15));
      G.fx.push({ type: 'num', x: f.x, y: f.y - f.h - 14, text: '막힘', t: 26, color: '#b8c4ff' });
      kb = 0;
    }
    // 겜블러: 도박에서 이긴 만큼, 그리고 빈틈에만 들어갑니다.
    if (f.kind === 'gambler') { dmg = gambler.takeHit(f, dmg); if (dmg <= 0) return dmg === 0; }
    if (f.kind === 'circus') { dmg = circus.takeHit(f, dmg); if (dmg <= 0) return true; }   // 서커스: 전환·마지막 공연
    if (showKind(f.kind)) { dmg = sponsor.takeHit(f, dmg); if (dmg <= 0) return true; }   // 후원: 방송 화면 장치
    if (f.kind === 'magician') { dmg = magician.takeHit(f, dmg); if (dmg <= 0) return true; }   // 마술사: 공연 칸·타격 도둑
    if (star(f.kind)) { dmg = wilds.takeHit(f, dmg); if (dmg <= 0) return true; }   // 와일즈: 상쇄·날씨 전환·마지막 장면
    if (f.kind === 'bard') { dmg = bard.takeHit(f, dmg); if (dmg <= 0) return true; }   // 음유시인: 박자·곡 전환·마지막 마침표
    if (f.kind === 'sns') { dmg = sns.takeHit(f, dmg); if (dmg <= 0) return true; }   // SNS: 붙잡힘·생방송·마지막 장면
    if (f.kind === 'gamer') { dmg = gamer.takeHit(f, dmg); if (dmg <= 0) return true; }   // 게이머: 설정창·카트리지 장치
    if((f.brain || f.heavy) && G.show) { dmg=G.show.take(f,dmg); if(dmg<=0) return true; }   // 새 알림의 추랑이들은 맞는 법이 저마다 다르다
    f.hp -= dmg;
    if(f.state==='note' && dmg>0) {
      f.state='rest'; f.t=8; f.stun=Math.max(f.stun,C.noter.fumble); f.noted=false;
      G.fx.push({type:'num',x:f.x,y:f.y-f.h-18,text:'내 수첩!',t:44,color:'#cfe9ff'});
    }
    if(!f.boss && dmg>0) emit('contact',{target:f,dir:kbDir||Math.sign(f.x-G.player.x)||G.player.facing,ms:kb>=5?50:40});
    f.flash = 8;
    // 치명타 숫자는 와일즈 화면이 따로 크게 그린다.
    if(!(G.wx?.hunt && G.wx.crit?.t===G.wx.t)) G.fx.push({ type: 'num', x: f.x + (rng() - 0.5) * 16, y: f.y - f.h - 4, text: String(dmg), t: 34, color: '#fff' });
    // 맞은 적은 짧게 멈칫하고 거의 밀리지 않아, 다음 타를 바로 이어 넣을 수 있습니다.
    if (f.heavy || f.kind === 'titan' && (f.state === 'tell' || f.state === 'act')) kb = 0;
    if (!f.boss && kb) { f.vx = kbDir * Math.min(kb, 2); f.stun = Math.max(f.stun, kb >= 5 ? 18 : 6); if (kb >= 5) f.vy = -3; }
    // 공중 띄우기 유지: 떠 있는 적을 치면 살짝 다시 올라가 콤보가 이어집니다.
    if (!f.boss && !f.heavy && (!f.onGround || f.juggleUntil>G.frame)) {
      f.juggleUntil=0; f.onGround=false;
      f.vy = Math.min(f.vy, -2.6); f.stun = Math.max(f.stun, 22); }
    f.hurt = 14;
    G.hits++; G.hitT = Math.round(HITS.keep * (conceptIs('combo') ? 1.7 : 1)); G.bestHits = Math.max(G.bestHits, G.hits);
    G.show?.combo();
    if (HITS.shout[G.hits]) {
      G.fx.push({ type: 'banner', text: G.hits + ' HIT · ' + HITS.shout[G.hits], t: 60, life: 60, color: '#ffe45c' });
      addTension(HITS.tension * 3);
      emit('hits', { n: G.hits });
    } else if (G.hits % 5 === 0) addTension(HITS.tension);
    if (has('fanclub') && G.hits % 10 === 0) {
      G.player.hp=Math.min(G.player.max,G.player.hp+4);
      flare(f.x,f.y-18,3,98); reflectInCircle(f.x,f.y-18,80);
    }
    if (f.hp <= 0) {
      if(star(f.kind) && G.wx?.hunt && !G.wx.phase) {
        wilds.awaken();
        return true;
      }
      // 보스는 체력바가 둘: 첫 번째가 다 닳으면 가득 채우고 2페이즈 (겜블러·게이머는 자기 막 구성 안에서 처리)
      if (f.boss && !f.p2 && !star(f.kind) && !OWN_PHASES.includes(f.kind) && !showKind(f.kind)) phase2(f); else killFoe(f);
    }
    if(!f.boss && kbDir && (kb>=5 || f.brain==='mini')) launch(f,kbDir*Math.max(9,kb*1.55));
    return true;
  }
  function phase2(f) {
    const p = G.player, toward = Math.sign(p.x - f.x) || 1;
    Object.assign(f, { hp: f.max, p2: true, raged: true, stun: 0, poise: 0, state: 'rest', t: 50, move: null, count: 0, vx: 0 });
    for (const s of G.shots) if (!s.friendly) s.life = 0;
    for (const z of G.zones) z.t = 0;
    G.fx.push({ type: 'banner', text: '2페이즈! 체력 회복 · 대신 받는 피해 ' + P2_DMG + '배', t: 90, life: 90, color: '#ff3d5e' });
    G.fx.push({ type: 'num', x: f.x, y: f.y - f.h * f.scale - 20, text: BOSS_RAGE[f.kind] || '이제부터 진짜야!', t: 120, color: '#ff9db5' });
    G.quake = Math.max(G.quake, 26);
    if (Math.abs(p.x - f.x) < 140 && p.dash === 0) { p.vx = toward * 7; p.vy = -4; p.onGround = false; p.attack = null; }
    emit('rage', { kind: f.kind });
  }

  function killFoe(f) {
    if (f.killed) return;   // 같은 적의 처치 보상이 두 번 지급되지 않게 막습니다.
    f.killed = true;
    f.hp = 0; f.state = 'down'; f.t = f.boss ? 110 : 40; f.vx = 0; f.stun = 0;
    G.kills++;
    if (G.mission && G.mission.state === 'on' && G.mission.id === 'kills' && !f.boss && ++G.mission.n >= 6) missionDone();
    if (f.elite) {
      addTension(ELITE.tension); addViewers(ELITE.viewers);
      G.fx.push({ type: 'banner', text: f.elite + ' 격파!', t: 60, life: 60, color: '#ffcf6b' });
      G.quake = Math.max(G.quake, 10);
      emit('elitedown', { name: f.elite });
    }
    if (f.boss && has('overtime')) addViewers(200);
    addViewers(f.boss ? 120 : f.kind === 'gold' ? 80 : conceptIs('horde') ? 16 : f.brain === 'mini' ? 3 : 8);
    if (f.kind === 'gold') G.fx.push({ type: 'banner', text: '황금 추랑이 격파! 대박!', t: 60, life: 60, color: '#ffe45c' });
    if (has('piggy') && !f.boss && rng() < 0.3) addViewers(15);
    if (has('snack') && !f.boss) {
      G.player.hp=Math.min(G.player.max,G.player.hp+3);
      flare(f.x,f.y-14,2,50);
      if(!G.player.onGround) G.player.jumps=0;
    }
    if (f.boss) clip('boss' + f.kind, (BOSSES[f.kind] ? BOSSES[f.kind].name : '보스') + ' 격파');
    addTension(f.boss ? TENSION.perBoss : TENSION.perKill);
    if (!f.boss) {
      // 해머 덕후: 같은 해머로 처치를 쌓으면 익숙해집니다.
      const id = G.player.hammers[G.player.active];
      G.player.mastery[id] = (G.player.mastery[id] || 0) + 1;
      if (G.player.mastery[id] === MASTERY.at) {
        G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 76, text: HAMMERS[id].name + ' 익숙함!', t: 80, color: HAMMERS[id].color });
        emit('mastery');
      }
      if (G.frame - (G.cheerAt ?? -999) > 90 || G.frame < G.cheerAt) { G.cheerAt = G.frame; G.fx.push({ type: 'num', x: f.x, y: f.y - f.h - 22, text: CHAT[Math.floor(rng() * CHAT.length)], t: 48, color: '#cfe9ff' }); }
    }
    if (f.boss && HEIRS[f.kind]) G.beaten = (G.beaten || []).filter((k) => k !== f.kind).concat(f.kind);
    emit(f.boss ? 'bossdown' : 'kill', { x: f.x, y: f.y, kind: f.kind });
    G.show?.killed(f);
    if (has('leech')) G.player.hp = Math.min(G.player.max, G.player.hp + 3);
    if (has('sticker')) addViewers(3);
    if (f.boss && has('popbox')) G.player.hp = Math.min(G.player.max, G.player.hp + 25);
    if (has('boom') && !f.boss) {
      G.fx.push({ type: 'ring', x: f.x, y: f.y - 14, r: 56, t: 16, color: '#ffab76' });
      for (const o of G.foes) if (o !== f && o.hp > 0 && circleHits(f.x, f.y - 14, 56, body(o))) damageFoe(o, 16 * power(), Math.sign(o.x - f.x) || 1, 4);
    }
    if (f.boss) { for (const s of G.shots) if (!s.friendly) s.life = 0; for (const w of G.waves) if (!w.friendly) w.life = 0; for (const z of G.zones) z.t = 0; for (const o of G.foes) if (!o.boss && o.hp > 0) killFoe(o); }
  }

  // 저스트 회피: 대시를 막 시작했을 때 맞을 뻔하면 한 번만 발동합니다.
  function justDodge(fromX) {
    const p = G.player;
    if (p.dash <= 0 || p.justDone || p.dash < DASH_TIME - JUST.window - (G.show?.leeway() ?? 0) || G.state !== 'play') return false;
    p.justDone = true;
    if(evolved(7)) p.afterSpot={x:p.x,y:p.y};
    p.justT = JUST.buff;
    p.dashCd = 0;
    p.invuln = Math.max(p.invuln, 30);
    G.justs = (G.justs || 0) + 1;
    if (has('ringtone')) {
      addTension(12); flare(p.x,p.y-18,4,86); reflectInCircle(p.x,p.y-18,64);
    }
    if (has('heartbeat')) p.hp = Math.min(p.max, p.hp + 5);
    if (G.justs === 3) clip('just', '저스트 회피 3번째 — 칼같은 타이밍');
    G.viewers += JUST.viewers;
    addTension(JUST.tension);
    G.fx.push({ type: 'num', x: p.x, y: p.y - 50, text: '저스트 회피!', t: 50, color: '#9ff3ff' });
    G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: 46, t: 18, color: '#9ff3ff' });
    emit('just', { x: p.x, y: p.y - 20, from: fromX });
    G.show?.dodged(fromX);
    if (G.mission && G.mission.id === 'just') missionDone();
    if (G.mission && G.mission.state === 'on' && G.mission.id === 'just2' && ++G.mission.n >= 2) missionDone();
    if (has('mirror')) {
      G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: 80, t: 20, color: '#c9b8ff' });
      for (const o of G.foes) {
        if (o.hp <= 0 || !circleHits(p.x, p.y - 20, 80, body(o))) continue;
        damageFoe(o, 24 * power(), Math.sign(o.x - p.x) || 1, 5);
        if (!o.boss && o.hp > 0) { o.vy = -6; o.onGround = false; o.stun = Math.max(o.stun, 30); }
      }
    }
    return true;
  }

  function hurtPlayer(amount, fromX, source) {
    if(G.wx?.scene) return;
    const p = G.player;
    if (p.dash > 0) justDodge(fromX);
    if (p.invuln > 0 || G.state !== 'play') return false;
    if (p.shieldUp) {
      p.shieldUp = false; p.invuln = 60;
      G.fx.push({ type: 'num', x: p.x, y: p.y - 44, text: '차단!', t: 40, color: '#c4e6ad' });
      emit('block');
      return false;
    }
    if (G.show?.guard()) return false;
    if (G.party?.guard(amount, fromX, source)) return false;      // 도우러 온 시청자의 양동이
    let dmg = amount * CHAPTERS[G.chapter].dmgMul * (G.hard ? HARD.dmgMul : 1) * (hammer().guard || 1) * (p.guardAura > 0 ? 0.3 : 1) * (conceptIs('glass') ? 1.4 : 1) * (conceptIs('donor') ? 1.2 : 1) * (conceptIs('combo') ? 1.15 : 1) * (1 + 0.25 * (G.loop || 0)) * (p.dFragile > 0 ? 1.5 : 1);
    dmg = Math.max(1, Math.round(dmg * (G.show?.soften() ?? 1)));
    p.hp -= dmg;
    G.show?.hurt(source);
    p.invuln = Math.round((G.wx?.hunt?C.fury.mercy:70)*(p.encore===1?.5:1));
    p.hurtPose = 16; p.charge=p.charged=p.attackBuf=0;
    p.motion=p.loading=p.diveMotion=null; p.brake=0;
    if(has('cushion')) { reflectInCircle(p.x,p.y-18,90); flare(p.x,p.y,5,140); }
    p.vy = -3.5;
    p.vx = fromX > p.x ? -4 : 4;
    if(p.hoodReady) {
      p.hoodReady=false; p.vx=0; p.vy=0;
      flare(p.x,p.y,5,115);
      for(const dir of [-1,1]) wave(p.x,dir,6,10,true);
    }
    p.attack = null; p.cast = null; p.plunge = false; p.combo = 0;
    G.viewers = Math.max(1, Math.round(G.viewers * (has('loyal') ? 0.92 : G.show ? D.SHOW.FX.hurtViewers : 0.65)));
    G.chain = 0; G.hits = 0; G.hitT = 0; G.roomHurt = true;
    G.tension = Math.max(0, G.tension - TENSION.hurtDrop);
    G.fx.push({ type: 'num', x: p.x, y: p.y - 44, text: '-' + dmg, t: 40, color: '#ff7b7b' });
    emit('contact',{target:p,source,dir:fromX>p.x?-1:1,ms:50});
    emit('hurt');
    if (G.mission && G.mission.id === 'nohit') missionFail();
    if (has('thorn')) {
      // 가시 후드: 맞는 순간 주변 적에게 반격 피해를 줍니다.
      G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: 80, t: 16, color: '#ff9db5' });
      for (const o of G.foes) if (o.hp > 0 && circleHits(p.x, p.y - 20, 80, body(o))) damageFoe(o, 18 * power(), Math.sign(o.x - p.x) || 1, 4);
    }
    if (p.hp <= 0) G.show?.spare(dmg);
    if (p.hp <= 0 && has('encore') && !p.encored) {
      // 앙코르: 한 번만 쓰러지다 말고 다시 일어납니다.
      p.encored = true;
      p.hp = Math.round(p.max * 0.4);
      p.invuln = Math.max(p.invuln, 120);
      G.shots = []; G.waves = [];
      G.fx.push({ type: 'banner', text: '앙코르!', t: 70, life: 70, color: '#ffe45c' });
      G.fx.push({ type: 'burst', x: p.x, y: p.y - 20, r: 120, t: 24, life: 24, color: '#ffe45c', spokes: 20 });
      emit('encore');
      return true;
    }
    if (p.hp <= 0) {
      p.hp=0; G.state='dead'; p.deathAge=0;
      C.spriteTick(p,p.maul?'maul':'rag','dead',0);
      G.show?.fell(source);
      emit('dead');
    }
    return true;
  }

  // ---------- 알림(탄) ----------
  function shoot(x, y, vx, vy, opts) {
    const s = Object.assign({ x, y, vx, vy, r: 9, grav: 0, friendly: false, dmg: 10, text: pick(MESSAGES), life: 420, bomb: false, from: x }, opts);
    s.r=Math.max(combatSize('projectile')/2,Math.min(PLAYER_SIZE*.8,s.r));
    G.shots.push(s);
    return s;
  }
  function aim(x, y, speed, spread) {
    const p = G.player;
    const a = Math.atan2(p.y - 20 - y, p.x - x) + (spread || 0);
    return [Math.cos(a) * speed, Math.sin(a) * speed];
  }
  function nearestFoe(x, y, skip) {
    let best = null, bestD = Infinity;
    for (const f of G.foes) {
      if (f.hp <= 0 || f === skip) continue;
      const d = Math.hypot(f.x - x, f.y - f.h / 2 - y);
      if (d < bestD) { best = f; bestD = d; }
    }
    return best;
  }
  function reflect(s) {
    const t = (s.fromCritic && G.foes.find((f) => f.kind === 'critic' && f.hp > 0)) || nearestFoe(s.x, s.y);
    const a = t ? Math.atan2(t.y - t.h / 2 - s.y, t.x - s.x) : (G.player.facing > 0 ? 0 : Math.PI);
    const dmg = 24 * power();
    relay('reply');
    s.reply=true;
    if(G.player.ownsMaul && s.arrow) {
      G.player.boostUntil=G.frame+90;
      if(s.source?.hp>0) { wire(s,s.source); mark(s.source,true); }
    }
    if(G.linked) {
      s.route=G.linked.filter(f=>f.hp>0 && f.linkUntil>=G.frame);
      G.linked=null;
    }
    Object.assign(s, { friendly: true, grav: 0, vx: Math.cos(a) * 8, vy: Math.sin(a) * 8, dmg, life: 120, bomb: false, text: '답장!' });
    if(has('lightstick')) {
      flare(s.x,s.y,3,78);
      for(const o of G.shots) if(o!==s && !o.friendly && Math.hypot(o.x-s.x,o.y-s.y)<86) o.slowUntil=G.frame+36;
    }
    if (has('split')) {
      for (const off of [-0.35, 0.35]) shoot(s.x, s.y, Math.cos(a + off) * 8, Math.sin(a + off) * 8, { friendly: true, reply:true, source:s.source, dmg: dmg * 0.5, text: '답장!', life: 90 });
    }
    if(has('amp')) {
      wave(s.x,Math.sign(s.vx)||1,6,9,true);
    }
    G.reflects++;
    if (G.mission && G.mission.state === 'on' && G.mission.id === 'reflect' && ++G.mission.n >= 3) missionDone();
    G.chain++;
    addViewers(12 + (has('lightstick') ? 8 : 0));
    if (has('banner')) {
      G.player.hp=Math.min(G.player.max,G.player.hp+2);
      G.player.guardAura=Math.max(G.player.guardAura,12);
      flare(G.player.x,G.player.y-18,3,68);
    }
    addTension(TENSION.perReflect);
    if (G.chain % FAN.every === 0) {
      G.player.hp = Math.min(G.player.max, G.player.hp + FAN.heal);
      G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 60, text: '시청자 응원 ♥ ' + G.chain + '연속', t: 70, color: '#ff9db5' });
      emit('fan');
    }
    G.fx.push({ type: 'ring', x: s.x, y: s.y, r: 20, t: 10, color: '#fff2a8' });
    emit('reflect', { x: s.x, y: s.y });
    G.show?.replied(s);
  }
  function reflectInBox(box) {
    // 스팸은 때를 맞춰야 한다. 망치가 내려오기 시작한 뒤에만 되받아친다.
    const a=G.player.attack, late=!a || !a.holding && a.t>=a.def.wind-D.SHOW?.JOB.spam.early;
    for (const s of G.shots) if (!s.friendly && s.life > 0 && (!s.spam || late) && circleHits(s.x, s.y, s.r, box)) reflect(s);
  }
  function reflectInCircle(x, y, r) {
    for (const s of G.shots) if (!s.friendly && s.life > 0 && Math.hypot(s.x - x, s.y - y) <= r + s.r) reflect(s);
  }

  function updateShots() {
    const p = G.player;
    for (const s of G.shots.slice()) {
      if (G.state !== 'play') break;
      if (s.life <= 0) continue;
      let k = !s.friendly && s.slowUntil>G.frame ? .38 : 1;
      if (!s.friendly && has('slow') && Math.hypot(s.x - p.x, s.y - (p.y - 20)) < 100) k = 0.55;
      if(s.route?.length) {
        s.route=s.route.filter(f=>f.hp>0);
        const t=s.route[0];
        if(t) {
          const angle=Math.atan2(t.y-t.h/2-s.y,t.x-s.x);
          s.vx=9*Math.cos(angle); s.vy=9*Math.sin(angle);
        }
      }
      s.vy += s.grav * k;
      s.x += s.vx * k; s.y += s.vy * k;
      s.life--;
      if (s.friendly) {
        for (const f of G.foes) {
          if (f.hp > 0 && f !== s.skip && (!s.route?.length || f===s.route[0]) && circleHits(s.x, s.y, s.r, body(f))) {
            G.hitBy = s; G.hitSrc = 'shot'; damageFoe(f, s.dmg * (s.big ? 2.2 : 1) * (s.mega ? 1.5 : 1), Math.sign(s.vx) || 1, 3); G.hitSrc = null; G.hitBy = null;
            if(s.reply && !f.boss) {
              if(G.player.ownsMaul) { mark(f,true); if(s.source) wire(f,s.source); }
              const dir=Math.sign((s.source?.x??s.from)-f.x)||Math.sign(s.vx)||1;
              launch(f,dir*(s.push??11),undefined,evolved(1)&&!s.hooked);
              if(s.fromStore && evolved(1) && !s.hooked) {
                for(const o of G.foes) if(o!==f && o.hp>0 && !o.bg && !o.boss && Math.abs(o.x-f.x)<122) {
                  launch(o,dir*9,undefined,true); wire(f,o);
                }
              }
              s.hooked=true;
              flare(f.x,f.y-16,0,80,dir);
              if(has('bigback')) {
                flare(f.x,f.y,5,130);
                for(const o of G.foes) if(o!==f && !o.boss && o.hp>0 && circleHits(f.x,f.y-15,64,body(o))) damageFoe(o,12,Math.sign(o.x-f.x)||dir,6);
              }
              if(s.route?.length) { s.route.shift(); if(s.route.length) break; }
            }
            if (f.boss && f.hp > 0 && !s.auto && f.stun <= 0 && ++f.poise >= 6) {
              f.poise = 0; f.stun = f.p2 ? 60 : 150; f.state = 'rest'; f.t = 30; f.vx = 0;
              G.fx.push({ type: 'num', x: f.x, y: f.y - f.h - 18, text: '말문 막힘!', t: 80, color: '#fff2a8' });
              emit('stagger');
            }
            if(!(s.reply && G.show?.replyHit(s,f))) s.life = 0;
            break;
          }
        }
      } else if (p.guardAura > 0 && Math.hypot(s.x - p.x, s.y - (p.y - 20)) <= 36 + s.r) {
        reflect(s);
      } else if (s.life > 0 && circleHits(s.x, s.y, s.r, body(p))) {
        if (p.dash > 0 && has('dashcut')) reflect(s);
        else if (p.dash <= 0) { if (hurtPlayer(s.dmg, s.x, s.source) && s.debuff) p[s.debuff] = 300; s.life = 0; }
        else justDodge(s.x);
      }
      if (s.bomb && !s.friendly && s.y >= GROUND - 6 && s.life > 0) {
        G.fx.push({ type: 'ring', x: s.x, y: GROUND - 8, r: 38, t: 18, color: '#ffab76' });
        if (circleHits(s.x, GROUND - 8, 38, body(p))) hurtPlayer(s.dmg, s.x, s.source);
        emit('boom');
        s.life = 0;
      }
    }
    G.shots = G.shots.filter((s) => s.life > 0 && s.x > -40 && s.x < G.layout.width + 40 && s.y > -80 && s.y < GROUND + 10);
  }

  // 바닥 충격파: 되칠 수 없고 뛰어넘어야 합니다.
  function wave(x, dir, speed, dmg, friendly) {
    G.waves.push({ x, dir, speed, dmg, friendly, w: combatSize('wave'), h: combatSize('wave'), life: 110, hit: new Set() });
  }
  function updateWaves() {
    for (const w of G.waves) {
      if (w.life <= 0) continue;
      w.x += w.dir * w.speed;
      w.life--;
      const box = { x: w.x - w.w / 2, y: GROUND - w.h, w: w.w, h: w.h };
      if (w.friendly) {
        if(w.bell) reflectInCircle(w.x,GROUND-22,26);
        for (const f of G.foes) if (f.hp > 0 && !w.hit.has(f) && overlap(box, body(f))) { w.hit.add(f); damageFoe(f, w.dmg, w.dir, 5); if(w.fromWall && f.flight) f.flight.bellBorn=true; }
      } else if (!w.hit.has(G.player) && overlap(box, body(G.player))) {
        if (G.player.dash > 0) justDodge(w.x);
        else if (hurtPlayer(w.dmg, w.x)) w.hit.add(G.player);
      }
    }
    G.waves = G.waves.filter((w) => w.life > 0 && w.x > -20 && w.x < G.layout.width + 20);
  }

  // 예고 후 터지는 구역 (보스 손바닥)
  function updateZones() {
    for (const z of G.zones) {
      if (z.t <= 0) continue;
      z.t--;
      if (z.slow && overlap({ x: z.x - z.w / 2, y: z.y - z.h, w: z.w, h: z.h }, body(G.player))) G.player.dSlow = Math.max(G.player.dSlow, 30);
      if (z.t === 0) {
        const box = { x: z.x - z.w / 2, y: z.y - z.h, w: z.w, h: z.h };
        if (z.slow) { z.t = -1; continue; }
        if (overlap(box, body(G.player)) && hurtPlayer(z.dmg, z.x) && z.silence) { G.player.dSilence = 300; G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 70, text: '채팅 금지!', t: 50, color: '#ff8b9f' }); }
        G.fx.push({ type: 'slam', x: z.x, y: z.y, w: z.w, h: z.h, t: 16 });
        if (z.cheese) {
          // 치즈가 깨지며 작은 추랑이들이 튀어나옵니다.
          for (let i = 0; i < 2; i++) if (G.foes.length < 30) {
            const m = spawnFoe(rng() < 0.5 ? 'guard' : 'runner', clamp(z.x + (i ? 18 : -18), 30, G.layout.width - 30), GROUND);
            m.hp = m.max = Math.max(8, Math.round(m.hp * 0.5)); m.t = 20 + Math.floor(rng() * 20);
          }
          G.fx.push({ type: 'cheeseburst', x: z.x, y: z.y, t: 26, life: 26 });
        }
        emit('boom');
      }
    }
    G.zones = G.zones.filter((z) => z.t > 0);
  }

  // ---------- 물리 ----------
  function physics(e, drop) {
    // 라그는 올라갈 때보다 빠르게 떨어져 발이 바로 땅에 붙는다.
    const quick=e===G.player && e.vy>0 && !e.plunge, slam=e===G.player && e.plunge;
    e.vy = Math.min(e.vy + GRAVITY*(quick?C.footwork.fall:1), slam?C.footwork.plunge:quick?C.footwork.maxFall:MAX_FALL);
    e.x = clamp(e.x + e.vx, e.w / 2, G.layout.width - e.w / 2);
    const prevY = e.y, fell = e.vy;
    e.y += e.vy;
    e.onGround = false;
    if (e.vy >= 0 && !drop) {
      for (const [px, py, pw] of G.layout.plats) {
        if (prevY <= py + 0.01 && e.y >= py && e.x + e.w / 2 > px && e.x - e.w / 2 < px + pw) { e.y = py; e.vy = 0; e.onGround = true; break; }
      }
    }
    if (e.y >= GROUND) { e.y = GROUND; e.vy = 0; e.onGround = true; }
    // 뛰어내린 라그는 짧게 웅크리며 먼지를 낸다. 움직이거나 치면 바로 이어진다.
    if (e===G.player && e.onGround && fell>3 && !e.plunge) {
      e.landAt=G.frame;
      G.fx.push({type:'dust',x:e.x,y:e.y,t:14,life:14,big:fell>7});
    }
  }

  // ---------- 플레이어 ----------
  function replay(spot,stroke,delay) {
    if(!stroke || !spot) return;
    (G.delayed ||= []).push({...spot,...stroke,delay});
  }
  function echoes() {
    if(!G.delayed?.length) return;
    G.delayed=G.delayed.filter(e=>{
      if(--e.delay>0) return true;
      const box=strikeBox(e,e.def,0);
      G.fx.push({...e,type:'replay',t:12,life:12});
      reflectInBox(box);
      G.hitSrc='echo';
      for(const f of G.foes) if(f.hp>0 && overlap(box,body(f))) damageFoe(f,e.def.dmg*.65,e.facing,5);
      G.hitSrc=null;
      return false;
    });
  }
  function bellWaves(p,fromWall=false) {
    if(!evolved(4)) return;
    for(const dir of [-1,1]) {
      wave(p.x,dir,7,14*power(),true);
      Object.assign(G.waves.at(-1),{bell:true,fromWall});
    }
  }
  function wire(from,to) {
    G.fx.push({type:'wire',x:from.x,y:from.y-(from.h||0)/2,
      x2:to.x,y2:to.y-to.h/2,t:15});
  }
  function circuit() {
    return G.circuit=G.circuit.filter(f=>f.hp>0 && f.markUntil>G.frame);
  }
  function mark(f,one=false) {
    if(!f || f.hp<=0 || f.boss) return;
    const list=circuit(), i=list.indexOf(f);
    if(i>=0) list.splice(i,1);
    f.marks=one || i<0?1:(f.marks||0)+1;
    f.markUntil=G.frame+120;
    list.push(f);
  }
  function electrify(f) {
    if(f.boss) return;
    mark(f);
    if(!(f.marks>=3)) return;
    f.marks=0; f.markUntil=0;
    let from=f;
    const used=new Set([f]);
    for(let i=0;i<3;i++) {
      const next=[...circuit().slice().reverse(),...G.foes].find(o=>
        !used.has(o) && !o.boss && o.hp>0 && !o.bg && o.state!=='spawn' &&
        Math.hypot(o.x-from.x,o.y-from.y)<=112);
      if(!next) break;
      used.add(next); wire(from,next);
      damageFoe(next,14,Math.sign(next.x-from.x)||1,5);
      mark(next,true); from=next;
    }
    emit('bolt');
  }
  function maulHit(a,f) {
    const p=G.player;
    wire(p,f);
    // 뇌각추와 종·자석 진화의 결합. 한 번의 스윙으로 여러 대상을 맞혀도 한 번만 발동한다.
    if(!a.resounded && a.level && (evolved(4)||evolved(5))){
      a.resounded=true;
      const tune=C.rain;
      if(evolved(5)){
        for(const o of G.foes){
          const dx=f.x-o.x;
          if(o===f || o.boss || o.hp<=0 || Math.abs(dx)>tune.pull) continue;
          o.flight=null;
          o.vx=clamp(dx/12,-tune.pullSpeed,tune.pullSpeed);
          o.stun=Math.max(o.stun||0,12);
          mark(o,true); wire(o,f);
        }
      }
      if(evolved(4) && a.level===3){
        for(const dir of [-1,1]){
          wave(f.x,dir,tune.splitSpeed,tune.splitDamage*power(),true);
          const pulse=G.waves.at(-1);
          pulse.hit.add(f); pulse.bell=true;
        }
      }
    }
    if(f.boss) return;
    if(a.def.motion==='swing' && f.hp>0) {
      f.flight=null; f.stun=18; f.onGround=false;
      f.vx=clamp((p.x+p.facing*C.maulPull-f.x)*.21,-16,16); f.vy=-2;
    }
    if(a.level===3) {
      if(!a.discharged) {
        a.discharged=true;
        let from=p;
        circuit().slice().reverse().forEach((o,i)=>{
          G.pulses.push({from,to:o,delay:1+4*i});
          from=o; o.marks=o.markUntil=0;
        });
      }
      return;
    }
    electrify(f);
    if(a.level===2) {
      for(const o of circuit()) {
        wire(f,o); o.flight=null; o.stun=26; o.onGround=false;
        o.vy=-7+(GROUND-o.y)/12; o.vx=(p.x+p.facing*52-o.x)/15;
      }
    }
  }
  function discharge() {
    G.pulses=G.pulses.filter(z=>{
      if(--z.delay>0) return true;
      if(z.to.hp>0) {
        wire(z.from,z.to); damageFoe(z.to,26,Math.sign(z.to.x-z.from.x)||1,8);
        emit('bolt');
      }
      return false;
    });
  }
  const M=C.motion;
  // 이미 사용한 이동분은 다시 더하지 않는다. 벽·발판·상대 몸 앞에서 남은 보폭은 버린다.
  function safeStep(e,dx,targets) {
    const sign=Math.sign(dx), half=e.w/2;
    let room=sign>0?G.layout.width-half-e.x:e.x-half;
    if(e.onGround && e.y<GROUND) {
      const ledge=G.layout.plats.find(([x,y,w])=>y===e.y && e.x+half>x && e.x-half<x+w);
      if(!ledge) return 0;
      room=Math.min(room,(sign>0?ledge[0]+ledge[2]-e.x:e.x-ledge[0])-M.grip);
    }
    for(const o of targets) {
      if(o.hp<=0 || o.forceHide || o.bg || o.state==='spawn' || o.y<=e.y-e.h || o.y-o.h>=e.y) continue;
      const gap=(o.x-e.x)*sign;
      if(gap>=0) room=Math.min(room,gap-half-o.w/2);
    }
    return sign*Math.max(0,Math.min(Math.abs(dx),room));
  }
  function carry(e,action,pose,dir,targets,input=0) {
    const delta=(pose.offset-(action.offset||0))*dir;
    action.offset=pose.offset;
    if(delta && delta*input>=0) {
      const allowed=safeStep(e,delta,targets);
      e.x+=allowed;
    }
    e.motion=pose;
  }
  function bracePlayer(p) {
    if(p.onGround) p.vx=0;
    p.blinkTicks=0;
    if(p.motion) p.motion={...p.motion,speed:0,fixed:true};
  }
  function hammerStep(p,dir,down,spd) {
    const a=p.attack,c=p.cast;
    const mass=M.hammer[p.maul?'maul':p.hammers[p.active]]||1;
    p.motion=null;
    if(p.dash || p.hurtPose || p.drop || (G.wx?.duck && down && p.onGround && !p.plunge)) { // 회피 우선
      p.diveMotion=p.loading=null;
      p.brake=0;
      if(a) a.detached=true;
      if(c) c.detached=true;
      return;
    }
    if(p.plunge) {
      const dive=p.diveMotion||(p.diveMotion={age:0});
      const k=p.onGround?1:p.vy<0?0:clamp(++dive.age/M.swingTicks,0,1);
      carry(p,dive,weaponMotion(mass,1,k,M.strideBase),p.facing,G.foes,dir);
      return;
    }
    p.diveMotion=null;
    if(!a && !c && !(p.charge>=M.chargeStart)) {
      p.loading=null;
      if(p.brake>0 && !dir && p.onGround) {
        p.brake--; p.vx=0;
        p.motion={...weaponMotion(mass,1,1),fixed:true,land:true};
      } else p.brake=0;
      return;
    }
    p.brake=0;
    const action=a||c||(p.loading ||= {});
    const weight=Math.min(M.maxMass,mass+(a?.finished||c?M.heavy:0)+(a?.level||0)*M.charge);
    const d=a?.def;
    const travel=M.strideBase+M.strideGain*(d?.dash||d?.lunge||c?.push||0)+(a?.rush?M.rushBonus:0);
    let load=clamp((p.charge-M.chargeStart)/(M.chargeFull-M.chargeStart),0,1), swing=0;
    if(a || c) {
      if(a) {
        p.loading=null;
        const F=C.footwork,lifting=a.t<d.lift,past=a.t>=d.wind,free=a.t>=d.ends[9];
        // 들어 올리는 동안에는 걸으면서 방향도 바꿀 수 있다. 찍은 뒤 눌러앉는 동안만 발이 묶인다.
        if(lifting && dir && dir!==p.facing) p.facing=dir;
        const step=heavyStep(a,weight,dir*p.facing);
        a.run??=p.vx;
        a.run+=((free?dir*spd:lifting?dir*spd*(a.holding?F.hold:F.lift):0)-a.run)*F.ease;
        if(past && !free) a.run=0;
        if(p.onGround && !p.sliding) p.vx=a.run;
        if(a.t===d.lift && p.onGround && !a.holding) G.fx.push({type:'dust',x:p.x,y:p.y,t:14,life:14,big:false});
        if(free) { p.motion=null; return; }
        if(past && a.t>=d.wind+d.active && !p.onGround) a.detached=true;
        if(a.detached) { p.motion=step; return; }
        carry(p,a,step,p.facing,G.foes,0);
        if(past && !p.sliding && !p.blinkTicks) bracePlayer(p);
        return;
      }
      const wind=c.wind;
      // 제동 뒤 방향키로 바로 빠져나갈 수 있고 다음 몰아치기는 새로 디딘다.
      const last=wind;
      if(action.t>=last && (dir || !p.onGround)) action.detached=true;
      const t=action.t+1;
      const left=wind-t;
      const span=Math.max(1,wind);
      const release=Math.min(M.swingTicks,Math.max(1,Math.floor(span/2)));
      load=a?.level?1:clamp((span-left)/Math.max(1,span-release),0,1);
      swing=clamp(1-left/release,0,1);
      p.loading=null;
    }
    const pose=weaponMotion(weight,load,swing,travel);
    if(action.detached) {
      // 입력으로 고정을 풀어도 손과 몸은 같은 궤적을 마친다. 남은 이동량은 버린다.
      p.motion=pose;
      if(dir && p.onGround) p.vx=dir*spd;
      return;
    }
    if(p.onGround && (a||c) && !p.sliding) p.vx=0;
    carry(p,action,pose,p.facing,G.foes,dir);
    if(swing===1 && !p.sliding && !p.blinkTicks) bracePlayer(p);
  }
  // 들 때는 뒤로 조금 물러나고, 떨어지는 망치의 무게가 몸을 앞으로 끌고 간다.
  function heavyStep(a,weight,push) {
    const {lift,fall,wind}=a.def,back=2,t=a.t+1,F=C.footwork;
    // 떨어뜨리기 시작한 순간의 기세로 뛰어드는 거리를 정한다. 뒤로 누르면 제자리에서 찍는다.
    if(t>lift) a.leap??=push<0?a.def.advance*.5:a.def.advance*F.leap+(a.running?F.runLeap:0);
    const advance=a.leap||0;
    const up=clamp(t/lift,0,1),down=clamp((t-lift)/fall,0,1);
    // 낙하는 세제곱으로 가속한다. 망치 머리가 떨어지는 만큼 몸도 끝에서 확 끌려간다.
    const drop=down**3,offset=t<=lift?-back*up*(2-up):-back+(back+advance)*drop;
    return {...weaponMotion(weight,up,drop,0),speed:down>0&&down<1?advance*3*down*down/fall:0,offset};
  }
  function startAttack(step) {
    const user=G.player;
    const bonus=user.maul && user.boostUntil>G.frame;
    const level=Math.min(3,(user.charged||0)+(bonus?1:0));
    if(bonus) user.boostUntil=0;
    if(level || user.maul && step>2) step=user.maul?0:hammer().combo.length-1;
    const p = G.player, h = hammer();
    p.attack = { step, def: h.combo[step], t: 0, hitInstanceId: ++G.hitSerial, hitTargets: new Set(), finished: step === h.combo.length - 1, rush: p.dashStrike > 0, just: p.justT > 0 };
    const a=p.attack;
    a.running=Math.abs(p.vx)>1.7 || a.rush;
    a.maul=p.maul; a.bonus=bonus;
    // 누르고 있으면 머리 위에서 힘을 모으고, 놓을 때 한 번만 내려친다.
    a.holding=!level && !!p.prev.attack && p.charge>0;
    if(level && p.loading) a.offset=p.loading.offset;
    heavyAttack(a,level);
    // 이미 모은 힘은 들어 올리기를 되풀이하지 않고 바로 떨어진다.
    if(level && p.charged) a.t=a.def.lift-1;
    // 대시하던 기세로 치면 들어 올리는 앞부분을 건너뛴다.
    else if(a.rush) a.t=Math.floor(a.def.lift*.5);
    p.charged=0;
    if (p.attack.just) { p.justT = 0; G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: 34, t: 12, color: '#9ff3ff' }); }
    if (p.attack.rush && has('rush')) replay({x:p.x,y:p.y},{def:a.def,step:a.step,id:p.hammers[p.active],h:p.h,facing:p.facing},10);
    if (p.attack.rush) { p.dashStrike = 0; G.fx.push({ type: 'burst', x: p.x, y: p.y - 20, r: 40, t: 10, life: 10, color: h.color }); }
    if (!p.onGround && G.mission && G.mission.state === 'on' && G.mission.id === 'air' && ++G.mission.n >= 4) missionDone();
    p.attackBuf = 0; p.attackDown=false;
    a.animation=G.wx?.ally?.open?'joint_attack':'heavy';
    a.sequence=G.frame;
    emit('heavy',{part:'lift'});
  }
  const HEAVY=C.heavy;
  // 설계표 한 줄을 판정, 이동, 그림이 함께 읽는 한 번의 휘두름으로 바꾼다.
  function heavyDef(base,row,extra) {
    const {special}=row,ends=[];
    row.ticks.reduce((sum,n)=>(ends.push(sum+n),sum+n),0);
    return {...base,launch:0,hop:0,dive:false,slam:false,spin:false,grab:false,pull:0,dash:0,teleport:false,bolt:0,
      ...special,frames:base.frames,lift:row.lift,fall:row.fall,wind:row.lift+row.fall,active:row.active,
      rec:row.sink+row.recover,chainAt:row.chainAt,ends,dmg:row.dmg,kb:row.kb,stop:row.hitstop,advance:row.advancePx,...extra};
  }
  // 평타와 모아치기가 모두 이 표를 쓴다. 공격 속도로 다시 나누지 않는다.
  function heavyAttack(a,level) {
    const p=G.player,id=p.maul?'maul':p.hammers[p.active],rows=HEAVY.swing[id]||HEAVY.swing.blade;
    const row=level?HEAVY.swing.charge[level-1]:rows[Math.min(a.step,rows.length-1)];
    const base=hammer().combo[p.maul?Math.min(a.step,hammer().combo.length-1):a.step],tool=ragTool(p);
    const arc=combatSize('arc');
    a.level=level;
    a.finished=!!level || a.step===(p.maul?2:hammer().combo.length-1);
    // 뇌각추는 끌어오기, 띄우기, 찍기가 차례로 이어진다.
    const motion=p.maul?(level?['','drive','rise','slam'][level]:['swing','rise','slam'][a.step]):base.motion;
    a.def=heavyDef(base,row,{maul:p.maul,motion,arc,reach:tool.length+20,
      up:Math.max(arc-PLAYER_SIZE,tool.length-PLAYER_SIZE*.5),
      dmg:Math.round(row.dmg*(level && p.maul?1.15:1))});
    const extra=(has('spotlight') && isBossRoom()?18:0)+(has('firstblow') && !G.firstBlowUsed?95:0);
    a.def.reach+=extra;
    const {special}=row;
    a.swing=level || special.slam || special.dive?'heavy':special.spin || special.launch?'whirl':
      special.dash || special.hop || special.pull || special.grab || p.maul || a.running?'lunge':p.onGround?'heavy':'whirl';
    a.extraReach=(level&&!p.maul?level*6:0)+extra;
  }
  // 버튼을 놓는 순간의 단계로 바꾼다. 들어 올린 자세는 그대로 이어진다.
  function releaseHold(a) {
    const p=G.player;
    a.holding=false;
    const at=HEAVY.chargeThresholds;
    const level=p.charge>=at[2]?3:p.charge>=at[1]?2:p.charge>=at[0]?1:0;
    if(!level) return;
    heavyAttack(a,Math.min(3,level+(a.bonus?1:0)));
    a.t=Math.max(a.t,a.def.lift-1);
  }
  // 마술사의 '반으로 자르기' 동안에는 망치가 떨어져 있는 상반신에서 나갑니다.
  const striker = () => G.player;
  function strikeBox(p, def, pad) {
    const reach = def.reach + pad, at = p;
    p = at;
    return { x: p.facing > 0 ? p.x - M.inset - pad : p.x + M.inset + pad - reach, y: p.y - p.h - def.up - pad, w: reach, h: p.h + def.up + pad * 2 };
  }
  function updateAttack() {
    const p = G.player, a = p.attack;
    if (!a) return;
    const d = a.def;
    // 머리 위에서 멈춘 동안에는 시간이 가지 않는다. 놓으면 그 자리에서 떨어진다.
    if(a.holding && !p.prev.attack) a.holding=false;
    if(!a.holding || a.t<d.lift-1) a.t++;
    const pose=attackFrame(p,a);
    if(a.t===d.lift) emit('heavy',{part:'wind'});
    if(a.t===d.wind+d.active+a.def.ends[9]-a.def.ends[7]) emit('heavy',{part:'drag'});
    const lastHead=a.head;
    a.head=p.headAt=headOf(p,pose);
    if (pose.impact && a.t===d.wind) {
      if(p.micReady) { p.micReady=false; wave(p.x,p.facing,6,10,true); }
      if(p.cheerReady) { p.cheerReady=false; replay({x:p.x,y:p.y},{id:p.hammers[p.active],h:p.h,step:a.step,def:d,facing:p.facing},22); }
      if(p.warm && a.level) {
        p.warm=false;
        for(const dir of [-1,1]) { wave(p.x,dir,7,10,true); G.waves[G.waves.length-1].bell=true; }
      }
      const stroke=p.lastSwing={def:d,step:a.step,id:p.hammers[p.active],facing:p.facing,h:p.h};
      if(p.afterSpot) { replay(p.afterSpot,stroke,24); p.afterSpot=null; }
      if(has('combo') && G.hits>=20 && a.finished) replay({x:p.x,y:p.y},stroke,16);
      if(has('nightowl') && p.hp<=p.max/2) reflectInCircle(p.x,p.y-18,92);
      if(has('lastsong') && p.hp<=p.max*.3 && a.finished) for(const dir of [-1,1]) wave(p.x,dir,7,16,true);
      if(a.level>=2) reflectInCircle(p.x,p.y-20,d.reach);
      if(!a.maul && a.level===3) for(const dir of [-1,1]) wave(p.x,dir,6,14,true);
      if((a.level || a.maul && d.slam) && p.onGround) bellWaves(p);
      if(a.maul && d.slam && !p.onGround) p.vy=MAX_FALL;
      if(a.level && p.stored) {
        shoot(p.x+p.facing*Math.min(48,d.reach),p.y-20,p.facing*10,0,
          {...p.stored,fromStore:true,x:p.x+p.facing*38,y:p.y-20,vx:p.facing*10,vy:0,life:100});
        p.stored=null;
      }
      if (d.teleport) {
        const f = nearestFoe(p.x, p.y - 20);
        if (f && Math.hypot(f.x - p.x, f.y - p.y) < 240) {
          G.fx.push({ type: 'burst', x: p.x, y: p.y - 20, r: 60, t: 14, life: 14, color: hammer().color });
          p.blinkTarget=clamp(f.x-p.facing*30,30,G.layout.width-30);
          p.blinkTicks=5;
          p.facing = Math.sign(f.x - p.x) || p.facing;
          p.vy = -5; p.onGround = false;
          G.fx.push({ type: 'burst', x: p.x, y: p.y - 20, r: 60, t: 14, life: 14, color: hammer().color });
        }
      }
      if (d.hop) { p.vy = d.hop; p.onGround = false; }
      else if (!p.onGround && !(a.maul && d.slam)) p.vy = Math.min(p.vy, -1.6);
      if (d.bolt) {
        const f = nearestFoe(p.x, p.y - 20);
        if (f && Math.hypot(f.x - p.x, f.y - p.y) < 260) bolt(f, d.bolt);
      }
      if (a.finished && has('finisher')) { wave(p.x + p.facing * 24, p.facing, 6, 18 * power(), true); }
      G.show?.impact(a);
    }
    // 되치기는 누른 순간부터 망치가 땅에 닿을 때까지 받아 줍니다.
    if (a.t >= HEAVY.reflectFrom && a.t < d.wind + d.active) reflectInBox(strikeBox(p, d, 4 + (hammer().reflectPad || 0)));
    if (pose.active && a.t >= d.wind && a.t < d.wind + d.active) {
      const at=striker(),tool=ragTool(p),shape=tool.blades[pose.weaponFrame];
      const x=p.x+p.facing*pose.anchor.x,y=p.y+pose.anchor.y;
      const contact=f=>{
        const target=body(f);
        if(d.spin && circleHits(at.x,at.y-20,d.reach,target))
          return {x:f.x,y:f.y-f.h/2};
        const left=p.facing>0?target.x-x:x-target.x-target.w;
        for(const [row,l,r] of shape.spans){
          if(y+row<target.y || y+row>=target.y+target.h) continue;
          if(left<r+a.extraReach && left+target.w>l)
            return {x:x+p.facing*Math.max(l,left),y:y+row};
        }
        // 지난 틱의 망치 머리와 지금 머리 사이도 훑어, 빠른 낙하가 상대를 건너뛰지 않게 한다.
        const from=lastHead||a.head,far=Math.hypot(a.head.x-from.x,a.head.y-from.y);
        for(let i=0,n=Math.ceil(far/C.engine.sweepStep);i<=n;i++){
          const k=n?i/n:1,hx=from.x+(a.head.x-from.x)*k,hy=from.y+(a.head.y-from.y)*k;
          if(circleHits(hx,hy,a.head.r,target)) return {x:clamp(hx,target.x,target.x+target.w),y:clamp(hy,target.y,target.y+target.h)};
        }
        return null;
      };
      for (const f of G.party?.near(G.foes) || G.foes) {
        const point=f.hp>0 && !a.hitTargets.has(f) && contact(f);
        if (point) {
          a.hitTargets.add(f);
          bracePlayer(p);
          if(f.guest) {      // 시청자 추랑이(party/stage.js). 첫 타 보너스나 코너 효과는 쓰지 않는다
            a.contactPoint=point; f.liveHit(f,0,p.facing);
            emit('contact',{target:f,dir:p.facing,ms:50,maul:!!a.maul,sheetHit:true}); emit('hit',{heavy:a.finished});
            if(G.wx?.scene) return;
            continue;
          }
          G.firstBlowUsed=true;
          if(has('power') && !a.shard) {
            a.shard=true;
            shoot(f.x+p.facing*(f.w/2+10),f.y-f.h/2,p.facing*7,0,{friendly:true,dmg:10,life:26,text:'파편',shard:true});
          }
          const beforeHit=f.hp;
          a.contactPoint=point;
          damageFoe(f, d.dmg * power() * (a.rush ? 1.4 : 1) * (a.just ? JUST.mul : 1) * (G.show?.blow(a) ?? 1), p.facing, d.kb);
          if(G.wx?.scene) return; // 무릎을 꿇힌 타격 뒤에는 뇌각추 반동과 추가타를 남기지 않는다.
          if(a.maul) maulHit(a,f);
          G.show?.struck(a,f,point);
          if(!a.drained && f.hp<beforeHit && (p.encore===1 && a.just || p.encore===2 && a.level)) {
            a.drained=true;
            p.hp=Math.min(p.max,p.hp+(p.encore===1?8:a.level*2));
            if(p.encore===2) p.dashCd=0;
            flare(p.x,p.y-20,3,60);
          }
          // 끌어당기기: 판정 안의 적을 라그 쪽으로 당깁니다(너무 가까우면 멈춤).
          if (d.pull && f.hp > 0) {
            const gap = Math.abs(p.x - f.x) - 30;
            if (gap > 0 && !f.boss && !f.heavy) { f.flight=null; f.vx=Math.sign(p.x-f.x)*Math.min(gap,d.pull)*.23; }
          }
          if (d.grab && f.hp > 0) {
            if(!f.boss && !f.heavy) { f.flight=null; f.vx=(p.x+p.facing*26-f.x)*.15; }
            if (!f.onGround) f.vy = 9;
            f.stun = Math.max(f.stun, 24);
          }
          // 띄우기: 적을 공중으로 올립니다. 떨어지는 동안 다시 맞힐 수 있습니다.
          if (d.launch && !f.heavy && !(f.boss && a.maul) && !(a.maul && a.level===2) && f.hp > 0) { f.vy = d.launch; f.onGround = false; f.stun = Math.max(f.stun, 26); }
          if (d.slam && f.hp > 0) {
            // 떠 있는 적을 내려치면 바닥으로 꽂힙니다(튕겨 오르면 추가타).
            if (!d.launch && !f.boss && !f.onGround) f.vy = 10;
            if(!p.onGround && f.onGround) ragLayer(p,'ground',point.x,f.y);
          }
          if(!f.boss && f.flight && (a.level || a.finished)) {
            f.vy=a.maul && d.slam ? 10 : -1.8;
            if(a.running && a.finished && evolved(3) && f.hp>0) {
              f.flight=null; f.vx=p.vx; f.vy=p.vy=-8; f.onGround=p.onGround=false;
              p.jumps=0; p.dashCd=0;
              if(evolved(6)) for(const o of G.linked||[]) {
                if(o===f || o.hp<=0 || o.linkUntil<G.frame) continue;
                wire(f,o); o.flight=null; o.vy=-8; o.vx=(f.x-o.x)/14; o.onGround=false; o.stun=24;
              }
            }
          }
          if(!f.boss) emit('contact',{target:f,dir:p.facing,ms:a.level?70:(a.finished||d.slam||d.launch||f.flight)?50:40,maul:!!a.maul,sheetHit:true});
          if (a.finished || d.slam) G.quake = Math.max(G.quake, 9);
          if(f.hp<beforeHit){
            ragLayer(p,'flash',point.x,point.y);
            // 히트스톱은 한 번 휘두를 때 첫 적중에만 건다.
            if(!a.stopped && G.wx?.hunt) G.wx.stop=Math.max(G.wx.stop||0,d.stop);
            if(!a.stopped && !G.wx?.hunt){
              p.stop=d.stop; p.stopUnlock=G.frame+C.sword.lock;
              emit('huntKick',{dir:p.facing,mass:p.maul?M.mass[13]:M.hammer[p.hammers[p.active]],vertical:d.slam?C.huntFX.vertical:C.huntFX.low});
            }
          }
          if(!a.stopped) { a.stopped=true; emit('heavy',{part:'contact'}); }
          emit('hit', { heavy: a.finished });
        }
      }
    }
    if (G.party && p.onGround && a.t === d.wind + d.active && !a.hitTargets.size && (d.slam || a.finished || a.level)) G.party.pound(a.head.x);   // 맨바닥을 치면 관람석이 울린다
    if (d.dive && a.t === d.wind + d.active && !p.onGround) { p.plunge = true; p.vy = C.footwork.plunge; }
    const done = a.t >= d.wind + d.active + d.rec;
    const F=C.footwork, free=d.ends[9];
    const canChain = a.t >= Math.min(d.chainAt, free+F.chain);
    // 되찾는 동작은 달리거나 뛰어서 바로 끊고 빠져나갈 수 있다.
    const leave = a.t >= free+F.cancel && !p.attackBuf && (p.prev.jump || p.prev.left!==p.prev.right);
    if (p.attackBuf > 0 && !p.plunge && canChain && !a.finished) startAttack(a.step + 1);
    else if (done || leave) {
      p.combo = a.finished ? 0 : a.step + 1;
      p.comboWindow = 20;
      p.attack = null; p.headAt = null;
    }
  }
  // 망치 머리의 중심. 충돌, 모으기 불빛, 궤적이 같은 점을 쓴다.
  function headOf(p,pose) {
    const tool=ragTool(p),i=pose.weaponFrame,r=tool.length*.24;
    const tx=tool.tips[i][0]-tool.grips[i][0],ty=tool.tips[i][1]-tool.grips[i][1],k=1-r/(Math.hypot(tx,ty)||1);
    return {x:p.x+p.facing*(pose.anchor.x+tx*k),y:p.y+pose.anchor.y+ty*k,r};
  }

  function bolt(f, dmg) {
    G.fx.push({ type: 'bolt', x: f.x, y: f.y - f.h / 2, t: 14, life: 14 });
    G.fx.push({ type: 'sig', id: 'zap', x: f.x, y: GROUND - 2, size: 110, t: 14, life: 14 });
    damageFoe(f, dmg * power(), 0, 0);
    if (!f.boss) f.stun = Math.max(f.stun, 20);
    emit('bolt');
  }

  // 스킬을 화려하게: 해머마다 빛기둥·충격 고리·반짝이·초승달을 겹쳐 터뜨립니다.
  function flair(id, x, y, dir, big) {
    const hc = HAMMERS[id].color, f = G.fx, k = big ? 1.6 : 1;
    const shock = (r, life, color) => f.push({ type: 'shock', x, y: GROUND - 2, r: r * k, t: life, life, color: color || hc });
    const sprite = (row, size) => { f.push({ type: 'sig', id, x, y: GROUND - 2, size: size * k, t: 48, life: 48 }); };
    const embers = (n, spread, up, color, fall) => f.push({ type: 'embers', x, y: y, n: Math.round(n * k), spread: spread * k, up, fall, color: color || hc, t: 40, life: 40 });
    if (id === 'blade') {
      sprite(0, 260); shock(150, 26);
      embers(20, 90, 70, '#ffd24a');
    } else if (id === 'ember') {
      sprite(1, 280); shock(110, 24, '#ff9a3a'); embers(24, 60, 110, '#ff9a3a');
    } else if (id === 'frost') {
      sprite(2, 260); shock(130, 30, '#bfeaff');
      embers(24, 120, 90, '#e6f8ff', 1);
    } else if (id === 'storm') {
      sprite(3, 280); shock(120, 18, '#d8f3ff');
      embers(18, 80, 80, '#fff7a8');
    } else if (id === 'wilds') {
      sprite(0, 170, 'b'); embers(8, 40, 40, '#9be37a', 1);
    } else if (id === 'gong') {
      sprite(1, 330, 'b'); shock(170, 28, '#ffe9a0');
      embers(24, 160, 60, '#ffd45c');
    } else if (id === 'bastion') {
      sprite(2, 230, 'b'); shock(100, 22, '#d9f2c4');
      embers(14, 60, 50, '#c4e6ad');
    } else if (id === 'reed') {
      sprite(3, 210, 'b'); shock(90, 20, '#aef7e6'); embers(14, 60, 60, '#aef7e6');
    } else {
      shock(90, 20); embers(16, 60, 60);
    }
  }

  // 물에 젖으면 스킬이 엉뚱한 쪽으로 나갑니다(방향이 자주 뒤집힘).
  function wetSlip() {
    const p = G.player;
    if (G.wet > 0 && rng() < 0.6) { p.facing = -p.facing; G.fx.push({ type: 'num', x: p.x, y: p.y - 70, text: '미끌!', t: 40, color: '#8fd8ff' }); }
  }
  function useSkill() {
    wetSlip();
    const p = G.player, id = p.hammers[p.active], s = HAMMERS[id].skill;
    p.skillCd[id] = Math.round(s.cd * (has('haste') ? 0.65 : 1) * (conceptIs('skill') ? 0.6 : 1));
    p.attack = null;
    p.cast = { id, t: 0, wind:s.wind||M.quick };
    const managed = p.cast.fieldManaged = skills.cast(id, 1);
    emit('skill');
    const hc = HAMMERS[id].color;
    G.fx.push({ type: 'banner', text: HAMMERS[id].skill.name, color: hc, t: 64, life: 64 });
    if (!managed) {
      G.fx.push({ type: 'burst', x: p.x, y: p.y - 20, r: 70, t: 18, life: 18, color: hc });
    }
    if (rng() < 0.4) G.fx.push({ type: 'num', x: p.x, y: p.y - 92, text: TAUNT[Math.floor(rng() * TAUNT.length)], t: 110, color: '#ff9db5' });
    if (!managed && id === 'reed') { G.fx.push({ type: 'burst', x: p.x, y: p.y, r: 46, t: 14, life: 14, color: hc }); flair('reed', p.x, p.y, p.facing); }
    if (id === 'reed') { p.vy = -9.2; p.onGround = false; p.plunge = true; p.cast = null; p.invuln = Math.max(p.invuln, 20); }
    if (id === 'bastion') p.guardAura = 150; // 방어 판정은 누르는 즉시 시작한다.
    if (G.hype > 0) superMove(id);
  }
  // 두 번째 스킬(C): 해머마다 모양이 다른 짧은 기술입니다.
  function useSkill2() {
    wetSlip();
    const p = G.player, id = p.hammers[p.active], s = HAMMERS[id].skill2, hc = HAMMERS[id].color;
    p.skillCd[id + '2'] = Math.round(s.cd * (has('haste') ? 0.65 : 1) * (conceptIs('skill') ? 0.6 : 1));
    if (G.mission && G.mission.state === 'on' && G.mission.id === 'skill2') missionDone();
    p.attack = null; p.invuln = Math.max(p.invuln, 14);
    emit('skill');
    G.fx.push({ type: 'banner', text: s.name, color: hc, t: 56, life: 56 });
    p.cast={id,t:0,wind:M.quick,second:true,push:M.rushSkill[id]||0};
  }
  function releaseSecond(id) {
    const p=G.player, dir=p.facing, hc=HAMMERS[id].color;
    if (skills.cast(id, 2)) return;
    const sigFx = { type: 'sig', id: id + '2', dir, x: p.x, y: GROUND - 2, size: 230, t: 44, life: 44 };
    G.fx.push(sigFx);
    const hit = (f, dmg, kb, stun) => { damageFoe(f, dmg * power(), Math.sign(f.x - p.x) || dir, kb); if (f.hp > 0 && stun) { if (f.boss) f.poise = (f.poise || 0) + 1; else f.stun = Math.max(f.stun, stun); } };
    const near = (r) => G.foes.filter((f) => f.hp > 0 && circleHits(p.x, p.y - 20, r, body(f)));
    const sh = (r, color) => G.fx.push({ type: 'shock', x: p.x, y: GROUND - 2, r, t: 26, life: 26, color: color || hc });
    const em = (n, spread, up, color) => G.fx.push({ type: 'embers', x: p.x, y: p.y - 20, n, spread, up, color: color || hc, t: 40, life: 40 });
    if (id === 'blade') {
      for (const f of near(95)) hit(f, 22, 7, 20);
      reflectInCircle(p.x, p.y - 20, 95);
      sh(130, '#ffd24a'); sh(80, '#fff4cc'); em(24, 80, 60, '#ffd24a');
      G.fx.push({ type: 'crescent', x: p.x + 20, y: p.y - 22, r: 60, dir: 1, color: '#ffe9a8', t: 12, life: 12 });
      G.fx.push({ type: 'crescent', x: p.x - 20, y: p.y - 22, r: 60, dir: -1, color: '#ffe9a8', t: 12, life: 12 });
      G.quake = Math.max(G.quake, 8);
    } else if (id === 'reed') {
      p.invuln = Math.max(p.invuln, 24);
      for (const f of G.foes) if (f.hp > 0 && f.y - 0 > p.y - 70 && (f.x - p.x) * dir > 0 && (f.x - p.x) * dir < 150) hit(f, 16, 6, 30);
      sh(100); em(20, 60, 40, '#aef7e6');
    } else if (id === 'storm') {
      const list = G.foes.filter((f) => f.hp > 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).slice(0, 4);
      sigFx.pts = list.map((f) => ({ x: f.x, y: f.y - (f.h || 30) / 2 }));
      for (const f of list) { bolt(f, 14); if (f.hp > 0 && !f.boss) f.stun = Math.max(f.stun, 50); }
      sh(110, '#d8f3ff'); em(20, 80, 70, '#fff7a8');
    } else if (id === 'bastion') {
      p.guardAura = 120;
      for (const f of G.foes) if (f.hp > 0 && (f.x - p.x) * dir > -10 && (f.x - p.x) * dir < 90 && Math.abs(f.y - p.y) < 60) hit(f, 20, 8, 25);
      reflectInCircle(p.x + dir * 30, p.y - 20, 80);
      sh(90, '#c4e6ad'); G.fx.push({ type: 'crescent', x: p.x + dir * 24, y: p.y - 22, r: 48, dir, color: '#d9f2c4', t: 14, life: 14 });
    } else if (id === 'frost') {
      for (const f of near(190)) { damageFoe(f, 8 * power(), 0, 0); if (f.hp > 0) { if (f.boss) f.poise = (f.poise || 0) + 2; else f.stun = Math.max(f.stun, 130); } }
      sh(190, '#bfeaff'); sh(110, '#ffffff'); em(32, 140, 80, '#e6f8ff');
    } else if (id === 'wilds') {
      for (const f of near(130)) { hit(f, 10, 9, 40); if (f.hp > 0 && !f.boss) f.vy = -4; }
      addTension(12);
      sh(140, '#9be37a'); em(22, 100, 60, '#c4e6ad');
      G.quake = Math.max(G.quake, 10);
    } else if (id === 'gong') {
      reflectInCircle(p.x, p.y - 20, 420);
      for (const f of G.foes) if (f.hp > 0) { if (f.boss) f.poise = (f.poise || 0) + 1; else f.stun = Math.max(f.stun, 60); }
      sh(100, '#ffd45c'); sh(200, '#ffe9a0'); sh(300, '#fff4cc'); em(30, 160, 60, '#ffd45c');
      G.quake = Math.max(G.quake, 10);
    }
  }
  // 필살기: 하이라이트를 모두 태워 화면 안의 적을 한꺼번에 띄우고 칩니다.
  function superMove(id) {
    const p = G.player, hc = HAMMERS[id].color, dmg = SUPER.dmg * power();
    G.hype = 0; G.supers = (G.supers || 0) + 1;
    if (G.mission && G.mission.id === 'super') missionDone();
    clip('super', '필살 ' + HAMMERS[id].skill.name + '로 화면 정리');
    p.invuln = Math.max(p.invuln, SUPER.invuln);
    G.fx.push({ type: 'banner', text: '필살! ' + HAMMERS[id].skill.name, color: '#ffe45c', t: 90, life: 90 });
    G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: SUPER.range * 0.6, t: 26, color: hc });
    G.fx.push({ type: 'burst', x: p.x, y: p.y - 20, r: 160, t: 26, life: 26, color: '#ffe45c', spokes: 24 });
    flair(id, p.x, p.y - 20, p.facing, true);
    for (const f of G.foes) {
      if (f.hp <= 0 || Math.abs(f.x - p.x) > SUPER.range) continue;
      damageFoe(f, dmg, Math.sign(f.x - p.x) || p.facing, 6);
      if (f.hp > 0 && !f.boss) { f.vy = -7.5; f.onGround = false; f.stun = Math.max(f.stun, 45); }
      if (f.boss) f.poise = (f.poise || 0) + 3;
      G.fx.push({ type: 'sig', id: 'zap', x: f.x, y: f.y + 12, size: 110, t: 22, life: 22 });
    }
    G.quake = Math.max(G.quake, 20);
    emit('super', { x: p.x, y: p.y });
  }
  function updateCast() {
    const p = G.player, c = p.cast;
    if (!c) return;
    const s = HAMMERS[c.id].skill;
    c.t++;
    if(c.second) {
      if(c.t===c.wind) releaseSecond(c.id);
      if(c.t>=c.wind+M.castHold) p.cast=null;
      return;
    }
    if(c.id==='bastion' && c.t===c.wind) flair('bastion',p.x+p.facing*20,p.y-30,p.facing);
    if (c.fieldManaged) { if (c.t >= s.wind + s.rec) p.cast = null; return; }
    if (c.id === 'ember' && c.t === s.wind) {
      const x = p.x + p.facing * 110, y = GROUND - 10;
      for (const f of G.foes) if (f.hp > 0 && circleHits(x, y, 70, body(f))) damageFoe(f, 28 * power(), Math.sign(f.x - x) || 1, 6);
      flair('ember', x, y, p.facing);
      G.quake = Math.max(G.quake, 12);
      emit('boom');
    }
    if (c.id === 'frost' && c.t === s.wind) {
      for (const f of G.foes) {
        if (f.hp <= 0 || !circleHits(p.x, p.y - 20, 110, body(f))) continue;
        damageFoe(f, 14 * power(), Math.sign(f.x - p.x) || 1, 0);
        if (f.boss) f.poise += 2; else if (f.hp > 0) f.stun = Math.max(f.stun, 60);
      }
      flair('frost', p.x, p.y - 20, p.facing);
      G.quake = Math.max(G.quake, 6);
      emit('boom');
    }
    if (c.id==='wilds') {
      const x1=HEAVY.swing.skills.wildsX,late=c.t===s.wind+x1.wave.afterContact;
      if(c.t===s.wind || late) {
        const row=late?x1.wave:x1,box=strikeBox(p,{reach:late?x1.wave.reach:ragTool(p).length+20,up:40},0);
        for(const f of G.foes) if(f.hp>0 && overlap(box,body(f))) damageFoe(f,row.dmg*power(),p.facing,row.kb);
        if(late) flair('wilds',box.x+box.w/2,p.y-24,p.facing);
        G.quake=Math.max(G.quake,late?6:9);
        emit('hit',{heavy:!late});
      }
    }
    if (c.id === 'gong' && c.t === s.wind) {
      for (const f of G.foes) {
        if (f.hp <= 0) continue;
        damageFoe(f, 6 * power(), Math.sign(f.x - p.x) || 1, 0);
        if (f.boss) f.poise += 2; else if (f.hp > 0) f.stun = Math.max(f.stun, 80);
      }
      reflectInCircle(p.x, p.y - 20, 400);
      flair('gong', p.x, p.y - 20, p.facing);
      G.quake = Math.max(G.quake, 14);
      emit('boom');
    }
    if (c.t >= s.wind + s.rec) p.cast = null;
  }

  function doSwap(slot) {
    const p = G.player, m=G.wx;
    if(m?.ending && !m.practice) return;
    const brace=!slot && p.curse===5 && !p.ownsMaul && p.hammers.length===1 && m?.cue?.id==='ride';
    const maul=slot===2 || (!slot && p.ownsMaul && !p.maul && p.active===p.maulBase);
    const target=maul?p.active:slot===1?0:p.hammers.length===1?0:1-p.active;
    if((maul && !p.ownsMaul) || (!brace && maul===p.maul && target===p.active)) return;
    if(m?.hunt) {
      m.bat=null; m.buffer=m.load=m.cd=0;
      if(p.curse===5 && m.cue?.id==='ride') m.parry=m.autoCash=true;
      if(m.practice) p.attackBuf=0;
    }
    if(evolved(2)) {
      replay({x:p.x,y:p.y},p.lastSwing,18);
      if(evolved(7) && p.afterSpot && p.lastSwing) {
        replay(p.afterSpot,{...p.lastSwing,facing:-p.lastSwing.facing},30);
        p.afterSpot=null;
      }
    }
    p.charge=p.charged=p.attackBuf=0;
    p.motion=p.loading=p.diveMotion=null; p.brake=0;
    p.active=target; p.maul=maul;
    p.swapAt=G.frame;
    G.fx.push({type:'weaponStroke',x:p.x,y:p.y,h:p.h,id:p.hammers[p.active],maul,
      facing:p.facing,t:C.actorTiming.swap,life:C.actorTiming.swap});
    if(maul) G.fx.push({type:'maulSwap',x:p.x,y:p.y-24,dir:p.facing,t:15});
    const cooldown=p.ownsMaul?Math.max(1,Math.round(C.maulSwapMs*.06)):SWAP_CD;
    p.swapCd=has('swap')?Math.ceil(cooldown/2):cooldown;
    if(p.encore===0 && p.hp>3 && !m?.ending) {
      p.hp-=3;
      for(const dir of [-1,1]) {
        wave(p.x,dir,9,18*power(),true);
        G.waves.at(-1).bell=true;
      }
      emit('bolt');
    }
    p.attack = null; p.cast = null; p.combo = 0; p.plunge = false; p.guardAura = 0;
    const dmg=18*power();
    if(has('swap')) {
      wave(p.x,-p.facing,7,16,true);
      wave(p.x,p.facing,7,16,true);
    }
    for (const f of G.foes) if (f.hp > 0 && circleHits(p.x, p.y - 20, 64, body(f))) {
      const dir=Math.sign(f.x-p.x)||1;
      if(m?.hunt) {
        if(m.cue?.id!=='ride' || p.curse===5) G.wilds.swapHit(dir);
      } else {
        const end=G.circuit?.slice().reverse().find(o=>o!==f && o.hp>0 && o.markUntil>=G.frame);
        damageFoe(f,dmg,!maul && end?Math.sign(end.x-f.x)||dir:dir,!maul && end?9:5);
        if(maul) electrify(f);
      }
    }
    reflectInCircle(p.x, p.y - 20, 64);
    G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: 68, t: 20, color: hammer().color });
    G.fx.push({ type: 'num', x: p.x, y: p.y - 66, text: maul?"뇌각추!":HAMMER_QUOTE[p.hammers[p.active]], t: 90, color: hammer().color });
    if (rng() < 0.3) G.fx.push({ type: 'num', x: p.x, y: p.y - 92, text: TAUNT[Math.floor(rng() * TAUNT.length)], t: 110, color: '#ff9db5' });
    if(p.curse!==5 && (!p.shieldSwapUntil || G.frame>=p.shieldSwapUntil)) { p.shieldSwapUntil=G.frame+30; p.invuln = Math.max(p.invuln, 18); }
    emit('swap');
  }

  function updatePlayer(input) {
    const foot=G.player.x;
    const p = G.player;
    const press = {};
    // taps: 지난 처리 뒤 새로 눌린 버튼. 타격 정지 중에 뗐다 다시 눌러도 살아남습니다.
    for (const k in NO_INPUT) press[k] = (input[k] && !p.prev[k]) || !!(input.taps && input.taps.has(k));
    p.prev = Object.assign({}, input);

    for (const k of ['invuln', 'dashCd', 'swapCd', 'jumpBuf', 'attackBuf', 'comboWindow', 'guardAura', 'drop', 'hurtPose', 'padT', 'justT', 'sneakerT', 'bPower', 'bHaste', 'dSlow', 'dWeak', 'dFragile', 'dFlip', 'dSilence']) if (p[k] > 0) p[k]--;
    for (const id in p.skillCd) if (p.skillCd[id] > 0) p.skillCd[id]--;
    iFrames(p);
    if (p.comboWindow === 0 && !p.attack) p.combo = 0;

    if (p.guardAura > 0) {
      reflectInCircle(p.x, p.y - 20, 36);
    }

    const dir = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * (p.dFlip > 0 ? -1 : 1);
    const pending=p.pending||(p.pending={});
    for(const key of ['dash','skill','skill2','swap','mainSlot','maulSlot']) {
      if(press[key]) {
        if(['swap','mainSlot','maulSlot'].includes(key)) pending.swap=pending.mainSlot=pending.maulSlot=0;
        pending[key]=BUFFER;
      } else if(pending[key]>0) pending[key]--;
      press[key]=pending[key]>0;
    }
    if(!p.attackBuf) p.charged=0;
    const spd = (p.encore===2 && p.charge>0 ? .5:1) * C.playerSpeed * (hammer().speed/3.3) * (p.bHaste > 0 ? 1.3 : 1) * (p.dSlow > 0 ? 0.7 : 1);
    if (press.jump) { p.jumpBuf=BUFFER; p.jumpDown=!!input.down; }
    if(!G.wx || G.wx.practice) {
      // 첫 누름은 즉시 연타에 넘기고 길게 유지한 입력만 별도로 방출한다.
      if(press.attack) { p.attackDown=!!input.down; p.attackBuf=BUFFER; p.charge=0; p.charged=0; }
      if(input.attack && (press.attack || p.charge>0 || p.attackBuf>0) && !p.plunge && !p.cast) {
        for(let n=G.show?.chargeSteps()||1;n>0;n--) {
          p.charge++;
          const step=HEAVY.chargeThresholds.indexOf(p.charge);
          if(step>=0) {
            emit('clank',{level:step+1});
            if(p.headAt) ragLayer(p,'flash',p.headAt.x,p.headAt.y);
          }
        }
        if(p.charge>=M.chargeFull && evolved(5) && !p.stored) {
          const s=G.shots.find(s=>s.reply && s.life>0 && Math.hypot(s.x-p.x,s.y-p.y+20)<112);
          if(s) { p.stored={...s}; s.life=0; flare(p.x,p.y-20,2,64); }
        }
      } else if(p.charge) {
        if(p.attack?.holding) releaseHold(p.attack);
        else if(!input.attack && !p.attack && p.charge>=M.chargeFull) {
          p.charged=p.charge>=72?3:p.charge>=42?2:1;
          p.attackBuf=BUFFER;
        }
        p.charge=0;
      }
    }

    if(pending.dash===BUFFER) p.dashDir=dir;
    if (press.dash && p.dashCd === 0 && !p.dash) {
      pending.dash=0;
      if (dir || p.dashDir) p.facing=dir||p.dashDir;
      p.charge=p.charged=0; p.attackBuf=press.attack?BUFFER:0;
      p.dash = DASH_TIME; p.dashCd = p.sneakerT > 0 ? 0 : has('rush') ? DASH_CD >> 1 : DASH_CD; p.justDone = false;
      p.iFrameAt = G.frame; iFrames(p); // 무적 구간은 C.dodge.iFrameWindow가 정한다.
      p.attack = null; p.cast = null; p.plunge = false;
      emit('dash');
      if (!G.wx?.ending && has('dashcoin')) {
        addViewers(4);
        flare(p.x,p.y-14,0,38);
        reflectInCircle(p.x,p.y-18,48);
      }
      if (G.mission && G.mission.state === 'on' && G.mission.id === 'dashes' && ++G.mission.n >= 3) missionDone();
    }
    if(p.recoil && (--p.recoil.t<=0 || p.dash || p.hurtPose)) p.recoil=null;
    if(!p.swapCd && !p.dash && (press.mainSlot || press.maulSlot || press.swap)) {
      pending.swap=pending.mainSlot=pending.maulSlot=0;
      doSwap(press.mainSlot?1:press.maulSlot?2:undefined);
    }
    if (G.gx && G.gx.stolen && press[G.gx.stolen]) {   // 게이머에게 뜯긴 스킬
      pending[G.gx.stolen]=0; press[G.gx.stolen] = false;
      if (G.frame - (p.silMsgF || -99) > 30) { p.silMsgF = G.frame; G.fx.push({ type: 'num', x: p.x, y: p.y - 70, text: '스킬을 뜯겼어!', t: 36, color: '#ff8b9f' }); }
    }
    if ((press.skill || press.skill2) && p.dSilence > 0) {
      if (G.frame - (p.silMsgF || -99) > 30) { p.silMsgF = G.frame; G.fx.push({ type: 'num', x: p.x, y: p.y - 70, text: '채팅 금지!', t: 36, color: '#ff8b9f' }); }
    } else {
    if (press.skill && !G.wx?.ending && !p.cast && p.dash === 0 && !(p.skillCd[p.hammers[p.active]] > 0)) {
      pending.skill=0;
      if(has('haste')) { reflectInCircle(p.x,p.y-20,80); flare(p.x,p.y-20,3,120); }
      useSkill();
    }
    if (press.skill2 && !G.wx?.ending && !p.cast && p.dash === 0 && !(p.skillCd[p.hammers[p.active] + '2'] > 0)) {
      pending.skill2=0;
      if(has('haste')) { reflectInCircle(p.x,p.y-20,80); flare(p.x,p.y-20,3,120); }
      useSkill2();
    }
    }

    // 대시 중 공격: 대시를 끊고 그 속도 그대로 돌진 일격으로 이어집니다.
    if (p.dash > 0 && p.attackBuf>0 && p.dash < DASH_TIME - 1) { p.dash = 0; p.dashStrike = 16; }
    if (p.dashStrike > 0) p.dashStrike--;
    if (p.dash > 0) {
      p.dash--;
      p.vx = p.facing * DASH_SPEED;
      p.vy = -GRAVITY;
      if (has('dashcut')) reflectInCircle(p.x, p.y - 20, 22);
      if (p.dash === 0) {
        if(p.curse===3) p.sliding=8;
        else { p.vx *= Math.exp(-.35); p.coast=5; }
      }
    } else if(p.recoil?.lock>0) {
      // 맞부딪쳐 밀려나는 동안. 눌러 둔 다음 행동은 풀리자마자 나간다.
      p.vx=p.recoil.dir*p.recoil.push/C.clash.free;
      p.recoil.lock--;
    } else {
      const busy = p.attack || p.cast;
      const slip = G.wet > 0 || !!G.wx?.slick || !!G.party?.slick;      // 마지막 보스의 비누 바닥
      if(p.sliding>0) { p.sliding--; p.vx*=.96; }
      else if (p.coast>0 && !busy && !slip) {
        p.coast--; p.vx+=(dir*spd-p.vx)*(1-Math.exp(-.42));
        if(dir) p.facing=dir;
      } else if (dir && !busy) { p.facing = dir; 
        if(p.onGround && dir*p.vx<-2.4) G.fx.push({type:'dust',x:p.x,y:p.y,t:14,life:14,big:false}); // 급히 돌아설 때 먼지
        const grip=slip && p.onGround?.22:C.footwork.accel;
        p.vx += clamp(dir * spd - p.vx, -grip, grip); }
      else if (dir && busy && !p.onGround) p.vx += clamp(dir * spd - p.vx, -C.footwork.air, C.footwork.air);
      else {
        p.vx *= p.onGround ? (slip ? 0.97 : 0.7) : 0.92;
        if(p.onGround && Math.abs(p.vx)<C.footwork.rest) p.vx=0;   // 끝없이 줄어들기만 하면 선 뒤에도 걷는 그림이 남는다
      }

      if (p.onGround) { p.coyote = 7; p.jumps = 0; } else if (p.coyote > 0) p.coyote--;
      if (p.jumpBuf > 0) {
        const airMax = has('triple') ? 2 : 1;
        if ((input.down || p.jumpDown) && p.onGround && p.y < GROUND) { p.drop = 12; p.jumpBuf = 0; }
        else if (p.coyote > 0) { p.vy = -JUMP_V; p.coyote = 0; p.jumpBuf = 0; p.onGround = false; emit('jump'); }
        else if (p.jumps < airMax) { p.vy = -JUMP_V * 0.9; p.jumps++; p.jumpBuf = 0; emit('jump'); }
        if(!p.jumpBuf) {
          p.brake=0; p.plunge=false; p.diveMotion=null;
          if(p.cast) p.cast.detached=true;
        }
      }
      // 버튼을 일찍 떼면 낮게 뜁니다.
      if (!input.jump && p.vy < -3 && !p.plunge && p.hurtPose === 0 && !(p.padT > 0)) p.vy = -3;
      // 공중에서 ↓+공격: 망치를 아래로 내리꽂으며 떨어집니다.
      if (!p.charged && p.attackBuf > 0 && (input.down || p.attackDown) && !p.onGround && !p.attack && !p.cast && !p.plunge) {
        p.plunge = true; p.vy = C.footwork.plunge; p.attackBuf = 0;
        emit('swing', { heavy: true });
      }
      if (p.attackBuf > 0 && !p.attack && !p.cast && !p.plunge) {
        if (dir) p.facing = dir;
        startAttack(p.combo < (p.maul?3:hammer().combo.length) ? p.combo : 0);
      }
    }

    if (p.plunge && p.vy > -1) p.vy = C.footwork.plunge;
    if(p.blinkTicks>0) { // 점멸도 벽과 반대 방향 입력을 넘지 않는다.
      if(p.dash || !p.attack || p.hurtPose) p.blinkTicks=0;
      else {
        const dx=(p.blinkTarget-p.x)*.44;
        p.vx=dx*dir<0?0:safeStep(p,dx,G.foes);
        if(--p.blinkTicks===0) p.vx*=.5;
      }
    }
    if(!p.plunge) hammerStep(p,dir,input.down,spd);
    if(!p.dash && (p.attack || p.cast || p.plunge || p.loading)) {
      if(dir*p.vx<0) p.vx=0;
      if(p.onGround || p.blinkTicks || p.plunge) p.vx=safeStep(p,p.vx,G.foes);
    }
    const y0=p.y;
    physics(p, p.drop > 0);
    G.next?.ride(y0);      // 옆집 소파의 좌석
    if(p.plunge) {
      hammerStep(p,dir,input.down,spd);
      if(p.onGround) {
        bracePlayer(p);
        p.brake=M.hold;
        p.diveMotion=null;
        if(p.motion) p.motion.land=true;
      }
    }
    p.walking=p.onGround && !p.dash && !p.motion && !p.hurtPose && Math.abs(p.x-foot)>=(dir?C.footwork.rest:C.footwork.walkOut);
    p.roll=p.walking?groundStride(p,p.x-foot,PLAYER_SIZE):0;
    // 밟아 튀기: 내리꽂다 적 머리에 닿으면 치고 다시 튀어 오릅니다(2단 점프와 대시가 돌아옴).
    if (p.plunge && !p.onGround && p.vy > 0) {
      const feet = { x: p.x - 12, y: p.y - 14, w: 24, h: 18 };
      const f = G.foes.find((o) => o.hp > 0 && o.state !== 'spawn' && !o.forceHide && overlap(feet, body(o)));   // 숨은 보스는 밟지 않음
      if (f) {
        p.diveMotion=null;
        p.plunge = false; p.vy = -8.6; p.jumps = 0; p.dashCd = 0;
        p.invuln = Math.max(p.invuln, 10);
        if(G.wx?.field?.style==='skim' && f.kind==='wilds') G.wx.field.stomp=G.wx.t;
        G.hitSrc='pogo';
        damageFoe(f, 22 * power() * (has('pogo') ? 2 : 1), Math.sign(f.x - p.x) || p.facing, 3);
        G.hitSrc=null;
        if(G.wx?.scene) return;
        if (has('pogo')) {
          G.fx.push({ type: 'ring', x: p.x, y: p.y, r: 60, t: 16, color: '#ffe45c' });
          for (const o of G.foes) if (o !== f && o.hp > 0 && circleHits(p.x, p.y, 60, body(o))) damageFoe(o, 14 * power(), Math.sign(o.x - p.x) || 1, 4);
        }
        if (!f.boss && f.hp > 0) { f.vy = 6; f.stun = Math.max(f.stun, 30); }
        G.fx.push({ type: 'ring', x: p.x, y: p.y, r: 34, t: 12, color: hammer().color });
        G.fx.push({ type: 'spark', x: p.x, y: p.y, t: 10, color: hammer().color });
        emit('pogo');
        if (G.mission && G.mission.state === 'on' && G.mission.id === 'pogo') missionDone();
      } else if (G.party?.stomp(feet)) {
        p.diveMotion=null; p.plunge=false; p.vy=-8.6; p.jumps=0; p.dashCd=0; p.invuln=Math.max(p.invuln,10);
        emit('pogo');
        if(G.wx?.scene) return;
      }
    }
    // 착지 먼지: 공중에 있던 시간이 길었을수록 크게 튑니다.
    if (p.onGround) { if (p.airT > 8) G.fx.push({ type: 'dust', x: p.x, y: p.y, t: 18, life: 18, big: p.airT > 30 }); p.airT = 0; }
    else p.airT = (p.airT || 0) + 1;
    if (p.plunge && p.onGround) {
      p.diveHits=p.attack?.def.dive?p.attack.hitTargets:null;
      if(p.attack?.def.dive) p.attack=null;
      bellWaves(p);
      p.plunge=false; p.landAt=G.frame;
      ragLayer(p,'ground',p.x+p.facing*ragTool(p).length,p.y);
      emit('heavy',{part:'contact'});
      if (!skills.land()) {   // 용수철 도약 착지는 skills-c.js가 처리
      const drop=HEAVY.swing.plunge,seen=p.diveHits;
      let struck=false;
      for (const f of G.foes) if (f.hp > 0 && !seen?.has(f) && circleHits(p.x, p.y - 8, 62, body(f))) {
        struck=damageFoe(f, drop.dmg * power(), Math.sign(f.x - p.x) || 1, drop.kb) || struck;
        if(G.wx?.scene) return;
      }
      G.party?.quake(p.x, p.y - 8, 62);
      if (!struck) G.party?.pound(p.x);
      if(G.wx?.scene) return;
      if(struck) {
        if(G.wx?.hunt) G.wx.stop=Math.max(G.wx.stop||0,drop.hitstop); else p.stop=drop.hitstop;
      }
      reflectInCircle(p.x, p.y - 12, 62);
      settle(p,drop);
      // 낙하 충격파는 실제 발이 닿은 바닥에 고정한다.
      G.quake = 14;
      emit('boom');
      }
    }
    // 점프 패드: 바닥의 패드를 밟으면 높이 튀어 오릅니다(2단 점프도 돌아옴).
    if (p.onGround && p.y >= GROUND && G.layout.pads) {
      for (const x of G.layout.pads) {
        if (Math.abs(p.x - x) < PAD.w / 2 + 4) {
          p.vy = -PAD.launch; p.onGround = false; p.jumps = 0; p.padT = 40;
          G.fx.push({ type: 'ring', x, y: GROUND - 2, r: 30, t: 12, color: '#aef7e6' });
          G.fx.push({ type: 'dust', x, y: GROUND, t: 14, life: 14, big: false });
          emit('pad');
          break;
        }
      }
    }
    separate(p);
    updateAttack();
    updateCast();
  }
  // 회피 무적: 대시를 시작한 뒤 정해진 틱에만 켠다.
  function iFrames(p) {
    if (p.iFrameAt == null) return;
    const [from, to] = C.dodge.iFrameWindow, age = G.frame - p.iFrameAt;
    if (age > to) { p.iFrameAt = null; return; }
    if (age >= from) p.invuln = Math.max(p.invuln, 1);
  }
  // 라그와 추랑이가 한 점에 포개지지 않게 천천히 밀어낸다. 회피 중에는 몸을 통과한다.
  function separate(p) {
    if (!G.wx?.hunt || G.wx.scene || G.wx.ending || G.wx.ghost || p.dash > 0 || p.plunge || p.invuln > 0 && p.iFrameAt != null) return;
    const f = G.foes.find((o) => star(o.kind) && o.hp > 0);
    if (!f || p.y < f.y - f.h * .7 || f.y < p.y - p.h * .7) return;
    const gap = p.x - f.x, need = C.engine.separate - Math.abs(gap);
    if (need <= 0) return;
    const side = Math.sign(gap) || -f.dir;
    p.x = clamp(p.x + side * Math.min(need, C.engine.separateSpeed), 16, G.layout.width - 16);
  }

  // 착지한 망치를 눌러앉혔다가 되찾는다. 피해는 이미 주었으므로 판정은 비워 둔다.
  function settle(p,row) {
    const def=heavyDef(hammer().combo[0],row,{reach:ragTool(p).length,up:0,arc:combatSize('arc'),dive:false,slam:false});
    p.attack={step:0,def,t:def.wind,hitInstanceId:++G.hitSerial,hitTargets:new Set(G.foes),finished:true,level:0,
      maul:p.maul,extraReach:0,stopped:true,landed:true,animation:'heavy',sequence:G.frame};
  }
  function foeStroke(f,load,swing) {
    const mass=M.foe[f.kind]||M.light;
    const travel=M.advance[f.kind]?M.advance[f.kind]/mass:M.shotStep;
    const pose=weaponMotion(mass,load,swing,travel);
    const action=f.stroke||(f.stroke={});
    carry(f,action,pose,f.dir,[G.player]);
    if(f.kind==='runner') f.laneLength=Math.abs(safeStep(f,f.dir*(M.advance.runner-pose.offset),[])); // 전조도 같은 벽·발판에 닿는다.
    if(f.kind==='bow') f.launchX=f.x+safeStep(f,f.dir*(mass*travel-pose.offset),[G.player]);
    if(swing===1) f.motion={...pose,fixed:true};
  }
  function beginTell(f,s) {
    f.stroke={}; f.motion=null; f.laneLength=f.launchX=null;
    f.state='tell';
    if(f.kind==='bow') {
      const mouth=f.y-f.h+6;
      f.aimLock=f.scriptShot?[f.dir*4,0]:aim(f.x,mouth,3.1);
    }
    f.t=f.tellTotal=f.kind==='runner'?tellTicks(C.runnerMs):f.kind==='bow'?tellTicks(C.archerMs):s.tell;
    if(C.sprites.gear[f.kind]) f.t=f.tellTotal=tellTicks(f.t*1000/60);
    f.vx=0;
    if(f.kind==='runner'||f.kind==='bow') emit('tell');
  }
  function updateFoe(f) {
    if (f.iceT > 0 && f.hp > 0) { f.iceT--; return; }      // 시청자의 사진기에 찍혀 뛰던 자세로 멎었다
    if (f.snapT > 0 && --f.snapT & 1) return;      // 사진에 찍힌 졸개는 반만 움직인다
    const p = G.player, s = FOES[f.kind], dx = p.x - f.x, dist = Math.abs(dx), dy = p.y - f.y;
    if(f.state!=='tell' && f.state!=='act' && !(f.state==='rest' && G.frame<f.holdUntil)) f.motion=null;
    if (f.flash > 0) f.flash--;
    if (f.hurt > 0) f.hurt--;
    if (f.openGuard>0) f.openGuard--;
    if (f.heavy) { f.flight=null; f.juggleUntil=0; f.stun=f.reel>0?f.reel--:0; }   // 큰 애들은 많이 맞았을 때만 휘청한다
    if (f.flight && fly(f)) return;
    if (f.state === 'down') { f.t--; physics(f); return; }
    if (f.cue) {
      if (f.stun>0) f.cue=false;
      else if (--f.t<=0) {
        f.cue=false; f.scriptShot=true; beginTell(f,s);
        if (G.room===1) f.dir=Math.sign(dx)||-1;
        if(f.kind==='runner') f.hitDone=false;
        physics(f); return;
      } else { physics(f); return; }
    }
    if(f.kind==='bow' && f.state==='tell' && !f.stun && (!f.aimLock || f.t>16)) {
      const mouth=f.y-f.h+6;
      f.aimLock=f.scriptShot?[f.dir*4,G.room===1?(GROUND-22-mouth)/Math.max(16,Math.abs(p.x-(f.launchX??f.x))/4):0]:aim(f.launchX??f.x,mouth,3.1);
    }
    if(f.kind==='runner' && f.state==='tell' && f.t===9) emit('dash');
    if(f.kind==='bow' && f.state==='tell' && f.t===8) {
      flare(f.x+f.dir*12,f.y-16,0,34); emit('swing',{heavy:false});
    }
    if (f.stun > 0) {
      f.stun--; f.vx *= 0.88;
      // 기절해 떠 있는 적은 천천히 떨어집니다(공중 콤보 여유).
      if (!f.onGround) f.vy -= GRAVITY * 0.4;
      const fall = f.vy;
      physics(f);
      // 지반 충격은 한 번만 발생한다. 다시 맞을 때만 띄워 공중 연타를 이어 간다.
      if (f.onGround && fall > 6 && !f.slammed) {
        f.slammed=true; f.vx=f.vy=0;
        f.juggleUntil=G.frame+C.motion.juggle;
        f.stun=Math.max(f.stun,C.motion.juggle);
        G.fx.push({ type: 'dust', x: f.x, y: f.y, t: 18, life: 18, big: true });
        G.quake = Math.max(G.quake, 6);
        if (has('ground')) {
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 4, r: 56, t: 16, color: '#ffab76' });
          for (const o of G.foes) if (o !== f && o.hp > 0 && circleHits(f.x, f.y - 10, 56, body(o))) damageFoe(o, 18 * power(), Math.sign(o.x - f.x) || 1, 5);
        }
        emit('bounce');
      }
      return;
    }
    f.slammed = false;
    if (G.show?.hold(f)) { physics(f); return; }
    if (f.drive) { f.drive(f); physics(f); return; }   // 조종판에서 직접 움직이는 추랑이
    if (f.bg && f.kind === 'bystander' && f.state !== 'spawn' && --f.bgT <= 0) {
      // 구경 끝: 하늘에서 라그 곁으로 뛰어내려 착지 후 잠깐 허점을 보입니다.
      f.bg = false; f.x = clamp(p.x + (rng() < 0.5 ? -1 : 1) * (90 + rng() * 60), 30, G.layout.width - 30); f.y = -50; f.vy = 3; f.vx = 0; f.onGround = false; f.state = 'rest'; f.t = 40; f.stun = 36;
      G.fx.push({ type: 'num', x: f.x, y: 20, text: '↓', t: 30, color: '#fff' });
    }
    if(f.state==='note') {
      // 라그의 버릇을 적는다. 이때 맞으면 수첩을 떨어뜨린다(damageFoe).
      f.vx=0; f.dir=Math.sign(dx)||f.dir;
      if(--f.t<=0) { f.noted=true; f.state='move'; }
      physics(f); return;
    }
    const toward = Math.sign(dx) || 1;
    if (f.rally > 0) f.rally--;
    const rally = (f.rally > 0 ? 1.4 : 1) * (G.heat || 1);
    const rest = () => {
      f.state='rest'; f.holdUntil=G.frame+M.hold;
      f.t=Math.round((s.rest+Math.floor(rng()*20))/rally); f.vx=0;
      f.recoverAt=G.frame+(f.kind==='bow'?C.actorTiming.arrowRelease:0);
    };

    if (f.kind === 'gold') {
      // 황금 추랑이는 싸우지 않고 도망 다니다가 시간이 되면 사라집니다.
      f.dir = -toward;
      f.vx = f.state === 'spawn' ? 0 : -toward * s.speed * ((f.x < 50 || f.x > G.layout.width - 40) ? -1 : 1);
      if (f.state === 'spawn' && --f.t <= 0) f.state = 'move';
      if (--f.life <= 0) { f.hp = 0; f.state = 'down'; f.t = 1; f.gone = true; }
      return;
    }
    if (f.kind === 'balloon') {
      // 일정한 고도로 접근해 폭탄 선물을 떨어뜨린다.
      if (f.cd == null) f.cd = 50;
      f.vy += (GROUND - 92 - GRAVITY / 0.03 - f.y) * 0.03 - f.vy * 0.12;
      f.dir = toward;
      if (f.state === 'spawn' || f.state === 'rest') { f.t--; f.vx = clamp(dx * 0.02, -s.speed, s.speed) * 0.5; if (f.t <= 0) { f.state = 'move'; f.cd = 30; } }
      else if (f.state === 'move') {
        f.vx = clamp(dx * 0.03, -s.speed, s.speed);
        if (dist < 90 && --f.cd <= 0) beginTell(f,s);
      } else if (f.state === 'tell') {
        f.vx = 0;
        f.t--;
        foeStroke(f,clamp(1-f.t/s.tell,0,1),clamp(1-f.t/M.release,0,1));
        if (f.t <= 0) {
          for (const vx of [-1.3, 0, 1.3]) shoot(f.x, f.y - 8, vx, 0.6, { dmg: s.dmg, grav: 0.18, bomb: true, text: '선물', r: 10 });
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 14, r: 28, t: 12, color: '#ff9fd0' });
          emit('shoot'); rest();
        }
      }
      physics(f); return;
    }
    if (f.state === 'spawn' || f.state === 'rest') {
      f.t--; f.vx *= 0.8;
      if (f.t <= 0) f.state = 'move';
    } else if (f.state === 'move') {
      f.dir = toward;
      let want = toward * s.speed * rally * (conceptIs('rush') ? 1.2 : 1) * (conceptIs('chill') ? 0.85 : 1), ready = false;
      if (f.kind === 'guard') ready = dist < 40 && Math.abs(dy) < 30;
      if (f.kind === 'shieldy') ready = dist < 100 && Math.abs(dy) < 30;
      if (f.kind === 'runner') ready = dist < 190 && Math.abs(dy) < 30;
      if (f.kind === 'noter') {
        ready = f.noted && dist < 130 && Math.abs(dy) < 60;
        if(!f.noted && dist<C.noter.near && f.onGround) { f.state='note'; f.t=C.noter.write; f.waited=0; emit('clash',{sfx:'note'}); }
      }
      if (f.kind === 'roller') ready = dist < 260 && Math.abs(dy) < 40;
      if (f.kind === 'blink') ready = dist < 300 && Math.abs(dy) < 60;
      if (f.kind === 'titan') ready = dist < 120 && Math.abs(dy) < 50;
      if (f.kind === 'pillow') ready = dist < 170;
      if (f.kind === 'bow' || f.kind === 'carrier' || f.kind === 'bomber' || f.kind === 'dusk' || f.kind === 'mega' || f.kind === 'medic' || f.kind === 'cam' || f.kind === 'glow' || f.kind === 'mic' || f.kind === 'cotton' || f.kind === 'bell' || f.kind === 'party' || f.kind === 'laser' || f.kind === 'zzz' || f.kind === 'caller' || f.kind === 'mage' || f.kind === 'donor' || f.kind === 'bystander' || f.kind === 'h_sponsor') {
        ready = dist < 330;
        if (dist < 100) want = -toward * s.speed;
        else if (dist < 200) want = 0;
      }
      f.vx = want;
      if (f.onGround && dy < -50 && dist < 140 && rng() < 0.02) f.vy = -8;
      if (ready && f.onGround) beginTell(f,s);
    } else if (f.state === 'tell') {
      // 받아적이는 연필을 겨눈 채 라그가 대시할 때까지 잠깐 기다린다.
      if(f.kind==='noter' && f.t===10 && !p.dash && f.waited<C.noter.wait) { f.waited++; f.dir=toward; f.vx=0; physics(f); return; }
      if(f.kind==='noter' && f.t===10 && p.dash) f.dir=Math.sign(p.x+p.facing*C.noter.lead-f.x)||f.dir; // 대시가 끝날 자리를 노린다
      f.t--; f.vx = 0;
      const total=f.tellTotal||s.tell;
      const delayed=M.act[f.kind] || f.kind==='roller' || f.kind==='blink' || f.kind==='pillow';
      const release=delayed?0:Math.min(M.release,Math.floor(total/2));
      if(f.t>M.release && !(f.kind==='bow' && f.t<=16) && !M.act[f.kind] && f.kind!=='roller' && !(f.scriptShot && G.room===2)) f.dir=toward;
      foeStroke(f,clamp((total-f.t)/Math.max(1,total-release),0,1),release?clamp(1-f.t/release,0,1):0);
      if (f.t <= 0) {
        f.state = 'act'; f.hitDone = false;
        const mouth = f.y - f.h + 6;
        if (f.kind === 'h_sponsor') {
          for (const off of [-0.16, 0.16]) {
            const [vx, vy] = aim(f.x, mouth, 2.7, off);
            const sh = shoot(f.x, mouth, vx, vy, { dmg: s.dmg, text: '₩' + pick([100, 500, 1000]).toLocaleString() + ' ' + pick(SPONSOR.insults) });
            sh.coin = true;
          }
          emit('shoot'); rest();
        }
        if(M.act[f.kind]) f.t=M.act[f.kind];
        if (f.kind === 'roller') { f.t = M.rollTicks; f.count = 0; }
        if (f.kind === 'pillow') { f.t = 120; f.vy = -8; f.vx=0; f.targetX=p.x; f.fromX=f.x; f.onGround = false; }
        if (f.kind === 'bow') { const [vx, vy] = f.aimLock || aim(f.x,mouth,3.1);
          f.aimLock=null;
          const release=()=>{shoot(f.x,mouth,vx,vy,{dmg:s.dmg,arrow:true,source:f}); f.scriptShot=false; emit('shoot');};
          if(C.sprites.gear[f.kind]){
            f.releaseAt=G.frame; f.actionStart=G.frame;
            C.spriteTick(f,'churang','swing_active',0,C.actorTiming.arrowRelease,s=>{if(s.strike) release();},G.frame);
          }else release();
          rest(); }
        if (f.kind === 'noter') f.noted=false;
        if (f.kind === 'carrier') {
          shoot(f.x+f.dir*24,f.y-C.crate.r,f.dir*C.crate.speed,0,{dmg:s.dmg,crate:true,r:C.crate.r,source:f,life:150,text:''});
          f.releaseAt=G.frame; emit('swing',{heavy:true}); rest();
        }
        if (f.kind === 'bomber') {
          const T = 62, tx = p.x - f.x;
          shoot(f.x, mouth, tx / T, (GROUND - 6 - mouth - 0.5 * 0.18 * T * (T + 1)) / T, { dmg: s.dmg, grav: 0.18, bomb: true, text: '폭탄 후원', r: 10 });
          emit('shoot'); rest();
        }
        if (f.kind === 'bystander') {
          const T = 58, tx = p.x - f.x + (rng() - 0.5) * 30;
          shoot(f.x, mouth, tx / T, (GROUND - 6 - mouth - 0.5 * 0.18 * T * (T + 1)) / T, { dmg: s.dmg, grav: 0.18, text: '팝콘', r: 8 });
          emit('shoot'); rest();
        }
        if (f.kind === 'cotton') {
          // 솜사탕 두 덩이: 라그 앞과 뒤 바닥에 하나씩 떨어집니다.
          const T = 66;
          for (const off of [-70, 70]) {
            const tx = p.x + off - f.x;
            shoot(f.x, mouth, tx / T, (GROUND - 6 - mouth - 0.5 * 0.18 * T * (T + 1)) / T, { dmg: s.dmg, grav: 0.18, bomb: true, text: '솜사탕', r: 10 });
          }
          emit('shoot'); rest();
        }
        if (f.kind === 'mega') {
          // 응원 외치기: 화면의 다른 추랑이를 잠시 빠르게 만듭니다. 쓰러뜨리면 응원이 끊깁니다.
          for (const o of G.foes) if (o !== f && o.hp > 0 && !o.boss) o.rally = 260;
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 20, r: 70, t: 18, color: '#ff9db5' });
          G.fx.push({ type: 'num', x: f.x, y: f.y - f.h - 14, text: '파이팅!', t: 40, color: '#ffb36b' });
          emit('shoot');
          rest();
        }
        if (f.kind === 'cam') {
          // 플래시 두 방: 약간 벌어지게 날아옵니다.
          for (const off of [-0.12, 0.12]) { const [vx, vy] = aim(f.x, mouth, 3.3, off); shoot(f.x, mouth, vx, vy, { dmg: s.dmg, text: '플래시' }); }
          emit('shoot'); rest();
        }
        if (f.kind === 'mic') {
          // 노래 한 소절: 빠른 음파 세 발이 촘촘하게 날아옵니다.
          for (const off of [-0.12, 0, 0.12]) { const [vx, vy] = aim(f.x, mouth, 3.6, off); shoot(f.x, mouth, vx, vy, { dmg: s.dmg, text: '♪' }); }
          emit('shoot'); rest();
        }
        if (f.kind === 'caller') {
          // 응원단장: 친구 추랑이(경비)를 한 마리 불러옵니다. 방에 추랑이가 많거나 이미 두 번 불렀으면 응원만 합니다.
          f.calls = (f.calls || 0) + 1;
          const alive = G.foes.filter((o) => !o.boss && o.hp > 0).length;
          if (f.calls <= 2 && alive < 6) {
            const nx = clamp(f.x + (rng() < 0.5 ? -1 : 1) * 40, 30, G.layout.width - 30);
            spawnFoe('guard', nx, GROUND);
            G.fx.push({ type: 'ring', x: nx, y: GROUND - 14, r: 30, t: 16, color: '#ffb3d9' });
            G.fx.push({ type: 'num', x: f.x, y: f.y - 44, text: '친구야 와!', t: 44, color: '#ff9ccf' });
          }
          emit('shoot'); rest();
        }
        if (f.kind === 'titan') {
          // 대형 추랑이: 쿠션을 내려쳐 양옆으로 충격파를 보내고 먼지 덩이를 흩뿌립니다. 예고·공격 중에는 맞아도 밀리지 않습니다.
          f.t = 20; f.hitDone = true;
          wave(f.x + 24, 1, 3.2, s.dmg, false); wave(f.x - 24, -1, 3.2, s.dmg, false);
          for (const vx of [-1.6, 0, 1.6]) shoot(f.x, f.y - f.h, vx, -4.2, { dmg: Math.round(s.dmg * 0.6), grav: 0.18, bomb: true, text: '먼지', r: 9 });
          G.quake = Math.max(G.quake, 8); G.fx.push({ type: 'ring', x: f.x, y: f.y - 6, r: 60, t: 16, color: '#ffe0a3' });
          if (overlap({ x: f.x - 34, y: f.y - 24, w: 68, h: 24 }, body(p))) hurtPlayer(s.dmg, f.x, f);
          emit('boom');
        }
        if (f.kind === 'blink') {
          // 깜빡: 라그 등 뒤로 순간이동한 뒤 잠깐 뒤에 내려칩니다(착지 표시가 먼저 뜹니다).
          const nx = clamp(p.x - p.facing * 42, 30, G.layout.width - 30);
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 14, r: 28, t: 12, color: '#9fe4ff' });
          f.x = nx; f.y = GROUND; f.vy = 0; f.dir = p.facing;
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 14, r: 34, t: 16, color: '#ffb3d9' });
          f.t = 26; f.armT = 12; f.hitDone = true; emit('shoot');
        }
        if (f.kind === 'donor') {
          // 후원 추랑이: 후원 알림을 띄우고 반반 확률로 버프 / 벌칙. 예고 중에 쓰러뜨리면 아무 일도 없습니다.
          const good = rng() < 0.5, e = pick(good ? DONOR.good : DONOR.bad), pl = G.player;
          if (e.field) pl[e.field] = e.frames;
          if (e.heal) pl.hp = Math.min(pl.max, pl.hp + e.heal);
          if (e.invuln) pl.invuln = Math.max(pl.invuln, e.invuln);
          G.fx.push({ type: 'donation', name: pick(DONOR.names), amount: pick(DONOR.amounts), msg: e.msg, label: e.label, good, t: 210, life: 210 });
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 14, r: 38, t: 16, color: good ? '#ffe45c' : '#ff8b9f' });
          emit(good ? 'select' : 'boom'); rest();
        }
        if (f.kind === 'mage') {
          // 마법사: 주문 세 가지를 돌아가며 씁니다. 땅에서 솟는 마법진 / 부채꼴 마력탄 / 하늘에서 떨어지는 유성.
          f.spell = ((f.spell || 0) + 1) % 3;
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 14, r: 40, t: 16, color: '#c9a8ff' });
          if (f.spell === 0) {
            for (let i = -1; i <= 1; i++) G.zones.push({ x: clamp(p.x + i * 80, 30, G.layout.width - 30), y: GROUND, w: 58, h: 130, t: 40 + (i + 1) * 12, dmg: s.dmg + 2 });
          } else if (f.spell === 1) {
            for (const off of [-0.3, 0, 0.3]) { const [vx, vy] = aim(f.x, mouth, 3.0, off); shoot(f.x, mouth, vx, vy, { dmg: s.dmg, text: '마력', r: 10 }); }
          } else {
            for (let i = -1; i <= 1; i++) shoot(clamp(p.x + i * 70, 30, G.layout.width - 30), 8, 0, 1.2, { dmg: s.dmg, grav: 0.05, text: '유성', r: 10 });
          }
          emit('shoot'); rest();
        }
        if (f.kind === 'zzz') {
          // 졸음: 느리고 큰 'zzz' 기운 네 덩이가 부채꼴로 천천히 날아옵니다(피하기 쉽지만 길을 막습니다).
          for (const off of [-0.45, -0.15, 0.15, 0.45]) { const [vx, vy] = aim(f.x, mouth, 1.25, off); shoot(f.x, mouth, vx, vy, { dmg: s.dmg, text: 'zzz', r: 11 }); }
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 18, r: 34, t: 14, color: '#a8d8ff' });
          emit('shoot'); rest();
        }
        if (f.kind === 'laser') {
          // 레이저: 길게 겨냥한 뒤 아주 빠른 한 발을 쏩니다. 겨냥하는 동안 움직이면 피할 수 있습니다.
          const [vx, vy] = aim(f.x, mouth, 6.2);
          shoot(f.x, mouth, vx, vy, { dmg: s.dmg, text: '레이저', r: 7 });
          G.fx.push({ type: 'ring', x: f.x, y: mouth, r: 22, t: 10, color: '#ff6b6b' });
          emit('shoot'); rest();
        }
        if (f.kind === 'party') {
          // 크래커: 하늘로 쏜 색종이 폭탄 다섯 개가 라그 주변 바닥에 흩어져 떨어집니다.
          [[-120, 52], [-60, 60], [0, 68], [60, 76], [120, 84]].forEach(([off, T]) => {
            const tx = p.x + off - f.x;
            shoot(f.x, mouth, tx / T, (GROUND - 6 - mouth - 0.5 * 0.18 * T * (T + 1)) / T, { dmg: s.dmg, grav: 0.18, bomb: true, text: '색종이', r: 9 });
          });
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 24, r: 36, t: 14, color: '#ff9fd0' });
          emit('shoot'); rest();
        }
        if (f.kind === 'bell') {
          // 종소리: 여덟 방향으로 느린 음파가 퍼집니다.
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2; shoot(f.x, mouth, Math.cos(a) * 1.9, Math.sin(a) * 1.9, { dmg: s.dmg, text: '땡', r: 8 }); }
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 20, r: 40, t: 14, color: '#ffe27a' });
          emit('shoot'); rest();
        }
        if (f.kind === 'glow') {
          // 응원봉 부채꼴: 느린 하트 다섯 발이 넓게 퍼집니다.
          for (const off of [-0.5, -0.25, 0, 0.25, 0.5]) { const [vx, vy] = aim(f.x, mouth, 2.0, off); shoot(f.x, mouth, vx, vy, { dmg: s.dmg, text: '응원' }); }
          emit('shoot'); rest();
        }
        if (f.kind === 'medic') {
          // 응원 치료: 화면의 다른 추랑이를 조금 회복시킵니다. 쓰러뜨리면 치료가 끊깁니다.
          for (const o of G.foes) if (o !== f && o.hp > 0 && !o.boss && o.hp < o.max) {
            o.hp = Math.min(o.max, o.hp + Math.ceil(o.max * 0.4));
            G.fx.push({ type: 'num', x: o.x, y: o.y - o.h - 10, text: '+', t: 30, color: '#ff9db5' });
          }
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 20, r: 70, t: 18, color: '#ffb8d0' });
          emit('shoot');
          rest();
        }
        if (f.kind === 'dusk') {
          for (const off of [-0.3, 0, 0.3]) { const [vx, vy] = aim(f.x, mouth, 2.6, off); shoot(f.x, mouth, vx, vy, { dmg: s.dmg }); }
          emit('shoot');
          // 쏜 뒤 라그의 반대편으로 순간이동합니다.
          G.fx.push({ type: 'ring', x: f.x, y: f.y - 14, r: 22, t: 14, color: '#e2bbff' });
          f.x = clamp(p.x - toward * -150, 30, G.layout.width - 30);
          rest();
        }
      }
    } else if (f.state === 'act') {
      f.t--;
      if(M.act[f.kind]) {
        f.vx=0;
        if(!f.hitDone) foeStroke(f,1,1-f.t/M.act[f.kind]);
      }
      if(f.kind==='blink' && f.armT>0 && !f.drive) foeStroke(f,1,clamp(1-(f.armT-1)/M.release,0,1));
      if(f.kind==='pillow') {
        const swing=f.onGround?1:clamp(f.vy/MAX_FALL,0,1);
        const pose=weaponMotion(M.foe.pillow,1,swing);
        f.vx=0;
        f.x+=safeStep(f,f.fromX+(f.targetX-f.fromX)*pose.drive-f.x,[]);
        f.motion=f.onGround?{...pose,fixed:true}:pose;
      }
      if (f.kind === 'roller') {
        const phase=clamp((M.rollTicks-f.t)/M.release,0,1);
        const pose=weaponMotion(M.foe.roller,1,phase);
        f.motion=pose;
        f.vx=f.dir*M.rollerSpeed*pose.drive;
        if ((f.x <= f.w / 2 + 1 && f.dir < 0) || (f.x >= G.layout.width - f.w / 2 - 1 && f.dir > 0)) {
          f.dir = -f.dir; f.hitDone = false;
          if (++f.count > 1) f.t = 0;
        }
      }
      if (f.kind === 'blink' && f.armT > 0 && --f.armT === 0) f.hitDone = false;
      if (!f.hitDone) {
        const hit = body(f);
        if (f.kind === 'guard') { hit.x = f.dir > 0 ? f.x : f.x - 34; hit.w = 34; }
        if (f.kind === 'blink') { hit.x = f.x - 34; hit.w = 68; }
        if (f.kind === 'noter') { hit.y=f.y-C.noter.low; hit.h=C.noter.low; hit.x+=f.dir*12; }
        const touch=M.act[f.kind] && Math.abs(f.x-p.x)<=(f.w+p.w)/2 &&
          p.y>f.y-(f.kind==='noter'?C.noter.low:f.h) && p.y-p.h<f.y;
        if ((touch || overlap(hit, body(p))) && f.kind !== 'pillow' && hurtPlayer(s.dmg, f.x, f)) {
          f.hitDone=true;
          f.vx=0;
          if(f.motion) f.motion={...f.motion,speed:0,fixed:true};
          if(f.kind==='roller') rest();
        }
      }
      if (f.kind === 'pillow' && f.onGround && f.t < 116) {
        if (f.y >= GROUND) { wave(f.x + 14, 1, 3.4, s.dmg, false); wave(f.x - 14, -1, 3.4, s.dmg, false); }
        if (overlap({ x: f.x - 26, y: f.y - 22, w: 52, h: 22 }, body(p))) hurtPlayer(s.dmg, f.x, f);
        emit('boom');
        rest();
      } else if (f.t <= 0) rest();
    }
    physics(f);
  }

  // ---------- 보스 ----------
  const CRITIC_LINES = ['ㅋㅋ 방송 접어', '재미없음 ㄹㅇ', '그 망치 뭐냐', '알림 47개 실화?', '복귀 안 해도 됨', '전 편이 낫다'];
  const BG_MOVE = { critic: 'rain', report: 'zones', warden: 'zones', editor: 'zones', roulette: 'zones', fish: 'rain', sponsor: 'rain' };
  const BG_TEXT = { critic: '익명 뒤에 숨어 악플 도배!', report: '신고 접수 중… 배경에서 심의 폭격!', warden: '방패 뒤 배경으로 사라졌다! 폭격 주의!', editor: '컷 편집 중… 배경에서 폭격!', roulette: '룰렛이 배경에서 돈다!', fish: '낚싯줄을 던진다! 배경에서 입질!', sponsor: '후원 확인 중… 배경에서 도배!' };
  const BOSS_TELL = { charge: 48, toss: 40, quake: 44, leap: 36, volley: 40, summon: 50, rain: 46, spin: 52, ring: 42, drop: 40, sweep: 46, parcel: 44, speaker: 38, hose: 40, cut: 46, reel: 44, spiral: 40, cross: 46, wall: 50, barrage: 34, don1: 56, don10: 56, flame: 40, type: 40, ratio: 54, megaflame: 150, stamp: 44, gavel: 46, yellow: 40, timeout: 44, trial: 150, don100: 74, don1m: 190 };


  function updateBoss(b) {
    if (b.kind === 'gambler') { gambler.update(b); return; }
    if (b.kind === 'gamer') { gamer.update(b); return; }
    if (b.kind === 'circus') { circus.update(b); return; }
    if (showKind(b.kind)) { sponsor.update(b); return; }
    if (b.kind === 'sns') { sns.update(b); return; }
    if (star(b.kind)) { wilds.update(b); return; }
    if (b.kind === 'bard') { bard.update(b); return; }
    if (b.kind === 'magician') { magician.update(b); return; }
    const p = G.player, dx = p.x - b.x, toward = Math.sign(dx) || 1, mouth = b.y - b.h * 0.65;
    const enraged = b.p2 || b.hp < b.max / 2;
    if (b.flash > 0) b.flash--;
    // 피격 표시는 보스도 시간이 지나면 풀립니다(안 줄이면 한 대 맞은 그림으로 굳습니다).
    if (b.hurt > 0) b.hurt--;
    if (b.state === 'down') { b.t--; physics(b); return; }
    if (b.stun > 0) { b.stun--; b.vx *= 0.85; physics(b); return; }
    // 분노: 처음 절반 아래로 떨어진 순간 외치고 충격파로 라그를 밀어냅니다.
    if (enraged && !b.raged) {
      b.raged = true;
      G.fx.push({ type: 'banner', text: '분노!', t: 70, life: 70, color: '#ff6b8a' });
      G.fx.push({ type: 'num', x: b.x, y: b.y - b.h * b.scale - 20, text: BOSS_RAGE[b.kind] || '분노!', t: 120, color: '#ff9db5' });
      G.fx.push({ type: 'ring', x: b.x, y: b.y - 20, r: 120, t: 22, color: '#ff6b8a' });
      G.quake = Math.max(G.quake, 18);
      if (Math.abs(p.x - b.x) < 120 && p.dash === 0) { p.vx = toward * 7; p.vy = -4; p.onGround = false; p.attack = null; }
      emit('rage', { kind: b.kind });
    }
    const spec = BOSSES[b.kind];
    // 체력이 줄수록 단계가 오릅니다(75%·50%·25%). 단계마다 쉬는 틈이 줄고 새 패턴이 섞입니다.
    const ph = b.p2 ? 3 : (b.hp < b.max * 0.75 ? 1 : 0) + (b.hp < b.max * 0.5 ? 1 : 0) + (b.hp < b.max * 0.25 ? 1 : 0);
    if ((b.phase || 0) < ph) {
      b.phase = ph;
      if (ph !== 2) {
        G.fx.push({ type: 'num', x: b.x, y: b.y - b.h * b.scale - 20, text: ph === 1 ? '패턴이 늘었다!' : '최후의 발악!', t: 90, color: '#ffb36b' });
        G.fx.push({ type: 'ring', x: b.x, y: b.y - 20, r: 90, t: 18, color: '#ffb36b' });
        G.quake = Math.max(G.quake, 10);
      }
    }
    const restMul = [1, 0.92, 0.78, 0.62][ph], tellMul = [1, 1, 0.85, 0.75][ph];
    // 2페이즈: 그 보스가 가진 기술을 쉴 틈 없이 연달아 씁니다(공용 탄막은 섞지 않음).
    const rest = (t) => { b.state = 'rest'; b.t = b.p2 ? 10 : Math.round(t * restMul); b.vx = 0; };

    // ===== 모든 보스 공통: 가만히 때리면 안 잡힙니다 — 회피 · 반격 · 배경으로 숨기 =====
    if (b.bg && b.state !== 'bg') b.bg = false;
    if (b.chainT > 0) { if (--b.chainT <= 0) b.chain = 0; }
    if (b.dodgeCd > 0) b.dodgeCd--;
    {
      if (b.state === 'bg') {
        // 배경 속에서 특수기술: 맞지 않는 대신 멀리서 라그를 노립니다.
        b.t++; b.vx = 0; b.vy = 0; b.y = GROUND;
        const bgMove = BG_MOVE[b.kind] || 'zones', T = b.t, gap = enraged ? 26 : 34;
        if (T === 1) { G.fx.push({ type: 'banner', text: BG_TEXT[b.kind] || '배경으로 숨었다!', t: 70, life: 70, color: '#cfd6ff' }); emit('tell'); }
        if (bgMove === 'zones' && T > 30 && T % gap === 0 && T < 170) {
          const n = enraged ? 1 : 0;
          for (let i = -n; i <= n; i++) G.zones.push({ x: clamp(p.x + i * 80, 30, G.layout.width - 30), y: GROUND, w: 58, h: 150, t: 46 + Math.abs(i) * 6, t0: 46, dmg: 14 });
        } else if (bgMove === 'rain' && T > 24 && T < 170) {
          if (T % (enraged ? 9 : 13) === 0) shoot(clamp(p.x + (rng() - 0.5) * 360, 20, G.layout.width - 20), 20, 0, 2.2 + rng() * 0.6, { dmg: 10 });
          if (T % 36 === 0) { const a = Math.atan2(p.y - 40 - (b.y - 70), p.x - b.x), sp = 2.6; shoot(b.x, b.y - 70, Math.cos(a) * sp, Math.sin(a) * sp, { dmg: 12 }); }
        } else if (bgMove === 'sweep' && T > 30 && T < 170 && T % 44 === 0) {
          wave(b.x > p.x ? G.layout.width - 10 : 10, b.x > p.x ? -1 : 1, 3.8, 13, false);
          G.zones.push({ x: p.x, y: GROUND, w: 70, h: 150, t: 36, t0: 36, dmg: 16 });
        }
        if (T >= (has('ghostlens') ? 115 : 190)) {
          // 하늘에서 라그 근처로 떨어지며 착지 충격파 → 잠깐 허점
          b.bg = false; b.state = 'fall'; b.t = 0;
          b.x = clamp(p.x + (rng() < 0.5 ? -1 : 1) * (110 + rng() * 60), b.w / 2, G.layout.width - b.w / 2); b.y = -70; b.vy = 4;
          G.fx.push({ type: 'num', x: b.x, y: 30, text: '↓', t: 40, color: '#fff' });
        }
        return;
      }
      if (b.state === 'fall') {
        b.dir = Math.sign(p.x - b.x) || 1; physics(b);
        if (b.onGround) {
          wave(b.x + b.w / 2, 1, 3.4, 13, false); wave(b.x - b.w / 2, -1, 3.4, 13, false);
          G.fx.push({ type: 'ring', x: b.x, y: b.y - 18, r: 70, t: 18, color: '#cfd6ff' }); G.quake = Math.max(G.quake, 10); emit('boom');
          b.stun = 56; b.poise = 0; rest(50);   // 착지 직후가 노릴 틈
        }
        return;
      }
      if (b.state === 'counter') {
        // 반격: 연타하던 라그를 충격파로 밀어내고 물러납니다.
        b.t--; b.vx = 0; physics(b);
        if (b.t === 1) {
          G.fx.push({ type: 'ring', x: b.x, y: b.y - 22, r: 100, t: 20, color: '#ff9db5' }); G.quake = Math.max(G.quake, 12); emit('boom');
          if (Math.abs(p.x - b.x) < 100 && Math.abs(p.y - b.y) < 70) { hurtPlayer(has('earmuffs') ? 7 : 14, b.x); p.vx = toward * 8; p.vy = -4; p.onGround = false; p.attack = null; }
          b.vx = -toward * 9; b.vy = -6; b.dodgeT = 22; b.chain = 0;
          b.state = 'rest'; b.t = b.p2 ? 10 : 40;
        }
        return;
      }
      if (b.dodgeT > 0) { b.dodgeT--; b.vx *= 0.93; physics(b); if (b.dodgeT === 0) b.vx = 0; return; }
      // 연타 반격: 네 번 이상 이어 맞으면 곧바로 터뜨립니다(예고는 짧게).
      if ((b.state === 'rest' || b.state === 'tell') && (b.chain || 0) >= 6 && !b.cine) {
        b.state = 'counter'; b.t = 30; b.move = null; b.chain = 0;
        G.fx.push({ type: 'ring', x: b.x, y: b.y - 22, r: 100, t: 30, color: '#ff9db5' });
        G.fx.push({ type: 'num', x: b.x, y: b.y - b.h * b.scale - 16, text: '그만 때려!', t: 40, color: '#ff9db5' });
        return;
      }
      // 회피: 쉬는 중에 라그가 휘두르면 휙 물러납니다.
      if (b.state === 'rest' && p.attack && Math.abs(dx) < 105 && !(b.dodgeCd > 0) && b.onGround && rng() < (has('tracker') ? 0.3 : 0.6)) {
        b.dodgeCd = [230, 200, 170, 150][ph];
        const away = (b.x - p.x < 0 ? -1 : 1), wall = (away < 0 && b.x < 140) || (away > 0 && b.x > G.layout.width - 140);
        b.vx = (wall ? -away : away) * 8.5; b.vy = -5; b.onGround = false; b.dodgeT = 20;
        G.fx.push({ type: 'num', x: b.x, y: b.y - b.h * b.scale - 12, text: '휙!', t: 30, color: '#cfd6ff' });
        return;
      }
    }

    if (b.state === 'rest') {
      b.t--;
      b.dir = toward;
      b.vx = Math.abs(dx) > 150 ? toward * 1.1 : 0;
      if (b.t <= 0 && !b.p2 && (b.moveAt || 0) >= 2 && b.moveAt % 3 === 2 && !b.bgDone && !(b.kind === 'sponsor' && enraged && !b.millionDone)) {
        b.bgDone = true;   // 같은 차례에 두 번 숨지 않게
        b.state = 'bg'; b.t = 0; b.bg = true; b.move = null; b.vx = 0;
        G.fx.push({ type: 'ring', x: b.x, y: b.y - 20, r: 60, t: 14, color: '#cfd6ff' });
        return;
      }
      if (b.t <= 0) {
        b.bgDone = false;
        // 순서를 외울 수 없게 무작위로 고르되 같은 패턴이 바로 이어지진 않습니다. 단계가 오르면 공통 패턴이 섞입니다.
        const pool = b.p2 ? spec.moves : spec.moves.concat(ph >= 1 ? ['spiral', 'cross'] : [], ph >= 2 ? ['wall', 'barrage'] : []);
        let opts = pool.filter((m) => m !== b.move);
        if (b.kind === 'critic' && enraged && !b.megaDone) opts = ['megaflame'];
        if (b.kind === 'report' && enraged && !b.megaDone) opts = ['trial'];
        if (b.kind === 'sponsor') {
          if (G.wet > 0) opts = opts.filter((m) => m !== 'don100');
          if (enraged && !b.millionDone) opts = ['don1m'];   // 2페이즈 첫 패턴은 백만 원 후원
        }
        b.move = opts[Math.floor(rng() * opts.length)];
        b.moveAt++;
        b.state = 'tell';
        // 2페이즈는 예비 동작도 짧게(알아볼 수 있는 14프레임은 남김). 큰 연출 기술은 그대로.
        b.t = b.p2 && !['megaflame', 'trial', 'don1m'].includes(b.move) ? Math.max(14, Math.round(BOSS_TELL[b.move] * 0.55)) : Math.round(BOSS_TELL[b.move] * tellMul);
        b.vx = 0;
        if (b.move === 'megaflame' || b.move === 'trial') {
          b.cine = true;
          G.fx.push({ type: 'banner', text: { megaflame: '삼천 자 장문 악플 작성 중…', trial: '영구 정지 심의 개시!' }[b.move], t: 100, life: 100, color: '#ff9db5' });
        }
        if (b.move === 'don1m') { b.cine = true; G.fx.push({ type: 'cine', t: 200, life: 200 }); }
        if (b.move && b.move.startsWith('don')) G.fx.push({ type: 'donation', sponsor: true, name: '큰손 후원 추랑이', amount: { don1: 1000, don10: 10000, don100: 100000, don1m: 1000000 }[b.move], msg: pick(SPONSOR.asks), label: '', good: false, t: 150, life: 150 });
        emit('tell');
      }
    } else if (b.state === 'tell') {
      b.t--; b.vx = 0;
      if (b.move !== 'charge') b.dir = toward;
      if (b.t <= 0) {
        b.state = 'act'; b.hitDone = false; b.count = 0; b.t = 0;
      }
    } else if (b.state === 'act') {
      b.t++;
      const dmg = 14;
      if (b.move === 'charge') {
        b.vx = b.dir * (enraged ? 7 : 5.8);
        if (!b.hitDone && overlap(body(b), body(p)) && hurtPlayer(18, b.x)) b.hitDone = true;
        const wall = (b.dir < 0 && b.x <= b.w / 2 + 1) || (b.dir > 0 && b.x >= G.layout.width - b.w / 2 - 1);
        if (b.t > 70 || wall) rest(70);
      } else if (b.move === 'toss') {
        if (b.t % 20 === 1) {
          const [vx, vy] = aim(b.x, mouth, 3.2);
          shoot(b.x, mouth, vx, vy, { dmg, r: 11, text: '출입 금지' });
          emit('shoot');
          if (++b.count >= (enraged ? 5 : 3)) rest(70);
        }
      } else if (b.move === 'volley') {
        if (b.t % 34 === 1) {
          const n = enraged ? 6 : 4;
          for (let i = 0; i < n; i++) {
            const [vx, vy] = aim(b.x, mouth, 2.7 + (i % 2) * 0.4, (i - (n - 1) / 2) * 0.2);
            shoot(b.x, mouth, vx, vy, { dmg: 11 });
          }
          emit('shoot');
          if (++b.count >= (enraged ? 3 : 2)) rest(80);
        }
      } else if (b.move === 'rain') {
        if (b.t % (enraged ? 9 : 13) === 1) {
          const x = b.count % 4 === 0 ? p.x : 30 + rng() * (G.layout.width - 60);
          shoot(x, 20, 0, 2.2 + rng() * 0.8, { dmg: 11 });
          if (++b.count >= (enraged ? 18 : 12)) rest(90);
        }
      } else if (b.move === 'quake') {
        if (b.t % 36 === 1) {
          wave(b.x + b.w / 2, 1, 3.6, dmg, false);
          wave(b.x - b.w / 2, -1, 3.6, dmg, false);
          emit('boom');
          if (++b.count >= (enraged ? 3 : 2)) rest(80);
        }
      } else if (b.move === 'leap') {
        if (b.t === 1) { b.vy = -10; b.onGround = false; b.vx = clamp(dx / 52, -6, 6); }
        else if (b.onGround && b.t > 6) {
          if (overlap({ x: b.x - 50, y: b.y - 30, w: 100, h: 30 }, body(p))) hurtPlayer(18, b.x);
          if (b.y >= GROUND) { wave(b.x + 30, 1, 3.6, dmg, false); wave(b.x - 30, -1, 3.6, dmg, false); }
          G.fx.push({ type: 'ring', x: b.x, y: b.y - 6, r: 60, t: 16, color: '#ffab76' });
          emit('boom');
          rest(75);
        }
      } else if (b.move === 'flame') {
        // 악플: 빠른 말풍선 세 발. 되받아치면 보스가 크게 다친다.
        if (b.t % 22 === 1) {
          const [vx, vy] = aim(b.x, mouth, 3.5, (rng() - 0.5) * 0.25);
          const sh = shoot(b.x, mouth, vx, vy, { dmg: 11, r: 11, text: pick(CRITIC_LINES) }); sh.fromCritic = true;
          emit('shoot');
          if (++b.count >= (enraged ? 5 : 3)) rest(75);
        }
      } else if (b.move === 'type') {
        if (b.t % 8 === 1 && b.count < (enraged ? 12 : 8)) {
          const a = -0.9 + b.count * 0.26;
          const sh = shoot(b.x, mouth, toward * Math.cos(a) * 2.9, Math.sin(a) * 2.9, { dmg: 8, r: 8, text: pick(['ㅋㅋ', '?', 'ㅗ', '쯧', 'ㄹㅇ']) }); sh.fromCritic = true;
          b.count++;
        } else if (b.count >= (enraged ? 12 : 8) && b.t > 80) rest(80);
      } else if (b.move === 'ratio') {
        // 장문 악플: 느리고 커다란 말풍선. 정면으로 되받으면 큰 피해.
        if (b.t === 1) {
          const [vx, vy] = aim(b.x, mouth, 1.5);
          const sh = shoot(b.x, mouth, vx, vy, { dmg: 22, r: 20, text: '입 닥치고 접어라 진짜', big: true, life: 520 }); sh.fromCritic = true;
          emit('shoot');
        }
        if (b.t > 60) rest(100);
      } else if (b.move === 'megaflame') {
        // 삼천 자 장문 악플(2페이즈): 거대한 말풍선. 되받아치면 보스 체력의 큰 부분.
        if (b.t === 1) {
          const [vx, vy] = aim(b.x, mouth, 1.1);
          const sh = shoot(b.x, mouth, vx, vy, { dmg: 28, r: 34, text: '삼천 자 악플', big: true, life: 700 }); sh.fromCritic = true; sh.mega = true;
          G.fx.push({ type: 'banner', text: '거대 악플! 되받아쳐라!', t: 90, life: 90, color: '#ffe45c' });
          emit('shoot');
        }
        if (b.t >= 40) { b.cine = false; b.megaDone = true; rest(120); }
      } else if (b.move === 'stamp') {
        // 신고 도장: 라그 머리 위로 도장이 연달아 찍힌다. 맞으면 스킬이 막힌다.
        if (b.t % 34 === 1 && b.count < (enraged ? 4 : 3)) {
          G.zones.push({ x: clamp(p.x + p.facing * 30 * b.count, 30, G.layout.width - 30), y: GROUND, w: 64, h: 150, t: 42, t0: 42, dmg: 11, silence: true });
          b.count++;
        } else if (b.count >= (enraged ? 4 : 3) && b.t > 120) rest(80);
      } else if (b.move === 'gavel') {
        if (b.t % 52 === 1 && b.count < (enraged ? 3 : 2)) {
          G.zones.push({ x: clamp(p.x + p.vx * 14, 40, G.layout.width - 40), y: GROUND, w: 130, h: 180, t: 46, t0: 46, dmg: 20 });
          G.fx.push({ type: 'num', x: b.x, y: b.y - b.h * b.scale - 12, text: '정숙!', t: 30, color: '#ffe45c' });
          b.count++;
        } else if (b.count >= (enraged ? 3 : 2) && b.t > 120) rest(85);
      } else if (b.move === 'yellow') {
        if (b.t % 20 === 1) {
          const [vx, vy] = aim(b.x, mouth, 3.2, (b.count - 1) * 0.2);
          const sh = shoot(b.x, mouth, vx, vy, { dmg: 8, r: 10, text: '경고 1회' }); sh.debuff = 'dWeak'; sh.yellow = true;
          emit('shoot');
          if (++b.count >= 3) rest(80);
        }
      } else if (b.move === 'timeout') {
        if (b.t === 1) {
          for (let i = -1; i <= 1; i++) G.zones.push({ x: clamp(p.x + i * 150, 70, G.layout.width - 70), y: GROUND, w: 150, h: 30, t: 200, t0: 200, dmg: 0, slow: true });
          G.fx.push({ type: 'num', x: b.x, y: b.y - b.h * b.scale - 12, text: '타임아웃!', t: 40, color: '#9fdcff' });
        }
        if (b.t > 40) rest(100);
      } else if (b.move === 'trial') {
        // 영구 정지 심의(2페이즈): 거대한 법봉이 세 번 내리친다. 끝나면 심판이 지쳐 쓰러진다.
        if ((b.t === 10 || b.t === 56 || b.t === 102) && b.t <= 102) {
          G.zones.push({ x: clamp(p.x + p.vx * 18, 60, G.layout.width - 60), y: GROUND, w: 170, h: 200, t: 42, t0: 42, dmg: 24 });
          G.fx.push({ type: 'num', x: p.x, y: 40, text: '영구 정지!', t: 40, color: '#ff8b9f' });
        }
        if (b.t >= 150) { b.cine = false; b.megaDone = true; b.stun = 110; b.poise = 0; b.state = 'rest'; b.t = 40; G.fx.push({ type: 'banner', text: '심판이 지쳤다! 지금이 기회!', t: 80, life: 80, color: '#ffe45c' }); }
      } else if (b.move === 'don1') {
        // 1,000원 후원: 친구 추랑이 세 마리가 우르르 달려옵니다.
        if (b.t === 1) {
          const kinds = ['guard', 'runner', 'bow'];
          for (let i = -1; i <= 1; i++) if (G.foes.filter((f) => !f.boss && f.hp > 0).length < 8) {
            spawnFoe(pick(kinds), clamp(b.x + i * 80 - toward * 40, 30, G.layout.width - 30), GROUND);
            G.fx.push({ type: 'ring', x: clamp(b.x + i * 80 - toward * 40, 30, G.layout.width - 30), y: GROUND - 12, r: 30, t: 16, color: '#ffe45c' });
          }
          emit('boom');
        }
        if (b.t >= 34) rest(90);
      } else if (b.move === 'don10') {
        // 10,000원 후원: 여러 기술을 닥치는 대로 난사합니다.
        if (b.t % 16 === 2 && b.count < 6) {
          b.count++;
          const r = Math.floor(rng() * 5);
          if (r === 0) { for (let i = 0; i < 5; i++) { const [vx, vy] = aim(b.x, mouth, 2.9, (i - 2) * 0.18); shoot(b.x, mouth, vx, vy, { dmg: 11 }); } }
          else if (r === 1) G.zones.push({ x: p.x, y: GROUND, w: 70, h: 140, t: 34, dmg: 16 });
          else if (r === 2) { for (let i = -1; i <= 1; i++) shoot(clamp(p.x + i * 60, 30, G.layout.width - 30), 8, 0, 1.3, { dmg: 11, grav: 0.04 }); }
          else if (r === 3) { wave(b.x + 30, 1, 3.4, dmg, false); wave(b.x - 30, -1, 3.4, dmg, false); }
          else { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + b.count * 0.3; shoot(b.x, mouth, Math.cos(a) * 2.3, Math.sin(a) * 2.3, { dmg: 10 }); } }
          emit('shoot');
        }
        if (b.count >= 6 && b.t > 110) rest(120);
      } else if (b.move === 'don100') {
        // 100,000원 후원: 배경에서 라그가 물병을 흔들어 물을 뿌립니다. 바닥이 미끄럽고 스킬이 엉뚱한 쪽으로 나갑니다.
        // 상체만 거대하게 나온 라그가 물병을 위아래로 마구 흔들다가(140프레임) 뚜껑이 터지며 바닥이 물바다가 됩니다.
        if (b.t === 1) G.fx.push({ type: 'bottle', t: 380, life: 380 });
        if (b.t === 140) {
          G.wet = 780; G.quake = Math.max(G.quake, 14);
          G.fx.push({ type: 'banner', text: '병이 터졌다! 바닥이 미끄럽다! 스킬이 엇나간다!', t: 120, life: 120, color: '#8fd8ff' });
          emit('boom');
        }
        if (b.t > 190) rest(110);
      } else if (b.move === 'don1m') {
        // 1,000,000원 후원(2페이즈): 치즈가 잔뜩 떨어져 깨지면서 추랑이가 쏟아져 나옵니다.
        if (b.t % 6 === 1 && b.count < 18) {
          const k = b.count++;
          const x = k % 3 === 0 ? clamp(p.x + (rng() - 0.5) * 120, 40, G.layout.width - 40) : 50 + rng() * (G.layout.width - 100);
          G.zones.push({ x, y: GROUND, w: 54, h: 150, t: 48, t0: 48, dmg: 20, cheese: true });
        }
        if (b.count >= 18 && b.t > 150) { b.cine = false; b.millionDone = true; rest(170); }
      } else if (b.move === 'summon') {
        const minions = G.foes.filter((f) => !f.boss && f.hp > 0).length;
        for (let i = minions; i < 2; i++) spawnFoe('runner', clamp(b.x + (i ? 110 : -110), 30, G.layout.width - 30), GROUND);
        rest(100);
      } else if (b.move === 'reel') {
        // 낚아채기: 땅에 서 있으면 보스 쪽으로 끌려옵니다. 점프나 대시로 줄을 피하고, 끝의 한입을 조심하세요.
        const dur = enraged ? 60 : 50;
        if (b.t === 1) G.fx.push({ type: 'num', x: p.x, y: p.y - 70, text: '낚였다!', t: 50, color: '#ffb36b' });
        if (b.t <= dur && p.onGround && p.dash === 0 && Math.abs(p.x - b.x) > 36) p.x += Math.sign(b.x - p.x) * (enraged ? 2.4 : 1.9);
        if (b.t === dur + 6) {
          G.fx.push({ type: 'ring', x: b.x, y: b.y - 20, r: 62, t: 16, color: '#ffab76' });
          if (overlap({ x: b.x - 56, y: b.y - 40, w: 112, h: 40 }, body(p))) hurtPlayer(17, b.x);
          wave(b.x + 30, 1, 3.8, dmg, false); wave(b.x - 30, -1, 3.8, dmg, false);
          G.quake = Math.max(G.quake, 8);
          emit('boom');
        }
        if (b.t > dur + 12) rest(90);
      } else if (b.move === 'cut') {
        // 싹둑 편집: 양쪽 끝에서 안쪽으로 구역이 차례로 터지고, 라그가 있던 자리 근처만 비어 있습니다.
        if (b.t === 1) {
          const W = G.layout.width, gap = clamp(p.x, 120, W - 120);
          const step = 70, base = enraged ? 40 : 54;
          for (let k = 0; k * step < W / 2; k++) {
            for (const x of [step / 2 + k * step, W - step / 2 - k * step]) {
              if (Math.abs(x - gap) < 66) continue;
              G.zones.push({ x, y: GROUND, w: step - 4, h: 160, t: base + k * 4, dmg: 16 });
            }
          }
          G.fx.push({ type: 'num', x: gap, y: GROUND - 90, text: '✂', t: 60, color: '#ffe45c' });
        }
        if (b.t > 90) rest(95);
      } else if (b.move === 'hose') {
        // 물 뿜기: 호스를 아래에서 위로 쓸어 올리며 물줄기를 연달아 쏩니다. 낮을 땐 점프, 높을 땐 웅크려 피합니다.
        const n = enraged ? 11 : 8, every = 5;
        if (b.t % every === 1 && b.count < n) {
          const k = b.count / (n - 1);
          const ang = 0.05 + k * 0.75;
          shoot(b.x + b.dir * 20, GROUND - 10, b.dir * Math.cos(ang) * 3.4, -Math.sin(ang) * 3.4, { dmg: 11, text: '찰박' });
          emit('shoot');
          b.count++;
        }
        if (b.count >= n && b.t > n * every + 20) rest(90);
      } else if (b.move === 'speaker') {
        // 스피커 폭발: 라그 주변 세 곳에 시간차로 터지는 구역을 깝니다. 예고 표시를 보고 비켜야 합니다.
        if (b.t === 1) {
          const gaps = enraged ? [0, 90, -90, 180] : [0, 100, -100];
          gaps.forEach((off, i) => {
            const x = clamp(p.x + off, 50, G.layout.width - 50);
            G.zones.push({ x, y: GROUND, w: 84, h: 150, t: 40 + i * 16, dmg: 16 });
          });
        }
        if (b.t > 40 + (enraged ? 3 : 2) * 16 + 10) rest(95);
      } else if (b.move === 'parcel') {
        // 택배 던지기: 라그 주변 세 곳으로 상자를 포물선으로 던집니다. 떨어지면 터집니다.
        if (b.t % 30 === 1) {
          const T = 58, offs = enraged ? [-90, 0, 90] : [-60, 40];
          for (const off of offs) {
            const tx = clamp(p.x + off, 20, G.layout.width - 20) - b.x;
            shoot(b.x, mouth, tx / T, (GROUND - 6 - mouth - 0.5 * 0.18 * T * (T + 1)) / T, { dmg: 13, grav: 0.18, bomb: true, text: '택배 도착', r: 11 });
          }
          emit('shoot');
          if (++b.count >= (enraged ? 3 : 2)) rest(85);
        }
      } else if (b.move === 'sweep') {
        // 대검 휘두르기: 앞으로 초승달 충격파를 연달아 보냅니다. 뛰어넘어야 합니다.
        if (b.t % 16 === 1) {
          wave(b.x + b.dir * (b.w / 2 + 6), b.dir, 4.6 + b.count * 0.5, dmg, false);
          G.fx.push({ type: 'ring', x: b.x + b.dir * 30, y: b.y - 26, r: 42, t: 10, color: '#cfe9ff' });
          emit('boom');
          if (++b.count >= (enraged ? 4 : 3)) rest(80);
        }
      } else if (b.move === 'spin') {
        // 회전 돌진: 낮게 돌며 벽에 튕깁니다. 몸 아래쪽만 닿으니 뛰어넘으면 피합니다.
        b.vx = b.dir * (enraged ? 8 : 6.6);
        if (overlap({ x: b.x - b.w / 2, y: b.y - 28, w: b.w, h: 28 }, body(p))) hurtPlayer(16, b.x);
        if (b.t % 6 === 1) G.fx.push({ type: 'dust', x: b.x - b.dir * b.w * 0.4, y: b.y, t: 14, life: 14, big: true });
        const wall = (b.dir < 0 && b.x <= b.w / 2 + 1) || (b.dir > 0 && b.x >= G.layout.width - b.w / 2 - 1);
        if (wall) {
          b.dir *= -1;
          b.count++;
          G.fx.push({ type: 'ring', x: b.x, y: b.y - 20, r: 44, t: 14, color: '#ffab76' });
          G.quake = Math.max(G.quake, 8);
          emit('boom');
        }
        if (b.count >= (enraged ? 3 : 2) || b.t > 260) rest(85);
      } else if (b.move === 'ring') {
        // 알림 고리: 사방으로 퍼지지만 한 곳만 비어 있습니다. 그 틈으로 피하세요.
        if (b.t % 32 === 1) {
          const n = 14, gap = Math.floor(rng() * n);
          for (let i = 0; i < n; i++) {
            if (i === gap || i === (gap + 1) % n) continue;
            const a = (i / n) * Math.PI * 2;
            shoot(b.x, mouth, Math.cos(a) * 2.6, Math.sin(a) * 2.6, { dmg: 11 });
          }
          emit('shoot');
          if (++b.count >= (enraged ? 3 : 2)) rest(85);
        }
      } else if (b.move === 'drop') {
        // 내리꽂기: 솟아올랐다가 표시된 자리로 떨어집니다.
        if (b.t === 1) { b.vy = -13; b.onGround = false; b.vx = 0; b.dropX = null; }
        else if (b.dropX === null && b.vy >= 0) {
          b.dropX = clamp(p.x, b.w / 2 + 10, G.layout.width - b.w / 2 - 10);
          G.zones.push({ x: b.dropX, y: GROUND, w: 120, h: 180, t: enraged ? 26 : 34, dmg: 20 });
        }
        if (b.dropX !== null) b.vx = clamp(b.dropX - b.x, -9, 9);
        if (b.onGround && b.t > 12) {
          b.vx = 0;
          wave(b.x + 34, 1, 4.2, dmg, false);
          wave(b.x - 34, -1, 4.2, dmg, false);
          G.fx.push({ type: 'ring', x: b.x, y: b.y - 6, r: 86, t: 18, color: '#ffe45c' });
          G.quake = Math.max(G.quake, 14);
          emit('boom');
          rest(85);
        }
      } else if (b.move === 'spiral') {
        // 소용돌이: 보스가 돌며 팔 두 갈래로 탄을 흩뿌립니다. 흐름을 읽고 틈으로 빠져나가야 합니다.
        const total = enraged ? 36 : 26;
        if (b.t % 4 === 1 && b.count < total) {
          const a = b.count * 0.42 * (b.dir || 1);
          for (const arm of [0, Math.PI]) shoot(b.x, mouth, Math.cos(a + arm) * 2.2, Math.sin(a + arm) * 2.2, { dmg: 10 });
          if (ph >= 3) shoot(b.x, mouth, Math.cos(a + Math.PI / 2) * 2.2, Math.sin(a + Math.PI / 2) * 2.2, { dmg: 10 });
          if (b.count % 6 === 0) emit('shoot');
          b.count++;
        }
        if (b.count >= total && b.t > total * 4 + 20) rest(95);
      } else if (b.move === 'cross') {
        // 교차 사격: 양쪽 가장자리에서 낮은 탄(점프로 피함)과 높은 탄(그대로 서서 피함)이 엇갈려 날아옵니다.
        const W = G.layout.width, waves = enraged ? 4 : 3;
        if (b.t % 30 === 1 && b.count < waves) {
          const low = b.count % 2 === 0, y1 = low ? GROUND - 10 : GROUND - 64, y2 = low ? GROUND - 64 : GROUND - 10;
          shoot(8, y1, 3.0, 0, { dmg: 12, r: 8, text: low ? '쿵' : '삑' });
          shoot(W - 8, y2, -3.0, 0, { dmg: 12, r: 8, text: low ? '삑' : '쿵' });
          emit('shoot');
          b.count++;
        }
        if (b.count >= waves && b.t > waves * 30 + 50) rest(90);
      } else if (b.move === 'wall') {
        // 쓸어가기 벽: 한쪽 끝에서 반대쪽으로 구역이 줄줄이 터지며 지나가고, 한 군데만 비어 있습니다.
        if (b.t === 1) {
          const W = G.layout.width, step = 54, from = b.x < W / 2 ? 0 : 1, n = Math.ceil(W / step);
          const gap = 2 + Math.floor(rng() * (n - 4));
          for (let k = 0; k < n; k++) {
            if (k === gap || k === gap + 1) continue;
            const x = from ? W - step / 2 - k * step : step / 2 + k * step;
            G.zones.push({ x, y: GROUND, w: step - 2, h: 130, t: 34 + k * (enraged ? 5 : 7), dmg: 16 });
          }
        }
        if (b.t > 140) rest(95);
      } else if (b.move === 'barrage') {
        // 연속 조준탄: 빠른 세 발을 짧은 간격으로 계속 겨눕니다. 대시나 점프로 한 발씩 비켜야 합니다.
        const bursts = enraged ? 5 : 4;
        if (b.t % 16 === 1 && b.count < bursts) {
          for (const off of [-0.18, 0, 0.18]) { const [vx, vy] = aim(b.x, mouth, 3.7, off); shoot(b.x, mouth, vx, vy, { dmg: 11 }); }
          emit('shoot');
          b.count++;
        }
        if (b.count >= bursts && b.t > bursts * 16 + 14) rest(85);
      }
    }
    physics(b);
  }

  // ---------- 보상 ----------
  function makeRewards() {
    const p = G.player;
    const hammers = shuffle(Object.keys(HAMMERS).filter((id) => !p.hammers.includes(id)));
    const relics = shuffle(Object.keys(RELICS).filter((id) => !p.relics.includes(id)));
    const out = [];
    // 가끔 방송 중 사건: 안전한 보상 대신 선택지가 갈리는 거래가 나옵니다.
    if (!isBossRoom() && relics.length && rng() < EVENT_CHANCE) {
      return shuffle([{ type: 'heal' }, { type: 'maxhp' }, { type: 'risky', id: relics[0] }]);
    }
    if (p.hammers.length < 2) out.push({ type: 'hammer', id: hammers[0] }, { type: 'hammer', id: hammers[1] });
    else if (rng() < 0.4) out.push({ type: 'hammer', id: hammers[0] });
    for (const id of relics) if (out.length < 3) out.push({ type: 'relic', id });
    if (p.hp < p.max * 0.65) out[out.length - 1] = { type: 'heal' };
    return shuffle(out);
  }
  function rewardText(r) {
    if(r.type==='curse') {
      const [name,desc,note]=(r.encore?D.ENCORE:D.CURSES)[r.id];
      return {kind:'저주 계약',name,desc,note,color:'#ffc880'};
    }
    const p = G.player;
    if (r.type==='evolution') {
      const [name,desc]=D.EVOLUTIONS[r.id];
      const link=D.SYNERGIES.find(([a,b])=>a===r.id && evolved(b) || b===r.id && evolved(a));
      if(link) return {name,desc,kind:'연계 진화',note:link[2],color:'#eed1a2'};
      return {name,desc,kind:'진화',color:'#ffdf87'};
    }
    if (r.type === 'heal') return { kind: '휴식', name: '컵라면', desc: '생명 45 회복', color: '#ff9db5' };
    if (r.type === 'relic') return { kind: '아이템', name: RELICS[r.id].name, desc: RELICS[r.id].desc, color: '#ffe7a1' };
    if (r.type === 'maxhp') return { kind: '방송 사건', name: '장비 점검', desc: '최대 생명 +15, 생명 15 회복', color: '#8be8a8' };
    if (r.type === 'risky') return { kind: '방송 사건', name: '악플 읽기', desc: RELICS[r.id].name + ' 획득 — 대신 생명 ' + RISKY_COST + ' 잃음', note: RELICS[r.id].desc, color: '#c9b8ff' };
    const h = HAMMERS[r.id];
    const note = p.hammers.length < 2 ? '보조 해머로 추가' : HAMMERS[p.hammers[1]].name + '와 교환';
    return { kind: '해머', name: h.name, desc: h.tag + ' 스킬: ' + h.skill.desc, note, color: h.color };
  }
  // 받는 순간 바로 효과가 있는 유물 처리
  function gainRelic(id) {
    const p = G.player;
    if (id === 'thick') { p.max += 20; p.hp = Math.min(p.max, p.hp + 20); }
  }
  G.offerEncore=function(practice=false) {
    G.practiceContract=practice;
    G.encoreOffer=true;
    G.rewards=D.ENCORE.map((_,id)=>({type:'curse',id,encore:true}));
    G.state='reward';
  };
  G.offerContract=function(practice) {
    G.encoreOffer=false;
    G.practiceContract=practice;
    G.rewards=shuffle(D.CURSES.map((_,id)=>({type:'curse',id}))).slice(0,3);
    G.state='reward';
  };
  function chooseReward(i) {
    if (G.state !== 'reward' || (i >= 0 && !G.rewards[i])) return;
    const p = G.player, r = i < 0 ? { type: 'none' } : G.rewards[i];   // -1: 보상 없이 넘어감
    if (r.type === 'heal') p.hp = Math.min(p.max, p.hp + 45);
    if (r.type === 'relic' && !G.next?.own(r.id)) { p.relics.push(r.id); gainRelic(r.id); }
    if (r.type === 'maxhp') { p.max += 15; p.hp = Math.min(p.max, p.hp + 15); }
    if (r.type === 'risky') {
      p.relics.push(r.id); gainRelic(r.id);
      // 목숨을 걸지는 않게, 최소 1은 남깁니다.
      p.hp = Math.max(1, p.hp - RISKY_COST);
    }
    if (r.type === 'hammer') {
      G.fx.push({ type: 'num', x: p.x, y: p.y - 92, text: TAUNT[Math.floor(rng() * TAUNT.length)], t: 110, color: '#ff9db5' });
      if (p.hammers.length < 2) p.hammers.push(r.id);
      else { p.hammers[1]=r.id; if(p.active===1) p.combo=0; }
    }
    emit('select');
    if(r.type==='evolution') p.evolutions.push(r.id);
    G.show?.gained(r);
    const contract=G.rewards[0]?.type==='curse';
    if(contract && G.encoreOffer) {
      p.encore=i<0?-1:r.id;
      G.encoreOffer=false; G.state='play';
      if(G.practiceContract) { G.practiceContract=false; return; }
      G.wx.signed=true;
      checkClear();
      return;
    }
    if(contract) {
      p.curse=i<0?-1:r.id;
      if(G.practiceContract) { G.practiceContract=false; G.state='play'; return; }
    }
    if(!contract && G.mail && !isBossRoom()) { nextMail(); return; }
    if(!contract && !isBossRoom() && G.rewards[0]?.type!=='evolution') {
      const pool=shuffle(D.EVOLUTIONS.map((_,i)=>i).filter(i=>!evolved(i)));
      if(pool.length) {
        G.rewards=pool.slice(0,2).map(id=>({type:'evolution',id}));
        return;
      }
    }
    if(!contract && G.room+1===ROOMS_PER_CHAPTER && bossRooms().length) {
      G.offerContract(false); return;
    }
    // 보스가 아직 없는 장은 보스 방을 건너뛰고 다음 장으로 갑니다.
    if (isBossRoom() && !lastBossRoom()) { G.bossAt++; p.hp = Math.min(p.max, p.hp + 40); }
    else if (isBossRoom() || (G.room + 1 === ROOMS_PER_CHAPTER && !bossRooms().length)) { G.chapter++; G.room = 0; G.bossAt = 0; p.hp = Math.min(p.max, p.hp + 60); if(G.mail) { const go=()=>openChapter(); if(G.tale) G.tale.leave(G.chapter-1,go); else go(); return; } }
    else G.room++;
    enterRoom();
  }

  // 방송 연장: 클리어 뒤 같은 장비로 처음부터 다시 — 적이 강해집니다.
  function skipChoice() {
    if (G.state === 'pick') start(pick(G.offer));
    else if (G.state === 'reward') chooseReward(-1);
    else if (G.state === 'inbox') openMail(Math.floor(rng()*G.mail.offer.length));
    else if (G.state === 'shop') G.show.leaveShop();
    else if (G.state === 'vote') G.state = 'play';
  }
  function goEndless() {
    if (G.state !== 'win') return;
    G.player.curse=-1; G.player.h=PLAYER_SIZE; G.player.prev={...NO_INPUT}; G.loop = (G.loop || 0) + 1;
    G.chapter = 0; G.room = 0; G.bossAt = 0; G.foes = []; G.hype = 0; G.tension = 0;
    if(G.run) { G.run.over = false; G.vod = null; }   // 이 다음에 쓰러지면 다시보기를 새로 올린다
    const p = G.player;
    p.hp = Math.min(p.max, p.hp + 60);
    if(G.mail) openChapter(); else enterRoom();
    G.fx.push({ type: 'banner', text: '방송 연장 ' + G.loop + '회차!', t: 90, life: 90, color: '#ffe45c' });
  }

  function checkClear() {
    if (G.job && !G.job.done) return;
    if (G.foes.some((f) => (f.hp > 0 && !f.noClear) || f.flight)) return;   // 내 추랑이와 택배는 방 클리어를 막지 않는다
    if (G.waveLeft > 0) { spawnWave(); return; }
    if (G.next?.busy()) return;      // 옆집 소파가 아직 방에 있다
    if(G.wx?.hunt) {
      if(!G.wx.settled) return;
      G.player.curse=-1; G.clearTimer=109;
      if(G.wx.story && !G.wx.signed && G.chapter===LAST_CHAPTER()) { G.offerEncore(); return; }
    }
    // 쓰러지는 모습을 잠깐 보여 주고 넘어갑니다.
    if (!G.clearTimer) G.show?.cleared();
    if (++G.clearTimer < (isBossRoom() ? 110 : 55)) return;
    const boss = G.foes.find((f) => f.boss);
    if (boss && G.bossQueue && G.bossQueue.length) { handOff(boss); return; }
    // 마지막 장의 마지막 보스를, 보스가 없는 장이면 마지막 방을 끝내면 클리어입니다.
    if (G.chapter >= LAST_CHAPTER() && (boss ? lastBossRoom() : !bossRooms().length && G.room + 1 === ROOMS_PER_CHAPTER)) {
      addViewers(500);
      if(G.tale && CHAPTERS[G.chapter].hidden) G.tale.curtain();      // 숨은 장. 마지막 공연이 끝났다
      else if(G.tale?.on()) G.tale.finale();
      else say(TALK.win, () => { G.state = 'win'; G.show?.finish('win'); emit('win'); });
      return;
    }
    addViewers(30 + (G.roomMod && G.roomMod.id === 'blackout' ? 80 : 0) + (G.roomMod && G.roomMod.id === 'trolls' ? 40 : 0));
    if (has('cleanbadge') && !G.roomHurt) { addViewers(60); G.player.hp = Math.min(G.player.max, G.player.hp + 8); G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 60, text: '무결점!', t: 50, color: '#9ff3ff' }); }
    if (G.mission && G.mission.state === 'on' && (G.mission.id === 'nohit' || G.mission.id === 'fast')) missionDone();
    G.shots = []; G.waves = []; G.zones = [];
    skills.clear();
    if(G.mail && !isBossRoom()) { settleMail(); return; }
    G.next?.boss();
    G.rewards = G.show?.bossGifts() || makeRewards();
    G.state = 'reward';
    emit('clear');
  }

  function ragTool(p){
    return p.maul?C.sprites.hammers.maul:C.sprites.hammers[p.hammers[p.active]]||C.sprites.hammers.blade;
  }
  function ragLayer(p,id,x,y){
    // 히트스톱 동안 가장 크게 터진 칸이 멈춰 보이도록 몇 틱 앞선 칸부터 켠다.
    G.fx.push({type:'ragLayer',id,x,y,at:G.frame-(id==='flash'?1:2),dir:p.facing,length:ragTool(p).length,
      t:Math.ceil(60*C.sprites.vfx['rag-'+id].frames/C.sprites.vfx['rag-'+id].fps)+1});
  }
  // 칸은 설계표의 ticks만 따른다. 들기 0~4, 넘기기 5~6, 접촉 7, 눌러앉기 8~9, 되찾기 10~11.
  function attackFrame(p,a){
    const id=p.maul?'maul':'rag',{ends}=a.def,count=ends.length;
    let cell=ends.findIndex(end=>a.t<end);
    if(cell<0) cell=count-1;
    return C.spriteTick(p,id,a.swing||'heavy',cell,count,s=>{
      if(a.landed) return; // 내리꽂기의 소리와 먼지는 착지할 때 이미 냈다.
      if(s.ground && p.onGround) {
        const x=headOf(p,s).x;
        ragLayer(p,'ground',x,p.y); ragLayer(p,'flash',x,p.y-4);
        emit('huntKick',{dir:p.facing,mass:(p.maul?1.2:.8)*(a.finished?1:.7),vertical:C.huntFX.vertical});
        if(!a.stopped) emit('heavy',{part:'contact'});
      }
    },a.sequence);
  }
  // 떨어지는 동안에는 머리 위에 멈춰 두었다가 땅이 가까워지면 넘긴다.
  function plungeFrame(p){
    let floor=GROUND;
    for(const [x,y,w] of G.layout.plats||[]) if(p.x>x-8 && p.x<x+w+8 && y>=p.y) floor=Math.min(floor,y);
    const left=(floor-p.y)/C.footwork.plunge,cell=p.vy<0 || left>5?4:left>2?5:6;
    return C.spriteTick(p,p.maul?'maul':'rag','heavy',cell,12,null,'plunge');
  }
  function castFrame(p,c){
    const wind=c.wind||M.quick,cell=c.t<wind?Math.floor(7*c.t/wind):7+Math.floor(5*(c.t-wind)/(M.castHold+1));
    return C.spriteTick(p,p.maul?'maul':'rag','heavy',Math.min(11,cell),12,s=>{
      if(s.slash) emit('heavy',{part:'wind'});
      if(s.ground && p.onGround) ragLayer(p,'ground',headOf(p,s).x,p.y);
    },c);
  }
  // 점프 그림은 시간이 아니라 속도를 따른다. 차고 오르고, 정점에서 감고, 다리를 뻗으며 떨어진다.
  function leapFrame(p,land){
    const v=p.vy,cell=land ?? (v<-8?0:v<-5?1:v<-2?2:v<1.2?3:v<3.6?4:v<7?5:6);
    return C.spriteTick(p,p.maul?'maul':'rag','jump',cell,8);
  }
  function playerFrame(p){
    const id=p.maul?'maul':'rag',t=C.actorTiming;
    const attack=p.attack,cast=p.cast,swinging=p.plunge||attack||cast;
    // 이름은 ENGINE.STATE_PRIORITY의 순위를 따르고, 같은 순위면 먼저 적은 쪽을 쓴다.
    const chosen=ENGINE.pickState([
      ['dead',p.hp<=0 && (()=>actorFrame(p,id,'dead'))],
      ['dodge',p.dash>0 && (()=>actorFrame(p,id,'dash',DASH_TIME,DASH_TIME-p.dash))],
      ['hit',p.recoil && !swinging && !p.hurtPose && (()=>actorFrame(p,id,'clash',C.clash.body,C.clash.body-p.recoil.t))],
      ['hit',G.wx?.grit && !p.recoil && (()=>actorFrame(p,id,'grit'))],
      ['hit',p.hurtPose>0 && (()=>actorFrame(p,id,'hit',t.hit))],
      ['recovery_groggy',!swinging && p.onGround && !p.walking && p.charge<M.chargeStart && G.frame-p.landAt<t.land &&
        (()=>leapFrame(p,7))],
      ['joint_attack',G.wx?.bat && !p.plunge && (()=>{})], // 전리품을 휘두르는 그림은 wilds-hunt.js가 고른다.
      ['joint_attack',attack?.animation==='joint_attack' && !p.plunge && (()=>attackFrame(p,attack))],
      ['swing_active',p.plunge && (()=>plungeFrame(p))],
      ['swing_active',attack && (()=>attackFrame(p,attack))],
      ['swing_active',cast && (()=>castFrame(p,cast))],
      ['windup',p.charge>=M.chargeStart && (()=>actorFrame(p,id,'windup',M.chargeFull,p.charge-M.chargeStart))],
      ['walk',G.wx?.duck && (()=>actorFrame(p,id,'crouch',t.crouch))],
      ['walk',!p.onGround && (()=>leapFrame(p))],
      ['walk',p.walking && (()=>actorFrame(p,id,'walk'))],
      ['idle',()=>actorFrame(p,id,'idle')]
    ]);
    chosen[1]();
  }
  function actorFrame(actor,id,state,duration,age) {
    if(actor.actionStart==null || actor.sprite?.actor!==id || actor.sprite?.state!==state) actor.actionStart=G.frame;
    C.spriteTick(actor,id,state,age??(G.frame-actor.actionStart),duration);
  }
  function step(input) {
    if (G.state === 'scene') { updateScene(); return; }
    if (G.state !== 'play') {
      if(G.state==='dead' && G.player?.deathAge!=null){
        const p=G.player;
        C.spriteTick(p,p.maul?'maul':'rag','dead',++p.deathAge);
        if(G.wx?.hunt && G.wx.ally) C.spriteTick(G.wx.ally,'sol','dead',p.deathAge);
      }
      // 걷다가 대화나 알림함이 열리면 걷는 자세로 굳지 않게 세운다.
      if(G.player?.sprite?.state==='walk') { G.player.walking=false; C.spriteTick(G.player,G.player.maul?'maul':'rag','idle',0); }
      if (G.player) G.player.prev = Object.assign({}, input || NO_INPUT);
      return;
    }
    if(G.wx?.hunt || G.player?.stop || G.player?.stopTaps) {
      const m=G.wx?.hunt?G.wx:G.player;
      if(m.stop>0) {
        m.stop--;
        const taps=m.stopTaps??=new Set();
        for(const key of input?.taps||[]) taps.add(key);
        // 정지 전에 누르고 있던 키는 새 입력으로 되풀이하지 않는다.
        const prev=m.stopHeld||G.player.prev||NO_INPUT;
        for(const key of ['attack','dash','jump','skill','skill2','swap','mainSlot','maulSlot'])
          if(input?.[key] && !prev[key]) taps.add(key);
        m.stopHeld={...(input||NO_INPUT)};
        return;
      }
      if(m.stopTaps) {
        input={...(input||NO_INPUT),taps:new Set([...m.stopTaps,...(input?.taps||[])])};
        m.stopTaps=m.stopHeld=null;
      }
    }
    if(G.tale?.keys) input=G.tale.keys(input||NO_INPUT);   // 미니게임마다 쓰지 않는 단추를 뺀다
    G.frame++;
    G.time++;
    if (G.hype > 0) G.hype--;
    if (G.wet > 0) G.wet--;
    if (G.quake > 0) G.quake--;
    // 게이머의 등장·일시정지·카트리지 교체·마무리 동안은 평소 진행을 멈춥니다.
    G.hitstop=0;
    if (G.gx && gamer.locked()) { gamer.lockedStep(input || NO_INPUT); return; }
    if (G.cx && circus.locked()) { circus.lockedStep(input || NO_INPUT); return; }
    if (G.gm && gambler.locked()) { gambler.lockedStep(input || NO_INPUT); return; }
    if (G.sp && sponsor.locked()) { sponsor.lockedStep(input || NO_INPUT); return; }
    if (G.mg && magician.locked()) { magician.lockedStep(input || NO_INPUT); return; }
    if (G.sx && sns.locked()) { sns.lockedStep(input || NO_INPUT); return; }
    if (G.bd && bard.locked()) { bard.lockedStep(input || NO_INPUT); return; }
    if (G.wx && wilds.locked()) { wilds.lockedStep(input || NO_INPUT); return; }
    if (G.hitT > 0 && --G.hitT === 0) G.hits = 0;
    if (G.hits >= 20) clip('combo', G.hits + ' HIT 연타');
    if (!G.wx?.hunt && --G.donateT <= 0) { G.donateT = ((has('magnet') ? 900 : 1500) + Math.floor(rng() * (has('magnet') ? 700 : 1200))) * (conceptIs('donor') ? 0.5 : 1); donate(); }
    if (G.roomMod) {
      G.modT++;
      if (G.roomMod.id === 'donor' && G.donateT > 420) G.donateT = 420;
      if (G.roomMod.id === 'lag' && G.modT % 210 === 150) {
        for (const f of G.foes) if (!f.boss && f.hp > 0) f.stun = Math.max(f.stun, 70);
        G.fx.push({ type: 'banner', text: '렉 걸림!', t: 50, life: 50, color: '#b8f0ff' });
      }
      if (G.roomMod.id === 'trolls' && G.modT % 70 === 0) {
        const x = clamp(G.player.x + (rng() - 0.5) * 360, 30, G.layout.width - 30);
        shoot(x, 10, 0, 1.6, { dmg: 7, grav: 0.02, text: '악플', r: 9 });
      }
    }
    if (G.mission && G.mission.state === 'on') {
      G.mission.t++;
      if (G.mission.id === 'combo' && G.hits >= 10) missionDone();
      if (G.mission.id === 'fast' && G.mission.t > 40 * 60) missionFail();
    }
    updatePlayer((G.sx && G.sx.held) || (G.wx && G.wx.held) ? NO_INPUT : G.wx ? wilds.filter(input || NO_INPUT) : G.sx ? sns.filter(input || NO_INPUT) : G.mg ? magician.filter(input || NO_INPUT) : input || NO_INPUT);   // 와일즈: 섬광에 좌우 뒤집힘
    if (G.state !== 'play' || G.wx?.scene) return;
    playerFrame(G.player);
    discharge(); echoes();
    if(G.wx?.scene) return;
    skills.step();
    if (G.state !== 'play' || G.wx?.scene) return;
    if (G.gm) gambler.tick(input || NO_INPUT);
    if (G.gx) gamer.tick(input || NO_INPUT);
    if (G.cx) circus.tick(input || NO_INPUT);
    if (G.sp) sponsor.tick(input || NO_INPUT);
    if (G.mg) magician.tick(input || NO_INPUT);
    if (G.sx) sns.tick(input || NO_INPUT);
    if (G.wx) wilds.tick(input || NO_INPUT);
    G.roomStep?.();
    G.show?.tick();
    G.party?.tick();
    if (G.wx?.scene) return;
    if (G.state !== 'play') return;
    for (const f of G.foes.slice()) {
      const n0 = G.shots.length;
      const foot=f.x;
      (f.boss ? updateBoss : updateFoe)(f);
      if (f.rushT > 0 && !(--f.rushT % 3) && !f.boss && f.hp > 0 && G.state === 'play' && !G.wx?.scene) updateFoe(f);      // 방해 물건에 닿아 기운이 난 몹은 세 번에 한 번 더 움직인다
      if(!f.boss && C.sprites.gear[f.kind]){
        const since=G.frame-f.recoverAt;
        const state=f.state==='down'?'dead':f.hurt>0?'hit':f.state==='tell'||f.state==='note'?'windup':
          f.state==='act'||G.frame-f.releaseAt<C.actorTiming.arrowRelease?'swing_active':
          f.state==='rest' && since>=0 && since<C.actorTiming.troopRecover?'recovery_groggy':
          f.state==='move'?'walk':'idle';
        if(state==='swing_active' && (f.kind==='bow'||f.kind==='carrier'))
          C.spriteTick(f,'churang',state,G.frame-f.releaseAt,C.actorTiming.arrowRelease,null,f.releaseAt);
        else if(state==='recovery_groggy')
          C.spriteTick(f,'churang',state,since,C.actorTiming.troopRecover,null,f.recoverAt);
        else actorFrame(f,'churang',state,state==='windup'?(f.state==='note'?C.noter.write:f.tellTotal):state==='hit'?C.actorTiming.hit:
          state==='swing_active'?M.act[f.kind]:0);
      }
      if(!star(f.kind) || !G.wx?.hunt) {
        const walking=f.state==='move' || (f.boss && f.state==='rest');
        f.roll=walking && !f.stun && !f.hurt?groundStride(f,f.x-foot,f.h):0;
      }
      // 큰손 후원 추랑이의 탄은 전부 '후원+험담' 말풍선입니다.
      if (f.boss && f.kind === 'sponsor') for (let i = n0; i < G.shots.length; i++) { const sh = G.shots[i]; if (!sh.friendly) { sh.coin = true; sh.text = '₩' + pick(SPONSOR.amounts).toLocaleString() + ' ' + pick(SPONSOR.insults); } }
    }
    if (!G.voted) {
      const bb = G.foes.find((f) => f.boss && f.hp > f.max * 0.15 && f.hp <= f.max * 0.5);
      if (bb) { G.voted = true; startVote(); return; }
    }
    updateShots();
    if (G.state !== 'play') return;
    updateWaves();
    if (G.state !== 'play') return;
    updateZones();
    for (const e of G.fx) {
      if(e.type==='weaponStroke')
        C.spriteTick(e,e.maul?'maul':'rag','swing_active',e.life-e.t,e.life);
      e.t--;
    }
    ENGINE.trimFx(G.fx);
    G.foes = G.foes.filter((f) => !(f.state === 'down' && f.t <= 0 && !f.boss));
    if (G.state === 'play') checkClear();
  }

  const gambler = GAMBLER({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND });
  const gamer = GAMER({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND });
  const circus = CIRCUS({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND });
  const sponsor = SPONSOR_BOSS({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND, talk: say });
  const magician = MAGICIAN({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND });
  const sns = SNS({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND });
  const wilds = WILDS({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND });
  const bard = BARD({ G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND });

  // 세계에 남는 스킬(skills.js): 판정과 그림이 G.fields의 같은 객체를 씁니다.
  const skills = SKILLS({
    G, rng, GROUND, emit, reflectInCircle, circleHits, overlap, body, power, wave, addTension,
    hit(field, foe, dmg, kb, stun) {
      let dir = Math.sign(foe.x - field.x) || field.dir;
      if (field.kind === 'arc') dir = 0;                  // 벼락은 방향이 없어 방패에 막히지 않음
      if (field.kind === 'fault' && kb === 5) dir = field.dir;   // 지면파는 진행 방향
      if (field.hitDir !== undefined) dir = field.hitDir;
      G.hitSrc = field.echo ? 'echo' : null;
      const ok = damageFoe(foe, dmg, dir, kb);
      G.hitSrc = null;
      if (ok && foe.hp > 0 && stun > 0) { if (foe.boss) foe.poise = (foe.poise || 0) + 1; else foe.stun = Math.max(foe.stun, stun); }
      return ok;
    },
  });

  Object.assign(G, {
    skills, sponsor, gambler, gamer, circus, magician, sns, wilds, bard, openMail, retryChapter, openPick, start, resetGame, step, advanceTalk, skipScene, chooseReward, chooseVote, skipChoice, goEndless, rewardText, viewerBonus, isBossRoom,
    debug: { justDodge, bossTell: BOSS_TELL, gainRelic, addTension, applyRoomMod, shoot, hurtPlayer, damageFoe, makeElite, enterRoom, solo, spawnFoe, spawnBoss, reflect,
      wave, launch, power, addViewers, killFoe, openInbox, openChapter, saveChapter, reflectInCircle, reflectInBox },
  });
  return G;
}

const API = { createGame, NO_INPUT };
if (typeof module !== 'undefined') module.exports = API;
else root.SIM = API;
})(this);
