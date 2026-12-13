// 설계·초안: GPT astra 6.3 (답/스킬-수정1.md). 연결·검사: Claude.
(function (root) {
  "use strict";

  const PACKS =
    typeof require === "function" && typeof module === "object"
      ? [require("./skills-a.js"), require("./skills-b.js"), require("./skills-c.js")]
      : root.SKILL_PACKS || [];

  function create(api) {
    const {
      G,
      GROUND,
      emit,
      hit,
      reflectInCircle,
      circleHits,
      overlap,
      body,
      power
    } = api;

    G.fields ||= [];

    // 해머 묶음(skills-a/b/c.js). 각 묶음은 { spec, run, land } 를 돌려줍니다.
    const extra = {}, packRun = {}, lands = [];

    function cast(id, slot) {
      const spec = extra[id + slot] || {
        blade1: ["fault", 18, 246],
        storm1: ["arc", 12, 230],
        ember2: ["vent", 0, 222]
      }[id + slot];

      if (!spec) return false;

      const [kind, wind, dur, init] = spec;
      const p = G.player;

      const f = {
        kind,
        wind,
        dur,

        t: wind ? 0 : -1,
        pose: wind ? p.cast : null,

        x: p.x,
        y: p.y,
        dir: p.facing,

        seen: new Map(),
        fronts: [],
        marks: [],
        pits: []
      };

      if (kind === "vent") {
        for (let i = 1; i <= 3; i++) {
          f.pits.push({
            x: p.x + p.facing * 70 * i,
            y: GROUND - 10,
            r: 54,
            start: 8 * i - 2,
            last: -100
          });
        }
      }

      G.fields.push(f);
      if (init) init(f, p);   // 시전 순간에 필요한 일(돌진 속도, 방어 시간 등)
      return true;
    }

    const alive = e =>
      e.hp > 0 &&
      !e.cine &&
      !e.bg &&
      e.state !== "down";

    function impact(q, stop, heavy) {
      G.quake = Math.max(G.quake || 0, q);
      G.hitstop = Math.max(G.hitstop || 0, stop);

      if (heavy) {
        emit("boom");
      } else {
        emit("hit", { heavy: false });
      }
    }

    // 각 묶음의 누적 피해를 반올림한다.
    // 작은 피해로 나눌 때 숙련도 배율의 반올림 오차를 줄인다.
    function part(f, before, after) {
      return (
        Math.round(after * f.mul) -
        Math.round(before * f.mul)
      );
    }

    // ============================================================
    // 묵철 X : 대지 강타
    //
    // F18       근접 강타 30
    // F22~131   양방향 암반 전진 16
    // F144      지면 재폭발 4
    // F184      지면 재폭발 4
    // F224      지면 재폭발 4
    // F246      소멸
    //
    // 근접 최대 58, 지면파 최대 28.
    // ============================================================

    function fault(f) {
      const a = f.t - f.wind;

      if (!a) {
        reflectInCircle(f.x, f.y - 20, 62);

        for (const e of G.foes.slice()) {
          if (
            alive(e) &&
            circleHits(
              f.x,
              f.y - 10,
              62,
              body(e)
            )
          ) {
            hit(f, e, 30 * f.mul, 7, 0);
          }
        }

        impact(18, 9, true);
      }

      f.fronts.length = 0;

      // 실제 암반 선두.
      // 판정 크기와 코드 그림의 높이를 맞춘다.
      if (a >= 4 && a < 114) {
        let struck = false;

        for (const dir of [-1, 1]) {
          const cx =
            f.x + dir * (25 + 5 * (a - 4));

          if (
            cx < -20 ||
            cx > G.layout.width + 20
          ) {
            continue;
          }

          const b = {
            cx,
            dir,
            x: cx - 20,
            y: GROUND - 56,
            w: 40,
            h: 56
          };

          f.fronts.push(b);

          for (const e of G.foes.slice()) {
            if (!alive(e)) continue;
            if (f.seen.has(e)) continue;
            if (!overlap(b, body(e))) continue;

            // 좌우 지면파를 합쳐 대상마다 한 번.
            f.seen.set(e, true);

            hit(
              { ...f, dir },
              e,
              part(f, 0, 16),
              5,
              0
            );

            struck = true;
          }
        }

        if (struck) {
          impact(3, 1, false);
        }
      }

      // 암반이 전진을 마친 뒤에도 지면에 남는다.
      if (![144, 184, 224].includes(f.t)) {
        return;
      }

      f.pulse = f.t;

      const n = 16 + (f.t - 144) / 10;

      const bed = {
        x: f.x - 590,
        y: GROUND - 30,
        w: 1180,
        h: 30
      };

      for (const e of G.foes.slice()) {
        if (
          alive(e) &&
          overlap(bed, body(e))
        ) {
          hit(
            { ...f, echo: true },
            e,
            part(f, n, n + 4),
            0,
            0
          );
        }
      }
    }

    // ============================================================
    // 벼락 X : 낙뢰
    //
    // F12, F20, F28에 각각 최초 낙뢰 18.
    //
    // 각 착탄 지점은 별도의 감전 지대가 된다.
    // 착탄 후 60F  : 3
    // 착탄 후 120F : 3
    // 착탄 후 180F : 2
    //
    // 한 발당 최대 26.
    // 세 발이 같은 적에게 떨어지면 최대 78.
    // ============================================================

    function arc(f) {
      if (f.t === 12) {
        reflectInCircle(
          f.x,
          f.y - 20,
          70
        );
      }

      if ([12, 20, 28].includes(f.t)) {
        const count = e => f.seen.get(e) || 0;

        const e = G.foes
          .filter(alive)
          .sort((u, v) =>
            count(u) - count(v) ||
            Math.abs(u.x - f.x) -
            Math.abs(v.x - f.x)
          )[0];

        if (e) {
          const b = body(e);

          // 착탄 당시의 실제 좌표를 고정한다.
          // 적이 이동하거나 죽어도 감전 지대는 남는다.
          f.marks.push({
            x: b.x + b.w / 2,
            y: b.y + b.h / 2,
            r: 48,
            t: f.t,
            last: f.t
          });

          f.seen.set(e, count(e) + 1);

          hit(
            f,
            e,
            part(f, 0, 18),
            0,
            e.boss ? 0 : 20
          );

          emit("bolt");
          impact(8, 2, false);
        }
      }

      // 각 지대의 시간은 최초 착탄 시점부터 계산.
      for (const m of f.marks) {
        if (
          ![60, 120, 180].includes(f.t - m.t)
        ) {
          continue;
        }

        m.last = f.t;

        const n = 15 + (f.t - m.t) / 20;

        for (const e of G.foes.slice()) {
          if (!alive(e)) continue;

          if (
            !circleHits(
              m.x,
              m.y,
              m.r,
              body(e)
            )
          ) {
            continue;
          }

          hit(
            { ...f, echo: true },
            e,
            part(f, n, Math.min(26, n + 3)),
            0,
            0
          );
        }
      }
    }

    // ============================================================
    // 용암 C : 불씨 폭죽
    //
    // 첫 분출 F6, F14, F22
    //
    // 각 구역
    // 최초 분출      6
    // 24F 후         2
    // 96F 후         2
    // 180F 후        2
    //
    // 구역마다 최대 12.
    // 기존 구역 중심과 반경을 유지한다.
    // ============================================================

    function vent(f) {
      for (const p of f.pits) {
        const a = f.t - p.start;

        const i = [
          0,
          24,
          96,
          180
        ].indexOf(a);

        if (i < 0) continue;

        const dmg = part(
          f,
          [0, 6, 8, 10][i],
          6 + 2 * i
        );

        // 그림은 이 시간을 직접 참조한다.
        p.last = f.t;

        for (const e of G.foes.slice()) {
          if (!alive(e)) continue;

          if (
            !circleHits(
              p.x,
              p.y,
              p.r,
              body(e)
            )
          ) {
            continue;
          }

          hit(
            a ? { ...f, echo: true } : f,
            e,
            dmg,
            a ? 0 : 4,
            0
          );
        }

        // 지속 피해마다 화면이 흔들리지 않도록
        // 강한 타격 정지는 최초 분출에만 적용한다.
        if (!a) {
          impact(6, 2, true);
        }
      }
    }

    // ============================================================
    // 공통 진행
    // ============================================================

    const run = {
      fault,
      arc,
      vent
    };

    function step() {
      for (const f of G.fields.slice()) {
        const p = G.player;

        // 발동 전 시전이 취소된 경우.
        if (f.pose && f.pose !== p.cast) {
          f.t = f.dur;
          continue;
        }

        if (++f.t >= f.dur) continue;

        if (f.pose) {
          f.x = p.x;
          f.y = p.y;
          f.dir = p.facing;

          if (f.t < f.wind) continue;

          f.pose = null;
        }

        // 발동 순간의 해머 숙련도와 공격 배율을 저장.
        if (f.t === f.wind) {
          f.mul = power();
        }

        (run[f.kind] || packRun[f.kind])(f);
      }

      G.fields = G.fields.filter(
        f => f.t < f.dur
      );
    }

    function clear() {
      G.fields.length = 0;
    }

    for (const pack of PACKS) {
      const got = pack(api, { alive, impact, part });
      Object.assign(extra, got.spec);
      Object.assign(packRun, got.run);
      if (got.land) lands.push(got.land);
    }

    // 내리꽂기 착지. 묶음이 처리하면 true(기본 착지 공격 생략).
    function land() {
      return lands.some((fn) => fn());
    }

    return {
      cast,
      step,
      clear,
      land
    };
  }

  if (
    typeof module === "object" &&
    module.exports
  ) {
    module.exports = create;
  } else {
    root.SKILLS = create;
  }
})(globalThis);
