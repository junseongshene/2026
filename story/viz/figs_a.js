/* Inline figures A: pew (poll roll call) · blacklight (request waterfall) · cctv (camera columns) · ijop (scanning rule engine) · fingerprint (decoding hash).
   Monospace text only. Loaded after figures.js; overwrites window.STORY_VIZ.<id>. Animation is discrete (character stepping) and driven by update();
   no timers are created, so destroy() has nothing to clear. Reduced motion: final state, no time loops. */
(() => {
  "use strict";
  const V = (window.STORY_VIZ = window.STORY_VIZ || {});
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => RM.matches;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  const hhmmss = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  const nowMs = (ctx) => (ctx && ctx.now) || performance.now();
  const safe = (fn, d) => {
    try {
      const v = fn();
      return v === undefined || v === null || v === "" ? d : v;
    } catch (e) {
      return d;
    }
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const span = (cls, text) => el("span", cls, text);
  const h01 = (a, b, c) => {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const stepOf = (p, a, b, n) => Math.floor(clamp((p - a) / (b - a), 0, 1) * n + 1e-6);
  const fpNow = () => safe(() => window.COLLECT.fingerprint(), "------------");
  const beh = () => (window.COLLECT && window.COLLECT.beh) || {};
  // write [cls, text] runs into an element
  const put = (node, segs) => {
    node.textContent = "";
    segs.forEach(([c, t]) => {
      if (t) node.append(c ? span(c, t) : document.createTextNode(t));
    });
  };

  const IDLE = { last: performance.now(), max: 0 };
  ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"].forEach((t) =>
    window.addEventListener("" + t, () => {
      const n = performance.now();
      IDLE.max = Math.max(IDLE.max, (n - IDLE.last) / 1000);
      IDLE.last = n;
    }, { passive: true, capture: true })
  );
  const idleMax = () => Math.max(IDLE.max, (performance.now() - IDLE.last) / 1000);

  function charW(parent, px) {
    const s = span("mono", "0".repeat(40));
    s.style.cssText = "position:absolute;left:-9999px;top:0;white-space:pre;font-size:" + px + "px";
    parent.append(s);
    const w = s.getBoundingClientRect().width / 40;
    s.remove();
    return w > 0 ? w : px * 0.6;
  }
  function frame(box, kind, title, meta, opts = {}) {
    box.textContent = "";
    box.className = "viz__box fz fz--" + kind + (opts.bare ? " fz--bare" : "");
    if (opts.label) {
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", opts.label);
    }
    const head = el("div", "fz__head mono");
    const t = span("fz__t", title);
    const m = span("fz__m", meta || "");
    head.append(t, m);
    const body = el("div", "fz__body mono");
    box.append(head, body);
    return { head, title: t, meta: m, body };
  }
  function mod(def) {
    const measure = (inst) => {
      inst.cols = Math.max(20, Math.floor(inst.W / inst.cw));
      inst.narrow = inst.W < 600;
      inst.box.classList.toggle("is-narrow", inst.narrow);
      inst.box.classList.toggle("is-xs", inst.cols < 46);
    };
    return {
      mount(box, ctx) {
        const inst = def.mount(box, ctx) || {};
        inst.box = box;
        inst.cw = charW(box, 12);
        inst.W = box.clientWidth;
        measure(inst);
        if (def.layout) def.layout(inst);
        if (window.ResizeObserver) {
          inst.ro = new ResizeObserver(() => {
            const w = box.clientWidth;
            if (Math.abs(w - inst.W) >= 1) {
              inst.W = w;
              inst.dirty = true;
            }
          });
          inst.ro.observe(box);
        }
        return inst;
      },
      update(inst, p, ctx) {
        if (inst.dirty) {
          inst.dirty = false;
          measure(inst);
          if (def.layout) def.layout(inst);
        }
        if (def.update) def.update(inst, reduced() ? 1 : p, ctx);
      },
      destroy(inst) {
        if (inst.ro) inst.ro.disconnect();
        if (def.destroy) def.destroy(inst);
      },
    };
  }

  /* ═════════════ pew: poll roll call. ':' polled, then a sweep resolves each cell to '#' (risk > benefit) or '.' ═════════════ */
  const PEW_N = 4272;
  const PEW_YES = 81;
  V.pew = mod({
    mount(box) {
      const f = frame(box, "pew", "POLL  US ADULTS " + fmt(PEW_N), "RESPONDED 0,000 / " + fmt(PEW_N), {
        label: "퓨리서치센터 2019년 조사, 미국 성인 4,272명 가운데 81%가 기업의 데이터 수집은 이익보다 위험이 크다고 답했다. 한 칸이 응답자 일정 수를 뜻한다.",
      });
      const grid = el("div", "fa-grid");
      grid.setAttribute("aria-hidden", "true");
      const tally = el("p", "fa-line fa-tally");
      const leg = el("p", "fa-line fa-leg");
      f.body.append(grid, tally, leg);
      return { f, grid, tally, leg, rk: [], key: "", rows: [] };
    },
    layout(inst) {
      const C = clamp(inst.cols - 1, 20, 84);
      const R = 18;
      const unit = Math.ceil(PEW_N / (C * R));
      const cells = Math.ceil(PEW_N / unit);
      const yesN = Math.round((cells * PEW_YES) / 100);
      const order = Array.from({ length: cells }, (_, i) => i).sort((a, b) => h01(a, 3, 9) - h01(b, 3, 9) || a - b);
      const yes = new Uint8Array(cells);
      for (let i = 0; i < yesN; i += 1) yes[order[i]] = 1;
      const pre = new Int32Array(cells + 1);
      for (let i = 0; i < cells; i += 1) pre[i + 1] = pre[i] + yes[i];
      Object.assign(inst, { C, unit, cells, yes, pre, nRows: Math.ceil(cells / C) });
      inst.grid.textContent = "";
      inst.rows = Array.from({ length: inst.nRows }, () => inst.grid.appendChild(el("div", "fa-row")));
      inst.rk = [];
      inst.key = "";
      inst.leg.textContent = "";
      const k1 = span("fa-nw");
      k1.append(span("fz-b", "#"), document.createTextNode(" 위험이 이익보다 크다 " + PEW_YES + "%"));
      const k2 = span("fa-nw");
      k2.append(span("fz-dim", "."), document.createTextNode(" 그 외 " + (100 - PEW_YES) + "%"));
      inst.leg.append(k1, k2, span("fa-nw fz-dim", "한 칸 = " + (inst.unit === 1 ? "1명" : "약 " + inst.unit + "명")));
    },
    update(inst, p) {
      const { C, cells, yes, pre } = inst;
      const poll = stepOf(p, 0.04, 0.4, cells);
      const sweep = stepOf(p, 0.44, 0.82, cells);
      const lead = sweep > 0 ? sweep : poll;
      const key = poll + "/" + sweep;
      if (key === inst.key) return;
      inst.key = key;
      inst.rows.forEach((row, r) => {
        const a = r * C;
        const b = Math.min(cells, a + C);
        const cur = lead >= a && lead < b ? lead : -1;
        const rk = Math.max(0, Math.min(b, poll) - a) + ":" + Math.max(0, Math.min(b, sweep) - a) + ":" + cur;
        if (inst.rk[r] === rk) return;
        inst.rk[r] = rk;
        const segs = [];
        let cls = null;
        let run = "";
        for (let i = a; i < b; i += 1) {
          let c;
          let k;
          if (i === cur) { c = i < sweep || sweep === 0 ? "_" : "_"; k = "fz-inv"; }
          else if (i < sweep) { c = yes[i] ? "#" : "."; k = yes[i] ? "" : "fz-faint"; }
          else if (i < poll) { c = ":"; k = "fz-faint"; }
          else { c = " "; k = "fz-faint"; }
          if (k !== cls && run) { segs.push([cls, run]); run = ""; }
          cls = k;
          run += c;
        }
        if (run) segs.push([cls, run]);
        put(row, segs);
      });
      const done = sweep >= cells;
      const pct = done ? PEW_YES : Math.floor((100 * pre[sweep]) / cells);
      const got = poll >= cells ? PEW_N : Math.round((poll / cells) * PEW_N);
      inst.f.meta.textContent = "RESPONDED " + fmt(got).padStart(5, " ") + " / " + fmt(PEW_N);
      put(inst.tally, [["fz-dim", "위험 > 이익  "], ["fz-b", String(pct).padStart(2, " ") + "%"], ["fz-dim", done ? "  · 나머지 " + (100 - PEW_YES) + "%" : ""]]);
    },
  });

  /* ═════════════ blacklight: request waterfall. One SITE line, then TRACKER lines fan out under it ═════════════ */
  const BL_SITES = 80000;
  const BL_T = 120; // sampled steps; one in ten is clean -> 90% tracked
  const BL = (() => {
    const lines = [];
    const marks = []; // per line: [siteNumber, tracked] on site lines
    for (let t = 0; t < BL_T; t += 1) {
      const n = Math.round(((t + 1) / BL_T) * BL_SITES);
      const clean = t % 10 === Math.floor(h01(Math.floor(t / 10), 5, 5) * 10);
      lines.push({ k: clean ? "c" : "s", n, s: 0, l: 0.12 + h01(t, 1, 1) * 0.1, tracked: !clean });
      if (!clean) {
        const k = 1 + Math.floor(h01(t, 2, 2) * 4);
        let s = 0.1;
        for (let j = 0; j < k; j += 1) {
          const l = 0.08 + h01(t, j, 3) * 0.2;
          lines.push({ k: "t", n: j + 1, s, l });
          s += l * 0.6 + h01(t, j, 4) * 0.1;
        }
      }
    }
    return lines;
  })();
  V.blacklight = mod({
    mount(box) {
      const f = frame(box, "bl", "SCAN  " + fmt(BL_SITES) + " SITES", "SITE 00000 / " + fmt(BL_SITES), {
        label: "더 마크업의 블랙라이트 검사: 인기 웹사이트 8만 곳 가운데 약 90%에서 서드파티 추적기가 발견됐다. 사이트 아래로 추적기 요청이 하나씩 뻗어 나가는 모습.",
      });
      const win = el("div", "fa-wf");
      win.setAttribute("aria-hidden", "true");
      const sum = el("p", "fa-line fa-sum");
      f.body.append(win, sum);
      return { f, win, sum, lines: [], lk: [], key: "" };
    },
    layout(inst) {
      const H = inst.narrow ? 12 : 14;
      inst.H = H;
      inst.LW = 15;
      inst.B = clamp(inst.cols - inst.LW - 2, 8, 56);
      inst.win.textContent = "";
      inst.lines = Array.from({ length: H }, () => {
        const d = el("div", "fa-wf__ln");
        const a = span("fa-wf__a");
        const b = span("fa-wf__b");
        d.append(a, b);
        inst.win.append(d);
        return { d, a, b };
      });
      inst.lk = [];
      inst.key = "";
    },
    update(inst, p) {
      const n = stepOf(p, 0.05, 0.85, BL.length);
      if (n === inst.key) return;
      inst.key = n;
      const { H, LW, B } = inst;
      let sites = 0;
      let tracked = 0;
      let lastSite = 0;
      for (let i = 0; i < n; i += 1) {
        const q = BL[i];
        if (q.k === "t") continue;
        sites += 1;
        if (q.tracked) tracked += 1;
        lastSite = q.n;
      }
      inst.lines.forEach((ln, j) => {
        const i = n - H + j;
        const q = i >= 0 && i < n ? BL[i] : null;
        const k = q ? i : "-";
        if (inst.lk[j] === k) return;
        inst.lk[j] = k;
        if (!q) {
          ln.a.textContent = "";
          ln.b.textContent = "";
          ln.d.className = "fa-wf__ln";
          return;
        }
        const s = Math.round(q.s * B);
        const l = Math.max(1, Math.round(q.l * B));
        const bar = " ".repeat(s) + (q.k === "t" ? "=".repeat(l) : "#".repeat(l));
        ln.d.className = "fa-wf__ln is-" + q.k;
        ln.a.textContent = (q.k === "t" ? "  +- TRACKER " + q.n : "SITE " + pad(q.n, 5) + (q.k === "c" ? " ok" : "")).padEnd(LW, " ");
        ln.b.textContent = (q.k === "c" ? " -- clean" : bar).slice(0, B);
      });
      const pct = sites ? (n >= BL.length ? 90 : Math.floor((100 * tracked) / sites)) : 0;
      const M = clamp(inst.cols - 28, 6, 40);
      const fill = Math.round((pct / 100) * M);
      inst.f.meta.textContent = "SITE " + pad(lastSite, 5) + " / " + fmt(BL_SITES);
      put(inst.sum, [
        ["fz-dim", "TRACKERS  "],
        ["fz-b", "[" + "#".repeat(fill)],
        ["fz-faint", ".".repeat(M - fill)],
        ["fz-b", "]"],
        ["fz-b", "  " + (n >= BL.length ? "~" : "") + pct + "%"],
      ]);
    },
  });

  /* ═════════════ cctv: columns of camera glyphs; the lens glyph sweeps diagonally ═════════════ */
  const CCTV = [["2022", 1607388], ["2023", 1767894], ["2024", 1957790], ["2025", 2054387]];
  const CC_UNIT = 100000;
  V.cctv = mod({
    mount(box) {
      const f = frame(box, "cc", "[o] = " + fmt(CC_UNIT) + "대", "공공기관 CCTV", {
        bare: true,
        label: "공공기관 CCTV 운영 대수: 2022년 1,607,388대, 2023년 1,767,894대, 2024년 1,957,790대, 2025년 2,054,387대.",
      });
      const stack = el("div", "fa-cc");
      stack.setAttribute("aria-hidden", "true");
      const leg = el("div", "fa-cc__leg");
      CCTV.forEach(([y, v], i) => {
        const r = el("div", "fa-cc__lr" + (i === CCTV.length - 1 ? " fz-b" : ""));
        r.append(span("fa-cc__y", y), span("fa-cc__v", fmt(v)));
        leg.append(r);
      });
      const delta = el("p", "fa-line fa-cc__d", "");
      f.body.append(stack, leg, delta);
      return { f, stack, delta, rowsEl: [], key: "" };
    },
    layout(inst) {
      inst.Ls = CCTV.map(([, v]) => Math.round(v / CC_UNIT));
      inst.Lmax = Math.max(...inst.Ls);
      inst.colw = clamp(Math.floor((inst.cols - 2) / 4), 6, 20);
      inst.box.style.setProperty("--cc-w", inst.colw + "ch");
      inst.stack.textContent = "";
      inst.rowsEl = Array.from({ length: inst.Lmax + 1 }, () => inst.stack.appendChild(el("div", "fa-cc__row")));
      inst.key = "";
      inst.rk = [];
    },
    update(inst, p, ctx) {
      const grow = stepOf(p, 0.06, 0.6, inst.Lmax);
      const live = !reduced() && grow >= inst.Lmax;
      const tick = live ? Math.floor(nowMs(ctx) / 150) : -1;
      const key = grow + ":" + tick;
      if (key === inst.key) return;
      inst.key = key;
      const { Ls, Lmax, colw } = inst;
      const sweepOf = (c, lv) => (lv + c * 4) % 14 === tick % 14;
      const base = Ls[0];
      for (let r = 0; r <= Lmax; r += 1) {
        const row = inst.rowsEl[r];
        const lv = Lmax - r; // 0 = axis, 1..Lmax = glyph levels (top-down)
        if (lv === 0) {
          const rk = "axis" + colw;
          if (inst.rk[r] !== rk) {
            inst.rk[r] = rk;
            let s = "";
            CCTV.forEach(([y]) => {
              const left = Math.floor((colw - 4) / 2);
              s += " ".repeat(left) + y + " ".repeat(colw - left - 4);
            });
            row.textContent = s;
            row.classList.add("fz-dim");
          }
          continue;
        }
        const have = [0, 1, 2, 3].map((c) => lv <= Math.min(Ls[c], grow));
        const hot = have.map((h, c) => h && tick >= 0 && sweepOf(c, lv));
        const rk = have.join("") + hot.join("") + colw;
        if (inst.rk[r] === rk) continue;
        inst.rk[r] = rk;
        const segs = [];
        const left = Math.floor((colw - 3) / 2);
        have.forEach((h, c) => {
          segs.push(["", " ".repeat(left)]);
          if (!h) segs.push(["", "   "]);
          else if (hot[c]) segs.push(["fz-inv", "[@]"]);
          else segs.push([c === 3 && lv > base ? "fz-b" : "", c === 3 && lv > base ? "[O]" : "[o]"]);
          segs.push(["", " ".repeat(colw - left - 3)]);
        });
        put(row, segs);
      }
      const done = grow >= inst.Lmax;
      const d = CCTV[3][1] - CCTV[0][1];
      if (done) put(inst.delta, [["fz-inv", " +" + fmt(d) + " "], ["fz-dim", "  2022 -> 2025   [O] = 증가분"]]);
      else inst.delta.textContent = "";
    },
  });

  /* ═════════════ ijop: IF ... -> FLAG, scanned row by row; a row that fires is stamped ═════════════ */
  const RULES = [
    { cond: "scroll_reversals >= 3", ko: "위로 되돌아 읽음", get: () => beh().scrollFlips || 0, fire: (v) => v >= 3 },
    { cond: "focus_lost >= 1", ko: "다른 탭·창으로 이동", get: () => beh().blur || 0, fire: (v) => v >= 1 },
    { cond: "text_selected >= 1", ko: "문장을 드래그해 선택", get: () => beh().selects || 0, fire: (v) => v >= 1 },
    {
      cond: "local_time IN 23:00-05:00", ko: "밤 11시–새벽 5시 열람",
      get: () => new Date(), fire: (d) => d.getHours() >= 23 || d.getHours() < 5,
      show: (d) => pad(d.getHours()) + ":" + pad(d.getMinutes()),
    },
    { cond: "max_idle_s > 20", ko: "20초 넘게 입력 없음", get: () => Math.floor(idleMax()), fire: (v) => v > 20, show: (v) => v + "s" },
    { cond: "cursor_turns >= 40", ko: "커서 방향을 급히 꺾음", get: () => beh().turns || 0, fire: (v) => v >= 40 },
  ];
  const SCAN_MS = 420;
  V.ijop = mod({
    mount(box) {
      const f = frame(box, "ijop", "RULESET  IF … -> FLAG", "LOCAL --:--:--", {
        label: "조건문 6개를 이 페이지가 기록한 독자의 행동에 적용한 규칙 엔진. 각 행은 켜고 끌 수 있다.",
      });
      const list = el("div", "fz-rules");
      const rows = RULES.map((r, i) => {
        const b = el("button", "fz-rule");
        b.type = "button";
        b.setAttribute("aria-pressed", "true");
        const x = span("fz-rule__x", "[x]");
        const id = span("fz-rule__id");
        id.append(span("fz-rule__rw", "RULE "), document.createTextNode(pad(i + 1)));
        const cond = span("fz-rule__if");
        cond.append(span("fz-dim", "IF "), document.createTextNode(r.cond));
        const ko = span("fz-rule__ko", r.ko);
        const now = span("fz-rule__now", "");
        const out = span("fz-rule__out", "");
        b.append(x, id, cond, ko, now, out);
        list.append(b);
        const row = { b, x, now, out, on: true, v: "", st: "", xs: "", stampAt: 0, wasFlag: false };
        b.addEventListener("click", () => {
          row.on = !row.on;
          b.setAttribute("aria-pressed", String(row.on));
          b.classList.toggle("is-off", !row.on);
          row.st = "";
          row.xs = "";
        });
        return row;
      });
      const sum = el("p", "fz-rules__sum");
      const sCount = span("fz-rules__n", "");
      const sSubj = span("fz-rules__subj", "");
      const sVerdict = span("fz-rules__v", "");
      sum.append(sCount, span("fz-dim", "  ->  "), sSubj, sVerdict);
      sum.setAttribute("aria-live", "polite");
      f.body.append(list, sum);
      return { f, rows, sum, sCount, sSubj, sVerdict, shown: -1, key: "", fpAt: 0, fp: "", meta: "", t0: 0, scan: -2 };
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      const N = RULES.length;
      const shown = stepOf(p, 0.12, 0.5, N + 1);
      if (shown !== inst.shown) {
        inst.shown = shown;
        inst.rows.forEach((r, i) => r.b.classList.toggle("is-hidden", i >= shown));
      }
      if (shown > 0 && !inst.t0) inst.t0 = now;
      const tick = reduced() ? N * 2 : inst.t0 ? Math.floor((now - inst.t0) / SCAN_MS) : -1;
      const scanIdx = reduced() || tick < 0 ? -1 : tick % N;
      const reach = Math.min(N, tick + 1); // rows already passed by the scanner on its first sweep
      if (now - inst.fpAt > 1000 || !inst.fp) {
        inst.fpAt = now;
        inst.fp = fpNow();
      }
      let flagged = 0;
      let active = 0;
      let scanned = 0;
      inst.rows.forEach((row, i) => {
        const r = RULES[i];
        const v = r.get();
        const shownV = "= " + (r.show ? r.show(v) : String(v));
        const seen = i < reach && i < shown;
        const text = seen ? shownV : "";
        if (text !== row.v) {
          row.v = text;
          row.now.textContent = text;
        }
        const fire = r.fire(v);
        if (seen) scanned += 1;
        if (row.on && seen) {
          active += 1;
          if (fire) flagged += 1;
        }
        const st = !row.on ? "off" : !seen ? "wait" : fire ? "flag" : "pass";
        if (st === "flag" && !row.wasFlag) row.stampAt = now;
        row.wasFlag = st === "flag";
        const stage = st === "flag" && !reduced() ? Math.min(3, Math.floor((now - row.stampAt) / 110)) : 3;
        const sk = st + stage;
        if (sk !== row.st) {
          row.st = sk;
          row.out.textContent = st === "off" ? "OFF" : st === "wait" ? "...." : st === "flag" ? (stage === 0 ? "######" : "FLAG") : "----";
          row.out.classList.toggle("fz-inv", st === "flag");
          row.b.classList.toggle("is-flag", st === "flag");
          row.b.classList.toggle("is-hit", st === "flag" && stage < 3 && stage > 0);
        }
        const xs = i === scanIdx && row.on ? ">> " : row.on ? "[x]" : "[ ]";
        if (xs !== row.xs) {
          row.xs = xs;
          row.x.textContent = xs;
          row.b.classList.toggle("is-scan", i === scanIdx);
        }
      });
      const meta = "LOCAL " + hhmmss(new Date()) + "  FLAGGED " + flagged;
      if (meta !== inst.meta) {
        inst.meta = meta;
        inst.f.meta.textContent = meta;
      }
      const all = shown > N && scanned >= N;
      inst.sum.classList.toggle("is-hidden", !all);
      const key = flagged + "/" + active + "/" + inst.fp;
      if (key !== inst.key) {
        inst.key = key;
        inst.sCount.textContent = "FLAGGED " + flagged + " / " + active;
        inst.sSubj.textContent = "SUBJECT #" + inst.fp + "  ";
        inst.sVerdict.textContent = flagged ? "REVIEW" : "CLEAR";
        inst.sVerdict.classList.toggle("fz-inv", flagged > 0);
      }
    },
  });

  /* ═════════════ fingerprint: values decode in one by one, the hash and its bits lock left to right ═════════════ */
  function fpValues() {
    const n = navigator;
    const C = window.COLLECT || {};
    const a = C.async || {};
    return [
      ["user_agent", n.userAgent],
      ["platform", n.platform],
      ["cpu_cores", n.hardwareConcurrency],
      ["memory_gb", n.deviceMemory],
      ["screen", screen.width + "x" + screen.height],
      ["pixel_ratio", window.devicePixelRatio],
      ["color_depth", screen.colorDepth + "bit"],
      ["languages", (n.languages || []).join(",")],
      ["timezone", safe(() => Intl.DateTimeFormat().resolvedOptions().timeZone, "")],
      ["gpu", C.gpu],
      ["canvas_hash", a.canvasFp],
      ["audio_hash", a.audioFp],
      ["webgl_hash", a.webglFp],
      ["fonts", a.fonts ? a.fonts.length + " / " + a.fontsTried + (a.fonts.length ? "  " + a.fonts.join(", ") : "") : ""],
    ].map(([k, v]) => [k, v == null || v === "" || v === "undefined" ? "—" : String(v)]);
  }
  const HEX = "0123456789abcdef";
  const DEC_MS = 460;
  const scr = (n, fr, seed) => {
    let s = "";
    for (let i = 0; i < n; i += 1) s += HEX[Math.floor(h01(i, fr, seed) * 16)];
    return s;
  };
  const bitsOf = (hv) => [...hv].map((c) => {
    const d = parseInt(c, 16);
    return (Number.isNaN(d) ? c.charCodeAt(0) & 15 : d).toString(2).padStart(4, "0");
  }).join("");
  V.fingerprint = mod({
    mount(box) {
      const f = frame(box, "fp", "BROWSER FINGERPRINT", "READ 00 / 14", {
        label: "이 브라우저에서 읽은 14개의 값과, 그 값을 접어 만든 번호 #" + fpNow() + ".",
      });
      const list = el("div", "fz-fp");
      const rows = fpValues().map(([k], i) => {
        const r = el("div", "fz-fp__row");
        const v = span("fz-fp__v", "");
        r.append(span("fz-fp__i fz-dim", pad(i + 1)), span("fz-fp__k", k + " " + ".".repeat(Math.max(2, 14 - k.length))), v);
        list.append(r);
        return { r, v, full: "", at: 0, shown: "", done: false };
      });
      const meter = el("p", "fa-line fa-fp__meter");
      const fold = el("div", "fz-fp__fold");
      const foldK = el("p", "fz-fp__fk", "");
      foldK.append(span("", "FOLD  14 -> 1"), span("fz-dim", "   FNV-1a 32bit × 2"));
      const hash = el("p", "fz-fp__hash", "");
      const bits = el("div", "fa-fp__bits");
      fold.append(foldK, hash, bits);
      f.body.append(list, meter, fold);
      return { f, rows, meter, fold, hash, bits, shown: -1, dig: -1, fr: -1, hv: "", lastRead: 0, vals: null, complete: false, mk: "" };
    },
    layout(inst) {
      inst.mk = "";
      inst.dig = -1;
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      const rm = reduced();
      if (!inst.complete && now - inst.lastRead > 400) {
        inst.lastRead = now;
        inst.vals = fpValues();
        const C = window.COLLECT || {};
        inst.complete = !!(C.async && C.async.fonts && C.async.audioFp !== undefined);
        inst.vals.forEach(([, v], i) => {
          inst.rows[i].full = v;
          inst.rows[i].done = inst.rows[i].done && inst.rows[i].shown === v;
        });
        inst.hv = fpNow();
        inst.dig = -1;
      }
      const N = inst.rows.length;
      const shown = stepOf(p, 0.1, 0.55, N);
      if (shown !== inst.shown) {
        inst.shown = shown;
        inst.rows.forEach((r, i) => {
          r.r.classList.toggle("is-hidden", i >= shown);
          if (i < shown && !r.at) r.at = now;
        });
        inst.f.meta.textContent = "READ " + pad(shown) + " / " + N;
        inst.fold.classList.toggle("is-hidden", shown < N);
        const M = clamp(inst.cols - 20, 8, 28);
        const k = Math.round((shown / N) * M);
        put(inst.meter, [["fz-dim", "READ  "], ["fz-b", "[" + "#".repeat(k)], ["fz-faint", ".".repeat(M - k)], ["fz-b", "]"]]);
      }
      const fr = rm ? 0 : Math.floor(now / 60);
      inst.rows.forEach((r, i) => {
        if (i >= shown || !r.full) return;
        if (r.done && r.shown === r.full) return;
        const dt = rm ? DEC_MS : now - r.at;
        let t;
        if (dt >= DEC_MS) {
          t = r.full;
          r.done = true;
        } else {
          const n = r.full.length;
          const k = Math.floor((n * dt) / DEC_MS);
          t = r.full.slice(0, k) + scr(Math.min(n - k, 120), fr, i + 11);
        }
        if (t !== r.shown) {
          r.shown = t;
          r.v.textContent = t;
          r.v.title = r.full;
        }
      });
      const hv = inst.hv || fpNow();
      const dig = shown < N ? 0 : stepOf(p, 0.56, 0.72, hv.length);
      const hfr = dig >= hv.length ? 0 : fr;
      if (dig !== inst.dig || hfr !== inst.fr) {
        inst.dig = dig;
        inst.fr = hfr;
        const rest = hv.length - dig;
        put(inst.hash, [["", "#" + hv.slice(0, dig)], ["fz-faint", dig >= hv.length ? "" : scr(rest, hfr, 77)]]);
        const bits = bitsOf(hv);
        const half = Math.ceil(bits.length / 2);
        const lock = dig * 4;
        inst.bits.textContent = "";
        [0, half].forEach((a) => {
          const line = el("div", "fa-fp__bl");
          const b = Math.min(bits.length, a + half);
          const lk = clamp(lock - a, 0, b - a);
          const free = b - a - lk;
          let sc = "";
          for (let j = 0; j < free; j += 1) sc += h01(a + lk + j, hfr, 78) < 0.5 ? "0" : "1";
          put(line, [["", bits.slice(a, a + lk)], ["fz-faint", sc]]);
          inst.bits.append(line);
        });
      }
    },
  });
})();
