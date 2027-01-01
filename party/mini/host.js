/* 미니게임의 라그 쪽: 고르기 → 규칙 → 놀이 → 결과. 대회는 준비 → 투표 → 규칙 → 놀이 → 결과를 되풀이하고 우승 발표로 끝난다. 누가 하는지, 언제 시작하고 끝나는지, 구경하는 사람의 가리키기와 앉기를 맡는다.
   놀이마다의 규칙은 tiles.js, omok.js 같은 파일에 있다. 방청객 난입(party/host.js)이 빌려 준 것만 쓴다. */
(function () {
'use strict';
const M = window.MINI, { ORDER, GROUPS, TEAM, VERSUS, CUPS, GAMES, ACTS, SIT, POINTS, READY, TEXT } = M.DATA, K = M.kit, V = M.views, { C, W, now, clamp } = K;
const r1 = v => Math.round(v * 10) / 10;

/* X: list() 들어와 있는 사람, byNo, talk(번호) 지금 하고 있는 말, say(모두에게), tell(id, 한 사람에게), gap(), deck() 노래를 틀 소리 장치 {ctx, out}, sfx(이름, 크기) 라그에게만, loud 모두에게 들리는 소리, dirty() 형편이 바뀌었다, box() 화면 틀, exit() 라그라이크로 */
function make(X) {
  let phase = '', picked = ORDER[0], game = '', round = 0, seed = 1, at = 0, endAt = 0, sureAt = -1e9, canvas = null, ui = null, play = null, players = [], result = null, marks = [], sitters = [], veils = [];
  const opts = {}, totals = new Map(), known = new Map(), spark = K.sparks(), VOTE = 16000, STAY = 14000;       // 대회에서 투표하는 시간, 결과를 보여 주는 시간
  let streak = { no: -1, n: 0 }, cup = null, cupN = 5, cands = [], voteAt = 0, champs = [], spin = null;    // cup {n 놀이 수, i 지금 몇째, sums {번호: 점수}, used 지난 놀이}, champs 지난 대회 우승자, spin 아무거나 고르는 중
  const bets = new Map();                                                // 구경하는 사람이 고른 1등 {번호: 고른 사람}
  const optsOf = id => Object.fromEntries(GAMES[id].opts.map(([, key, all]) => [key, opts[id]?.[key] ?? all[0][0]]));
  const able = () => X.list().filter(g => !g.watch && !g.idle).map(g => g.no);                 // 같이 하겠다는 사람
  const crew = () => (phase === 'ready' || GAMES[game]?.open ? able() : players);
  const who = no => X.byNo(no) || known.get(no);
  // 놀이들이 쓰는 창구. guest.js에도 같은 이름의 것이 있다. team(번호) 팀전의 편(0 빨강, 1 파랑, -1 없음), mate(번호, 번호) 같은 편인가
  const A = {
    host: true, me: 0, play: true, o: {}, spark, get seed() { return seed; }, get round() { return round; }, get ui() { return ui; }, get P() { return ui.P; },
    t: () => now() - at, now, gap: () => X.gap(), players: crew, people: () => X.list().filter(g => !g.idle).map(g => g.no),
    talk: no => X.talk(no), name: no => (no ? K.short(who(no)?.name || '', 10) : TEXT.rag), look: no => { const s = A.team(no), l = who(no)?.look || K.PLAIN, o = s < 0 ? l : K.teamed(l, s); return champs.includes(no) ? K.crowned(o) : o; },
    team: no => (split() ? sides.get(no) ?? -1 : -1), mate: (a, b = 0) => { const s = A.team(a); return a !== b && s >= 0 && s === A.team(b); },
    watchers: () => X.list().filter(g => !g.idle && (!crew().includes(g.no) || play?.free?.(g.no))).length,
    deck: () => X.deck?.() || null, sfx: (n, v = 1) => X.sfx(n, v), loud: (n, v = 1) => X.loud(n, v),
    say: d => X.say({ k: 'mf', r: round, d }), tell(no, d) { const g = X.byNo(no); if (g) X.tell(g.id, { k: 'mt', r: round, d }); }, dirty: () => X.dirty(),
  };

  const field = A.field = K.writer(() => canvas);

  // ---------- 팀전. 모두를 빨강 팀과 파랑 팀으로 나누고 등수 점수를 팀끼리 더해서 겨룬다 ----------
  let teamOn = false, cupTeam = false, cupKind = 0; const sides = new Map();          // sides {번호: 편}. 라그는 0번이다
  const split = () => sides.size > 1 && (cup ? cup.team && (phase === 'vote' || phase === 'crown' || TEAM.includes(game)) : teamOn && TEAM.includes(game) && ['ready', 'play', 'end'].includes(phase));
  const heads = s => [...sides.values()].filter(v => v === s).length, enlist = no => { const a = heads(0), b = heads(1); sides.set(no, a === b ? Math.floor(Math.random() * 2) : a < b ? 0 : 1); };
  // fresh면 처음부터 다시 섞는다. 아니면 새로 온 사람만 모자란 팀에 넣고, 두 사람 넘게 차이 나면 옮긴다
  function deal(fresh) {
    const all = [0, ...able()]; if (fresh) sides.clear(); for (const no of [...sides.keys()]) if (!all.includes(no)) sides.delete(no); for (const no of all.filter(no => !sides.has(no)).sort(() => Math.random() - .5)) enlist(no);
    while (Math.abs(heads(0) - heads(1)) > 1) { const big = heads(0) > heads(1) ? 0 : 1, list = all.filter(no => sides.get(no) === big); sides.set(list[Math.floor(Math.random() * list.length)], 1 - big); }
  }
  // 팀마다 점수를 더한다. 사람 수가 다르면 한 사람 평균으로 견준다. v 두 팀의 점수, q 사람 수가 같은가, w 이긴 팀(비기면 -1)
  function tally(of) { const n = [0, 0], sum = [0, 0]; for (const [no, s] of sides) { n[s]++; sum[s] += of(no); } const q = n[0] === n[1], v = q ? sum : sum.map((a, s) => Math.round(a / Math.max(1, n[s]) * 10) / 10); return { v, q: q ? 1 : 0, w: v[0] === v[1] ? -1 : v[0] > v[1] ? 0 : 1 }; }
  const gain = (no, n) => { totals.set(no, (totals.get(no) || 0) + n); if (cup) cup.sums.set(no, (cup.sums.get(no) || 0) + n); }, cupTally = () => (cup?.team && sides.size > 1 ? tally(no => cup.sums.get(no) || 0) : null);

  // ---------- 넘어가기 ----------
  function attach() {
    canvas = document.createElement('canvas'); canvas.className = 'party-mini'; X.box().append(canvas); X.box().classList.add('minigame');
    ui = K.screen(canvas, { down: (x, y, e) => { if (phase === 'play') play.down?.(x, y, e); }, move: (x, y) => { if (phase === 'play') play.move?.(x, y); }, up: (x, y) => { if (phase === 'play') play.up?.(x, y); }, right: (x, y) => { if (phase === 'play') play.right?.(x, y); }, off: () => play?.out?.(), deny: () => X.sfx('wrong', .5) });
  }
  function clean() { play?.stop?.(); field(null); play = null; marks = []; sitters = []; veils = []; spark.clear(); }
  function open() { if (phase) return; if (!canvas) attach(); K.load(['cards', 'cards2', 'cards3', 'cards4', 'cards5', 'cards6', 'cards7', 'cards8', 'cards9', 'cards10', 'cards11', 'bg_pick', 'rag', 'hand', 'puff', 'cup', 'crown']); phase = 'pick'; X.dirty(); }
  function close() { if (!phase && !canvas) return; clean(); phase = ''; result = cup = null; canvas?.remove(); X.box().classList.remove('minigame'); canvas = ui = null; for (const g of X.list()) g.vote = ''; X.dirty(); }
  function toPick() { clean(); if (phase === 'crown' && cup?.team && sides.size > 1) { const s = cupTally(); champs = [...sides].filter(o => o[0] && (s.w < 0 || o[1] === s.w)).map(o => o[0]); } else if (phase === 'crown' && cup) { const best = Math.max(0, ...cup.sums.values()); champs = best ? [...cup.sums].filter(o => o[1] === best && o[0]).map(o => o[0]) : []; } cup = null; spin = null; phase = 'pick'; for (const g of X.list()) g.vote = ''; X.dirty(); }
  function begin(id) {
    if (able().length < GAMES[id].min) { X.sfx('wrong'); return; }
    if (cup ? cup.team : teamOn && TEAM.includes(id)) deal(phase === 'pick'); else sides.clear();
    clean(); result = null; spin = null; bets.clear(); game = picked = id; round++; seed = 1 + Math.floor(Math.random() * 2 ** 31); at = now() + READY; phase = 'ready'; A.o = cup ? { ...optsOf(id), ...GAMES[id].quick } : optsOf(id);
    for (const g of X.list()) { g.vote = ''; g.rests = {}; }
    K.load([...M.GAMES[id].art, V.BACK[id], 'hand', 'puff', 'cloud']); play = M.GAMES[id].make(A); X.loud('ready'); X.dirty();
  }
  function start() { players = able(); phase = 'play'; at = Math.min(at, now()); play.start?.(); X.sfx('whistle', .7); X.dirty(); }
  function finish() {
    if (phase !== 'play') return;
    const r = play.result(), many = r.list.length > 1, twice = cup && cup.i === cup.n - 1 ? 2 : 1; let place = 1;
    // 놀이가 점수를 정해 주면(셋째 값) 그대로 준다. 결과가 같으면 등수도 점수도 같다
    result = { t: r.title, l: r.list.map(([no, text, set], i, all) => {
      const last = all[i - 1]; if (last && !(set !== undefined && last[2] === set || set === undefined && last[1] === text)) place = i + 1;
      const pay = many ? (set ?? (POINTS[place] || 1)) * twice : 0; if (pay) gain(no, pay); return [no, text, pay, no ? A.name(no) : '', place];
    }) };
    if (many && VERSUS.includes(game) && !r.title.includes('비겼') && A.o.mode !== 'split') { (books['vs|' + game] ||= [0, 0])[r.list[0][0] ? 1 : 0]++; save(); result.b = ['지금까지 ' + fought(game), 0]; } else if (many) result.b = record(game, A.o, r.best || r.list[0]); const firsts = result.l.filter(o => o[4] === 1).map(o => o[0]), right = many ? [...bets].filter(([no, v]) => firsts.includes(v) && who(no)).map(o => o[0]) : [];
    if (many) { const solo = firsts.length === 1 ? firsts[0] : -1; streak = { no: solo, n: solo >= 0 && streak.no === solo ? streak.n + 1 : 1 }; if (solo >= 0 && streak.n > 1) result.sk = [solo, streak.n, solo ? A.name(solo) : '']; }
    if (split()) { const pay = new Map(result.l.map(o => [o[0], o[2]])), s = result.tm = tally(no => pay.get(no) || 0); for (const [no, side] of sides) if (side === s.w) gain(no, 2); }          // 이긴 팀은 모두 2점씩 더 받는다
    if (cup) { cup.log.push(result.l.map(o => [o[0], o[4]])); for (const no of right) cup.hits.set(no, (cup.hits.get(no) || 0) + 1); }
    for (const no of right) gain(no, 2); if (right.length) result.w = right.slice(0, 12).map(A.name);
    clean(); phase = 'end'; endAt = now(); X.loud('win', .8); X.dirty();
  }
  // ---------- 최고 기록. 이 컴퓨터에만 남는다. 초와 타는 적을수록, 나머지는 클수록 좋다 ----------
  const BEST = 'party-mini-best', books = (() => { try { return JSON.parse(localStorage.getItem(BEST)) || {}; } catch (err) { return {}; } })(), bookKey = (id, o) => [id, ...GAMES[id].opts.map(([, key]) => o[key])].join('|');
  const fought = id => { const b = books['vs|' + id]; return b ? '라그 ' + b[0] + '승 : ' + b[1] + '승 추랑이들' : ''; }, save = () => { try { localStorage.setItem(BEST, JSON.stringify(books)); } catch (err) { /* 저장하지 못해도 놀이는 이어진다 */ } };
  const bestText = id => { if (VERSUS.includes(id)) return fought(id); const b = GAMES[id].best && books[bookKey(id, optsOf(id))]; return b ? '최고 기록 ' + b[1] + ' · ' + K.short(b[2], 7) : ''; };
  function record(id, o, first) {
    const m = GAMES[id].best && /^([\d.]+)(점|개|쌍|명|초|타|번)$/.exec(first[1]); if (!m) return null; const key = bookKey(id, o), old = books[key], n = +m[1], low = m[2] === '초' || m[2] === '타'; if (!n) return null; if (old && !(low ? n < old[0] : n > old[0])) return ['최고 기록 ' + old[1] + ' · ' + old[2], 0];
    books[key] = [n, first[1], first[0] ? A.name(first[0]) : TEXT.rag]; save(); return [old ? '새 기록! 지난 기록은 ' + old[1] + ' · ' + old[2] : '첫 기록을 남겼어요', 1];
  }
  const sums = (from = totals) => [...from].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([no, n]) => [no, n, no ? A.name(no) : '']);

  // ---------- 대회 ----------
  // 다음 놀이의 후보 셋. 이미 한 놀이는 빼고 되도록 갈래가 다른 것으로
  function choices() {
    const n = able().length, ok = ORDER.filter(id => GAMES[id].min <= n && !cup.used.includes(id) && (!cup.team || TEAM.includes(id)) && (!CUPS[cup.kind][1] || CUPS[cup.kind][1].includes(GROUPS[V.groupOf(id)][0]))).sort(() => Math.random() - .5), out = [];
    for (const id of ok) if (out.length < 3 && !out.some(q => V.groupOf(q) === V.groupOf(id))) out.push(id); for (const id of ok) if (out.length < 3 && !out.includes(id)) out.push(id); return out;
  }
  // 대회가 끝날 때 읽어 주는 글. 한 사람으로 정해지는 것만
  function awards() {
    const one = m => { const best = Math.max(0, ...m.values()), top = [...m].filter(o => o[1] === best); return best > 1 && top.length === 1 ? [top[0][0] ? A.name(top[0][0]) || known.get(top[0][0])?.name || '' : TEXT.rag, best] : null; }, count = f => { const m = new Map(); for (const list of cup.log) for (const [no, place] of list) if (f(place)) m.set(no, (m.get(no) || 0) + 1); return m; };
    const out = [], win = one(count(p => p === 1)), near = one(count(p => p === 2 || p === 3)), eye = one(cup.hits), s = [...cup.sums.values()].sort((a, b) => b - a); if (win) out.push('1등을 가장 많이 한 사람: ' + win[0] + ' (' + win[1] + '번)'); if (near) out.push('2등과 3등을 가장 많이 한 사람: ' + near[0] + ' (' + near[1] + '번)'); if (eye) out.push('1등을 가장 많이 맞힌 사람: ' + eye[0] + ' (' + eye[1] + '번)');
    if (s.length > 1 && s[0] > s[1] && s[0] - s[1] < 4 && !cup.team) out.push('1등과 2등의 차이는 겨우 ' + (s[0] - s[1]) + '점이었어요'); return out;
  }
  function cupStart() { if (!able().length) { X.sfx('wrong'); return; } cup = { n: cupN, i: -1, sums: new Map(), used: [], team: cupTeam, kind: cupKind, log: [], hits: new Map() }; if (cupTeam) deal(true); else sides.clear(); cupNext(); }
  function cupNext() {
    clean(); result = null; for (const g of X.list()) g.vote = ''; if (cup.i + 1 >= cup.n) { phase = 'crown'; cup.aw = awards(); endAt = now(); X.loud('fanfare'); X.dirty(); return; }
    cup.i++; cands = choices(); if (!cands.length) { cup.used = []; cands = choices(); } phase = 'vote'; voteAt = now() + VOTE; X.loud('ready', .7); X.dirty();
  }
  function cupPlay(id) { if (!cup || phase !== 'vote' || GAMES[id].min > able().length) { X.sfx('wrong'); return; } cup.used.push(id); begin(id); }
  function cupTick() {
    if (phase === 'end') { if (now() - endAt > STAY) cupNext(); return; } if (phase !== 'vote') return;
    const all = X.list().filter(g => !g.idle && !g.watch), w = votes(); if (all.length && all.every(g => cands.includes(g.vote))) voteAt = Math.min(voteAt, now() + 1200); if (now() < voteAt) return;
    const best = Math.max(0, ...cands.map(id => w[id] || 0)), top = cands.filter(id => (w[id] || 0) === best && GAMES[id].min <= able().length); if (top.length) cupPlay(top[Math.floor(Math.random() * top.length)]); else voteAt = now() + 5000;
  }
  let counted = 0;
  function tick() {
    if (!phase) return;
    for (const g of X.list()) known.set(g.no, { name: g.name, look: g.look });
    if (split()) for (const no of phase === 'crown' ? [] : crew()) if (!sides.has(no)) { enlist(no); X.dirty(); }                // 도중에 온 사람
    if (phase === 'ready') {
      const n = Math.ceil((at - now()) / 1000); if (n !== counted) { counted = n; if (n > 0 && n < 4) X.sfx('ready', .8); }           // 셋 둘 하나와 시작 소리는 시청자 화면도 제 시계로 낸다
      if (now() >= at) start();
    }
    if (cup) cupTick();
    if (spin && now() > spin.at) { const list = ORDER.filter(id => GAMES[id].min <= able().length && id !== picked); if (phase !== 'pick' || !list.length) spin = null; else { picked = list[Math.floor(Math.random() * list.length)]; spin.at = now() + 60 + (9 - spin.n) * 16; if (--spin.n < 1) { spin = null; X.sfx('reveal', .8); X.dirty(); } else X.sfx('tick', .8); } }
    if (phase !== 'play') return;
    const t = now() - at, o = GAMES[game], most = o.time?.(A.o);
    play.tick?.(t);
    veils = veils.filter(v => now() - v.at < M.VEIL); marks = marks.filter(m => now() - m.at < 2500); sitters = sitters.filter(s => (s.off ? now() - s.off < 420 : true)); for (const s of sitters) if (!s.off && now() - s.at > SIT.stay) s.off = now();
    if (play.over || most && t > most + (o.grace || 0)) finish();
  }

  // ---------- 구경하는 사람이 하는 일 ----------
  function act(g, id, x, y) {
    const o = ACTS[id], rests = g.rests ||= {}, t = now(), back = (w, c) => X.tell(g.id, { k: 'ma', i: id, w, c: Math.round(c) });
    if (!o) return;
    // 막 끝난 판이거나 아직 쉬는 중이다. 말없이 넘기면 시청자 화면은 보낸 줄 알고 쉬므로 알려 준다
    if (phase !== 'play' || !(play.acts || GAMES[game].acts).includes(id) || crew().includes(g.no) && !play.free?.(g.no)) return back('no', 0);
    if ((rests[id] || 0) > t + 400) return back('no', rests[id] - t);
    if (o.aim && ![x, y].every(Number.isFinite)) return;
    let why = '';
    if (id === 'point') { marks = marks.filter(m => m.no !== g.no); marks.push({ no: g.no, x, y, at: t }); X.say({ k: 'mf', r: round, m: [g.no, Math.round(x), Math.round(y)] }); X.sfx('pop_up', .5); }
    else if (id === 'sit') {
      if (sitters.filter(s => !s.off).length >= SIT.most || sitters.some(s => s.no === g.no && !s.off)) why = 'busy';
      else { x = clamp(x, 26, W - 26); y = clamp(y + 26, 66, 356); sitters.push({ no: g.no, x, y, at: t, off: 0 }); X.say({ k: 'mf', r: round, w: [g.no, Math.round(x), Math.round(y)] }); X.loud('sit'); }
    } else if (id === 'veil') {
      if (veils.length > 1 || veils.some(v => t - v.at < 2400)) why = 'busy';
      else { const v = { no: g.no, y: Math.round(clamp(y, 96, 306)), d: x < W / 2 ? 1 : -1, at: t }; veils.push(v); X.say({ k: 'mf', r: round, f: [v.no, v.y, v.d] }); X.loud('cloud', .7); }
    } else why = play.act?.(g.no, id, x, y) || '';
    if (!why) rests[id] = t + o.cool;
    back(why, why ? 700 : o.cool);
  }
  // 라그가 눌러서 치운다
  function shoo(s) { if (s.off) return; s.off = now(); X.loud('caught', .6); X.say({ k: 'mf', r: round, u: s.no }); }
  function hear(g, [kind, ...a]) {
    if (kind === 'c') { X.tell(g.id, { k: 'mc', t: a[0], h: r1(now()) }); return; }
    if (kind === 'j') { const off = !a[0]; if (!!g.watch !== off) { g.watch = off; if (phase === 'play' && off && crew().includes(g.no) === false) play.left?.(g.no); X.dirty(); } return; }
    // 투표. 둘째 값이 1이면 그 놀이에 걸고 0이면 거둔다(없으면 누를 때마다 바뀐다)
    if (kind === 'v' && (phase === 'pick' || phase === 'vote')) { g.vote = GAMES[a[0]] && (a[1] === undefined ? g.vote !== a[0] : !!a[1]) && (phase === 'pick' || cands.includes(a[0])) ? a[0] : ''; X.sfx('move', .8); X.dirty(); return; }
    if (kind === 'b') { if (a[0] === round && phase === 'ready' && g.watch && (a[1] === 0 || able().includes(a[1]))) bets.set(g.no, a[1]); return; }
    if (kind === 'a') { act(g, a[0], a[1], a[2]); return; }
    if (kind === 'g' && a[0] === round && phase === 'play' && play.hear && crew().includes(g.no)) play.hear(g.no, a.slice(1));
  }
  function left(no) { players = players.filter(n => n !== no); sides.delete(no); if (phase === 'play') play.left?.(no); if (phase) X.dirty(); }

  // ---------- 그리기 ----------
  // 두 번 눌러야 그만둔다. 순위가 있는 놀이는 그때까지의 결과를 보여 준다
  const quit = () => { if (now() - sureAt >= 2600) { sureAt = now(); X.sfx('move'); return; } sureAt = -1e9; if (GAMES[game].cut && now() - at > 8000) finish(); else { X.sfx('wrong', .6); if (cup) { cup.i--; cupNext(); } else toPick(); } };        // 대회에서 끝내지 못한 놀이는 세지 않는다
  const votes = () => { const o = {}; for (const g of X.list()) if (g.vote) o[g.vote] = (o[g.vote] || 0) + 1; return o; };
  const RUN = {
    look(id) { if (picked !== id) { picked = id; X.sfx('move'); X.dirty(); } }, tab(i) { if (V.groupOf(picked) !== i) RUN.look(GROUPS[i][1][0]); }, start: () => begin(picked), opt(key, value) { (opts[picked] ||= {})[key] = value; X.sfx('move'); X.dirty(); }, exit() { X.exit(); },
    go() { at = Math.min(at, now() + 3000); X.dirty(); }, cancel() { if (cup) { cup.i--; cup.used.pop(); cupNext(); } else toPick(); }, again: () => begin(game), other: toPick, next: () => cupNext(),
    cup() { phase = 'cup'; X.sfx('move'); X.dirty(); }, any() { if (!spin) spin = { n: 9, at: 0 }; }, team() { teamOn = !teamOn; X.sfx('move'); X.dirty(); },
  };
  const CUP = { n(n) { cupN = n; X.sfx('move'); X.dirty(); }, team(on) { cupTeam = on; X.sfx('move'); X.dirty(); }, kind(v) { cupKind = v; X.sfx('move'); X.dirty(); }, start: cupStart, back: toPick, look: cupPlay, done: toPick, fine() { toPick(); (opts.wheel ||= {}).mode = 'write'; begin('wheel'); }, stop() { if (now() - sureAt >= 2600) { sureAt = now(); X.sfx('move'); return; } sureAt = -1e9; toPick(); } };
  function frame() {
    if (!phase || !canvas) return;
    if (phase === 'play' || phase === 'ready' && now() >= at || spin) tick();
    ui.begin(); const c = ui.c;
    if (phase === 'pick') V.pick(ui, { host: true, id: picked, tab: V.groupOf(picked), votes: votes(), people: able().length, opts: opts[picked] || {}, best: bestText(picked), team: teamOn, run: RUN });
    else if (phase === 'cup') V.cup(ui, A, { host: true, n: cupN, team: cupTeam, kind: cupKind, people: able().length, who: able(), run: CUP });
    else if (phase === 'vote') V.vote(ui, A, { host: true, ids: cands, votes: votes(), left: voteAt - now(), cup, totals: sums(cup.sums), sure: now() - sureAt < 2600, run: CUP });
    else if (phase === 'crown') V.crown(ui, A, { host: true, totals: sums(cup.sums), team: cupTally(), awards: cup.aw, n: cup.n, age: now() - endAt, run: CUP });
    else if (phase === 'ready') V.intro(ui, A, { host: true, id: game, left: Math.max(0, at - now()), who: able(), playing: true, bet: -1, cup, run: RUN });
    else if (phase === 'end') V.end(ui, A, { host: true, id: game, title: result.t, list: result.l, best: result.b, right: result.w, streak: result.sk, team: result.tm, totals: sums(cup ? cup.sums : totals), age: now() - endAt, cup: cup && { n: cup.n, i: cup.i, left: endAt + STAY - now() }, run: RUN });
    else {
      play.draw(c, A.t()); const dx = play.camX?.() || 0;
      spark.draw(c, dx); M.over(c, A, marks, sitters, dx); M.veils(c, A, veils, ui, v => { veils = veils.filter(q => q !== v); X.sfx('cloud', .7); });
      for (const s of sitters) if (!s.off) ui.spot('sit' + s.no, s.x - 27, s.y - 66, 54, 70, () => shoo(s));
      const sure = now() - sureAt < 2600; ui.button('quit', sure ? '정말 끝내기' : '그만하기', 570, 2, 66, 19, quit, { size: 9, color: sure ? C.red : '' });
    }
    ui.end();
  }
  // 참이면 이 키는 여기서 썼다. 새로고침과 소리 끄기는 그대로 둔다
  const GO = ['Enter', 'NumpadEnter', 'Space', 'KeyZ'], BACK = ['Escape', 'KeyX', 'Backspace'];
  function key(code, on, again) {
    if (!phase || /^F\d+$/.test(code) || code === 'KeyM') return false;
    if (phase === 'play') { if (play.key?.(code, on, again)) return true; if (on && !again && code === 'Escape') quit(); return true; }
    if (!on || again) return true;
    if (phase === 'pick') {
      // 왼쪽 끝이나 오른쪽 끝에서 더 가면 옆 갈래로 넘어간다
      const tab = V.groupOf(picked), ids = GROUPS[tab][1], i = ids.indexOf(picked), move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[code], side = Math.sign(move || 0);
      if (Math.abs(move) === 1 && (!ids[i + move] || Math.floor(i / 3) !== Math.floor((i + move) / 3))) RUN.tab((tab + side + GROUPS.length) % GROUPS.length); else if (move && ids[i + move]) RUN.look(ids[i + move]);
      if (GO.includes(code)) begin(picked); if (BACK.includes(code)) RUN.exit();
    } else if (phase === 'cup') { if (GO.includes(code)) cupStart(); if (BACK.includes(code)) toPick(); }
    else if (phase === 'vote') { const n = /^(?:Digit|Numpad)([1-3])$/.exec(code); if (n && cands[n[1] - 1]) cupPlay(cands[n[1] - 1]); if (code === 'Escape') CUP.stop(); }
    else if (phase === 'crown') { if (now() - endAt > 2500 && (GO.includes(code) || BACK.includes(code))) toPick(); } else if (phase === 'ready') { if (GO.includes(code)) RUN.go(); if (code === 'Escape') RUN.cancel(); }
    else if (phase === 'end' && now() - endAt > 900) { if (cup) { if (GO.includes(code)) cupNext(); } else { if (GO.includes(code)) begin(game); if (BACK.includes(code)) toPick(); } }
    return true;
  }
  function state() {
    const o = { s: phase, ...(champs.length ? { cr: champs } : {}) };                           // 맨 위 칸의 k, b, v는 소식을 나르는 쪽(share)이 쓴다. 여기서 쓰지 않는다
    if (phase === 'pick') Object.assign(o, { g: picked, w: votes(), p: able().length, bt: bestText(picked) });
    if (phase === 'ready' || phase === 'play' || phase === 'end') Object.assign(o, { g: game, r: round, sd: seed, at: Math.round(at), o: A.o, in: phase === 'end' ? [] : crew() });
    if (phase === 'play' && play.state) o.d = play.state();
    if (phase === 'end') Object.assign(o, { e: result, t: sums(cup ? cup.sums : totals) });
    if (split()) o.tm = [0, 1].map(s => [...sides].filter(q => q[1] === s).map(q => q[0])); if (phase === 'crown') { o.aw = cup.aw; if (cup.team) o.ty = cupTally(); }
    if (phase === 'cup') o.c = { n: cupN, t: cupTeam ? 1 : 0, q: cupKind }; else if (cup) o.c = { n: cup.n, i: cup.i, ...(phase === 'vote' ? { x: cands, u: Math.round(voteAt) } : phase === 'end' ? { u: Math.round(endAt + STAY) } : {}) };
    if (phase === 'vote' || phase === 'crown') Object.assign(o, { w: votes(), t: sums(cup.sums) });
    return o;
  }
  return {
    open, close, tick, frame, hear, left, key, state, get on() { return !!phase; }, get song() { return !phase ? '' : phase === 'ready' || phase === 'play' ? GAMES[game].song : 'lobby'; },
    // 노래는 계속 흐르게 두고 소리만 끈다(의자 뺏기)
    get quiet() { return phase === 'play' && !!play.quiet?.(); },
    // 놀이판 위에 서 있어서 관람석에는 없는 사람
    release() { if (phase === 'play') play.release?.(); },
    away: no => phase === 'play' && !!GAMES[game].field && crew().includes(no),
    // 그림 맞히기의 답은 채팅에 남기지 않는다. 참이면 여기서 먹었다
    chat: (g, text) => phase === 'play' && !!play.chat?.(g.no, text),
  };
}
/* 가리키는 손과 앉은 추랑이. 라그 화면과 구경하는 화면에 같은 모습으로 나온다 */
M.over = (c, A, marks, sitters, dx) => {
  const t = now();
  for (const m of marks) {
    const age = t - m.at, tap = Math.floor(age / 260) % 2, a = Math.min(1, age / 120, (2500 - age) / 300);
    K.put(c, 'hand', tap, m.x - dx, m.y + 2, 64, 118, .3, { alpha: a }); c.save(); c.globalAlpha *= Math.max(0, a); K.text(c, A.name(m.no), clamp(m.x - dx, 30, W - 30), m.y - 39, 8.6, C.mint, 'center'); c.restore();
  }
  for (const s of sitters) {
    const age = t - s.at, out = s.off ? (t - s.off) / 420 : 0, come = Math.min(1, age / 170);
    if (out >= 1) continue;
    const y = s.y - (1 - come * come) * 70 - Math.sin(out * Math.PI) * 26 + out * 30;
    K.person(c, A.look(s.no), s.x + out * 46, y, out ? 30 : come < 1 ? 19 : age < 320 ? 15 : 14 + Math.floor(age / 700) % 2, 1.5, { alpha: 1 - out });
    if (!out) K.text(c, A.name(s.no), s.x, s.y - 68, 8.6, C.mint, 'center');
  }
};
// 지나가는 구름. 보낸 추랑이가 타고 있다. 놀이를 하는 사람은 눌러서 제 화면의 구름을 걷을 수 있다(off가 있을 때)
M.VEIL = 6400;
M.veils = (c, A, list, ui, off) => {
  const t = now();
  for (const v of list) {
    const u = (t - v.at) / M.VEIL, x = v.d > 0 ? -170 + 980 * u : 810 - 980 * u, y = v.y + Math.sin(t / 420 + v.no) * 3; if (u >= 1) continue;
    for (const [a, b, k] of [[-88, 14, .44], [84, 12, .46], [-44, -6, .56], [46, -8, .54]]) K.put(c, 'cloud', 1, x + a, y + b, 120, 58, k);
    K.person(c, A.look(v.no), x, y - 4, 14 + Math.floor(t / 600) % 2, 1.05, { dir: v.d }); K.put(c, 'cloud', 1, x, y + 12, 120, 58, .66); K.text(c, A.name(v.no), x, y - 58, 9.6, C.mint, 'center', .34);
    if (off) { K.text(c, '누르면 걷혀요', x, y + 20, 9.6, C.ink, 'center', 0); ui.spot('veil' + v.no, x - 112, y - 50, 224, 92, () => { for (const [a, b] of [[-66, 8], [0, -10], [66, 8]]) A.spark.pop(x + a, y + b, 76); off(v); }); }
  }
};
M.host = make;
})();
