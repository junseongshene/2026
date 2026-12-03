/* Section engine — builds the one-column page from STORY_CHAPTERS and tells the renderer what is on screen.
   · stage sections are tall and transparent; their `.pin` is sticky (one viewport) and holds the canvas + captions.
     The single canvas is re-parented into whichever pin is visible, so it scrolls exactly like the page.
   · article sections are paper; while only paper is on screen the renderer sleeps.
   · captions, chapter rail, footnotes and inline visualisations live here. */
(() => {
  "use strict";
  const CH = window.STORY_CHAPTERS || [];
  const DEV = window.STORY_DEVICES || [];
  const REFS = window.STORY_REFS || {};
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const dev = (id) => DEV.find((d) => d.id === id);

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ───────── footnotes: numbered in order of first citation ───────── */
  const fnOrder = [];
  const fnNum = (id) => {
    let i = fnOrder.indexOf(id);
    if (i < 0) {
      fnOrder.push(id);
      i = fnOrder.length - 1;
    }
    return String(i + 1).padStart(2, "0");
  };
  // pre-pass so numbers follow reading order even for blocks rendered out of order
  CH.forEach((c) => (c.blocks || []).forEach((b) => {
    if (b.ref) fnNum(b.ref);
    const s = b.text || "";
    for (const m of s.matchAll(/\[\[(\w+)\]\]/g)) fnNum(m[1]);
  }));

  /* ───────── live values: {{key}} in any text → the reader's own value, kept current ───────── */
  const LV = (window.LIVE_VALUES = window.LIVE_VALUES || {});
  const P2 = (n) => String(n).padStart(2, "0");
  const hms = (d) => P2(d.getHours()) + ":" + P2(d.getMinutes()) + ":" + P2(d.getSeconds());
  const firstSeen = new Date();
  const LIVE = {
    screen: () => screen.width + "×" + screen.height,
    tz: () => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "—";
      } catch (e) {
        return "—";
      }
    },
    lang: () => navigator.language || "—",
    clock: () => hms(LV.enteredAt ? new Date(LV.enteredAt) : firstSeen),
    count: () => (window.COLLECT ? String(window.COLLECT.count()) : "—"),
    subject: () => (window.COLLECT && window.COLLECT.fingerprint ? window.COLLECT.fingerprint() : "--------"),
    chapsec: () => (LV.chapsec == null ? "0" : String(Math.round(LV.chapsec))),
    cats: () => String(LV.cats == null ? 12 : LV.cats),
    cardclicks: () => String(LV.cardclicks || 0),
    dwell: (sec) => String(Math.round((E.dwell[sec] || 0) / 1000)),
  };
  const liveEls = [];
  const fnCites = {};

  function rich(node, text, secId) {
    const parts = String(text).split(/(\[\[\w+\]\]|\{\{\w+\}\})/);
    parts.forEach((part) => {
      const lv = /^\{\{(\w+)\}\}$/.exec(part);
      if (lv && LIVE[lv[1]]) {
        const sp = el("span", "live mono");
        sp.dataset.k = lv[1];
        sp.textContent = LIVE[lv[1]](secId);
        liveEls.push({ el: sp, k: lv[1], sec: secId, v: sp.textContent });
        node.append(sp);
        return;
      }
      const m = /^\[\[(\w+)\]\]$/.exec(part);
      if (m) {
        const a = el("a", "fn mono", "[" + fnNum(m[1]) + "]");
        a.href = "#ref-" + m[1];
        const cl = (fnCites[m[1]] = fnCites[m[1]] || []);
        a.id = "fnref-" + m[1] + "-" + cl.length;
        cl.push(a.id);
        a.title = (REFS[m[1]] || {}).short || m[1];
        node.append(a);
      } else if (part) {
        node.append(document.createTextNode(part));
      }
    });
    return node;
  }

  function deviceLabel(d) {
    return "NINETEEN EIGHTY-FOUR  l." + d.line;
  }

  /* ───────── article blocks ───────── */
  const PARTS = { I: "어떻게 보이는가", II: "무엇이 모이는가", III: "무엇이 달라지는가", IV: "무엇을 할 수 있는가" };
  const B = {
    byline(b) {
      return el("p", "byline mono", b.text);
    },
    lede(b, c) {
      return rich(el("p", "lede"), b.text, c.id);
    },
    p(b, c) {
      return rich(el("p", "para"), b.text, c.id);
    },
    h(b) {
      const h = el("header", "chap");
      h.append(el("p", "chap__num mono", b.num + (b.sub ? "   " + b.sub : "")));
      h.append(el("h2", "chap__title", b.text));
      return h;
    },
    part(b) {
      const d = el("div", "part");
      d.append(el("p", "part__en mono", "PART " + b.num + " — " + b.en));
      d.append(el("p", "part__num", b.num));
      d.append(el("h2", "part__title", b.title));
      return d;
    },
    device(b) {
      const d = dev(b.id);
      if (!d) return el("div");
      const f = el("figure", "pair");
      const a = el("blockquote", "pair__novel");
      a.append(el("p", "pair__label mono", deviceLabel(d)));
      a.append(el("p", "pair__quote", d.quote));
      const r = el("div", "pair__real");
      r.append(el("p", "pair__label mono", "2026"));
      r.append(el("p", "pair__modern", d.modern));
      f.append(a, el("span", "pair__sep mono", "<->"), r);
      return f;
    },
    stat(b) {
      const f = el("figure", "stat" + (String(b.value).replace(/[^0-9]/g, "").length > 4 ? " stat--long" : ""));
      const n = el("p", "stat__n");
      if (b.pre) n.append(el("span", "stat__pre", b.pre));
      n.append(document.createTextNode(b.value), el("span", "stat__u", b.unit || ""));
      f.append(n);
      f.append(el("p", "stat__label", b.label));
      if (b.viz) f.append(vizSlot({ id: b.viz, h: 0 }));
      const src = el("p", "stat__src mono");
      const r = REFS[b.ref] || {};
      src.append(document.createTextNode("SOURCE  "), rich(el("span"), r.short + " [[" + b.ref + "]]"));
      f.append(src);
      return f;
    },
    viz(b) {
      return vizSlot(b);
    },
    toc() {
      const nav = el("nav", "toc");
      nav.append(el("p", "toc__head mono", "CONTENTS"));
      const ol = el("ol", "toc__list");
      let part = "";
      CH.forEach((c) => {
        if (!c.num || !c.title) return;
        if (c.part !== part) {
          part = c.part;
          const li = el("li", "toc__part");
          li.append(el("span", "mono", part), el("span", null, PARTS[part] || ""));
          ol.append(li);
        }
        const li = el("li", "toc__item");
        const a = el("a");
        a.href = "#" + c.id;
        a.append(el("span", "mono", c.num), el("span", null, c.title));
        li.append(a);
        ol.append(li);
      });
      nav.append(ol);
      return nav;
    },
    refs() {
      const s = el("section", "refs");
      s.append(el("p", "refs__head mono", "SOURCES"));
      const ol = el("ol", "refs__list");
      fnOrder.forEach((id) => {
        const r = REFS[id];
        if (!r) return;
        const li = el("li");
        li.id = "ref-" + id;
        li.append(el("span", "refs__n mono", fnNum(id)));
        const body = el("span", "refs__body");
        body.append(document.createTextNode(r.full));
        if (r.url) {
          const a = el("a", "refs__url mono", r.url.replace(/^https?:\/\//, ""));
          a.href = r.url;
          a.target = "_blank";
          a.rel = "noopener";
          body.append(document.createTextNode(" "), a);
        }
        if (r.verified === "headline") body.append(el("span", "refs__flag mono", " 보도 제목 확인"));
        li.append(body);
        const cites = fnCites[id] || [];
        if (cites.length) {
          const back = el("button", "refs__back mono", "↑ 본문 " + (cites.length > 1 ? "1/" + cites.length : "위치"));
          back.type = "button";
          back.setAttribute("aria-label", "본문의 인용 위치로 돌아가기");
          let k = 0;
          const go = () => {
            const t = document.getElementById(cites[k % cites.length]);
            if (!t) return;
            const y = t.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.4;
            window.scrollTo(0, Math.max(0, Math.round(y)));
            t.classList.add("is-back");
            setTimeout(() => t.classList.remove("is-back"), 1600);
            k += 1;
            if (cites.length > 1) back.textContent = "↑ 본문 " + ((k % cites.length) + 1) + "/" + cites.length;
          };
          back.addEventListener("click", (e) => { e.stopPropagation(); go(); });
          li.classList.add("is-linked");
          li.addEventListener("click", (e) => { if (!e.target.closest("a")) go(); });
          li.append(back);
        }
        ol.append(li);
      });
      s.append(ol);
      s.append(el("p", "refs__novel", "인용한 소설 원문: George Orwell, Nineteen Eighty-Four (1949), Project Gutenberg Australia. 장마다 원문의 줄 번호를 붙였다."));
      return s;
    },
    colophon() {
      const c = el("footer", "colophon mono");
      c.append(el("p", null, "Eye: \"A blue eye\", 8thstar, Wikimedia Commons (CC BY-SA 3.0) — reduced to grey channels and set in type · 3D head scan: Lee Perry-Smith (CC BY 3.0)"));
      c.append(el("p", null, "three.js · FIGlet \"Doom\" · IBM Plex Mono · Pretendard · YMG 문체고딕 · SM 세고딕 · Nineteen Eighty-Four, Project Gutenberg Australia"));
      c.append(el("p", null, "이 페이지가 읽은 값은 이 브라우저 탭 안에만 있고, 어떤 서버로도 보내지 않는다."));
      return c;
    },
  };

  function vizSlot(b) {
    const f = el("figure", "viz");
    f.dataset.viz = b.id;
    const box = el("div", "viz__box");
    if (b.h) box.style.setProperty("--rows", b.h);
    f.append(box);
    if (b.caption) f.append(el("figcaption", "viz__cap mono", b.caption));
    return f;
  }

  /* ───────── build ───────── */
  const E = {
    sections: [],
    stages: [],
    scenes: [], // flat: {id, stage, a, b}  (a,b = range in the stage's p)
    viz: [],
    active: null,
    paras: [],
    notes: [],
    dwell: {},
  };

  function buildStage(c) {
    const total = c.scenes.reduce((s, x) => s + x.vh, 0);
    const sec = el("section", "sec sec--stage sec--" + (c.bg || "dark"));
    sec.id = c.id;
    sec.dataset.kind = "stage";
    sec.style.height = "calc(" + total + " * var(--vh) + 100 * var(--vh))";
    const pin = el("div", "pin");
    const caps = el("div", "caps");
    const capEls = (c.caps || []).map((k) => {
      const d = el("div", "cap cap--" + k.kind);
      if (k.kind === "title") {
        if (k.kicker) d.append(el("p", "cap__kicker mono", k.kicker));
        const h = el("h1", "cap__title");
        String(k.ko).split("\n").forEach((line, i) => {
          if (i) h.append(el("br"));
          h.append(document.createTextNode(line));
        });
        d.append(h);
        if (k.dek) d.append(el("p", "cap__dek", k.dek));
      } else {
        const dv = k.device ? dev(k.device) : null;
        if (dv) {
          d.append(el("p", "cap__en mono", dv.quote));
          d.append(el("p", "cap__line mono", "l." + dv.line));
        }
        d.append(rich(el("p", "cap__ko"), k.ko, c.id));
      }
      caps.append(d);
      return { el: d, at: k.at };
    });
    pin.append(caps);
    sec.append(pin);
    let acc = 0;
    const st = { c, sec, pin, caps: capEls, total, scenes: [] };
    c.scenes.forEach((s) => {
      const sc = { id: s.id, stage: st, a: acc / total, b: (acc + s.vh) / total };
      acc += s.vh;
      st.scenes.push(sc);
      E.scenes.push(sc);
    });
    E.stages.push(st);
    return sec;
  }

  function buildArticle(c) {
    const sec = el("section", "sec sec--article");
    sec.id = c.id;
    sec.dataset.kind = "article";
    const grid = el("div", "art");
    const rail = el("aside", "rail mono");
    const railIn = el("div", "rail__in");
    const h = (c.blocks || []).find((b) => b.t === "h");
    railIn.append(el("p", "rail__id", c.num || c.part || ""));
    if (h && h.sub) railIn.append(el("p", "rail__t", h.sub));
    const d = c.device ? dev(c.device) : null;
    if (d) railIn.append(el("p", "rail__d", "1984  l." + d.line));
    rail.append(railIn);
    const body = el("div", "art__body");
    (c.blocks || []).forEach((b) => {
      const fn = B[b.t];
      if (!fn) return;
      const node = fn(b, c);
      body.append(node);
      if (b.t === "p" || b.t === "lede") {
        // the reader log: one reserved line under each paragraph (small screens), the margin note (wide screens)
        const line = el("p", "rlog-line mono");
        line.setAttribute("aria-hidden", "true");
        body.append(line);
        E.paras.push({ el: node, line, sec: c.id, n: E.paras.length + 1, dwell: 0, passes: 0, on: false, sel: "" });
      }
    });
    const note = el("div", "rlog mono");
    note.setAttribute("aria-hidden", "true");
    body.append(note);
    E.notes.push({ body, note });
    grid.append(rail, body);
    sec.append(grid);
    return sec;
  }

  E.build = (root) => {
    CH.forEach((c) => {
      const sec = c.kind === "stage" ? buildStage(c) : buildArticle(c);
      sec.dataset.part = c.part || "";
      root.append(sec);
      E.sections.push({ c, sec });
    });
    E.viz = [...root.querySelectorAll("[data-viz]")].map((f) => ({ f, id: f.dataset.viz, inst: null, near: false }));
    const io = new IntersectionObserver((ents) => {
      ents.forEach((en) => {
        const v = E.viz.find((x) => x.f === en.target);
        if (v) v.near = en.isIntersecting;
      });
    }, { rootMargin: "50% 0px" });
    E.viz.forEach((v) => io.observe(v.f));
  };

  /* ───────── per-frame state ───────── */
  E.measure = () => {
    const H = window.innerHeight;
    let best = null;
    let bestCover = 0;
    E.stages.forEach((st) => {
      const r = st.sec.getBoundingClientRect();
      const cover = Math.max(0, Math.min(H, r.bottom) - Math.max(0, r.top));
      st.cover = cover;
      st.p = clamp(-r.top / Math.max(1, r.height - H), 0, 1);
      if (cover > bestCover) {
        bestCover = cover;
        best = st;
      }
    });
    let scene = null;
    let sp = 0;
    if (best) {
      scene = best.scenes.find((s) => best.p < s.b) || best.scenes[best.scenes.length - 1];
      sp = clamp((best.p - scene.a) / Math.max(1e-6, scene.b - scene.a), 0, 1);
    }
    // chapter under the top third of the viewport (for the rail in the chrome)
    let chap = null;
    for (const s of E.sections) {
      const r = s.sec.getBoundingClientRect();
      if (r.top <= H * 0.34 && r.bottom > H * 0.34) {
        chap = s.c;
        break;
      }
    }
    E.active = best;
    return { stage: best, scene, p: sp, stageP: best ? best.p : 0, chap };
  };

  /* captions on/off for the active stage; returns their rects (viewport px) so the renderer can cut them out */
  E.captions = (st) => {
    const holes = [];
    E.stages.forEach((s) => {
      s.caps.forEach((k) => {
        const on = s === st && s.p >= k.at[0] && s.p < k.at[1];
        if (on !== k.on) {
          k.on = on;
          k.el.classList.toggle("is-on", on);
        }
        if (on) {
          [...k.el.children].forEach((child) => holes.push(child.getBoundingClientRect()));
        }
      });
    });
    return holes;
  };

  E.vizTick = (ctx) => {
    const H = window.innerHeight;
    E.viz.forEach((v) => {
      const mod = (window.STORY_VIZ || {})[v.id];
      if (!mod) return;
      if (v.near && !v.inst) {
        v.inst = mod.mount(v.f.querySelector(".viz__box"), ctx) || {};
      } else if (!v.near && v.inst) {
        if (mod.destroy) mod.destroy(v.inst);
        v.inst = null;
      }
      if (v.inst && mod.update) {
        const r = v.f.getBoundingClientRect();
        const p = clamp((H - r.top) / (H * 0.75 + r.height * 0.5), 0, 1);
        mod.update(v.inst, p, ctx);
      }
    });
  };

  /* live values: refreshed four times a second, DOM touched only on change */
  let liveAt = 0;
  E.liveTick = (now) => {
    if (now - liveAt < 250) return;
    liveAt = now;
    liveEls.forEach((x) => {
      const v = LIVE[x.k](x.sec);
      if (v !== x.v) {
        x.v = v;
        x.el.textContent = v;
      }
    });
  };

  /* reader log: which paragraph crosses the reading line, for how long, how many times, how fast, what was selected */
  const RL = { cur: null, shown: "", lastNow: 0, sel: "" };
  document.addEventListener("selectionchange", () => {
    const s = document.getSelection();
    const t = s ? String(s).replace(/\s+/g, " ").trim() : "";
    if (!t || !RL.cur) return;
    const node = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    if (node && RL.cur.el.contains(node)) RL.cur.sel = t.length > 22 ? t.slice(0, 21) + "…" : t;
  });
  const fmt = (ms) => {
    const s = ms / 1000;
    return P2(Math.floor(s / 60)) + ":" + P2(Math.floor(s % 60)) + "." + Math.floor((s * 10) % 10);
  };
  E.readerTick = (now, D, onPaper) => {
    const dt = Math.min(250, now - (RL.lastNow || now));
    RL.lastNow = now;
    const H = window.innerHeight;
    const y = H * 0.42;
    let cur = null;
    if (onPaper) {
      for (const q of E.paras) {
        const r = q.el.getBoundingClientRect();
        if (r.top <= y && r.bottom >= y - 24) {
          cur = q;
          break;
        }
      }
    }
    E.reading = cur;
    if (cur !== RL.cur) {
      if (RL.cur) {
        RL.cur.line.textContent = "";
        RL.cur.el.classList.remove("is-read");
      }
      if (cur) {
        cur.passes += 1;
        cur.el.classList.add("is-read");
      }
      RL.cur = cur;
      RL.shown = "";
    }
    // chapter dwell (for {{dwell}})
    if (onPaper) {
      for (const s of E.sections) {
        if (s.c.kind !== "article") continue;
        const r = s.sec.getBoundingClientRect();
        if (r.top < y && r.bottom > y) E.dwell[s.c.id] = (E.dwell[s.c.id] || 0) + dt;
      }
    }
    E.notes.forEach((n) => {
      if (!cur || !n.body.contains(cur.el)) {
        if (n.on) {
          n.on = false;
          n.note.classList.remove("is-on");
        }
      }
    });
    if (!cur) return;
    cur.dwell += dt;
    const speed = Math.round(D ? D.speed : 0);
    const no = "¶ " + P2(cur.n);
    const rows = [
      [no, "지금 이 문단을 읽는 당신"],
      ["머문 시간", fmt(cur.dwell)],
      ["읽은 횟수", cur.passes + "회"],
      ["스크롤", speed + " px/s"],
      ["선택", cur.sel ? "\u201C" + cur.sel + "\u201D" : "—"],
    ];
    const key = rows.map((r) => r[1]).join("|");
    if (key === RL.shown) return;
    RL.shown = key;
    cur.line.textContent = no + "  " + fmt(cur.dwell) + " · " + cur.passes + "회 · " + speed + "px/s" + (cur.sel ? " · \u201C" + cur.sel + "\u201D" : "");
    const n = E.notes.find((x) => x.body.contains(cur.el));
    if (!n) return;
    if (!n.on || n.at !== cur) {
      n.on = true;
      n.at = cur;
      n.note.classList.add("is-on");
      n.note.style.top = cur.el.offsetTop + "px";
    }
    n.note.textContent = "";
    rows.forEach((r, i) => {
      const row = el("p", i ? "rlog__row" : "rlog__head");
      row.append(el("span", "rlog__k", r[0]), el("span", "rlog__v", r[1]));
      n.note.append(row);
    });
  };

  /* scroll to (chapter id | scene id, p) */
  E.scrollTo = (id, p) => {
    const H = window.innerHeight;
    const docY = (node) => node.getBoundingClientRect().top + window.scrollY;
    const sc = E.scenes.find((s) => s.id === id);
    if (sc) {
      const st = sc.stage;
      const q = sc.a + (sc.b - sc.a) * clamp(p, 0, 1);
      const dist = st.sec.offsetHeight - H;
      window.scrollTo(0, Math.round(docY(st.sec) + q * dist - (p >= 1 ? 2 : 0)));
      return true;
    }
    const s = E.sections.find((x) => x.c.id === id);
    if (!s) return false;
    window.scrollTo(0, Math.round(docY(s.sec) + (s.sec.offsetHeight - H) * clamp(p, 0, 1)));
    return true;
  };

  window.STORY = E;
})();
