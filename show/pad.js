/* 게임패드. 단추를 키보드 키로 바꿔 보내므로 나머지 코드는 패드를 몰라도 된다.
   싸움: 왼쪽 스틱·십자 이동, A 점프, X 망치, Y 기술, RB 기술 2, B·RT 대시, LB 망치 바꾸기, BACK 도움 요청(온라인), START 멈춤
   메뉴: 십자 고르기, A 결정, B 뒤로, X 다시 뽑기, Y 넘기기 */
(function () {
'use strict';
const FIGHT = { 0: 'Space', 1: 'ControlLeft', 2: 'KeyZ', 3: 'KeyX', 4: 'KeyV', 5: 'KeyC', 7: 'ControlLeft', 8: 'KeyQ', 9: 'Escape', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const MENU = { 0: 'Enter', 1: 'KeyX', 2: 'KeyR', 3: 'Tab', 8: 'Tab', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const STICK = { on: .52, off: .34 }, REPEAT = { first: 380, next: 130 };

let G = null, running = false, pad = null;
const down = new Map();   // 단추 번호 → 그때 보낸 키. 뗄 때 같은 키를 뗀다.
const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
const inMenu = () => G.state !== 'play' || !!window.SHOW_UI?.covers;

function release(i) { const o = down.get(i); if (o) { down.delete(i); send('keyup', o.code); } }
function press(i, now) {
  const menu = inMenu(), code = (menu ? MENU : FIGHT)[i];
  if (!code) return;
  down.set(i, { code, menu, again: now + REPEAT.first });
  send('keydown', code);
}
function read() {
  const axis = (n, dir, i) => (pad.axes[n] || 0) * dir > (down.has(i) ? STICK.off : STICK.on);
  const on = new Set();
  pad.buttons.forEach((b, i) => { if (b.pressed || b.value > .5) on.add(i); });
  if (axis(0, -1, 14)) on.add(14);
  if (axis(0, 1, 15)) on.add(15);
  if (axis(1, 1, 13)) on.add(13);
  if (axis(1, -1, 12)) on.add(12);
  return on;
}
function poll() {
  if (!running) return;
  requestAnimationFrame(poll);
  try { pad = [...navigator.getGamepads()].find(p => p && p.connected) || null; } catch (e) { running = false; return; }
  if (!pad) { for (const i of [...down.keys()]) release(i); return; }
  const now = performance.now(), on = read();
  for (const i of [...down.keys()]) if (!on.has(i)) release(i);
  for (const i of on) {
    const o = down.get(i);
    if (!o) press(i, now);
    // 메뉴에서 방향을 누르고 있으면 계속 넘어간다. 싸움이 시작되면 이동으로 바꾼다.
    else if (o.menu && i > 11 && (!inMenu() || now > o.again)) { release(i); press(i, now); const n = down.get(i); if (n) n.again = now + REPEAT.next; }
  }
}
// 맞을 때와 크게 칠 때 패드가 떤다
function event(e) {
  const motor = pad?.vibrationActuator;
  if (!motor?.playEffect || !window.SHOW_SAVE.data.opts.shake) return;
  const [ms, strong, weak] = e.type === 'hurt' ? [190, .7, .5] : e.type === 'huntKick' ? [120, .42, .3] : e.type === 'contact' && e.ms >= 50 ? [70, .18, .3] : [0];
  if (ms) motor.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch?.(() => {});
}
function install(game) {
  G = game;
  window.addEventListener('gamepadconnected', () => { if (!running) { running = true; poll(); } });
}
window.SHOW_PAD = { install, event };
})();
