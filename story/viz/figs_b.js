/* figs_b — sweeney · inference · penney · segments · auction. Overwrites window.STORY_VIZ.<id> from figures.js.
   Monospace text on a character grid; steps only; no Math.random; no timers (frame time comes from ctx.now). */
(() => {
  "use strict";
  const V = (window.STORY_VIZ = window.STORY_VIZ || {});
  const LIVE = (window.LIVE_VALUES = window.LIVE_VALUES || {});
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => RM.matches;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  const nowMs = (ctx) => (ctx && ctx.now) || performance.now();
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
    const relayout = (inst) => {
      inst.cols = Math.max(20, Math.floor(inst.W / inst.cw));
      inst.narrow = inst.W < 600;
      inst.box.classList.toggle("is-narrow", inst.narrow);
      inst.box.classList.toggle("is-xs", inst.cols < 46);
      if (def.layout) def.layout(inst);
    };
    return {
      mount(box, ctx) {
        const inst = def.mount(box, ctx) || {};
        inst.box = box;
        inst.cw = charW(box, 12);
        inst.W = box.clientWidth;
        relayout(inst);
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
          relayout(inst);
        }
        if (def.update) def.update(inst, reduced() ? 1 : p, ctx);
      },
      destroy(inst) {
        if (inst.ro) inst.ro.disconnect();
        if (def.destroy) def.destroy(inst);
      },
    };
  }
  // line = div; parts = [[cls, text], ...]; writes only when the content changed
  function setLine(div, parts) {
    const key = parts.map((x) => x[0] + "\u0001" + x[1]).join("\u0002");
    if (div._k === key) return;
    div._k = key;
    div.textContent = "";
    parts.forEach(([c, t]) => {
      if (!t) return;
      div.append(c ? span(c, t) : document.createTextNode(t));
    });
  }
  // string of states -> merged runs. cls(ch) gives class for a char
  function runs(str, cls) {
    const out = [];
    for (const ch of str) {
      const c = cls(ch);
      if (out.length && out[out.length - 1][0] === c) out[out.length - 1][1] += ch;
      else out.push([c, ch]);
    }
    return out;
  }

  /* ═════════════ sweeney: 3 panels of 100 people; scan marks the unique ones ═════════════ */
  const SWEENEY = [
    ["5자리 우편번호 · 성별 · 생년월일", 87],
    ["거주 도시 · 성별 · 생년월일", 53],
    ["카운티 · 성별 · 생년월일", 18],
  ];
  const PERM = (() => {
    const idx = Array.from({ length: 100 }, (_, i) => i);
    const order = idx.slice().sort((a, b) => h01(a, 7, 3) - h01(b, 7, 3));
    const rank = new Array(100);
    order.forEach((cell, r) => (rank[cell] = r));
    return rank; // rank[cell] < v  => cell is unique under that panel (sets are nested)
  })();
  V.sweeney = mod({
    mount(box) {
      const f = frame(box, "b-sw", "UNIQUE  #  /  100", "1990 US CENSUS", {
        label: "세 가지 값으로 유일하게 특정될 가능성이 높은 인구 비율: 5자리 우편번호·성별·생년월일 87%, 거주 도시·성별·생년월일 53%, 카운티·성별·생년월일 18%.",
      });
      const pans = SWEENEY.map(([lab, v]) => {
        const pan = el("div", "fb__pan");
        const hd = el("div", "fb__hd");
        const val = span("fb__val fb__bold", "0%");
        hd.append(span("fb__lab fz-ko", lab), val);
        const rows = [];
        pan.append(hd);
        f.body.append(pan);
        return { pan, val, rows, v, k: -1 };
      });
      const foot = el("p", "fz__foot mono", "# 유일 · . 겹침 · o 아직 · 한 칸 = 인구의 1%");
      box.append(foot);
      return { f, pans, step: -1 };
    },
    layout(inst) {
      inst.gc = inst.cols >= 64 ? 50 : 25;
      const R = 100 / inst.gc;
      inst.pans.forEach((pn) => {
        pn.rows.forEach((r) => r.remove());
        pn.rows = [];
        for (let i = 0; i < R; i += 1) {
          const r = el("div", "fb__ln");
          pn.pan.append(r);
          pn.rows.push(r);
        }
        pn.k = -1;
      });
      inst.step = -1;
    },
    update(inst, p) {
      const step = stepOf(p, 0.08, 0.72, 300);
      if (step === inst.step) return;
      inst.step = step;
      inst.pans.forEach((pn, i) => {
        const k = clamp(step - 100 * i, 0, 100);
        if (k === pn.k) return;
        pn.k = k;
        let uniq = 0;
        for (let j = 0; j < k; j += 1) if (PERM[j] < pn.v) uniq += 1;
        pn.val.textContent = uniq + "%";
        pn.rows.forEach((r, ri) => {
          let s = "";
          for (let c = 0; c < inst.gc; c += 1) {
            const j = ri * inst.gc + c;
            s += j >= k ? "o" : PERM[j] < pn.v ? "#" : ".";
          }
          setLine(r, runs(s, (ch) => (ch === "#" ? "fb__bold" : ch === "." ? "fz-faint" : "fz-dim")));
        });
      });
    },
  });

  /* ═════════════ inference: a guess starts at the coin-flip line and locks onto the accuracy ═════════════ */
  const KOS = [["흑인 / 백인", 95], ["민주당 / 공화당", 85], ["남성 성적 지향", 88]];
  const INF_FR = 18;
  V.inference = mod({
    mount(box) {
      const f = frame(box, "b-inf", "연구 속 정확도", "| = 50% 우연", {
        label: "연구 속 정확도: 흑인과 백인 95%, 민주당과 공화당 지지자 85%, 남성의 성적 지향 88%. 50%는 우연히 맞힐 확률.",
      });
      const rows = KOS.map(([lab, v]) => {
        const hd = el("div", "fb__hd");
        const val = span("fb__val", "50%");
        hd.append(span("fb__lab fz-ko", lab), val);
        const ln = el("div", "fb__ln");
        const gap = el("div", "fb__gap");
        f.body.append(hd, ln, gap);
        return { hd, val, ln, v, key: "" };
      });
      const ax = el("div", "fb__ln fz-dim");
      f.body.append(ax);
      const foot = el("p", "fz__foot mono", "");
      box.append(foot);
      return { f, rows, ax, foot, fr: -1 };
    },
    layout(inst) {
      inst.Wb = clamp(inst.cols - 6, 20, 56);
      inst.c = Math.round(inst.Wb / 2);
      const s = new Array(inst.Wb + 4).fill(" ");
      const put = (t, at) => [...t].forEach((ch, j) => (s[at + j] = ch));
      put("0", 0);
      put("50", inst.c - 1);
      put("100", inst.Wb - 3);
      inst.ax.textContent = s.join("").replace(/\s+$/, "");
      inst.foot.textContent = "| = 50% · 동전 던지기와 같은 지점에서 출발";
      inst.fr = -1;
      inst.rows.forEach((r) => (r.key = ""));
    },
    update(inst, p) {
      const fr = stepOf(p, 0.08, 0.7, INF_FR);
      if (fr === inst.fr) return;
      inst.fr = fr;
      const locked = fr >= INF_FR;
      inst.rows.forEach((r, i) => {
        let pct;
        if (locked) pct = r.v;
        else if (fr === 0) pct = 50;
        else {
          const q = fr / INF_FR;
          const j = (h01(fr, i, 11) * 2 - 1) * 48 * (1 - q);
          pct = clamp(50 + (r.v - 50) * q + j, 0, 100);
        }
        const n = Math.round((pct / 100) * inst.Wb);
        let s = "";
        for (let x = 0; x < inst.Wb; x += 1) s += x === inst.c ? "|" : x < n ? "#" : ".";
        const parts = runs(s, (ch) => (ch === "#" ? (locked ? "fb__bold" : "") : ch === "|" ? "fz-inv" : "fz-faint"));
        const key = s + locked;
        if (key !== r.key) {
          r.key = key;
          setLine(r.ln, parts);
          r.val.textContent = Math.round(pct) + "%";
          r.val.className = "fb__val" + (locked ? " fb__bold" : "");
        }
      });
    },
  });

  /* ═════════════ penney: two columns, the gap above the second one is drawn as a falling drop ═════════════ */
  const PEN = [["2013년 6월 이전", 2775709], ["2013년 6월 이후", 2249095]];
  const PEN_UNIT = 100000;
  const PEN_GC = 4; // cells per row
  V.penney = mod({
    mount(box) {
      const f = frame(box, "b-pen", "MEAN MONTHLY VIEWS · 48 ARTICLES", "# = 100,000", {
        label: "위키백과 문서 48개의 월평균 조회수: 2013년 6월 이전 2,775,709회, 이후 2,249,095회. 526,614회, 약 19.5% 감소.",
      });
      const N0 = Math.round(PEN[0][1] / PEN_UNIT); // 28
      const N1 = Math.round(PEN[1][1] / PEN_UNIT); // 22
      const R = Math.ceil(N0 / PEN_GC);
      const lines = [];
      for (let i = 0; i < R; i += 1) {
        const l = el("div", "fb__ln");
        f.body.append(l);
        lines.push(l);
      }
      const base = el("div", "fb__ln");
      const v = el("div", "fb__ln fb__bold");
      const lab = el("div", "fb__ln fz-ko");
      const note = el("div", "fb__ln fb__note fb__bold");
      f.body.append(base, v, lab, note);
      return { f, lines, base, v, lab, note, N0, N1, R, step: -1 };
    },
    layout(inst) {
      const w = PEN_GC * 2;
      const g = inst.cols < 46 ? 4 : 8;
      inst.g = g;
      inst.side = inst.cols >= 46;
      const c = (t) => t + " ".repeat(Math.max(0, w + g - t.length));
      inst.base.textContent = "-".repeat(w * 2 + g);
      inst.v.textContent = c(inst.cols < 46 ? "2.78M" : fmt(PEN[0][1]));
      inst.v.textContent = inst.cols < 46 ? "2,775,709" + " ".repeat(Math.max(1, w + g - 9)) : c(fmt(PEN[0][1]));
      inst.v.textContent += inst.cols < 46 ? "" : "";
      inst.v.textContent += fmt(PEN[1][1]);
      inst.lab.textContent = "";
      inst.lab.append(span("", "6월 이전"), span("", " ".repeat(Math.max(1, w + g - 8))), span("", "6월 이후"));
      inst.step = -1;
    },
    update(inst, p) {
      const N0 = inst.N0, N1 = inst.N1, GC = PEN_GC;
      const step = stepOf(p, 0.08, 0.8, N0 + 6);
      if (step === inst.step) return;
      inst.step = step;
      const rise = Math.min(step, N0);
      const drop = Math.max(0, step - N0); // 1..6
      const done = drop >= 6;
      inst.lines.forEach((l, i) => {
        const r = inst.R - 1 - i; // row from bottom
        let a = "", b = "";
        const parts = [];
        for (let c = 0; c < GC; c += 1) a += r * GC + c < rise ? "# " : "  ";
        for (let c = 0; c < GC; c += 1) {
          const k = r * GC + c;
          if (k >= N0) b += "  ";
          else if (k < Math.min(rise, N1)) b += "# ";
          else if (k >= N1 && rise >= N0 && drop >= 1) b += !done && k === N0 - drop ? "v " : ": ";
          else b += "  ";
        }
        parts.push(["", a], ["", " ".repeat(inst.g)]);
        parts.push(...runs(b, (ch) => (ch === "#" ? "" : ch === ":" ? (done ? "fz-faint" : "fz-dim") : ch === "v" ? "fz-inv" : "")));
        if (inst.side && done) {
          if (i === 0) parts.push(["fb__bold", " -526,614"]);
          else if (i === 1) parts.push(["fz-dim", " 약 19.5%"]);
        }
        setLine(l, parts);
      });
      const nt = done && !inst.side ? "-526,614 · 약 19.5%" : "";
      if (inst.note.textContent !== nt) inst.note.textContent = nt;
    },
  });

  /* ═════════════ segments: a scan across 3,000, 13 hits reveal the names, two get stamped ═════════════ */
  const SEGS = ["Urban Scramble", "Mobile Mixers", "Rural Everlasting", "Thrifty Elders", "Married Sophisticates", "Expectant Parent", "Diabetes Interest", "Cholesterol Focus", "Financially Challenged", "Underbanked Indicator", "Bible Lifestyle", "Smoker in Household", "Dog Owner"];
  const SEG_HOT = new Set(["Urban Scramble", "Mobile Mixers"]);
  V.segments = mod({
    mount(box) {
      const f = frame(box, "b-seg", "SEGMENTS", "13 OF 3,000", {
        label: "FTC 2014 보고서에 실린 세그먼트 이름: " + SEGS.join(", ") + ".",
      });
      const scan = el("div", "fb__ln");
      const cnt = el("div", "fb__ln fb__bold");
      const gap = el("div", "fb__gap");
      const wall = el("div", "fb__wall");
      scan.setAttribute("aria-hidden", "true");
      wall.setAttribute("aria-hidden", "true");
      const sr = el("ul", "fz-sr");
      SEGS.forEach((s) => sr.append(el("li", null, s)));
      f.body.append(scan, cnt, gap, wall, sr);
      return { f, scan, cnt, wall, wl: [], step: -1 };
    },
    layout(inst) {
      inst.Wb = clamp(inst.cols - 2, 20, 60);
      // greedy wrap of tags into lines
      const tags = SEGS.map((s, i) => ({ i, name: s.toUpperCase(), hot: SEG_HOT.has(s) }));
      const lines = [[]];
      let used = 0;
      tags.forEach((t) => {
        const len = t.name.length + 2;
        if (used && used + 1 + len > inst.cols - 1) {
          lines.push([]);
          used = 0;
        }
        lines[lines.length - 1].push(t);
        used += len + (used ? 1 : 0);
      });
      inst.wall.textContent = "";
      inst.wl = lines.map((tl) => {
        const d = el("div", "fb__ln");
        inst.wall.append(d);
        return { d, tl };
      });
      inst.marks = SEGS.map((_, i) => Math.floor(((i + 0.5) * inst.Wb) / SEGS.length));
      inst.step = -1;
    },
    update(inst, p) {
      const Wb = inst.Wb;
      const step = stepOf(p, 0.08, 0.7, Wb + 1); // 0..Wb+1 head position
      const stamp = p >= 0.78;
      const key = step * 2 + (stamp ? 1 : 0);
      if (key === inst.step) return;
      inst.step = key;
      const hits = inst.marks.filter((m) => m < step).length;
      let s = "";
      for (let x = 0; x < Wb; x += 1) s += x === step - 1 ? ">" : inst.marks.includes(x) && x < step ? "|" : x < step ? "." : " ";
      setLine(inst.scan, runs(s, (ch) => (ch === "|" ? "fb__bold" : ch === ">" ? "fz-inv" : "fz-faint")));
      const c = pad(hits) + " OF 3,000";
      if (inst.cnt.textContent !== c) inst.cnt.textContent = c;
      inst.wl.forEach(({ d, tl }) => {
        const parts = [];
        tl.forEach((t, j) => {
          if (j) parts.push(["", " "]);
          if (t.i < hits) {
            if (t.hot && stamp) parts.push(["fz-inv", " " + t.name + " "]);
            else parts.push(["fb__bold", "[" + t.name + "]"]);
          } else parts.push(["fz-faint", "[" + "-".repeat(t.name.length) + "]"]);
        });
        setLine(d, parts);
      });
    },
  });

  /* ═════════════ auction: a day sweeps past in 12 seconds; the live counters run on your time ═════════════ */
  const AUC = { sec: 0, last: 0 };
  const RATE = [["US", 747], ["EU", 376]];
  const DAY_MS = 12000;
  V.auction = mod({
    mount(box) {
      const f = frame(box, "b-auc", "ON SCREEN 00:00:00", "1일 = 12초 · | = 1 BID", {
        bare: true,
        label: "실시간 입찰 노출: 하루 평균 미국 747회, 유럽 376회. 이 그림이 화면에 있던 시간을 같은 비율로 환산한 카운터.",
      });
      const ax = el("div", "fb__ln fz-dim");
      const rows = RATE.map(([k, r]) => ({ k, r, ln: el("div", "fb__ln"), key: "" }));
      const log = el("div", "fb__log");
      const logl = [0, 1, 2, 3, 4].map(() => el("div", "fb__ln fz-dim"));
      log.append(...logl);
      const live = el("div", "fb__ln fb__bold fb__note");
      rows.forEach((r) => r.ln.setAttribute("aria-hidden", "true"));
      f.body.append(ax, rows[0].ln, rows[1].ln, log, live);
      AUC.last = 0;
      return { f, ax, rows, logl, live, head: "", cell: -2, liveKey: "", logKey: "", lines: [], lastN: -1 };
    },
    layout(inst) {
      inst.Wb = clamp(inst.cols - 10, 16, 60);
      const s = new Array(inst.Wb + 4).fill(" ");
      [["00", 0], ["06", 0.25], ["12", 0.5], ["18", 0.75], ["24", 1]].forEach(([t, f]) => {
        const at = Math.min(inst.Wb - t.length + 3, Math.round(f * (inst.Wb - 1)) + 3 - (f === 1 ? 1 : 0));
        [...t].forEach((ch, j) => (s[at + j] = ch));
      });
      inst.ax.textContent = s.join("").replace(/\s+$/, "");
      inst.cell = -2;
      inst.rows.forEach((r) => (r.key = ""));
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      if (AUC.last) AUC.sec += Math.min(0.25, Math.max(0, (now - AUC.last) / 1000));
      AUC.last = now;
      const sec = AUC.sec;
      LIVE.chapsec = Math.floor(sec);
      const head = "ON SCREEN " + pad(Math.floor(sec / 3600)) + ":" + pad(Math.floor(sec / 60) % 60) + ":" + pad(Math.floor(sec) % 60);
      if (head !== inst.head) {
        inst.head = head;
        inst.f.title.textContent = head;
      }
      // sweep position: reduced motion shows the full day
      const Wb = inst.Wb;
      const cell = reduced() ? Wb : Math.floor(((now % DAY_MS) / DAY_MS) * Wb);
      if (cell !== inst.cell) {
        inst.cell = cell;
        inst.rows.forEach((r, ri) => {
          const done = reduced() ? Wb : cell;
          let s = "";
          for (let x = 0; x < Wb; x += 1) s += x === cell && !reduced() ? "#" : x < done ? "|" : ".";
          const n = reduced() ? r.r : Math.floor(((cell + 1) / Wb) * r.r);
          setLine(r.ln, [["fb__bold", r.k + " "], ...runs(s, (ch) => (ch === "|" ? "" : ch === "#" ? "fz-inv" : "fz-faint")), ["fb__bold", " " + pad(n, 3)]]);
        });
        // bid stream: one line per sweep step
        const slot = Math.floor(h01(cell, 5, 9) * 99999);
        const n = cell + (Math.floor(now / DAY_MS) % 7) * 100;
        if (reduced()) {
          inst.lines = ["BID  slot 00000  -> buyers ***", "BID  slot 00000  -> buyers ***", "BID  slot 00000  -> buyers ***"];
        } else if (n !== inst.lastN) {
          inst.lastN = n;
          inst.lines.push("BID  slot " + pad(slot, 5) + "  -> buyers ***");
          if (inst.lines.length > 5) inst.lines.shift();
        }
        const ls = inst.lines.slice(-5);
        inst.logl.forEach((d, i) => {
          const t = ls[ls.length - 5 + i] || "";
          const last = i === 4 && !!t;
          const txt = t.length > inst.cols ? t.slice(0, inst.cols) : t;
          if (d.textContent !== txt) d.textContent = txt;
          d.className = "fb__ln " + (last ? "" : "fz-dim");
        });
      }
      const t = reduced() ? Math.floor(sec) : sec;
      const lk = RATE.map(([k, r]) => k + " " + ((t * r) / 86400).toFixed(3)).join("   ");
      if (lk !== inst.liveKey) {
        inst.liveKey = lk;
        inst.live.textContent = lk;
      }
    },
  });
})();
