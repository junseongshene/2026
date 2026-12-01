/* II.5 — the feed cylinder (Newspeak, l.1663). Paper scene, black ink.
   Cards stand around a slowly turning cylinder. Only cards that face the reader (within ~35°) carry readable text,
   drawn upright with buf.text; turned-away cards keep their frame and a few bars. Every card is written from the
   reader's own values (time, timezone, device, screen, scroll). The vocabulary starts with 12 categories; clicking a
   card feeds it and starves the others, and the scroll itself trims the list, until 3 are left. At the end the
   cylinder stops and the card in front is empty. */
(() => {
  "use strict";
  const { Stage, hash, textWidth } = window.ASCII;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const P2 = (n) => String(n).padStart(2, "0");

  const CATS = ["뉴스", "쇼핑", "여행", "음악", "건강", "금융", "게임", "요리", "스포츠", "과학", "정치", "패션"];
  const CITY = { Seoul: "서울", Busan: "부산", Tokyo: "도쿄", New_York: "뉴욕", London: "런던", Paris: "파리", Berlin: "베를린", Los_Angeles: "LA", Shanghai: "상하이", Singapore: "싱가포르" };

  function vals() {
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) {}
    const city = CITY[tz.split("/").pop()] || (tz.split("/").pop() || "이 도시").replace(/_/g, " ");
    const d = new Date();
    const Co = window.COLLECT;
    const prof = Co ? Co.profile() : [];
    const v = (k) => (prof.find((r) => r.k === k) || {}).v;
    const gpu = String(v("gpu") || "").replace(/^ANGLE \(/, "").split(",")[0].replace(/[()]/g, "").trim() || "이 그래픽 칩";
    return {
      city,
      tz: tz || "—",
      time: P2(d.getHours()) + ":" + P2(d.getMinutes()),
      night: d.getHours() >= 22 || d.getHours() < 5,
      screen: screen.width + "×" + screen.height,
      platform: navigator.platform || "이 기기",
      lang: navigator.language || "—",
      cores: navigator.hardwareConcurrency || 4,
      gpu: gpu.slice(0, 18),
      mins: Math.max(1, Math.round((Date.now() - ((window.LIVE_VALUES || {}).enteredAt || Date.now())) / 60000)),
    };
  }
  const TPL = {
    뉴스: (v) => [v.city + " " + (v.night ? "오늘 밤" : "오늘") + " 날씨와", "내일 출근길 교통"],
    쇼핑: (v) => [v.platform + " 사용자에게", "가장 많이 팔린 액세서리"],
    여행: (v) => [v.city + "에서 두 시간,", "이번 주말 남은 숙소"],
    음악: (v) => [v.time + "에 듣는 사람들의", "플레이리스트"],
    건강: (v) => ["화면 앞에서 " + v.mins + "분째,", "목과 눈 스트레칭"],
    금융: (v) => [v.lang + " 사용자를 위한", "해외 송금 수수료 비교"],
    게임: (v) => [v.gpu + "에서", "끊김 없이 도는 신작"],
    요리: (v) => [(v.night ? "늦은 밤" : "혼자 먹는") + " 15분 레시피,", "냉장고 속 재료로"],
    스포츠: (v) => [v.tz + " 시간대", "오늘 생중계 일정"],
    과학: (v) => [v.cores + "코어 노트북으로", "돌리는 AI 모델"],
    정치: (v) => [v.city + "에 사는 사람들이", "오늘 많이 읽은 기사"],
    패션: (v) => [v.screen + " 화면에서", "잘 보이는 겨울 코트"],
  };

  /* ───────── the vocabulary ───────── */
  const V = { list: CATS.slice(), weight: {}, clicks: 0, removed: [], seed: 0, vals: null, valsAt: 0 };
  CATS.forEach((c) => (V.weight[c] = 0));
  function trimTo(n) {
    while (V.list.length > Math.max(3, n)) {
      // the least fed category goes first; ties fall by a per-reader order
      let worst = null;
      for (const c of V.list) {
        const w = V.weight[c] + hash(CATS.indexOf(c), V.seed, 5) * 0.5;
        if (worst === null || w < worst.w) worst = { c, w };
      }
      V.list.splice(V.list.indexOf(worst.c), 1);
      V.removed.push(worst.c);
    }
    const LV = (window.LIVE_VALUES = window.LIVE_VALUES || {});
    LV.cats = V.list.length;
    LV.cardclicks = V.clicks;
  }
  function catOf(i) {
    // cards lean toward what was fed
    const L = V.list;
    let tot = 0;
    L.forEach((c) => (tot += 1 + V.weight[c] * 2));
    let r = hash(i, 19, 7) * tot;
    for (const c of L) {
      r -= 1 + V.weight[c] * 2;
      if (r <= 0) return c;
    }
    return L[L.length - 1];
  }

  /* ───────── geometry ───────── */
  let N = 12; // cards per tier (8 on phones)
  const TIERS = 4;
  const S = { ang: 0, lastT: 0, front: [], hover: null, stopAt: null };

  function frame(buf, x0, y0, w, h, lvl, solid) {
    if (w < 2) return;
    const x1 = x0 + w - 1;
    const y1 = y0 + h - 1;
    if (solid) buf.blank(x0, y0, x1 + 1, y1 + 1);
    for (let x = x0 + 1; x < x1; x += 1) {
      buf.set(x, y0, 45, 0, lvl);
      buf.set(x, y1, 45, 0, lvl);
    }
    for (let y = y0 + 1; y < y1; y += 1) {
      buf.set(x0, y, 124, 0, lvl);
      buf.set(x1, y, 124, 0, lvl);
    }
    buf.set(x0, y0, 43, 0, lvl);
    buf.set(x1, y0, 43, 0, lvl);
    buf.set(x0, y1, 43, 0, lvl);
    buf.set(x1, y1, 43, 0, lvl);
  }
  function fit(s, w) {
    let out = "";
    let n = 0;
    for (const ch of s) {
      const cw = textWidth(ch);
      if (n + cw > w) return out.slice(0, -1) + "…";
      out += ch;
      n += cw;
    }
    return out;
  }

  const F = {};
  F.draw = (buf, c) => {
    const { cols, rows, p, t } = c;
    buf.clear(false);
    if (!V.seed) V.seed = Math.floor(hash(String(window.COLLECT ? window.COLLECT.fingerprint() : "x").length, 3, 1) * 1000) + 1;
    const now = performance.now();
    if (!V.vals || now - V.valsAt > 2000) {
      V.vals = vals();
      V.valsAt = now;
    }
    // the scroll trims the vocabulary too, so a reader who never clicks still ends with three
    trimTo(12 - Math.floor(9 * clamp((p - 0.12) / 0.66, 0, 1)) - 0);
    // rotation: speeds up through the scene (the Two Minutes Hate rhythm), stops at the end
    const dt = clamp(t - S.lastT, 0, 0.1);
    S.lastT = t;
    const stop = clamp((p - 0.86) / 0.08, 0, 1);
    const speed = (0.1 + 0.55 * clamp(p / 0.8, 0, 1)) * (1 - stop);
    if (c.reduced) S.ang = p * Math.PI * 2.2;
    else S.ang += speed * dt;
    const nx = (c.ptr.x / cols - 0.5) * 2;
    // when it stops, it settles with a card dead centre
    let step = (Math.PI * 2) / (cols < 130 ? 8 : 12);
    const target = Math.round(S.ang / step) * step;
    const ang = S.ang + (target - S.ang) * stop + nx * 0.16 * (1 - stop);

    const cx = cols / 2;
    N = cols < 130 ? 8 : 12;
    const R = cols * (cols < 130 ? 0.47 : 0.41); // radius, in cell widths
    const cardW = Math.round(((2 * Math.PI * R) / N) * 0.92);
    const cardH = 10;
    const gap = 2;
    const tiersH = TIERS * cardH + (TIERS - 1) * gap;
    const y0 = Math.round((rows - tiersH) / 2) - 2;
    const tilt = rows * 0.06; // seen slightly from above: the front sits lower
    const list = [];
    for (let tr = 0; tr < TIERS; tr += 1) {
      for (let i = 0; i < N; i += 1) {
        const k = tr * N + i;
        const th = ang + i * step + tr * step * 0.5;
        const s = Math.sin(th);
        const co = Math.cos(th);
        list.push({ k, tr, th, s, co, z: co });
      }
    }
    list.sort((a, b) => a.z - b.z);
    S.front = [];
    let hover = null;
    const removedFlash = V.removed.length;
    for (const it of list) {
      const w = Math.max(2, Math.round(cardW * Math.abs(it.co)));
      const x = Math.round(cx + R * it.s - w / 2);
      const y = Math.round(y0 + it.tr * (cardH + gap) + tilt * it.co);
      if (it.co <= 0.06) {
        // the far side of the cylinder: frames seen through it, faint
        if (it.co < -0.1) frame(buf, x, y - Math.round(tilt * 0.6), w, cardH, 46, false);
        continue;
      }
      const cat = catOf(it.k);
      const lvl = Math.round(120 + 135 * it.co);
      const empty = stop > 0.9 && Math.abs(it.s) < 0.05 && it.tr === 2;
      frame(buf, x, y, w, cardH, lvl, true);
      const inner = w - 4;
      if (empty) {
        if (Math.floor(t * 2) % 2 === 0 || c.reduced) buf.set(x + 2, y + 1, 0x2588, 0, 255);
        S.front.push({ x, y, w, h: cardH, it, cat: null });
        continue;
      }
      if (it.co > 0.82 && inner > 8) {
        // facing the reader: real text, upright
        const tl = V.vals;
        const lines = TPL[cat](tl);
        const tag = "[" + cat + "] FOR YOU";
        buf.text(x + 2, y + 1, fit(tag, inner), 0, 255);
        buf.text(x + 2, y + 3, fit(lines[0], inner), 0, 255);
        buf.text(x + 2, y + 5, fit(lines[1], inner), 0, 255);
        const meta = "광고 · " + tl.time + " · " + tl.city;
        buf.text(x + 2, y + cardH - 2, fit(meta, inner), 0, 150);
        S.front.push({ x, y, w, h: cardH, it, cat });
        if (c.ptr && c.ptr.x >= x && c.ptr.x < x + w && c.ptr.y >= y && c.ptr.y < y + cardH) hover = { x, y, w, h: cardH, cat, it };
      } else if (inner > 2) {
        // turned away: the tag survives, the copy becomes bars
        buf.text(x + 2, y + 1, fit("[" + cat + "]", inner), 0, lvl);
        const bar = (n) => "=".repeat(Math.max(0, Math.min(inner, n)));
        buf.text(x + 2, y + 3, bar(Math.round(inner * 0.9)), 0, Math.round(lvl * 0.6));
        buf.text(x + 2, y + 4, bar(Math.round(inner * 0.6)), 0, Math.round(lvl * 0.6));
      }
    }
    S.hover = hover;
    if (hover) {
      // the card comes forward: why this card, in the reader's own signals
      const tl = V.vals;
      const why = [
        "WHY YOU SEE THIS",
        "시각     " + tl.time + (tl.night ? "  (심야)" : ""),
        "지역     " + tl.tz,
        "기기     " + tl.platform + "  " + tl.screen,
        "스크롤   " + Math.round(c.D ? c.D.speed : 0) + " px/s",
        "[" + hover.cat + "] 클릭  " + V.weight[hover.cat] + "회",
      ];
      const bw = Math.max(...why.map((s) => textWidth(s))) + 4;
      const bx = clamp(hover.x + hover.w + 2, 1, cols - bw - 1);
      const by = clamp(hover.y - 1, 1, rows - why.length - 3);
      frame(buf, hover.x - 1, hover.y - 1, hover.w + 2, hover.h + 2, 255, false);
      buf.blank(bx, by, bx + bw, by + why.length + 2);
      frame(buf, bx, by, bw, why.length + 2, 255, false);
      why.forEach((s, i) => buf.text(bx + 2, by + 1 + i, s, 0, i ? 200 : 255));
    }
    // the vocabulary, as a ledger: what is left, what was struck
    const gx = Math.round(48 / Stage.cellW);
    let lx = gx;
    const ly = 4;
    buf.text(lx, ly, "CATEGORIES " + P2(V.list.length) + " / 12", 0, 255);
    lx = gx;
    let ly2 = ly + 2;
    CATS.forEach((cat) => {
      const on = V.list.includes(cat);
      const s = on ? cat : "-".repeat(textWidth(cat));
      if (lx + textWidth(s) + 2 > gx + 60) {
        lx = gx;
        ly2 += 1;
      }
      buf.text(lx, ly2, s, 0, on ? 255 : 110);
      lx += textWidth(s) + 2;
    });
    const right = "CLICKS " + P2(V.clicks) + "   SPEED " + speed.toFixed(2) + " rad/s";
    buf.text(cols - gx - right.length, ly, right, 0, 150);
    // a single red tick marks the tempo, under 5% of the field
    if (!c.reduced && stop < 1 && Math.floor(t * (1 + speed * 4)) % 2 === 0) buf.set(cols - gx - right.length - 2, ly, 0x25cf, 1, 255);
    (c.holes || []).forEach((h) => buf.blank(h.x0, h.y0, h.x1, h.y1));
    return removedFlash;
  };

  F.click = () => {
    const h = S.hover;
    if (!h || !h.cat) return;
    V.clicks += 1;
    V.weight[h.cat] += 1;
    // feeding one category starves another
    trimTo(V.list.length - 1);
  };

  window.ASCII.Feed = F;
})();
