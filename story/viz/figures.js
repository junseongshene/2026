/* Inline figures, part 2 — every figure is monospace text on a character grid (no canvas, no SVG).
   Registered on window.STORY_VIZ after basic.js and overwrite its placeholders.
   Module API (story/engine.js): mount(box, ctx) -> inst · update(inst, p, ctx) every frame · destroy(inst).
   update() only writes to the DOM when a visible value changed (per-module caches). */
(() => {
  "use strict";
  const V = (window.STORY_VIZ = window.STORY_VIZ || {});
  const LIVE = (window.LIVE_VALUES = window.LIVE_VALUES || {});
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
  // deterministic 0..1 from integers (no Math.random anywhere in this file)
  const h01 = (a, b, c) => {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  // p (0..1) -> integer step in [0, n], linear between a and b
  const stepOf = (p, a, b, n) => Math.floor(clamp((p - a) / (b - a), 0, 1) * n + 1e-6);
  const fpNow = () => safe(() => window.COLLECT.fingerprint(), "------------");
  const beh = () => (window.COLLECT && window.COLLECT.beh) || {};

  /* idle tracker (longest stretch without input since load) — used by the rule engine */
  const IDLE = { last: performance.now(), max: 0 };
  ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"].forEach((t) =>
    window.addEventListener(t, () => {
      const n = performance.now();
      IDLE.max = Math.max(IDLE.max, (n - IDLE.last) / 1000);
      IDLE.last = n;
    }, { passive: true, capture: true })
  );
  const idleMax = () => Math.max(IDLE.max, (performance.now() - IDLE.last) / 1000);

  /* ───────── shared frame ───────── */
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

  /* wraps a module: clears the box, watches its width (in characters), relayouts on change */
  function mod(def) {
    return {
      mount(box, ctx) {
        const inst = def.mount(box, ctx) || {};
        inst.box = box;
        inst.cw = charW(box, 12);
        inst.W = box.clientWidth;
        inst.cols = Math.max(20, Math.floor(inst.W / inst.cw));
        inst.narrow = inst.W < 600;
        box.classList.toggle("is-narrow", inst.narrow);
        box.classList.toggle("is-xs", inst.cols < 46);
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
          inst.cols = Math.max(20, Math.floor(inst.W / inst.cw));
          inst.narrow = inst.W < 600;
          inst.box.classList.toggle("is-narrow", inst.narrow);
          inst.box.classList.toggle("is-xs", inst.cols < 46);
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

  /* ═════════════ 1.1  IJOP-format rule engine on the reader's own behaviour ═════════════ */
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
        const row = { b, x, now, out, on: true, v: "", st: "" };
        b.addEventListener("click", () => {
          row.on = !row.on;
          b.setAttribute("aria-pressed", String(row.on));
          b.classList.toggle("is-off", !row.on);
          row.x.textContent = row.on ? "[x]" : "[ ]";
          row.st = "";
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
      return { f, rows, sum, sCount, sSubj, sVerdict, shown: -1, key: "", fpAt: 0, fp: "", clock: "" };
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      // reveal rows one by one as the figure enters (steps)
      const shown = stepOf(p, 0.12, 0.5, RULES.length + 1);
      if (shown !== inst.shown) {
        inst.shown = shown;
        inst.rows.forEach((r, i) => r.b.classList.toggle("is-hidden", i >= shown));
        inst.sum.classList.toggle("is-hidden", shown <= RULES.length);
      }
      const d = new Date();
      const clock = "LOCAL " + hhmmss(d);
      if (clock !== inst.clock) {
        inst.clock = clock;
        inst.f.meta.textContent = clock;
      }
      if (now - inst.fpAt > 1000 || !inst.fp) {
        inst.fpAt = now;
        inst.fp = fpNow();
      }
      let flagged = 0;
      let active = 0;
      inst.rows.forEach((row, i) => {
        const r = RULES[i];
        const v = r.get();
        const shownV = "= " + (r.show ? r.show(v) : String(v));
        if (shownV !== row.v) {
          row.v = shownV;
          row.now.textContent = shownV;
        }
        const fire = r.fire(v);
        if (row.on) {
          active += 1;
          if (fire) flagged += 1;
        }
        const st = !row.on ? "off" : fire ? "flag" : "pass";
        if (st !== row.st) {
          row.st = st;
          row.out.textContent = st === "off" ? "OFF" : st === "flag" ? "FLAG" : "----";
          row.out.classList.toggle("fz-inv", st === "flag");
          row.b.classList.toggle("is-flag", st === "flag");
        }
      });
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

  /* ═════════════ 1.1 stat  public-agency CCTV, e-나라지표 ═════════════ */
  const CCTV = [["2022", 1607388], ["2023", 1767894], ["2024", 1957790], ["2025", 2054387]];
  V.cctv = mod({
    mount(box) {
      const f = frame(box, "cctv", "", "", {
        bare: true,
        label: "공공기관 CCTV 운영 대수: 2022년 1,607,388대, 2023년 1,767,894대, 2024년 1,957,790대, 2025년 2,054,387대.",
      });
      const rows = CCTV.map(([y, v]) => {
        const r = el("div", "fz-hb");
        const lab = span("fz-hb__lab", y);
        const bar = span("fz-hb__bar");
        const on = span("on");
        bar.append(on);
        const val = span("fz-hb__val", fmt(v));
        r.append(lab, bar, val);
        f.body.append(r);
        return { r, on, val, v, n: 0, L: 0 };
      });
      const ann = el("div", "fz-hb fz-hb--ann");
      const annBar = span("fz-hb__bar fz-dim");
      ann.append(span("fz-hb__lab", ""), annBar, span("fz-hb__val", ""));
      f.body.append(ann);
      return { f, rows, ann, annBar, step: -1 };
    },
    layout(inst) {
      const avail = inst.narrow ? inst.cols : inst.cols - 4 - 2 - 2 - 9;
      const max = CCTV[CCTV.length - 1][1];
      const unit = [20000, 25000, 50000, 100000].find((u) => Math.round(max / u) <= avail) || 100000;
      inst.unit = unit;
      inst.rows.forEach((r) => (r.L = Math.round(r.v / unit)));
      inst.Lmax = Math.max(...inst.rows.map((r) => r.L));
      inst.box.style.setProperty("--fz-bar", inst.Lmax + "ch");
      inst.f.title.textContent = "# 한 칸 = " + fmt(unit) + "대";
      // bracket under the last bar: the increase since the first year
      const a = inst.rows[0].L;
      const b = inst.rows[inst.rows.length - 1].L;
      const txt = "+" + fmt(CCTV[CCTV.length - 1][1] - CCTV[0][1]) + " (2022->2025)";
      const br = "'" + "-".repeat(Math.max(0, b - a - 2)) + "'";
      const after = b + 2 + txt.length <= avail;
      inst.annText = after ? " ".repeat(a) + br + "  " + txt : (a - txt.length - 2 >= 0 ? " ".repeat(a - txt.length - 2) + txt + "  " + br : " ".repeat(a) + br + "\n" + " ".repeat(Math.max(0, b - txt.length)) + txt);
      inst.step = -1;
    },
    update(inst, p) {
      const step = stepOf(p, 0.08, 0.6, inst.Lmax);
      if (step === inst.step) return;
      inst.step = step;
      inst.rows.forEach((r) => {
        const n = Math.min(r.L, step);
        if (n !== r.n) {
          r.n = n;
          r.on.textContent = "#".repeat(n);
        }
        r.val.classList.toggle("is-hidden", n < r.L);
      });
      const done = step >= inst.Lmax;
      inst.annBar.textContent = done ? inst.annText : "";
    },
  });

  /* ═════════════ 1.3  browser fingerprint: the 14 inputs of COLLECT.fingerprint(), folded ═════════════ */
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
        return { r, v, t: "" };
      });
      const fold = el("div", "fz-fp__fold");
      const foldK = el("p", "fz-fp__fk", "");
      foldK.append(span("", "FOLD  14 -> 1"), span("fz-dim", "   FNV-1a 32bit × 2"));
      const hash = el("p", "fz-fp__hash", "");
      fold.append(foldK, hash);
      f.body.append(list, fold);
      return { f, rows, fold, hash, shown: -1, dig: -1, hv: "", lastRead: 0, vals: null, complete: false };
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      // re-read until every async value has arrived (then the list is frozen: it is stable by design)
      if (!inst.complete && now - inst.lastRead > 400) {
        inst.lastRead = now;
        inst.vals = fpValues();
        const C = window.COLLECT || {};
        inst.complete = !!(C.async && C.async.fonts && C.async.audioFp !== undefined);
        inst.vals.forEach(([, v], i) => {
          const row = inst.rows[i];
          if (row.t !== v) {
            row.t = v;
            row.v.textContent = v;
            row.v.title = v;
          }
        });
        inst.hv = fpNow();
        inst.dig = -1;
      }
      const N = inst.rows.length;
      const shown = stepOf(p, 0.1, 0.55, N);
      if (shown !== inst.shown) {
        inst.shown = shown;
        inst.rows.forEach((r, i) => r.r.classList.toggle("is-hidden", i >= shown));
        inst.f.meta.textContent = "READ " + pad(shown) + " / " + N;
        inst.fold.classList.toggle("is-hidden", shown < N);
      }
      const hv = inst.hv || fpNow();
      const dig = shown < N ? 0 : stepOf(p, 0.56, 0.72, hv.length);
      if (dig !== inst.dig) {
        inst.dig = dig;
        inst.hash.textContent = "";
        inst.hash.append(span("", "#" + hv.slice(0, dig)), span("fz-faint", "-".repeat(hv.length - dig)));
      }
    },
  });

  /* ═════════════ 1.3  Sweeney 2000: three quasi-identifiers, 100 cells = the population ═════════════ */
  const SWEENEY = [
    ["5자리 우편번호 · 성별 · 생년월일", 87],
    ["거주 도시 · 성별 · 생년월일", 53],
    ["카운티 · 성별 · 생년월일", 18],
  ];
  V.sweeney = mod({
    mount(box) {
      const f = frame(box, "sw", "UNIQUE  #  /  100", "1990 US CENSUS", {
        label: "세 가지 값으로 유일하게 특정될 가능성이 높은 인구 비율: 5자리 우편번호·성별·생년월일 87%, 거주 도시·성별·생년월일 53%, 카운티·성별·생년월일 18%.",
      });
      const rows = SWEENEY.map(([lab, v]) => {
        const r = el("div", "fz-sw");
        const top = el("div", "fz-sw__top");
        top.append(span("fz-sw__lab", lab), span("fz-sw__val", v + "%"));
        const bar = el("div", "fz-sw__bar");
        r.append(top, bar);
        f.body.append(r);
        return { r, top, bar, v, n: -1 };
      });
      const axis = el("div", "fz-sw__axis fz-dim");
      const foot = el("p", "fz__foot mono", "한 칸 = 인구의 1%");
      f.body.append(axis);
      box.append(foot);
      return { f, rows, axis, step: -1 };
    },
    layout(inst) {
      inst.wrap = inst.cols < 106 ? 50 : 100;
      const bfs = inst.wrap === 50 ? Math.min(12, (inst.W / (50 * inst.cw)) * 12 * 0.98) : 12;
      const w = (inst.wrap * inst.cw * bfs) / 12 + "px";
      inst.rows.forEach((r) => {
        r.top.style.width = w;
        r.bar.style.width = w;
        r.n = -1;
      });
      inst.axis.style.width = w;
      inst.axis.textContent = inst.wrap === 100 ? "0" + " ".repeat(47) + "50" + " ".repeat(47) + "100" : "";
      inst.box.style.setProperty("--fz-bfs", bfs.toFixed(2) + "px");
      inst.step = -1;
    },
    update(inst, p) {
      const step = stepOf(p, 0.1, 0.6, 100);
      if (step === inst.step) return;
      inst.step = step;
      inst.rows.forEach((r) => {
        const n = step;
        if (n === r.n) return;
        r.n = n;
        const on = Math.min(n, r.v);
        const off = Math.max(0, n - r.v);
        r.bar.textContent = "";
        // split into lines of `wrap` cells, keep the ink/faint split per line
        for (let i = 0; i < 100; i += inst.wrap) {
          const line = el("div");
          const a = Math.max(0, Math.min(inst.wrap, on - i));
          const b = Math.max(0, Math.min(inst.wrap - a, on + off - i - a));
          line.append(span("on", "#".repeat(a)), span("fz-faint", ".".repeat(b)));
          r.bar.append(line);
        }
      });
    },
  });

  /* ═════════════ 2.2  four points (schematic, deterministic) ═════════════ */
  const FP_PTS = [[0.1, 0.3, "08:12"], [0.52, 0.12, "09:03"], [0.8, 0.62, "12:47"], [0.3, 0.86, "19:30"]];
  const FP_COUNT = ["1,500,000", "~34,000", "~1,900", "~61", "1"];
  const FP_KEEP = [1, 0.16, 0.035, 0.007, 0];
  const FOUR = {
    mount(box) {
      const f = frame(box, "4p", "UNIQUE IN THE CROWD", "ILLUSTRATIVE", {
        label: "도식(실제 데이터 아님): 시간과 장소가 찍힌 점을 하나씩 더할수록 후보가 150만 명에서 1명으로 줄어든다. 중간 수치는 설명을 위한 값이다.",
      });
      const map = el("div", "fz-4p__map");
      const pts = el("p", "fz-4p__pts");
      const cnt = el("p", "fz-4p__cnt");
      f.body.append(map, pts, cnt);
      const foot = el("p", "fz__foot mono", "150만 명 · 15개월 · 점 4개 → 95%가 한 명으로 특정 (de Montjoye 외 2013). 중간 수치는 도식.");
      box.append(foot);
      return { f, map, pts, cnt, k: -1 };
    },
    layout(inst) {
      const W = Math.min(inst.cols, 116);
      const H = 17;
      const xs = new Set();
      const ys = new Set();
      const xl = [];
      for (let x = 3; x < W - 1; x += 8 + Math.floor(h01(x, 7, 1) * 4)) {
        xl.push(x);
        xs.add(x);
        xs.add(x + 1); // avenues are two characters wide
      }
      for (let y = 1; y < H; y += 3 + Math.floor(h01(y, 9, 2) * 2)) ys.add(y);
      const yl = [...ys];
      const snap = (list, v, lo, hi) => list.filter((q) => q >= lo && q <= hi).reduce((b, q) => (Math.abs(q - v) < Math.abs(b - v) ? q : b), list.find((q) => q >= lo) || lo);
      const P = FP_PTS.map(([nx, ny, t]) => ({ x: snap(xl, nx * W, 1, W - 11), y: snap(yl, ny * (H - 1), 0, H - 1), t }));
      const you = { x: P[3].x + 3, y: P[3].y - 1 };
      if (ys.has(you.y) || you.y < 0) you.y = P[3].y + 1;
      inst.geo = { W, H, xs, ys, P, you };
      inst.k = -1;
    },
  };
  function fourRender(inst, k) {
      const { W, H, xs, ys, P, you } = inst.geo;
      const ch = [];
      const cl = [];
      for (let y = 0; y < H; y += 1) {
        ch.push(new Array(W).fill(" "));
        cl.push(new Array(W).fill(""));
      }
      const keep = FP_KEEP[k];
      for (let y = 0; y < H; y += 1) {
        for (let x = 0; x < W; x += 1) {
          if (xs.has(x) || ys.has(y)) continue;
          const isYou = x === you.x && y === you.y;
          if (h01(x, y, 3) < 0.42 || isYou) {
            const alive = isYou ? k < 4 : h01(x, y, 4) < keep;
            ch[y][x] = "o";
            cl[y][x] = alive ? "c" : "x";
          } else {
            ch[y][x] = ".";
            cl[y][x] = "b";
          }
        }
      }
      // route along the streets between consecutive placed points
      for (let i = 1; i < k; i += 1) {
        const a = P[i - 1];
        const b = P[i];
        const sx = Math.sign(b.x - a.x);
        const sy = Math.sign(b.y - a.y);
        for (let x = a.x; x !== b.x; x += sx) {
          ch[a.y][x] = "-";
          cl[a.y][x] = "r";
        }
        for (let y = a.y; y !== b.y + sy && sy; y += sy) {
          ch[y][b.x] = "|";
          cl[y][b.x] = "r";
        }
        ch[a.y][b.x] = "+";
        cl[a.y][b.x] = "r";
      }
      for (let i = 0; i < k; i += 1) {
        const q = P[i];
        const lab = "[" + (i + 1) + "] " + q.t;
        for (let j = 0; j < lab.length && q.x - 1 + j < W; j += 1) {
          const x = q.x - 1 + j;
          if (x < 0) continue;
          ch[q.y][x] = lab[j];
          cl[q.y][x] = j < 3 ? "p" : "t";
        }
      }
      if (k >= 4) {
        "YOU".split("").forEach((c, j) => {
          const x = you.x - 1 + j;
          if (x >= 0 && x < W) {
            ch[you.y][x] = c;
            cl[you.y][x] = "y";
          }
        });
      }
      const CLS = { "": "", b: "fz-4p__b", c: "fz-4p__c", x: "fz-4p__x", r: "fz-4p__r", p: "fz-4p__p", t: "fz-4p__t", y: "fz-inv fz-4p__y" };
      const frag = document.createDocumentFragment();
      for (let y = 0; y < H; y += 1) {
        const line = el("div", "fz-4p__row");
        let run = "";
        let rc = cl[y][0];
        for (let x = 0; x <= W; x += 1) {
          const c = x < W ? cl[y][x] : null;
          if (c !== rc) {
            line.append(rc ? span(CLS[rc], run) : document.createTextNode(run));
            run = "";
            rc = c;
          }
          if (x < W) run += ch[y][x];
        }
        frag.append(line);
      }
      inst.map.textContent = "";
      inst.map.append(frag);
      // point ledger + candidate ledger
      inst.pts.textContent = "";
      inst.pts.append(span("fz-dim", "POINTS  "));
      P.forEach((q, i) => inst.pts.append(span("fz-nw " + (i < k ? "fz-ink" : "fz-faint"), "[" + (i + 1) + "] " + (i < k ? q.t : "--:--") + "  ")));
      inst.cnt.textContent = "";
      inst.cnt.append(span("fz-dim", "MATCH   "));
      FP_COUNT.forEach((c, i) => {
        const item = span("fz-nw");
        if (i) item.append(span(i <= k ? "fz-dim" : "fz-faint", " -> "));
        item.append(span(i === k ? (k === 4 ? "fz-inv fz-b" : "fz-b") : i < k ? "fz-dim" : "fz-faint", c));
        inst.cnt.append(item);
      });
  }
  V.fourpoints = mod({
    mount: FOUR.mount,
    layout: FOUR.layout,
    update(inst, p) {
      let k = 0;
      [0.48, 0.6, 0.72, 0.84].forEach((t) => {
        if (p >= t) k += 1;
      });
      if (k === inst.k) return;
      inst.k = k;
      fourRender(inst, k);
    },
  });

  /* ═════════════ 2.3  Kosinski 2013 accuracies (axis from chance = 50%) ═════════════ */
  const KOS = [["흑인 / 백인", 95], ["민주당 / 공화당", 85], ["남성 성적 지향", 88]];
  V.inference = mod({
    mount(box) {
      const f = frame(box, "inf", "연구 속 정확도", "| = 50% 우연", {
        label: "연구 속 정확도: 흑인과 백인 95%, 민주당과 공화당 지지자 85%, 남성의 성적 지향 88%. 50%는 우연히 맞힐 확률.",
      });
      const rows = KOS.map(([lab, v]) => {
        const r = el("div", "fz-hb fz-hb--inf");
        const bar = span("fz-hb__bar");
        const on = span("on");
        const off = span("fz-faint");
        bar.append(span("", "|"), on, off);
        r.append(span("fz-hb__lab fz-ko", lab), bar, span("fz-hb__val fz-b", v + "%"));
        f.body.append(r);
        return { on, off, v, n: -1 };
      });
      const axis = el("div", "fz-hb fz-hb--inf fz-hb--axis");
      const ax = span("fz-hb__bar fz-dim");
      axis.append(span("fz-hb__lab"), ax, span("fz-hb__val"));
      f.body.append(axis);
      const foot = el("p", "fz__foot mono", "");
      box.append(foot);
      return { f, rows, ax, foot, step: -1 };
    },
    layout(inst) {
      inst.per = inst.cols >= 15 + 2 + 51 + 6 ? 1 : 2; // percentage points per character
      const n = 50 / inst.per;
      inst.n = n;
      inst.box.style.setProperty("--fz-bar", n + 1 + "ch");
      const marks = [50, 60, 70, 80, 90, 100];
      const s = new Array(n + 3).fill(" ");
      marks.forEach((m) => {
        const t = String(m);
        let at = (m - 50) / inst.per;
        if (m === 100) at = n - 1;
        for (let j = 0; j < t.length; j += 1) if (at + j < s.length) s[at + j] = t[j];
      });
      inst.ax.textContent = s.join("").replace(/\s+$/, "");
      inst.foot.textContent = "한 칸 = " + inst.per + "%p · 우연(50%)에서 시작";
      inst.step = -1;
    },
    update(inst, p) {
      const step = stepOf(p, 0.1, 0.55, inst.n);
      if (step === inst.step) return;
      inst.step = step;
      inst.rows.forEach((r) => {
        const L = Math.round((r.v - 50) / inst.per);
        const a = Math.min(L, step);
        r.on.textContent = "#".repeat(a);
        r.off.textContent = step >= L ? ".".repeat(inst.n - L) : "";
      });
    },
  });

  /* ═════════════ 2.3  FTC 2014 segment names, verbatim — a stepping label tape ═════════════ */
  const SEGS = ["Urban Scramble", "Mobile Mixers", "Rural Everlasting", "Thrifty Elders", "Married Sophisticates", "Expectant Parent", "Diabetes Interest", "Cholesterol Focus", "Financially Challenged", "Underbanked Indicator", "Bible Lifestyle", "Smoker in Household", "Dog Owner"];
  const SEG_HOT = new Set(["Urban Scramble", "Mobile Mixers"]);
  function segLoop(order) {
    let s = "";
    const hot = [];
    order.forEach((i) => {
      const name = SEGS[i].toUpperCase();
      const h = SEG_HOT.has(SEGS[i]);
      if (h) hot.push([s.length, s.length + name.length + 2]);
      s += (h ? " " + name + " " : "[" + name + "]") + "   ";
    });
    return { s, hot };
  }
  const SEG_TRACKS = [
    segLoop([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
    segLoop([7, 11, 3, 9, 0, 5, 12, 2, 8, 1, 10, 6, 4]),
    segLoop([10, 4, 8, 12, 6, 1, 3, 9, 5, 0, 11, 2, 7]),
  ];
  V.segments = mod({
    mount(box) {
      const f = frame(box, "seg", "SEGMENTS", "13 OF 3,000", {
        label: "FTC 2014 보고서에 실린 세그먼트 이름: " + SEGS.join(", ") + ".",
      });
      const tape = el("div", "fz-seg");
      tape.setAttribute("aria-hidden", "true");
      const tracks = SEG_TRACKS.map((t, i) => {
        const line = el("div", "fz-seg__track");
        tape.append(line);
        return { line, t, dir: i % 2 ? -1 : 1, off: -1, base: Math.floor(t.s.length * (i * 0.37)) };
      });
      const sr = el("ul", "fz-sr");
      SEGS.forEach((s) => sr.append(el("li", null, s)));
      f.body.append(tape, sr);
      let hover = false;
      tape.addEventListener("pointerenter", () => (hover = true));
      tape.addEventListener("pointerleave", () => (hover = false));
      return { f, tape, tracks, isHover: () => hover, t0: -1, step: 0, lastAt: 0 };
    },
    layout(inst) {
      inst.tracks.forEach((tr) => (tr.off = -1));
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      if (!reduced() && !inst.isHover() && now - inst.lastAt >= 240) {
        inst.lastAt = now;
        inst.step += 1;
      }
      const W = inst.cols;
      inst.tracks.forEach((tr) => {
        const L = tr.t.s.length;
        const off = (((tr.base + tr.dir * inst.step) % L) + L) % L;
        if (off === tr.off) return;
        tr.off = off;
        // window [off, off+W) over the looped string, split into hot / normal runs
        tr.line.textContent = "";
        let run = "";
        let runHot = null;
        for (let i = 0; i < W; i += 1) {
          const j = (off + i) % L;
          const hot = tr.t.hot.some(([a, b]) => j >= a && j < b);
          if (runHot !== null && hot !== runHot) {
            tr.line.append(runHot ? span("fz-inv", run) : document.createTextNode(run));
            run = "";
          }
          runHot = hot;
          run += tr.t.s[j];
        }
        if (run) tr.line.append(runHot ? span("fz-inv", run) : document.createTextNode(run));
      });
    },
  });

  /* ═════════════ 2.4 stat  real-time bidding: 747 / 376 exposures per day ═════════════ */
  const AUC = { sec: 0, last: 0 };
  const AUC_SLICE = 5; // one character of the tick strip = 5 seconds
  const RATE = [["US", 747], ["EU", 376]];
  V.auction = mod({
    mount(box) {
      const f = frame(box, "auc", "ON SCREEN 00:00:00", "| = 1 BID · 한 칸 = " + AUC_SLICE + "초", {
        bare: true,
        label: "실시간 입찰 노출: 하루 평균 미국 747회, 유럽 376회. 이 그림이 화면에 있던 시간을 같은 비율로 환산한 카운터.",
      });
      const rows = RATE.map(([k, r]) => {
        const row = el("div", "fz-auc");
        const n = span("fz-auc__n", "0.000");
        const strip = span("fz-auc__strip");
        row.append(span("fz-auc__k", k), n, strip);
        f.body.append(row);
        return { k, r, n, strip, t: "", s: "" };
      });
      const clock = el("div", "fz-auc fz-auc--clock");
      const cAx = el("div", "fz-auc__ax fz-dim", "00    06    12    18    24");
      const cBar = el("div", "fz-auc__day");
      const cIn = el("div", "fz-auc__cin");
      cIn.append(cAx, cBar);
      clock.append(span("fz-auc__k", "24H"), cIn, span("fz-auc__full", "하루 = US 747 · EU 376"));
      f.body.append(clock);
      AUC.last = 0;
      return { f, rows, cBar, hour: -1, head: "", sl: -1 };
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      if (AUC.last) AUC.sec += Math.min(0.25, Math.max(0, (now - AUC.last) / 1000));
      AUC.last = now;
      const sec = AUC.sec;
      LIVE.chapsec = Math.floor(sec);
      const t = reduced() ? Math.floor(sec) : sec; // reduced motion: counters step once per second
      const head = "ON SCREEN " + pad(Math.floor(sec / 3600)) + ":" + pad(Math.floor(sec / 60) % 60) + ":" + pad(Math.floor(sec) % 60);
      if (head !== inst.head) {
        inst.head = head;
        inst.f.title.textContent = head;
      }
      const width = Math.max(8, inst.cols - (inst.narrow ? 13 : 16));
      const slices = Math.floor(t / AUC_SLICE) + 1; // the last slice is the one in progress
      inst.rows.forEach((r) => {
        const v = ((t * r.r) / 86400).toFixed(3);
        if (v !== r.t) {
          r.t = v;
          r.n.textContent = v;
        }
        const fired = Math.floor((t * r.r) / 86400);
        if (slices !== inst.sl || fired !== r.fired || !r.s) {
          r.fired = fired;
          const from = Math.max(0, slices - width);
          let s = "";
          for (let j = from; j < slices; j += 1) {
            const a = Math.floor((j * AUC_SLICE * r.r) / 86400);
            const b = Math.floor((Math.min(t, (j + 1) * AUC_SLICE) * r.r) / 86400);
            s += b > a ? "|" : ".";
          }
          if (s !== r.s) {
            r.s = s || " ";
            r.strip.textContent = "";
            // ink the ticks, faint the empty slices
            s.split(/(\|)/).forEach((part) => part && r.strip.append(part === "|" ? span("fz-ink fz-b", "|") : span("fz-faint", part)));
          }
        }
      });
      inst.sl = slices;
      const d = new Date();
      const hr = d.getHours();
      if (hr !== inst.hour) {
        inst.hour = hr;
        inst.cBar.textContent = "";
        inst.cBar.append(span("on", "#".repeat(hr)), span("fz-inv", "#"), span("fz-faint", ".".repeat(23 - hr)));
      }
    },
  });

  /* ═════════════ 3.1  Penney 2016: mean monthly views, 48 articles ═════════════ */
  const PEN = [["2013년 6월 이전", 2775709], ["2013년 6월 이후", 2249095]];
  const PEN_UNIT = 100000;
  V.penney = mod({
    mount(box) {
      const f = frame(box, "pen", "MEAN MONTHLY VIEWS · 48 ARTICLES", "# = 100,000", {
        label: "위키백과 문서 48개의 월평균 조회수: 2013년 6월 이전 2,775,709회, 이후 2,249,095회. 526,614회, 약 19.5% 감소.",
      });
      const L0 = Math.round(PEN[0][1] / PEN_UNIT);
      const rows = PEN.map(([lab, v], i) => {
        const r = el("div", "fz-hb fz-hb--pen");
        const bar = span("fz-hb__bar");
        // two text lines = one thick bar
        const lines = [0, 1].map(() => {
          const l = el("span", "fz-hb__ln");
          const on = span("on");
          const lost = span("fz-faint");
          l.append(on, lost);
          bar.append(l);
          return { on, lost };
        });
        const val = span("fz-hb__val fz-b", fmt(v));
        r.append(span("fz-hb__lab fz-ko", lab), bar, val);
        f.body.append(r);
        return { lines, val, L: Math.round(v / PEN_UNIT), i };
      });
      const ann = el("div", "fz-hb fz-hb--pen fz-hb--ann");
      const annBar = span("fz-hb__bar");
      ann.append(span("fz-hb__lab"), annBar);
      f.body.append(ann);
      const L1 = rows[1].L;
      const annText = " ".repeat(L1) + "'" + "-".repeat(Math.max(0, L0 - L1 - 2)) + "'";
      box.style.setProperty("--pen-l1", L1);
      return { f, rows, annBar, L0, annText, step: -1 };
    },
    layout(inst) {
      inst.box.style.setProperty("--fz-bar", inst.L0 + "ch");
      inst.step = -1;
    },
    update(inst, p) {
      const step = stepOf(p, 0.1, 0.55, inst.L0 + 1);
      if (step === inst.step) return;
      inst.step = step;
      const done = step > inst.L0;
      inst.rows.forEach((r) => {
        const n = Math.min(r.L, step);
        const on = "#".repeat(n);
        const lost = r.i === 1 && done ? "#".repeat(inst.L0 - r.L) : "";
        r.lines.forEach((l) => {
          l.on.textContent = on;
          l.lost.textContent = lost;
        });
        r.val.classList.toggle("is-hidden", n < r.L);
      });
      inst.annBar.textContent = "";
      if (done) {
        const al = span("fz-pen__al");
        al.append(span("fz-b", "-526,614회"), span("fz-dim", "  약 19.5% 감소"));
        inst.annBar.append(span("fz-dim", inst.annText), al);
      }
    },
  });

  /* ═════════════ 3.2  694 lines through a 5-line window (mock policy, not Meta's text) ═════════════ */
  const POLICY = (() => {
    const A = [
      ["목적", ["이 방침은 회사가 제공하는 서비스와 관련하여 이용자의 개인정보를 어떻게 수집·이용·제공·보관·파기하는지를 정한다."]],
      ["정의", ["① 이 방침에서 사용하는 용어의 뜻은 다음과 같다.", "1. \"이용자\"란 서비스에 접속하여 이 방침에 따라 회사가 제공하는 서비스를 받는 회원 및 비회원을 말한다.", "2. \"행태정보\"란 웹사이트 및 앱 방문 이력, 구매 및 검색 이력 등 이용자의 관심, 흥미, 기호 및 성향 등을 파악하고 분석할 수 있는 온라인상의 이용자 활동정보를 말한다.", "3. \"제휴사\"란 회사와 계약을 맺고 광고, 측정, 분석, 결제, 배송 등 업무를 수행하는 자를 말한다.", "② 이 방침에서 정하지 아니한 용어는 관계 법령 및 일반적인 상관례에 따른다."]],
      ["수집하는 개인정보의 항목", ["① 회사는 회원가입, 서비스 이용, 고객 상담을 위하여 다음의 개인정보를 수집한다.", "1. 필수항목: 이름, 생년월일, 성별, 휴대전화번호, 이메일 주소, 비밀번호", "2. 선택항목: 프로필 사진, 관심 분야, 거주 지역, 직업, 결혼 여부, 자녀 유무", "② 서비스 이용 과정에서 다음의 정보가 자동으로 생성되어 수집될 수 있다.", "1. 기기 정보: 기기 모델명, 운영체제 버전, 화면 해상도, 언어 및 시간대 설정, 광고 식별자", "2. 로그 정보: 접속 일시, IP 주소, 쿠키, 방문 및 이용 기록, 서비스 이용 중 발생한 오류 기록", "3. 위치 정보: 이용자가 기기에서 허용한 경우의 대략적 위치 및 정확한 위치", "4. 행태정보: 다른 웹사이트 및 앱에서의 방문, 검색, 구매, 광고 반응 기록"]],
      ["수집 방법", ["① 회사는 다음의 방법으로 개인정보를 수집한다.", "1. 회원가입 및 서비스 이용 과정에서 이용자가 직접 입력하는 방법", "2. 웹페이지, 앱, 픽셀, 소프트웨어 개발 키트(SDK) 등 자동 수집 장치를 통한 방법", "3. 제휴사로부터 제공받는 방법. 이 경우 회사는 제휴사가 적법한 동의를 받았는지 확인한다."]],
      ["개인정보의 이용 목적", ["① 회사는 수집한 개인정보를 다음의 목적으로 이용한다.", "1. 회원 식별, 본인 확인, 부정 이용 방지 및 비인가 사용 방지", "2. 서비스의 제공, 개선, 신규 서비스 개발 및 이용 통계 분석", "3. 이용자의 관심사에 기반한 맞춤형 콘텐츠 및 맞춤형 광고의 제공", "4. 광고의 노출 빈도 조절, 광고 성과 측정 및 제휴사에 대한 통계 제공", "5. 고객 상담, 분쟁 조정, 민원 처리 및 법령상 의무의 이행"]],
      ["보유 및 이용 기간", ["① 회사는 개인정보의 수집·이용 목적이 달성되면 지체 없이 파기한다. 다만 다음의 경우에는 명시한 기간 동안 보관한다.", "1. 계약 또는 청약철회 등에 관한 기록: 5년", "2. 대금 결제 및 재화 등의 공급에 관한 기록: 5년", "3. 소비자의 불만 또는 분쟁 처리에 관한 기록: 3년", "4. 웹사이트 방문에 관한 기록: 3개월", "② 이용자가 1년 동안 서비스를 이용하지 않은 경우 해당 이용자의 개인정보는 별도로 분리하여 보관한다."]],
      ["제3자 제공", ["① 회사는 이용자의 개인정보를 제5조에서 고지한 범위 내에서 이용하며, 이용자의 사전 동의 없이 이를 넘어 이용하거나 제3자에게 제공하지 않는다.", "② 회사는 이용자가 동의한 경우 별표 1에 적은 자에게 개인정보를 제공한다.", "③ 회사는 법령에 특별한 규정이 있거나 수사기관이 법령에 정해진 절차와 방법에 따라 요청한 경우 개인정보를 제공할 수 있다."]],
      ["처리의 위탁", ["① 회사는 원활한 서비스 제공을 위하여 개인정보 처리 업무를 외부에 위탁할 수 있다.", "② 수탁자와 위탁 업무의 내용은 별표 2와 같으며, 변경이 있는 경우 이 방침을 통하여 알린다."]],
      ["국외 이전", ["① 회사는 서비스 제공, 데이터 저장 및 분석을 위하여 개인정보를 국외에 이전할 수 있다.", "② 이전되는 항목, 이전 국가, 이전 일시 및 방법, 이전받는 자의 보유 기간은 별표 3과 같다."]],
      ["행태정보의 수집·이용 및 거부", ["① 회사는 맞춤형 광고 제공을 위하여 행태정보를 수집·이용한다.", "② 회사는 웹사이트 및 앱에 설치된 자동 수집 장치를 통하여 제휴사의 서비스에서 발생한 행태정보를 받을 수 있다.", "③ 이용자는 기기의 설정 메뉴에서 광고 식별자를 재설정하거나 맞춤형 광고 수신을 거부할 수 있다. 이 경우 일부 서비스 이용이 제한될 수 있다."]],
      ["쿠키 등 자동 수집 장치", ["① 회사는 이용자에게 개별적인 맞춤 서비스를 제공하기 위하여 이용 정보를 저장하고 수시로 불러오는 쿠키를 사용한다.", "② 이용자는 웹 브라우저의 옵션을 설정함으로써 모든 쿠키를 허용하거나, 쿠키가 저장될 때마다 확인을 거치거나, 모든 쿠키의 저장을 거부할 수 있다."]],
      ["개인정보의 파기", ["① 회사는 보유 기간이 경과하거나 처리 목적이 달성된 개인정보를 지체 없이 파기한다.", "② 전자적 파일 형태의 정보는 기록을 재생할 수 없는 기술적 방법을 사용하여 삭제하며, 종이에 출력된 정보는 분쇄하거나 소각한다."]],
      ["이용자의 권리와 행사 방법", ["① 이용자는 언제든지 자신의 개인정보에 대한 열람, 정정, 삭제, 처리정지를 요구할 수 있다.", "② 권리 행사는 서면, 전자우편 등을 통하여 할 수 있으며, 회사는 이에 대하여 지체 없이 조치한다.", "③ 회사는 법령에 따라 요구를 거절할 수 있으며, 이 경우 그 사유를 알린다."]],
      ["안전성 확보 조치", ["① 회사는 개인정보의 안전성 확보를 위하여 내부관리계획의 수립·시행, 접근 권한의 관리, 접속 기록의 보관, 암호화 기술의 적용 등 필요한 조치를 한다."]],
      ["아동의 개인정보", ["① 회사는 만 14세 미만 아동의 개인정보를 처리하기 위하여 법정대리인의 동의가 필요한 경우 그 동의를 받는다."]],
      ["개인정보 보호책임자", ["① 회사는 개인정보 처리에 관한 업무를 총괄하여 책임지는 개인정보 보호책임자를 지정한다.", "② 이용자는 서비스를 이용하면서 발생한 모든 개인정보 보호 관련 문의를 개인정보 보호책임자에게 할 수 있다."]],
      ["방침의 변경", ["① 이 방침은 법령, 정책 또는 보안 기술의 변경에 따라 내용이 추가, 삭제 및 수정될 수 있으며, 변경되는 경우 시행 7일 전부터 공지한다."]],
    ];
    const units = (c) => (c.charCodeAt(0) > 0x2e7f ? 1 : 0.55);
    const wrap = (text, max, indent) => {
      const out = [];
      let line = "";
      let u = 0;
      text.split(" ").forEach((w) => {
        const wu = [...w].reduce((s, c) => s + units(c), 0);
        if (line && u + 0.4 + wu > max) {
          out.push(line);
          line = indent + w;
          u = indent.length * 0.55 + wu;
        } else {
          line += (line ? " " : "") + w;
          u += (line === w ? 0 : 0.4) + wu;
        }
      });
      if (line) out.push(line);
      return out;
    };
    const L = [];
    A.forEach(([title, paras], i) => {
      L.push("제" + (i + 1) + "조(" + title + ")");
      paras.forEach((t) => wrap(t, 27, "   ").forEach((x) => L.push(x)));
    });
    const who = ["광고 측정 파트너", "데이터 분석 파트너", "광고 플랫폼 운영사", "결제 대행사", "본인확인 기관", "클라우드 사업자", "고객 상담 위탁사", "마케팅 대행사", "계열회사", "앱 분석 도구 제공사"];
    const items = ["기기 식별자, 방문 기록", "광고 식별자, 광고 반응 기록", "이메일 주소, 구매 이력", "대략적 위치, 접속 일시", "이름, 휴대전화번호", "관심 분야, 검색 기록", "IP 주소, 쿠키", "결제 정보, 배송지"];
    const why = ["광고 성과 측정", "맞춤형 광고 제공", "서비스 이용 통계", "부정 이용 방지", "결제 처리", "본인 확인", "데이터 보관", "고객 문의 처리"];
    const keep = ["제공 목적 달성 시까지", "회원 탈퇴 시까지", "계약 종료 시까지", "관계 법령에 따른 기간"];
    const annex = [["[별표 1] 개인정보를 제공받는 자", "제공받는 자"], ["[별표 2] 개인정보 처리 위탁 현황", "수탁자"], ["[별표 3] 개인정보의 국외 이전", "이전받는 자"]];
    const TOTAL = 694;
    const tail = ["부칙", "① 이 방침은 2026년 1월 1일부터 시행한다."];
    const notes = [
      ["※ 위 현황은 제휴 계약에 따라 변경될 수 있다.", "※ 변경 시 이 방침을 통하여 알린다.", "※ 제공받는 자의 상세 목록은 고객센터에서 열람할 수 있다.", "※ 이용자는 제3자 제공 동의를 철회할 수 있다."],
      ["※ 위탁 업무의 내용은 계약에 따라 달라질 수 있다.", "※ 회사는 수탁자를 관리·감독한다.", "※ 재위탁이 있는 경우 별도로 알린다.", "※ 위탁 계약 종료 시 수탁자는 정보를 파기한다."],
      ["※ 이전받는 자의 보유 기간은 각 계약에 따른다.", "※ 이전을 원하지 않는 경우 회원 탈퇴를 할 수 있다.", "※ 이 방침은 국문을 정본으로 한다.", "※ 이 방침의 이전 판은 고객센터에서 열람할 수 있다."],
    ];
    let n = 0;
    for (let a = 0; a < annex.length; a += 1) {
      const end = L.length + Math.floor((TOTAL - tail.length - L.length) / (annex.length - a)); // this annex's share
      L.push(annex[a][0]);
      for (let k = 0; L.length + 4 <= end - 1; k += 1) {
        n += 1;
        const h = (x) => Math.floor(h01(n, x, a) * 1000);
        L.push(pad(k + 1) + ". " + annex[a][1] + ": " + who[h(1) % who.length] + " " + String.fromCharCode(65 + (h(2) % 26)) + "사");
        L.push("   항목: " + items[h(3) % items.length]);
        L.push("   목적: " + why[h(4) % why.length]);
        L.push("   보유: " + keep[h(5) % keep.length]);
      }
      for (let j = 0; L.length < end; j += 1) L.push(notes[a][j % 4]);
    }
    L.length = TOTAL - tail.length;
    return L.concat(tail);
  })();
  const WIN = 5;
  const WINDOWS = Math.ceil(POLICY.length / WIN); // 139

  V.consent = mod({
    mount(box) {
      const f = frame(box, "con", "POLICY · MOCK TEXT", "LINE 001–005 / " + POLICY.length, {
        label: "694줄의 약관을 5줄 창으로 보여 주는 모의 화면. 끝까지 읽으려면 창을 139번 넘겨야 한다.",
      });
      const win = el("div", "fz-con__win");
      win.tabIndex = 0;
      win.setAttribute("aria-label", "약관 창, 5줄");
      const lines = [];
      for (let i = 0; i < WIN; i += 1) {
        const r = el("div", "fz-con__line");
        const ln = span("fz-con__ln fz-dim", "");
        const tx = span("fz-con__tx", "");
        r.append(ln, tx);
        win.append(r);
        lines.push({ ln, tx });
      }
      const strip = el("div", "fz-con__strip");
      const ctl = el("div", "fz-con__ctl");
      const agree = el("button", "fz-btn fz-btn--main", "[ 모두 동의 ]");
      agree.type = "button";
      const next = el("button", "fz-btn fz-btn--sub mono", "[ 다음 5줄 ]");
      next.type = "button";
      const cnt = span("fz-con__cnt", "");
      ctl.append(agree, next, cnt);
      const stamp = el("p", "fz-con__stamp is-hidden", "");
      stamp.setAttribute("aria-live", "polite");
      f.body.append(win, strip, ctl, stamp);
      const inst = { f, win, lines, strip, agree, next, cnt, stamp, user: 0, auto: 0, off: -1, seen: WIN, agreed: false, acc: 0, stripKey: "" };
      const maxOff = POLICY.length - WIN;
      const cur = () => clamp(inst.user + inst.auto, 0, maxOff);
      next.addEventListener("click", () => {
        inst.user = clamp(cur() + WIN, 0, maxOff) - inst.auto;
      });
      agree.addEventListener("click", () => {
        if (inst.agreed) return;
        inst.agreed = true;
        inst.seen = Math.max(inst.seen, cur() + WIN);
        const d = new Date();
        stamp.textContent = "";
        stamp.append(span("fz-inv fz-b", " AGREED "), span("", "  " + hhmmss(d) + "  ·  읽은 줄 " + inst.seen + " / " + POLICY.length));
        stamp.classList.remove("is-hidden");
        agree.textContent = "[ 동의함 ]";
        agree.setAttribute("aria-pressed", "true");
      });
      inst.onWheel = (e) => {
        const o = cur();
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
        if ((dy < 0 && o <= 0) || (dy > 0 && o >= maxOff)) return; // at an end: let the page scroll
        e.preventDefault();
        inst.acc += dy;
        const step = Math.trunc(inst.acc / 36);
        if (step) {
          inst.acc -= step * 36;
          inst.user = clamp(o + step, 0, maxOff) - inst.auto;
        }
      };
      win.addEventListener("wheel", inst.onWheel, { passive: false });
      inst.onKey = (e) => {
        const o = cur();
        const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : e.key === "PageDown" ? WIN : e.key === "PageUp" ? -WIN : 0;
        if (!d) return;
        const t = clamp(o + d, 0, maxOff);
        if (t === o) return;
        e.preventDefault();
        inst.user = t - inst.auto;
      };
      win.addEventListener("keydown", inst.onKey);
      inst.cur = cur;
      return inst;
    },
    update(inst, p) {
      inst.auto = reduced() ? 0 : stepOf(p, 0.35, 0.95, WIN);
      const off = inst.cur();
      if (off !== inst.off) {
        inst.off = off;
        inst.seen = Math.max(inst.seen, off + WIN);
        inst.lines.forEach((l, i) => {
          l.ln.textContent = pad(off + i + 1, 3);
          l.tx.textContent = POLICY[off + i];
        });
        const w = Math.ceil((off + WIN) / WIN);
        inst.f.meta.textContent = "LINE " + pad(off + 1, 3) + "–" + pad(off + WIN, 3) + " / " + POLICY.length;
        inst.cnt.textContent = "WINDOW " + pad(w, 3) + " / " + WINDOWS;
      }
      const S = Math.max(10, Math.min(inst.cols - 18, 100));
      const k = Math.ceil((inst.seen / POLICY.length) * S);
      const key = S + ":" + k;
      if (key !== inst.stripKey) {
        inst.stripKey = key;
        inst.strip.textContent = "";
        inst.strip.append(span("fz-dim", "READ  "), span("on", "#".repeat(k)), span("fz-faint", ".".repeat(S - k)), span("fz-dim", "  " + pad(inst.seen, 3) + " / " + POLICY.length));
      }
    },
    destroy(inst) {
      inst.win.removeEventListener("wheel", inst.onWheel);
    },
  });

  /* ═════════════ 4.1  checklist paired with the reader's own values ═════════════ */
  const CHK = [
    ["오늘 5분", [
      ["cookie3p", "브라우저 설정에서 서드파티 쿠키 차단", ["cookies_enabled"]],
      ["geo", "위치 권한을 '앱 사용 중에만'으로 변경", ["permission.geolocation", "timezone"]],
      ["camic", "카메라·마이크 권한이 켜진 앱과 사이트 확인", ["permission.camera", "permission.microphone"]],
      ["adid", "휴대전화 광고 ID 재설정 또는 삭제", []],
      ["gpc", "브라우저의 추적 방지·GPC(Global Privacy Control) 켜기", ["global_privacy_control", "do_not_track"]],
    ]],
    ["이번 주", [
      ["pw", "비밀번호 관리자 도입, 주요 계정에 2단계 인증", []],
      ["apps", "앱별 권한 정리: 연락처·사진·위치·블루투스", []],
      ["ext", "쓰지 않는 브라우저 확장 프로그램 삭제", []],
      ["fp", "핑거프린팅 방지 기능이 있는 브라우저 설정 사용", ["canvas_hash"]],
      ["acct", "쓰지 않는 계정 탈퇴", []],
    ]],
    ["이번 달", [
      ["telco", "통신사에 통신자료 제공내역 열람 요청", []],
      ["clean", "e프라이버시 클린서비스에서 가입 사이트 확인·탈퇴", []],
      ["search", "검색엔진에 내 개인정보가 담긴 결과 삭제 요청", []],
      ["access", "자주 쓰는 서비스에 개인정보 열람·처리정지 요구", []],
    ]],
  ];
  const CHK_KEY = "wa-checklist-v1";
  const CHK_TOTAL = CHK.reduce((s, g) => s + g[1].length, 0);
  const chkLoad = () => new Set(safe(() => JSON.parse(localStorage.getItem(CHK_KEY)), []));
  const chkSave = (set) => safe(() => localStorage.setItem(CHK_KEY, JSON.stringify([...set])), null);
  V.checklist = mod({
    mount(box) {
      const f = frame(box, "chk", "CHECKLIST", "DONE 00 / " + pad(CHK_TOTAL), {
        label: "개인이 할 수 있는 일 " + CHK_TOTAL + "가지: 오늘 5분, 이번 주, 이번 달.",
      });
      const done = chkLoad();
      const grid = el("div", "fz-chk");
      const items = [];
      const groups = CHK.map(([title, list]) => {
        const g = el("section", "fz-chk__g");
        const h = el("div", "fz-chk__h");
        const c = span("fz-chk__c mono fz-dim", "");
        h.append(span("fz-chk__ht", title), c);
        g.append(h);
        const its = list.map(([id, text, keys]) => {
          const b = el("button", "fz-chk__it");
          b.type = "button";
          const x = span("fz-chk__x mono", "[ ]");
          const body = span("fz-chk__b");
          const t = span("fz-chk__t", text);
          const live = span("fz-chk__v mono", "");
          body.append(t, live);
          b.append(x, body);
          const it = { id, b, x, live, keys, v: "" };
          const sync = () => {
            const on = done.has(id);
            b.setAttribute("aria-pressed", String(on));
            b.classList.toggle("is-on", on);
            x.textContent = on ? "[x]" : "[ ]";
          };
          b.addEventListener("click", () => {
            if (done.has(id)) done.delete(id);
            else done.add(id);
            chkSave(done);
            sync();
            inst.count();
          });
          sync();
          g.append(b);
          items.push(it);
          return it;
        });
        grid.append(g);
        return { c, its };
      });
      f.body.append(grid);
      const inst = { f, groups, items, done, at: 0 };
      inst.count = () => {
        let all = 0;
        groups.forEach((g) => {
          const n = g.its.filter((i) => done.has(i.id)).length;
          all += n;
          g.c.textContent = n + " / " + g.its.length;
        });
        f.meta.textContent = "DONE " + pad(all) + " / " + pad(CHK_TOTAL);
      };
      inst.count();
      return inst;
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      if (inst.at && now - inst.at < 1000) return;
      inst.at = now;
      const prof = safe(() => window.COLLECT.profile(), []);
      const map = {};
      prof.forEach((r) => (map[r.k] = r.v));
      inst.items.forEach((it) => {
        if (!it.keys.length) return;
        const v = "지금  " + it.keys.map((k) => k + "=" + (map[k] == null || map[k] === "" ? "—" : map[k])).join("  ");
        if (v !== it.v) {
          it.v = v;
          it.live.textContent = v;
        }
      });
    },
  });

  /* ═════════════ 4.2  timeline of the events in this article ═════════════ */
  const TL = [
    ["2013", "06", "o", "가디언·워싱턴포스트, NSA 프리즘(PRISM) 보도"],
    ["2018", "01", "o", "스트라바 히트맵에서 해외 군사기지 윤곽 드러나"],
    ["2019", "05", "o", "휴먼라이츠워치, 신장 IJOP 앱 역설계 보고서"],
    ["2020", "01", "o", "뉴욕타임스, 클리어뷰 AI 얼굴 검색 보도"],
    ["2022", "07", "#", "헌법재판소, 통신자료 제공 사후통지 부재에 헌법불합치"],
    ["2022", "09", "#", "개인정보위, 구글 692억·메타 308억 원 과징금"],
    ["2024", "09", "#", "네덜란드 감독기구, 클리어뷰 과징금 3,050만 유로"],
    ["2025", "01", "#", "개인정보위, 구글·메타 행정소송 승소 발표"],
    ["2025", "04", "o", "SK텔레콤 해킹, 유심 인증키 등 25종 유출"],
    ["2025", "08", "#", "개인정보위, SK텔레콤 과징금 1,347억 9,100만 원"],
    ["2025", "11", "o", "쿠팡, 회원 계정 3,370만 개 정보 노출 발표"],
    ["2026", "06", "#", "개인정보위, 쿠팡 과징금 6,246억 8,100만 원"],
  ];
  V.timeline = mod({
    mount(box) {
      const f = frame(box, "tl", "2013 — 2026", "o 사건·보도   # 결정·처분", {
        label: "이 기사에 나온 사건과 결정 12건, 2013년 6월 프리즘 보도부터 2026년 6월 쿠팡 과징금까지.",
      });
      const list = el("ol", "fz-tl");
      const rows = [];
      for (let y = 2013; y <= 2026; y += 1) {
        const evs = TL.filter((e) => +e[0] === y);
        if (!evs.length) {
          const li = el("li", "fz-tl__r is-empty");
          li.append(span("fz-tl__y fz-faint", String(y)), span("fz-tl__m"), span("fz-tl__k fz-faint", "|"), span("fz-tl__t"));
          li.setAttribute("aria-hidden", "true");
          list.append(li);
          rows.push(li);
          continue;
        }
        evs.forEach((e, i) => {
          const li = el("li", "fz-tl__r" + (e[2] === "#" ? " is-rule" : ""));
          const k = span("fz-tl__k");
          k.append(span("fz-tl__dot", e[2]));
          if (y < 2026 || i < evs.length - 1) k.append(span("fz-tl__line fz-faint", "|\n|\n|\n|\n|\n|"));
          li.append(span("fz-tl__y", i === 0 ? String(y) : ""), span("fz-tl__m fz-dim", "." + e[1]), k, span("fz-tl__t", e[3]));
          list.append(li);
          rows.push(li);
        });
      }
      f.body.append(list);
      return { f, rows, shown: -1 };
    },
    update(inst, p) {
      const n = stepOf(p, 0.15, 0.6, inst.rows.length);
      if (n === inst.shown) return;
      inst.shown = n;
      inst.rows.forEach((r, i) => r.classList.toggle("is-hidden", i >= n));
    },
  });
})();
