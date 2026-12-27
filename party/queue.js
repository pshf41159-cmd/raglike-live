/* 일반 방의 줄. 단추를 누른 사람이 줄에 서고, 같은 물건을 고른 사람들은 한 팀이 된다. 라그 화면에서만 돈다.
   - 이름은 줄 전체에 한 자리. 방금 보낸 사람은 아직 못 보낸 사람 뒤에 선다.
   - 하나가 들어가면 다 같이 쉰다. 쉬는 길이는 물건의 세기(GRADES)가 정한다. 쉬는 동안에도 줄은 선다.
   - 방해와 도움은 방마다 저마다 100까지만 쓴다. 다 쓴 편의 줄은 순서 그대로 다음 일반 방으로 간다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { GIFTS, GRADES, N } = D;
const gradeOf = gift => GRADES[GIFTS[gift].grade], sideOf = gift => GIFTS[gift].side;
const LEAST = Math.min(...GRADES.filter(Boolean).map(o => o.price));

function make(changed) {
  let rows = [], ids = 0, tired = new Set(), pool = { foe: N.pool, ally: N.pool }, rest = 0, whole = 1;
  const rowOf = no => rows.find(r => r.who.includes(no));
  function pull(no) { const r = rowOf(no); if (!r) return; r.who = r.who.filter(n => n !== no); if (!r.who.length) rows = rows.filter(q => q !== r); }
  // 못 보낸 사람이 아무도 안 남으면 모두 다시 새 차례다. 이때 같은 물건끼리 합친다
  function freshen() {
    if (rows.some(r => !r.tired)) return;
    tired.clear();
    const merged = [];
    for (const r of rows) { r.tired = false; const same = merged.find(q => q.gift === r.gift); if (same) same.who.push(...r.who); else merged.push(r); }
    rows = merged;
  }
  /* 돌려주는 답: lined 줄에 섰다, joined 같은 물건 뒤에 붙었다, same 이미 그 줄이다, ask 다른 줄에 서 있다(옮길지 물어본다) */
  function order(no, gift, move) {
    if (!GIFTS[gift]) return '';
    const mine = rowOf(no);
    if (mine?.gift === gift) return 'same';
    if (mine && !move) return 'ask';
    pull(no);
    const late = tired.has(no), same = rows.find(r => r.gift === gift && r.tired === late);
    if (same) { same.who.push(no); changed(); return 'joined'; }
    const row = { id: ++ids, gift, who: [no], tired: late }, at = late ? -1 : rows.findIndex(r => r.tired);
    if (at < 0) rows.push(row); else rows.splice(at, 0, row);
    freshen(); changed();
    return 'lined';
  }
  const fits = gift => pool[sideOf(gift)] >= gradeOf(gift).price;
  return {
    order, rowOf, fits, gradeOf,
    leave(no) { if (!rowOf(no)) return false; pull(no); freshen(); changed(); return true; },
    remove(no) { pull(no); tired.delete(no); freshen(); changed(); },
    // 다음에 보낼 팀. 몫이 모자란 팀은 건너뛰되 자리는 그대로 둔다
    peek: () => rows.find(r => fits(r.gift)) || null,
    take() {
      const r = rows.find(q => fits(q.gift));
      if (!r) return null;
      rows = rows.filter(q => q !== r); pool[sideOf(r.gift)] -= gradeOf(r.gift).price;
      for (const no of r.who) tired.add(no);
      freshen(); changed();
      return r;
    },
    // 예고만 하고 못 보냈다. 맨 앞에 도로 세운다. 그사이 다른 줄에 선 사람은 그 자리가 우선이다
    back(r) {
      r.who = r.who.filter(no => !rowOf(no));
      for (const no of r.who) tired.delete(no);
      if (r.who.length) { r.tired = false; rows.unshift(r); }
      pool[sideOf(r.gift)] += gradeOf(r.gift).price; changed();
    },
    // 다 같이 쉰다
    hold(ticks) { rest = Math.max(rest, ticks); whole = Math.max(rest, 1); changed(); },
    tick() { if (rest > 0) rest--; return rest; },
    room(first) { pool = { foe: N.pool, ally: N.pool }; if (rest < first) { rest = first; whole = Math.max(whole, first); } changed(); },
    clear() { rows = []; tired.clear(); rest = 0; whole = 1; changed(); },
    ahead(no) { return rows.findIndex(r => r.who.includes(no)); },
    get rest() { return rest; }, get whole() { return whole; }, get rows() { return rows; },
    get shut() { return [pool.foe < LEAST ? 1 : 0, pool.ally < LEAST ? 1 : 0]; },
  };
}
window.PARTY_QUEUE = { make };
})();
