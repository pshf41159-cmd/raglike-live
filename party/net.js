/* 방청객 난입의 통신. 가입도 서버도 없이, 누구나 쓰는 공개 중계소(MQTT) 하나를 골라 그 위로 주고받는다.
   중계소에는 뜻 없는 방 번호와 잠근 글만 지나간다.
   - 초대 링크에는 여덟 글자만 들어간다. 라그의 공개 열쇠를 오래 갈아서(15만 번) 뽑은 글자라, 같은 글자가 나오는 열쇠를 따로 만들어 라그인 척할 수 없다.
     방 번호와 방 열쇠는 이 여덟 글자를 다시 오래 갈아서 얻는다. 그래서 링크가 짧아도 하나씩 넣어 보며 남의 방을 찾아낼 수 없다.
     공개 열쇠를 그냥 보내면 누구나 글자를 계산할 수 있으므로, 방송이 열려 있다는 신호까지 방 열쇠로 잠근다.
   - 라그가 보내는 것은 모두 서명한다. 링크를 가진 시청자도 라그인 척할 수 없다.
   - 시청자마다 열쇠가 달라 남의 추랑이를 대신 움직일 수 없다.
   - 같은 컴퓨터나 같은 집이면 중계소를 거치지 않고 곧바로 잇는다(전화선). 이때 주고받는 것은 집 안에서만 통하는 임시 이름이라 인터넷 주소가 드러나지 않는다.
     라그가 '빠른 연결'을 켜고 시청자도 켰을 때만 인터넷 너머로도 곧바로 잇는다. 그때는 서로의 인터넷 주소를 알 수 있다. */
(function () {
'use strict';
// 중계소. extra는 고를 때 얹는 벌점(밀리초). 뒤의 둘은 1초에 열 번 넘게 보내면 버리는 것을 재어 보고 뒤로 미뤘고, 쓰게 되면 장면 사이를 gap만큼 벌린다
const RELAYS = [
  { url: 'wss://broker.hivemq.com:8884/mqtt', extra: 0 }, { url: 'wss://test.mosquitto.org:8081/mqtt', extra: 250 },
  { url: 'wss://broker.emqx.io:8084/mqtt', extra: 900, gap: 170 }, { url: 'wss://broker.connectmq.com:8084/mqtt', extra: 900, gap: 170 },
];
const BURST = 8, GAP = 60;                                                     // 중계소를 고를 때 연달아 보내 보는 수와 간격
const BEACON = 1, WIDE = 2, CLOSE = 3, HELLO = 4, WORD = 5, KNOCK = 6;         // 봉투 종류
const JSON_KIND = 0, PACKED = 1, TAPE = 2, SHOT = 3;                           // 알맹이 종류
const subtle = window.crypto?.subtle;
const enc = new TextEncoder(), dec = new TextDecoder();
const random = n => crypto.getRandomValues(new Uint8Array(n));
function join(...parts) {
  let n = 0, at = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const hex = b => Array.from(b, v => v.toString(16).padStart(2, '0')).join('');
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const six = n => { const b = new Uint8Array(6); for (let i = 5; i >= 0; i--) { b[i] = n % 256; n = Math.floor(n / 256); } return b; };
const num = b => b.reduce((a, v) => a * 256 + v, 0);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const squeeze = bytes => through(bytes, new CompressionStream('deflate-raw'));
const stretch = bytes => through(bytes, new DecompressionStream('deflate-raw'));
const quietly = () => {};

// ---------- 중계소 한 줄 (MQTT 3.1.1, QoS 0) ----------
const word = s => { const b = enc.encode(s); return join([b.length >> 8, b.length & 255], b); };
function packet(head, ...parts) {
  const body = join(...parts), size = [];
  let n = body.length;
  do { const b = n % 128; n = Math.floor(n / 128); size.push(n ? b | 128 : b); } while (n);
  return join([head], size, body);
}
function relay(url, topics, on) {
  let ws = null, ready = false, dead = false, beat = 0, heard = Date.now(), asked = 0, rest = new Uint8Array(0), asks = 1;
  const end = () => {
    if (dead) return;
    dead = true; clearTimeout(limit); clearInterval(beat);
    try { ws?.close(); } catch (e) { /* 이미 닫혔다 */ }
    on.close?.();
  };
  const limit = setTimeout(() => { if (!ready) end(); }, 9000);
  const send = bytes => { if (!dead && ws?.readyState === 1) ws.send(bytes); };
  const id = () => { asks = asks % 60000 + 1; return [asks >> 8, asks & 255]; };
  const line = {
    put(topic, bytes) { if (ready) send(packet(0x30, word(topic), bytes)); },
    sub(list) { if (ready && list.length) send(packet(0x82, id(), ...list.flatMap(t => [word(t), [0]]))); },
    unsub(list) { if (ready && list.length) send(packet(0xA2, id(), ...list.map(word))); },
    load: () => ws?.bufferedAmount || 0,
    stop() { if (dead) return; on = {}; send(packet(0xE0)); end(); },
  };
  function read() {
    while (rest.length > 1) {
      let size = 0, unit = 1, i = 1, b;
      do { if (i >= rest.length) return; b = rest[i++]; size += (b & 127) * unit; unit *= 128; } while (b & 128 && i < 5);
      if (rest.length < i + size) return;
      const first = rest[0], body = rest.subarray(i, i + size);
      rest = rest.subarray(i + size);
      const kind = first >> 4;
      if (kind === 2) {                                   // 들어왔다
        if (body[1]) return end();
        send(packet(0x82, [0, 1], ...topics.flatMap(t => [word(t), [0]])));
      } else if (kind === 9 && !ready) {                  // 들을 자리를 받았다. 나중에 더 부탁한 자리의 답은 볼 것 없다
        if (body.subarray(2).some(v => v > 2)) return end();
        ready = true; clearTimeout(limit);
        // 10초마다 안부를 묻고, 다음에 물을 때까지 아무 소리도 없었으면 죽은 줄로 본다. 예전에는 길게는 1분 넘게 죽은 줄을 붙들고 있었다
        beat = setInterval(() => { if (asked && heard < asked) { end(); return; } asked = Date.now(); send(packet(0xC0)); }, 10000);
        on.open?.();
      } else if (kind === 3) {
        const n = body[0] << 8 | body[1], from = 2 + n + (first & 6 ? 2 : 0);
        on.message?.(dec.decode(body.subarray(2, 2 + n)), body.slice(from));
      }
      if (dead) return;
    }
  }
  try {
    ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => send(packet(0x10, word('MQTT'), [4, 2, 0, 60], word('c' + hex(random(10)))));
    ws.onmessage = e => { heard = Date.now(); const got = new Uint8Array(e.data); rest = rest.length ? join(rest, got) : got; read(); };
    ws.onclose = ws.onerror = end;
  } catch (e) { setTimeout(end); }
  return line;
}

// ---------- 전화선: 중계소를 거치지 않고 곧바로 잇기 ----------
const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
// 인터넷 주소가 적힌 줄을 모두 뺀다. 남는 것은 집 안에서만 통하는 임시 이름(.local)뿐이다. 보낼 때도 받을 때도 거른다
const homeOnly = sdp => sdp.split(/\r?\n/).filter(l => !l.startsWith('a=candidate:') || /\.local$/i.test(l.split(' ')[4] || '')).map(l => (l.startsWith('c=') ? 'c=IN IP4 0.0.0.0' : l)).join('\r\n');
const gathered = pc => new Promise(done => {
  if (pc.iceGatheringState === 'complete') { done(); return; }
  const t = setTimeout(done, 1500);
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
});
const canWire = () => typeof window.RTCPeerConnection === 'function';
/* 한 가닥. on.open(), on.message(글), on.close(). 순서가 지켜지고 잃어버리지 않는다. 내용은 브라우저가 알아서 잠근다.
   누구와 이었는지는 잠근 중계소 글로 주고받은 지문이 보증한다 */
function cord(far, on) {
  const pc = new RTCPeerConnection({ iceServers: far ? STUN : [] }), clean = s => (far ? s : homeOnly(s));
  let dc = null, dead = false, limp = 0, opened = false;
  const end = () => {
    if (dead) return;
    dead = true; clearTimeout(limit); clearTimeout(limp);
    try { dc?.close(); } catch (e) { /* 이미 닫혔다 */ }
    try { pc.close(); } catch (e) { /* 이미 닫혔다 */ }
    on.close?.();
  };
  const limit = setTimeout(() => { if (!opened) end(); }, 13000);
  const start = () => { if (opened || dead) return; opened = true; clearTimeout(limit); on.open?.(); };
  function use(c) {
    dc = c; dc.binaryType = 'arraybuffer';
    dc.onopen = start; dc.onclose = dc.onerror = end;
    dc.onmessage = e => { if (!dead && e.data instanceof ArrayBuffer) on.message?.(new Uint8Array(e.data)); };
    if (dc.readyState === 'open') setTimeout(start);
  }
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    clearTimeout(limp);
    if (s === 'failed' || s === 'closed') end(); else if (s === 'disconnected') limp = setTimeout(end, 3500);
  };
  return {
    async offer() { use(pc.createDataChannel('x')); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); return clean(pc.localDescription.sdp); },
    async answer(sdp) { pc.ondatachannel = e => use(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: clean(sdp) }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); return clean(pc.localDescription.sdp); },
    accept: sdp => pc.setRemoteDescription({ type: 'answer', sdp: clean(sdp) }),
    put(bytes) { if (dead || dc?.readyState !== 'open') return false; try { dc.send(bytes); return true; } catch (e) { return false; } },
    get load() { return dc?.bufferedAmount || 0; }, end,
  };
}

// ---------- 잠그기 ----------
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' }, ECDH = { name: 'ECDH', namedCurve: 'P-256' }, SHA = { name: 'ECDSA', hash: 'SHA-256' };
const digest = async b => new Uint8Array(await subtle.digest('SHA-256', b));
const born = async (algo, uses) => { const k = await subtle.generateKey(algo, true, uses), j = await subtle.exportKey('jwk', k.privateKey); return { kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }; };
const secretOf = (jwk, algo, uses) => subtle.importKey('jwk', jwk, algo, false, uses);
const publicOf = jwk => join([4], un64(jwk.x), un64(jwk.y));
async function shared(secret, pub, group, room) {
  const other = await subtle.importKey('raw', pub, ECDH, false, []);
  const base = await subtle.importKey('raw', await subtle.deriveBits({ name: 'ECDH', public: other }, secret, 256), 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: group, info: room }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// 봉투: 종류 1 + (앞머리) + 난수 12 + 잠근 글
async function seal(key, type, body, front = []) {
  const iv = random(12), shut = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: Uint8Array.of(type) }, key, body);
  return join([type], front, iv, new Uint8Array(shut));
}
const unseal = async (key, data, from) => new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(from, from + 12), additionalData: Uint8Array.of(data[0]) }, key, data.subarray(from + 12)));
async function parcel(value) {
  const plain = enc.encode(JSON.stringify(value));
  return plain.length > 220 ? [PACKED, await squeeze(plain)] : [JSON_KIND, plain];
}
const unpack = async (kind, inside) => JSON.parse(dec.decode(kind === PACKED ? await stretch(inside) : inside));

// ---------- 초대 링크의 여덟 글자 ----------
// 헷갈리는 글자(0 O I l)는 쓰지 않는다
const LETTERS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', CODE = /^[1-9A-HJ-NP-Za-km-z]{8}$/;
async function grind(bytes, salt, size) {
  const key = await subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 150000 }, key, size * 8));
}
const lettersOf = async pubs => { const b = await grind(pubs, 'raglike guest code', 16); return Array.from({ length: 8 }, (_, i) => LETTERS[(b[i * 2] << 8 | b[i * 2 + 1]) % LETTERS.length]).join(''); };
const placeOf = async code => { const b = await grind(enc.encode(code), 'raglike guest room', 32); return { room: b.slice(0, 16), group: b.slice(16) }; };

/* 자리(topic): /h 신호와 소식, /t 장면, /s 사진(장면을 못 보는 사람만 듣는다), /p/번호 한 사람에게, /u 라그에게, /e 중계소를 고를 때의 메아리 */

// ---------- 라그 쪽 ----------
const newRoom = async () => ({ sign: await born(ECDSA, ['sign', 'verify']), dh: await born(ECDH, ['deriveBits']), at: Date.now() });
const pubsOf = secret => join(publicOf(secret.sign), publicOf(secret.dh)), codeOf = secret => lettersOf(pubsOf(secret));
/* on.state('connecting'|'open'|'down'), on.message(번호, 글, 첫 인사인지), on.direct(번호, 이어졌는가), on.stranger(번호) 명단에 없는 사람이 말을 걸었다 */
async function host(secret, on) {
  const pubs = pubsOf(secret), code = await lettersOf(pubs), { room, group } = await placeOf(code), top = hex(room);
  const signer = await secretOf(secret.sign, ECDSA, ['sign']), dh = await secretOf(secret.dh, ECDH, ['deriveBits']);
  const wideKey = await subtle.importKey('raw', group, 'AES-GCM', false, ['encrypt']);
  const guests = new Map(), fails = {};
  let link = null, live = true, seq = 0, chain = Promise.resolve(), waiting = 0, greetings = 30, shone = -1e9, far = false;
  const sign = async body => new Uint8Array(await subtle.sign(SHA, signer, body));
  const next = () => (seq = Math.max(seq + 1, Date.now()));

  /* 네 중계소에 여덟 번씩 연달아 보내 보고, 빠르면서 하나도 흘리지 않는 곳을 쓴다.
     same: 잘 쓰던 중계소가 잠깐 끊긴 것이면 다시 재지 않고 그 주소에 바로 건다. 시청자들도 거기서 기다리고 있다 */
  function choose(same) {
    if (!live) return;
    on.state?.('connecting');
    const began = performance.now(), tries = [];
    let done = false, limit = 0;
    const judge = late => {
      if (done || !live) return;
      const good = tries.filter(t => t.score && !t.gone).sort((a, b) => a.score - b.score)[0], left = tries.filter(t => !t.score && !t.gone);
      if (same && !good && (late || !left.length)) { done = true; clearTimeout(limit); for (const t of tries) t.line.stop(); choose(); return; }      // 거기는 안 된다. 처음부터 다시 고른다
      if (good && !late && left.some(t => t.extra + 120 < good.score)) return;                 // 아직 재는 곳 가운데 더 나을 수 있는 데가 있다
      if (!good && left.length && performance.now() - began < 10000) { if (late) { clearTimeout(limit); limit = setTimeout(() => judge(true), 900); } return; }
      done = true; clearTimeout(limit);
      for (const t of tries) { clearTimeout(t.timer); if (t !== good) t.line.stop(); }
      if (!good) { on.state?.('down'); setTimeout(() => choose(), 5000); return; }
      link = good; link.from = performance.now(); link.line.unsub([top + '/e']); on.state?.('open'); shine();
    };
    for (const r of RELAYS) {
      if (same && r.url !== same) continue;
      const t = { url: r.url, extra: r.extra + (fails[r.url] || 0) * 400, gap: r.gap || 0, from: 0, score: 0, gone: false, sent: [], got: [], timer: 0, line: null };
      const count = () => {
        if (t.score || t.gone || done) return;
        clearTimeout(t.timer);
        const l = t.got.filter(v => v > 0).sort((a, b) => a - b);
        if (l.length) t.score = l[l.length >> 1] + t.extra + (BURST - l.length) * 300; else { t.gone = true; t.line.stop(); }
        judge();
      };
      tries.push(t);
      t.line = relay(r.url, [top + '/u', top + '/e'], {
        open() {
          if (same) { t.score = 1; judge(true); return; }
          for (let i = 0; i < BURST; i++) setTimeout(() => { if (done || t.gone) return; t.sent[i] = performance.now(); t.line.put(top + '/e', join([i], random(900))); }, i * GAP);
          t.timer = setTimeout(count, BURST * GAP + 1400);
        },
        message(topic, data) {
          if (topic.endsWith('/u')) { if (link === t) hear(data); return; }
          const i = data[0];
          if (t.score || !(i < BURST) || !t.sent[i] || t.got[i]) return;
          t.got[i] = Math.max(1, performance.now() - t.sent[i]);
          if (t.got.filter(v => v > 0).length === BURST) count();
        },
        close() {
          t.gone = true; clearTimeout(t.timer);
          if (link === t) { const again = performance.now() - t.from > 20000 ? r.url : ''; link = null; fails[r.url] = (fails[r.url] || 0) + 1; on.state?.('connecting'); setTimeout(() => choose(again), again ? 250 : 600); } else judge();
        },
      });
    }
    limit = setTimeout(() => judge(true), same ? 2500 : 3600);
  }
  // 방송이 열려 있다는 신호. 시청자는 이 신호가 들리는 중계소를 찾아온다
  async function shine() {
    const l = link;
    if (!l || !live) return;
    shone = performance.now();
    const body = join([BEACON], pubs, six(Date.now())), shut = await seal(wideKey, BEACON, join(body.subarray(1), await sign(body)));
    if (link === l) l.line.put(top + '/h', shut);
  }
  const pulse = setInterval(() => { shine(); greetings = Math.min(30, greetings + 24); }, 2000);

  function body(g, plain) {
    const n = num(plain.subarray(0, 6));
    if (n <= g.seq || plain[6] !== JSON_KIND) return null;
    g.seq = n;
    return JSON.parse(dec.decode(plain.subarray(7)));
  }
  async function greet(data) {
    const pub = data.slice(1, 66), id = hex((await digest(pub)).subarray(0, 8));
    let g = guests.get(id);
    if (!g) {
      if (guests.size > 160) return;
      g = { id, key: await shared(dh, pub, group, room), seq: 0, tokens: 60, time: Date.now(), chain: Promise.resolve(), out: Promise.resolve(), cord: null, direct: false };
    }
    const said = body(g, await unseal(g.key, data, 66));
    if (!said) return;
    guests.set(id, g);
    on.message?.(id, said, true);
  }
  // 한 사람이 1초에 서른 번까지. 큰 글은 여러 번으로 친다
  function paid(g, size) {
    const now = Date.now(), cost = 1 + size / 800;
    g.tokens = Math.min(60, g.tokens + (now - g.time) * .03); g.time = now;
    if (g.tokens < cost) return false;
    g.tokens -= cost;
    return true;
  }
  function pass(g, said) {
    if (!said || guests.get(g.id) !== g) return;
    if (Array.isArray(said) && said[0] === 'rtc') answer(g, said[1], !!said[2]); else on.message?.(g.id, said, false);
  }
  function hear(data) {
    if (data.length > 9000) return;
    if (data[0] === KNOCK) { if (performance.now() - shone > 250) shine(); return; }
    if (data[0] === HELLO) { if (greetings > 0 && data.length < 2400) { greetings--; greet(data).catch(quietly); } return; }
    if (data[0] !== WORD) return;
    const id = hex(data.subarray(1, 9)), g = guests.get(id);
    if (!g) { on.stranger?.(id); return; }
    if (!paid(g, data.length)) return;
    g.chain = g.chain.then(async () => pass(g, body(g, await unseal(g.key, data, 9)))).catch(quietly);
  }
  // 걸려 온 전화를 받는다. 라그와 시청자가 둘 다 켰을 때만 인터넷 너머로 잇는다
  function hang(g) { const c = g.cord; g.cord = null; if (g.direct) { g.direct = false; on.direct?.(g.id, false); } c?.end(); }
  async function answer(g, sdp, wants) {
    hang(g);
    if (typeof sdp !== 'string' || sdp.length > 7000 || !canWire()) return;
    let c = null;
    try {
      c = cord(far && wants, {
        open() { if (g.cord !== c) { c.end(); return; } g.direct = true; on.direct?.(g.id, true); },
        message(b) { if (g.cord === c && b[0] === WORD && b.length < 9000 && paid(g, b.length)) { try { pass(g, body(g, b.subarray(1))); } catch (e) { /* 깨진 글 */ } } },
        close() { if (g.cord === c) hang(g); },
      });
      g.cord = c;
      const s = await c.answer(sdp);
      if (g.cord === c) api.tell(g.id, { k: 'rtc', s });
    } catch (e) { if (g.cord === c) hang(g); else c?.end(); }
  }
  /* 모두에게. o.near: 전화선에만 보낸다, o.only(시청자): 전화선 가운데 고른다, o.away: 모두 곧바로 이어져 있어도 중계소로 보낸다 */
  function cast(kind, bytes, o = {}) {
    const plain = join(six(next()), [kind], bytes);
    let away = !guests.size || !!o.away, wired = null;
    for (const g of guests.values()) {
      if (!g.direct) { away = true; continue; }
      if (o.only && !o.only(g.id) || (kind === TAPE || kind === SHOT) && g.cord.load > 200000) continue;       // 밀려 있으면 이번 장은 건너뛴다
      g.cord.put(wired ||= join([WIDE], plain));
    }
    const l = link;
    if (!l || !away || o.near) return;
    waiting++;
    chain = chain.then(async () => {
      const shut = await seal(wideKey, WIDE, join(await sign(plain), plain));
      if (link === l) l.line.put(top + (kind === TAPE ? '/t' : kind === SHOT ? '/s' : '/h'), shut);
    }).catch(quietly).then(() => { waiting--; });
  }
  let outbox = Promise.resolve();
  const api = {
    code, guests, cast,
    say(value, o) { outbox = outbox.then(() => parcel(value)).then(([kind, bytes]) => cast(kind, bytes, o)).catch(quietly); },
    // 한 사람에게만
    tell(id, value) {
      const g = guests.get(id);
      if (!g) return;
      g.out = g.out.then(async () => {
        const [kind, bytes] = await parcel(value), plain = join(six(next()), [kind], bytes);
        if (g.direct && g.cord.put(join([CLOSE], plain))) return;
        const l = link, shut = l && await seal(g.key, CLOSE, plain);
        if (l && link === l) l.line.put(top + '/p/' + id, shut);
      }).catch(quietly);
    },
    forget(id) { const g = guests.get(id); if (g) { guests.delete(id); hang(g); } },
    // 밀린 양. 많으면 그림을 잠깐 쉰다
    load: () => (link ? link.line.load() : 0) + waiting * 4000,
    get open() { return !!link; },
    get gap() { return link?.gap || 0; },
    get wired() { let n = 0; for (const g of guests.values()) if (g.direct) n++; return n; },
    get far() { return far; },
    set far(v) { if (far === !!v) return; far = !!v; if (!far) for (const g of guests.values()) hang(g); },
    // 방금 보낸 말이 나갈 틈을 주고 닫는다
    close() { if (!live) return; live = false; clearInterval(pulse); const l = link; setTimeout(() => { link = null; l?.line.stop(); for (const g of guests.values()) g.cord?.end(); }, 700); },
  };
  choose();
  return api;
}

// ---------- 시청자 쪽 ----------
async function mine() {
  const KEY = 'rag-guest-key';
  let jwk = null;
  try { jwk = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { /* 새로 만든다 */ }
  if (!jwk?.d) { jwk = await born(ECDH, ['deriveBits']); try { sessionStorage.setItem(KEY, JSON.stringify(jwk)); } catch (e) { /* 이번만 쓴다 */ } }
  const pub = publicOf(jwk);
  return { secret: await secretOf(jwk, ECDH, ['deriveBits']), pub, id: (await digest(pub)).slice(0, 8) };
}
/* on.state('connecting'|'open'|'closed'|'lost'), on.wide(소식), on.tape(장면), on.shot(사진), on.close(나에게만 온 글), on.direct(이어졌는가) */
async function guest(code, on) {
  if (!CODE.test(code)) throw new Error('link');
  const { room, group } = await placeOf(code), top = hex(room), me = await mine(), id = hex(me.id);
  const wideKey = await subtle.importKey('raw', group, 'AES-GCM', false, ['decrypt']);
  const lanes = { h: 0, t: 0, s: 0, p: 0 };                    // 자리마다 마지막으로 읽은 번호
  let link = null, tries = [], live = true, key = null, checker = null, heard = 0, seq = 0, inbox = Promise.resolve(), direct = Promise.resolve(), outbox = Promise.resolve(), scanAt = 0, again = 0, was = '';
  let line = null, wired = false, rang = 0, calls = 0, redial = 0, wants = false, shots = false, trusted = null;      // trusted: 링크의 글자와 맞는 것을 확인한 라그의 공개 열쇠
  const state = s => { if (s !== was) { was = s; on.state?.(s); } };
  function scan() {
    if (!live) return;
    clearTimeout(again); again = 0;
    for (const t of tries) t.line.stop();
    link = null; scanAt = Date.now(); if (!wired) state(was === 'open' || was === 'lost' ? 'lost' : was || 'connecting');
    const list = tries = RELAYS.map(r => {
      const t = { gone: false, busy: false };
      t.line = relay(r.url, [top + '/h', top + '/p/' + id], {
        open: () => t.line.put(top + '/u', join([KNOCK], random(8))),              // 두드리면 라그가 바로 신호를 보낸다
        message: (topic, data) => take(t, topic, data),
        close() { t.gone = true; if (link === t || !link && list.every(o => o.gone)) { link = null; retry(); } },
      });
      return t;
    });
  }
  const retry = () => { if (live && !again) { if (!wired) state(was === 'open' ? 'lost' : was || 'connecting'); again = setTimeout(scan, Date.now() - scanAt > 8000 ? 300 : 1600); } };      // 잘 되다가 끊긴 것이면 바로 다시 찾는다
  async function proves(data) {
    const plain = await unseal(wideKey, data, 1);
    if (plain.length !== 200) return false;
    const pubs = plain.slice(0, 130);
    if (!trusted || !same(trusted, pubs)) { if (await lettersOf(pubs) !== code) return false; trusted = pubs; }
    const k = await subtle.importKey('raw', pubs.subarray(0, 65), ECDSA, false, ['verify']);
    if (!await subtle.verify(SHA, k, plain.subarray(136), join([BEACON], plain.subarray(0, 136)))) return false;
    if (Math.abs(Date.now() - num(plain.subarray(130, 136))) > 864e5) return false;   // 하루 넘게 묵은 신호는 믿지 않는다
    key ||= await shared(me.secret, pubs.slice(65), group, room);
    checker = k;
    return true;
  }
  async function take(t, topic, data) {
    if (data[0] === BEACON) {
      if (link) { if (t === link) heard = Date.now(); return; }
      if (t.busy) return;
      t.busy = true;
      try {
        if (await proves(data) && !link && !t.gone && live) {
          link = t; heard = Date.now(); for (const o of tries) if (o !== t) o.line.stop();
          t.line.sub([...(wired ? [] : [top + '/t']), ...(shots ? [top + '/s'] : [])]); state('open');
        }
      } catch (e) { /* 남의 신호 */ } finally { t.busy = false; }
      return;
    }
    if (t !== link) return;
    heard = Date.now();
    inbox = inbox.then(async () => {
      if (data[0] === WIDE) {
        const open = await unseal(wideKey, data, 1), plain = open.subarray(64);
        if (await subtle.verify(SHA, checker, open.subarray(0, 64), plain)) await wide(plain);
      } else if (data[0] === CLOSE) await near(await unseal(key, data, 1));
    }).catch(quietly);
  }
  // 받는 쪽에서 난 오류가 다음 글까지 막지 않게 하고, 무엇이 잘못됐는지는 남긴다
  const give = (run, value) => { try { run?.(value); } catch (e) { console.warn('방청객 난입:', e); } };
  const fresh = (lane, plain) => { const n = num(plain.subarray(0, 6)); if (n <= lanes[lane]) return false; lanes[lane] = n; return true; };
  async function wide(plain) {
    const kind = plain[6];
    if (!fresh(kind === TAPE ? 't' : kind === SHOT ? 's' : 'h', plain)) return;
    const inside = plain.slice(7);
    if (kind === TAPE) give(on.tape, await stretch(inside)); else if (kind === SHOT) give(on.shot, inside); else give(on.wide, await unpack(kind, inside));
  }
  async function near(plain) {
    if (!fresh('p', plain)) return;
    const o = await unpack(plain[6], plain.slice(7));
    if (o?.k !== 'rtc') { give(on.close, o); return; }
    const c = line;
    if (c && typeof o.s === 'string') c.accept(o.s).catch(() => c.end());
  }
  function post(plain, hello) {
    const l = link;
    if (!l || !key) return false;
    outbox = outbox.then(async () => {
      const shut = await seal(key, hello ? HELLO : WORD, plain, hello ? me.pub : me.id);
      if (link === l) l.line.put(top + '/u', shut);
    }).catch(quietly);
    return true;
  }
  const write = value => { seq = Math.max(seq + 1, Date.now()); return join(six(seq), [JSON_KIND], enc.encode(JSON.stringify(value))); };
  // both: 곧바로 이은 줄이 조용히 죽어 있을 수도 있으니 중계소로도 함께 보낸다. 라그 쪽은 같은 것을 한 번만 듣는다
  function send(value, both) { const plain = write(value), near = wired && line.put(join([WORD], plain)); return (!near || both) && post(plain) || near; }

  // 라그에게 전화를 건다. 안 되면 몇 번만 더 걸어 보고, 그동안은 중계소로 계속 본다
  function drop() { const c = line; line = null; wired = false; c?.end(); }
  async function dial(farther) {
    clearTimeout(redial); wants = !!farther;
    if (!live || !canWire()) return;
    const had = wired;
    drop(); if (had) settle(false);
    let c = null;
    try {
      c = cord(wants, {
        open() { if (line !== c) { c.end(); return; } calls = 0; wired = true; rang = Date.now(); settle(true); },
        message(b) {
          if (line !== c) return;
          heard = rang = Date.now();
          const plain = b.slice(1), kind = b[0];
          direct = direct.then(() => (kind === WIDE ? wide(plain) : kind === CLOSE ? near(plain) : null)).catch(quietly);
        },
        close() {
          if (line !== c) return;
          const had = wired; line = null; wired = false; heard = Date.now();
          if (had) settle(false);
          if (live && ++calls < 5) redial = setTimeout(() => dial(wants), had ? 1800 : 9000 * calls);
        },
      });
      line = c;
      const s = await c.offer();
      if (line === c) post(write(['rtc', s, wants ? 1 : 0]));
    } catch (e) { c?.end(); }
  }
  // 전화가 되면 중계소의 장면은 끊고, 끊기면 다시 듣는다
  function settle(yes) {
    if (link) { if (yes) link.line.unsub([top + '/t']); else link.line.sub([top + '/t']); }
    if (!yes) post(write(['rtc', 0]));
    on.direct?.(yes);
    if (!yes && !link) state('lost');
  }
  const watch = setInterval(() => {
    const now = Date.now();
    if (wired && now - rang > 5000) line.end();                                                     // 이어진 줄 알았는데 조용하다
    if (link && now - heard > 6500) { link.line.stop(); link = null; scan(); }                      // 라그의 신호는 2초마다 온다
    else if (!link && !again) { if (now - scanAt > 9000 && was === 'connecting') state('closed'); if (now - scanAt > 40000) scan(); }
  }, 1500);
  scan();
  return {
    id, send, dial, scan, hello: value => post(write(value), true),
    // 장면을 못 보는 동안만 사진을 듣는다
    shots(yes) { if (shots === !!yes) return; shots = !!yes; if (link) link.line[shots ? 'sub' : 'unsub']([top + '/s']); },
    get direct() { return wired; },
    stop() { live = false; clearInterval(watch); clearTimeout(again); clearTimeout(redial); drop(); for (const t of tries) t.line.stop(); link = null; },
  };
}
window.PARTY_NET = { host, guest, newRoom, codeOf, CODE, squeeze, stretch, TAPE, SHOT, able: () => !!(subtle && window.WebSocket && window.CompressionStream && window.DecompressionStream) };
})();
