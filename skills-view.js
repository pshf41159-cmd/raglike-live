// 설계·초안: GPT astra 6.3 (답/스킬-수정1.md). 연결·검사: Claude.
// 그림 시트(assets/fx/skill2/이름.png)가 있는 기술. 없으면 코드 그림으로 그립니다.
window.SKILL_SHEETS = { fault: true, arc: true, vent: true };
(function () {
  "use strict";

  const ink = "#211b36";
  const gold = "#ffbf51";
  const white = "#fff4bd";

  const blue = "#51dafa";
  const ice = "#ecffff";
  const violet = "#5550b6";

  const round = Math.round;
  const sin = Math.sin;

  // ============================================================
  // 공통 픽셀 그리기
  // ============================================================

  function box(c, x, y, w, h, color) {
    c.fillStyle = color;

    c.fillRect(
      round(x),
      round(y),
      round(w),
      round(h)
    );
  }

  function ring(c, x, y, r, color) {
    for (let i = 0; i < 40; i++) {
      const a = i * Math.PI / 20;

      const u = x + r * Math.cos(a);
      const v = y + r * sin(a);

      box(c, u - 3, v - 2, 6, 4, ink);
      box(c, u - 2, v - 1, 4, 2, color);
    }
  }

  // 타격 순간 파편.
  // 게임 프레임만으로 위치를 계산해 정지와 동기화한다.
  function burst(c, x, y, t, color) {
    if (t < 0 || t > 14) return;

    for (let i = 0; i < 12; i++) {
      const u =
        x +
        (i % 2 ? 1 : -1) *
        (9 + t * (2 + i % 4));

      const v =
        y -
        (5 + i % 5) * t +
        0.35 * t * t;

      box(c, u - 1, v - 1, 6, 6, ink);
      box(c, u, v, 4, 4, color);
    }
  }

  // ============================================================
  // 선택적 그림 시트
  //
  // 1024 x 1024
  // 4 x 4칸
  // 한 칸 256 x 256
  //
  // 0~3     도입
  // 4~11    반복
  // 12~15   소멸
  //
  // 기준점 (128, 240)
  //
  // 등록하지 않았거나 아직 읽지 못한 시트는
  // 아래 코드 그림으로 자동 대체한다.
  // ============================================================

  function sheet(
    c,
    h,
    id,
    x,
    y,
    size,
    age,
    left
  ) {
    if (!window.SKILL_SHEETS?.[id]) {
      return false;
    }

    const im = h.img("fx/skill2/" + id);

    if (
      !h.ready(im) ||
      im.naturalWidth !== 1024 ||
      im.naturalHeight !== 1024
    ) {
      return false;
    }

    const n =
      left <= 12
        ? 16 - Math.ceil(left / 3)
        : age < 8
          ? Math.floor(age / 2)
          : 4 + Math.floor((age - 8) / 4) % 8;

    c.drawImage(
      im,

      n % 4 * 256,
      Math.floor(n / 4) * 256,

      256,
      256,

      round(x - size / 2),
      round(y - size * 15 / 16),

      size,
      size
    );

    return true;
  }

  // ============================================================
  // 묵철 X
  //
  // 큰 암반의 어두운 외곽, 파단면, 황금색 모서리.
  // 작은 돌기 여러 개로 선두를 표현하지 않는다.
  // ============================================================

  function rock(c, x, y, d, H, hot) {
    for (let j = 0; j < H; j += 2) {
      const k = j / H;

      const u =
        x + d * round(6 * k);

      const w = round(
        (H > 35 ? 20 : 16) *
        (1 - 0.56 * k) -
        (k > 0.78 ? 5 : 0)
      );

      const l = u - w;

      // 짙은 외곽.
      box(
        c,
        l - 2,
        y - j - 2,
        2 * w + 4,
        3,
        ink
      );

      // 어두운 암반 면.
      box(
        c,
        l,
        y - j - 2,
        2 * w,
        2,
        hot ? "#854356" : "#51415c"
      );

      // 빛을 받는 파단면.
      box(
        c,
        l + 1,
        y - j - 2,
        w,
        2,
        hot ? "#d47a42" : "#886070"
      );

      // 금빛 모서리.
      box(
        c,
        l,
        y - j - 2,
        3,
        2,
        hot ? white : gold
      );

      if (
        j > H - 6 ||
        (j + 2 * w) % 22 < 3
      ) {
        box(
          c,
          l,
          y - j - 2,
          2 * w,
          2,
          hot ? gold : ink
        );
      }
    }
  }

  // 시트의 지정한 칸 하나를 바닥 기준으로 그립니다.
  function cell(c, h, n, x, y, size, id) {
    const im = h.img("fx/skill2/" + (id || "fault"));
    if (!h.ready(im)) return;
    c.drawImage(im, n % 4 * 256, Math.floor(n / 4) * 256, 256, 256,
      round(x - size / 2), round(y - size * 15 / 16), size, size);
  }

  function fault(c, f, h) {
    const a = f.t - f.wind;
    const y = h.GROUND;

    const b =
      f.t - (f.pulse ?? -100);

    // 최초 내려찍기: 맞는 프레임부터 큰 암반이 솟습니다.
    if (a < 14) {
      const n = a < 3 ? 1 : a < 9 ? 2 : 3;
      for (const d of [-1, 1]) {
        cell(c, h, n, f.x + d * 36, f.y, 96);
      }
    }

    burst(c, f.x, f.y, a, gold);

    // 실제 파동이 지나간 거리.
    const reach = Math.min(590, 45 + 5 * (a - 4));

    if (a >= 4) {
      // 지면에 열린 균열.
      box(c, f.x - reach, y - 4, 2 * reach, 6, ink);
      box(c, f.x - reach, y - 2, 2 * reach, 2, b < 6 ? white : gold);

      // 지나간 자리에는 돌무더기가 남고, 재타격 프레임에 암반이 다시 솟습니다.
      const n = b < 3 ? 1 : b < 9 ? 2 : b < 18 ? 3 : b < 22 ? 12 : b < 26 ? 13 : 14;

      for (let i = -7; i <= 7; i++) {
        const x = f.x + i * 80;

        if (
          Math.abs(i) * 80 > reach ||
          x < h.camX - 60 ||
          x > h.camX + h.W + 60
        ) {
          continue;
        }

        if (n === 14 && f.fronts.some((p) => Math.abs(p.cx - x) < 48)) {
          continue;
        }

        cell(c, h, n, x, y, 80);
      }
    }

    // 이동 중인 암반 선두.
    // 실제 충돌 판정 좌표를 그대로 사용한다.
    for (const p of f.fronts) {
      if (
        !sheet(
          c,
          h,
          "fault",
          p.cx,
          y,
          80,
          a - 4,
          114 - a
        )
      ) {
        rock(
          c,
          p.cx,
          y,
          p.dir,
          p.h,
          true
        );
      }

      box(
        c,
        p.cx - 20,
        y - 5,
        40,
        5,
        white
      );
    }
  }

  // ============================================================
  // 벼락 X
  //
  // 화면 상단에서 착탄점까지 내려오는 굵은 기둥.
  // 남색 외곽 → 청색 방전 → 백색 중심.
  // ============================================================

  function bolt(c, m, t) {
    if (t >= 8) return;

    const w = 14 - t;

    for (let j = 0; j < m.y + 4; j += 2) {
      const x =
        m.x +
        round(
          10 * sin(j * 0.062) +
          5 * sin(j * 0.15)
        );

      const y = m.y - j;

      box(
        c,
        x - w - 3,
        y,
        2 * w + 6,
        3,
        ink
      );

      box(
        c,
        x - w,
        y,
        2 * w,
        2,
        violet
      );

      box(
        c,
        x - w + 3,
        y,
        2 * w - 6,
        2,
        blue
      );

      box(
        c,
        x - w / 2,
        y,
        w,
        2,
        ice
      );

      // 중심 기둥에서 옆으로 튀는 가지.
      if (j % 64 === 32) {
        for (let k = 0; k < 17; k++) {
          box(
            c,
            x +
              (j % 128 === 32 ? 1 : -1) *
              (2 * k + 4 * sin(k)),
            y - 2 * k,
            5,
            3,
            blue
          );
        }
      }
    }
  }

  function arc(c, f, h) {
    if (f.t < 16) {
      ring(
        c,
        f.x,
        f.y - 20,
        70,
        blue
      );
    }

    for (const m of f.marks) {
      const t = f.t - m.last;

      const x = m.x;
      const y = m.y;

      // 최초 착탄 때만 상단 기둥을 그린다.
      bolt(c, m, f.t - m.t);

      // 최초 타격과 재타격 폭발.
      if (t < 6) {
        ring(c, x, y, m.r, ice);
      }

      burst(c, x, y, t, blue);

      if (
        sheet(
          c,
          h,
          "arc",
          x,
          y + 24,
          112,
          t,
          f.dur - f.t
        )
      ) {
        continue;
      }

      // 감전 지대.
      // 적이 떠난 자리에도 전류가 흐른다.
      for (let i = -24; i <= 24; i++) {
        const u = x + 2 * i;

        const v =
          y +
          8 +
          round(
            4 * sin(i * 0.7 + f.t * 0.3)
          );

        box(
          c,
          u,
          v - 4,
          3,
          9,
          ink
        );

        box(
          c,
          u,
          v - 2,
          3,
          5,
          blue
        );

        box(
          c,
          u,
          v,
          3,
          2,
          ice
        );

        // 폭발 순간에는 넓고 덩어리진 전기 덩어리.
        if (t < 9) {
          const l = round(
            (1 - t / 10) *
            Math.sqrt(576 - i * i) *
            (1.25 + 0.46 * sin(i * 0.8))
          );

          box(
            c,
            u,
            y - l,
            3,
            2 * l,
            violet
          );

          box(
            c,
            u,
            y - l * 0.8,
            3,
            l * 1.6,
            blue
          );

          box(
            c,
            u,
            y - l * 0.5,
            3,
            l,
            ice
          );
        } else if (i % 6 === 0) {
          // 다음 방전까지 공중에 남는 전기 입자.
          box(
            c,
            u,
            v - 17 - 6 * sin(i + f.t * 0.14),
            4,
            4,
            ice
          );
        }
      }
    }
  }

  // ============================================================
  // 용암 C
  //
  // 폭과 색면이 있는 불기둥.
  // 적갈색 외곽, 주황색 불꽃, 황금색 중심,
  // 아래쪽의 밝은 용암 핵을 겹쳐 그린다.
  // ============================================================

  function flame(c, x, y, H, w, t) {
    for (let j = 0; j < H; j += 2) {
      const k = j / H;

      const u =
        x +
        round(
          k * 7 * sin(k * 6 + t * 0.22)
        );

      const r =
        2 +
        round(
          w *
          (1 - k) *
          (0.92 + 0.16 * sin(k * 13 - t * 0.4))
        );

      box(
        c,
        u - r - 2,
        y - j - 2,
        2 * r + 4,
        3,
        "#792348"
      );

      box(
        c,
        u - r,
        y - j - 2,
        2 * r,
        2,
        "#ff5829"
      );

      box(
        c,
        u - r * 0.7,
        y - j - 2,
        1.4 * r,
        2,
        gold
      );

      if (k < 0.6) {
        box(
          c,
          u - r * 0.36,
          y - j - 2,
          0.72 * r,
          2,
          white
        );
      }
    }
  }

  function vent(c, f, h) {
    for (const p of f.pits) {
      const a = f.t - p.start;
      const t = f.t - p.last;

      const y = h.GROUND;

      if (a < -6) continue;

      // 균열 자체는 분출 사이에도 남는다.
      for (let i = -13; i <= 13; i++) {
        const x = p.x + i * 4;

        const v =
          y -
          3 +
          round(2 * sin(i * 4));

        box(
          c,
          x - 2,
          v - 3,
          4,
          8,
          ink
        );

        box(
          c,
          x - 2,
          v - 1,
          4,
          4,
          a < 0
            ? "#a34a39"
            : t < 8
              ? white
              : "#ff762a"
        );
      }

      // 최초 예열 중에는 균열만 표시한다.
      if (a < 0) continue;

      burst(c, p.x, y, t, gold);

      if (
        sheet(
          c,
          h,
          "vent",
          p.x,
          y,
          112,
          t,
          f.dur - f.t
        )
      ) {
        continue;
      }

      // 피해가 발생하는 프레임에 가장 높게 솟는다.
      const heat = Math.max(
        0,
        1 - t / 15
      );

      // 좌우 작은 불기둥.
      for (const d of [-1, 1]) {
        flame(
          c,
          p.x + d * 29,
          y,
          12 +
            33 * heat +
            4 * sin(a * 0.25 + d),
          15,
          a + d * 5
        );
      }

      // 중앙의 큰 용암 기둥.
      flame(
        c,
        p.x,
        y,
        18 +
          43 * heat +
          3 * sin(a * 0.32),
        24,
        a
      );
    }
  }

  // ============================================================
  // 공통 출력
  //
  // 모든 큰 효과와 파편을 캐릭터 뒤에 그린다.
  // 기존 view.js의 캐릭터, 보스 예고, 탄 출력 순서를 유지한다.
  // ============================================================

  const draw = {
    fault,
    arc,
    vent
  };

  function under(c, G, h) {
    // 첫 타격 프레임부터 그림이 나오도록 시트를 미리 불러 둡니다.
    for (const id in window.SKILL_SHEETS) {
      if (window.SKILL_SHEETS[id]) h.img("fx/skill2/" + id);
    }

    for (const f of G.fields || []) {
      if (!draw[f.kind] || (f.t < f.wind && !draw[f.kind].early)) {
        continue;
      }

      c.save();

      c.imageSmoothingEnabled = false;

      // 마지막 14F 동안 자연스럽게 사라진다.
      c.globalAlpha *=
        0.94 *
        Math.min(
          1,
          (f.dur - f.t) / 14
        );

      draw[f.kind](c, f, h);

      c.restore();
    }
  }

  window.SKILL_VIEW = {
    under,

    // 묶음(skills-view-a/b/c.js)이 그림 함수와 시트를 등록합니다.
    add(kinds, sheets) {
      Object.assign(draw, kinds);
      for (const id of sheets || []) window.SKILL_SHEETS[id] = true;
    },
    kit: { box, ring, burst, sheet, cell, ink, gold, white, blue, ice, violet },

    over() {
      // 라그와 적 앞을 가리지 않는다.
    },

    screen() {
      // 전체 화면 섬광을 사용하지 않는다.
    }
  };
})();
