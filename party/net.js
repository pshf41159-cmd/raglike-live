/* 방청객 난입의 통신. 가입도 서버도 없이, 누구나 쓰는 공개 중계소(MQTT) 하나를 골라 그 위로 주고받는다.
   중계소에는 뜻 없는 방 번호와 잠근 글만 지나간다. 서로의 인터넷 주소는 보이지 않는다.
   - 초대 링크: 방 번호 16 + 방 열쇠 16 + 라그 열쇠의 지문 16. 링크를 가진 사람만 방송을 풀어 볼 수 있다.
   - 라그가 보내는 것은 모두 서명한다. 링크를 가진 시청자도 라그인 척할 수 없다.
   - 시청자마다 열쇠가 달라 남의 추랑이를 대신 움직일 수 없다. */
(function () {
'use strict';
const RELAYS = [
  { url: 'wss://broker.emqx.io:8084/mqtt', extra: 0 }, { url: 'wss://broker.hivemq.com:8884/mqtt', extra: 0 },
  { url: 'wss://test.mosquitto.org:8081/', extra: 150 }, { url: 'wss://broker.connectmq.com:8084/mqtt', extra: 150 },
];
const BEACON = 1, WIDE = 2, CLOSE = 3, HELLO = 4, WORD = 5;                    // 봉투 종류
const JSON_KIND = 0, PACKED = 1, TAPE = 2;                                     // 알맹이 종류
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

// ---------- 중계소 한 줄 (MQTT 3.1.1, QoS 0) ----------
const word = s => { const b = enc.encode(s); return join([b.length >> 8, b.length & 255], b); };
function packet(head, ...parts) {
  const body = join(...parts), size = [];
  let n = body.length;
  do { const b = n % 128; n = Math.floor(n / 128); size.push(n ? b | 128 : b); } while (n);
  return join([head], size, body);
}
function relay(url, topics, on) {
  let ws = null, ready = false, dead = false, beat = 0, heard = Date.now(), rest = new Uint8Array(0);
  const end = () => {
    if (dead) return;
    dead = true; clearTimeout(limit); clearInterval(beat);
    try { ws?.close(); } catch (e) { /* 이미 닫혔다 */ }
    on.close?.();
  };
  const limit = setTimeout(() => { if (!ready) end(); }, 9000);
  const send = bytes => { if (!dead && ws?.readyState === 1) ws.send(bytes); };
  const line = {
    put(topic, bytes) { if (ready) send(packet(0x30, word(topic), bytes)); },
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
      } else if (kind === 9) {                            // 들을 자리를 받았다
        if (body.subarray(2).some(v => v > 2)) return end();
        ready = true; clearTimeout(limit);
        beat = setInterval(() => { if (Date.now() - heard > 75000) end(); else send(packet(0xC0)); }, 20000);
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

// ---------- 라그 쪽 ----------
const newRoom = async () => ({ room: b64(random(16)), group: b64(random(16)), sign: await born(ECDSA, ['sign', 'verify']), dh: await born(ECDH, ['deriveBits']), at: Date.now() });
async function codeOf(secret) {
  const print = await digest(join(publicOf(secret.sign), publicOf(secret.dh)));
  return b64(join([1], un64(secret.room), un64(secret.group), print.subarray(0, 16)));
}
/* on.state('connecting'|'open'|'down'), on.message(번호, 글, 첫 인사인지) */
async function host(secret, on) {
  const room = un64(secret.room), group = un64(secret.group), top = hex(room), pubs = join(publicOf(secret.sign), publicOf(secret.dh));
  const signer = await secretOf(secret.sign, ECDSA, ['sign']), dh = await secretOf(secret.dh, ECDH, ['deriveBits']);
  const wideKey = await subtle.importKey('raw', group, 'AES-GCM', false, ['encrypt']), code = await codeOf(secret);
  const guests = new Map(), fails = {};
  let link = null, live = true, seq = 0, chain = Promise.resolve(), waiting = 0, greetings = 30;
  const sign = async body => new Uint8Array(await subtle.sign(SHA, signer, body));
  const next = () => (seq = Math.max(seq + 1, Date.now()));

  // 네 중계소를 한꺼번에 두드려 가장 빨리 메아리가 오는 곳을 쓴다
  function choose() {
    if (!live) return;
    on.state?.('connecting');
    const began = performance.now(), tries = [];
    let done = false, limit = 0;
    const judge = () => {
      if (done || !live) return;
      const good = tries.filter(t => t.ms && !t.gone).sort((a, b) => a.ms - b.ms)[0];
      if (!good && tries.some(t => !t.gone) && performance.now() - began < 10000) { clearTimeout(limit); limit = setTimeout(judge, 900); return; }
      done = true; clearTimeout(limit);
      for (const t of tries) if (t !== good) t.line.stop();
      if (!good) { on.state?.('down'); setTimeout(choose, 5000); return; }
      link = good; on.state?.('open'); shine();
    };
    for (const r of RELAYS) {
      const t = { url: r.url, ms: 0, gone: false, from: 0 };
      tries.push(t);
      t.line = relay(r.url, [top + '/u', top + '/e'], {
        open() { t.from = performance.now(); t.line.put(top + '/e', [1]); },
        message(topic, data) {
          if (topic.endsWith('/u')) { if (link === t) hear(data); return; }
          if (t.ms) return;
          t.ms = performance.now() - t.from + r.extra + (fails[r.url] || 0) * 400;
          if (tries.every(o => o.ms || o.gone)) judge();
        },
        close() {
          t.gone = true;
          if (link === t) { link = null; fails[r.url] = (fails[r.url] || 0) + 1; on.state?.('connecting'); setTimeout(choose, 600); }
          else if (!done && tries.every(o => o.ms || o.gone)) judge();
        },
      });
    }
    limit = setTimeout(judge, 3200);
  }
  // 방송이 열려 있다는 신호. 시청자는 이 신호가 들리는 중계소를 찾아온다
  async function shine() {
    const l = link;
    if (!l || !live) return;
    const body = join([BEACON], pubs, six(Date.now()));
    const mark = await sign(body);
    if (link === l) l.line.put(top + '/h', join(body, mark));
  }
  const pulse = setInterval(() => { shine(); greetings = Math.min(30, greetings + 24); }, 2000);

  async function open(g, data, from) {
    const body = await unseal(g.key, data, from), n = num(body.subarray(0, 6));
    if (n <= g.seq || body[6] !== JSON_KIND) return null;
    g.seq = n; g.at = Date.now();
    return JSON.parse(dec.decode(body.subarray(7)));
  }
  async function greet(data) {
    const pub = data.slice(1, 66), id = hex((await digest(pub)).subarray(0, 8));
    let g = guests.get(id);
    if (!g) {
      if (guests.size > 160) return;
      g = { id, key: await shared(dh, pub, group, room), seq: 0, at: 0, tokens: 60, time: Date.now(), chain: Promise.resolve() };
    }
    const said = await open(g, data, 66);
    if (!said) return;
    guests.set(id, g);
    on.message?.(id, said, true);
  }
  function hear(data) {
    if (data.length > 2400) return;
    if (data[0] === HELLO && greetings > 0) { greetings--; greet(data).catch(() => {}); return; }
    if (data[0] !== WORD) return;
    const id = hex(data.subarray(1, 9)), g = guests.get(id), now = Date.now();
    if (!g) return;
    g.tokens = Math.min(60, g.tokens + (now - g.time) * .03); g.time = now;       // 한 사람이 1초에 서른 번까지
    if (g.tokens < 1) return;
    g.tokens--;
    g.chain = g.chain.then(() => open(g, data, 9)).then(said => { if (said && guests.get(id) === g) on.message?.(id, said, false); }).catch(() => {});
  }
  // 모두에게
  function cast(kind, bytes) {
    const l = link;
    if (!l) return false;
    const body = join(six(next()), [kind], bytes);
    waiting++;
    chain = chain.then(async () => {
      const shut = await seal(wideKey, WIDE, join(await sign(body), body));
      if (link === l) l.line.put(top + '/h', shut);
    }).catch(() => {}).then(() => { waiting--; });
    return true;
  }
  let outbox = Promise.resolve();
  const api = {
    code, guests, cast,
    say(value) { outbox = outbox.then(() => parcel(value)).then(([kind, bytes]) => cast(kind, bytes)).catch(() => {}); },
    // 한 사람에게만
    tell(id, value) {
      const g = guests.get(id), l = link;
      if (!g || !l) return;
      g.out = (g.out || Promise.resolve()).then(async () => {
        const [kind, bytes] = await parcel(value), shut = await seal(g.key, CLOSE, join(six(next()), [kind], bytes));
        if (link === l) l.line.put(top + '/p/' + id, shut);
      }).catch(() => {});
    },
    forget(id) { guests.delete(id); },
    // 밀린 양. 많으면 그림을 잠깐 쉰다
    load: () => (link ? link.line.load() : 1e9) + waiting * 4000,
    get open() { return !!link; },
    // 방금 보낸 말이 나갈 틈을 주고 닫는다
    close() { if (!live) return; live = false; clearInterval(pulse); const l = link; setTimeout(() => { link = null; l?.line.stop(); }, 700); },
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
/* on.state('connecting'|'open'|'closed'|'lost'), on.wide(종류, 알맹이), on.close(글) */
async function guest(code, on) {
  const raw = un64(code);
  if (raw.length !== 49 || raw[0] !== 1) throw new Error('link');
  const room = raw.slice(1, 17), group = raw.slice(17, 33), print = raw.slice(33), top = hex(room), me = await mine(), id = hex(me.id);
  const wideKey = await subtle.importKey('raw', group, 'AES-GCM', false, ['decrypt']);
  let link = null, tries = [], live = true, key = null, checker = null, heard = 0, wideSeq = 0, closeSeq = 0, seq = 0, inbox = Promise.resolve(), outbox = Promise.resolve(), scanAt = 0, again = 0, was = '';
  const state = s => { if (s !== was) { was = s; on.state?.(s); } };
  function scan() {
    if (!live) return;
    clearTimeout(again); again = 0;
    for (const t of tries) t.line.stop();
    link = null; scanAt = Date.now(); state(was === 'open' || was === 'lost' ? 'lost' : was || 'connecting');
    const list = tries = RELAYS.map(r => {
      const t = { gone: false, busy: false };
      t.line = relay(r.url, [top + '/h', top + '/p/' + id], {
        message: (topic, data) => take(t, topic, data),
        close() { t.gone = true; if (link === t || !link && list.every(o => o.gone)) { link = null; retry(); } },
      });
      return t;
    });
  }
  const retry = () => { if (live && !again) { state(was === 'open' ? 'lost' : was || 'connecting'); again = setTimeout(scan, 1600); } };
  async function proves(data) {
    if (data.length !== 201) return false;
    const pubs = data.subarray(1, 131);
    if (!same((await digest(pubs)).subarray(0, 16), print)) return false;
    const k = await subtle.importKey('raw', pubs.subarray(0, 65), ECDSA, false, ['verify']);
    if (!await subtle.verify(SHA, k, data.subarray(137), data.subarray(0, 137))) return false;
    if (Math.abs(Date.now() - num(data.subarray(131, 137))) > 864e5) return false;   // 하루 넘게 묵은 신호는 믿지 않는다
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
        if (await proves(data) && !link && !t.gone && live) { link = t; heard = Date.now(); for (const o of tries) if (o !== t) o.line.stop(); state('open'); }
      } catch (e) { /* 남의 신호 */ } finally { t.busy = false; }
      return;
    }
    if (t !== link) return;
    heard = Date.now();
    inbox = inbox.then(() => read(topic, data)).catch(() => {});
  }
  async function read(topic, data) {
    let body;
    if (data[0] === WIDE && topic.endsWith('/h')) {
      const open = await unseal(wideKey, data, 1);
      body = open.subarray(64);
      if (!await subtle.verify(SHA, checker, open.subarray(0, 64), body)) return;
      const n = num(body.subarray(0, 6));
      if (n <= wideSeq) return;
      wideSeq = n;
      const kind = body[6], inside = body.slice(7);
      if (kind === TAPE) on.tape?.(await stretch(inside)); else on.wide?.(JSON.parse(dec.decode(kind === PACKED ? await stretch(inside) : inside)));
    } else if (data[0] === CLOSE) {
      body = await unseal(key, data, 1);
      const n = num(body.subarray(0, 6));
      if (n <= closeSeq) return;
      closeSeq = n;
      const inside = body.slice(7);
      on.close?.(JSON.parse(dec.decode(body[6] === PACKED ? await stretch(inside) : inside)));
    }
  }
  function send(value, hello) {
    const l = link;
    if (!l || !key) return false;
    seq = Math.max(seq + 1, Date.now());
    const body = join(six(seq), [JSON_KIND], enc.encode(JSON.stringify(value)));
    outbox = outbox.then(async () => {
      const shut = await seal(key, hello ? HELLO : WORD, body, hello ? me.pub : me.id);
      if (link === l) l.line.put(top + '/u', shut);
    }).catch(() => {});
    return true;
  }
  const watch = setInterval(() => {
    const now = Date.now();
    if (link && now - heard > 9000) { link.line.stop(); link = null; scan(); }
    else if (!link && !again) { if (now - scanAt > 9000 && was === 'connecting') state('closed'); if (now - scanAt > 40000) scan(); }
  }, 1500);
  scan();
  return { id, send: value => send(value), hello: value => send(value, true), scan, stop() { live = false; clearInterval(watch); clearTimeout(again); for (const t of tries) t.line.stop(); link = null; } };
}
window.PARTY_NET = { host, guest, newRoom, codeOf, squeeze, stretch, TAPE, able: () => !!(subtle && window.WebSocket && window.CompressionStream && window.DecompressionStream) };
})();
