/* Inline visualisations that are plain text grids (no canvas): one character = one unit of the source's figure.
   Each module: mount(el, ctx) -> inst, update(inst, p, ctx), destroy(inst). p = how far the figure has entered the view. */
(() => {
  "use strict";
  const V = (window.STORY_VIZ = window.STORY_VIZ || {});
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  /* a grid of N cells, the first `share` of them inked; fills as it scrolls in */
  function unitGrid(opts) {
    return {
      mount(box) {
        box.classList.add("ugrid");
        const head = el("div", "ugrid__key mono");
        opts.key.forEach(([g, t]) => {
          const k = el("span", "ugrid__k");
          k.append(el("b", g === "#" ? "on" : "off", g), document.createTextNode(" " + t));
          head.append(k);
        });
        const pre = el("pre", "ugrid__cells mono");
        if (opts.cols) pre.style.setProperty("--cols", opts.cols);
        const a = el("span", "on");
        const b = el("span", "off");
        pre.append(a, b);
        const foot = el("div", "ugrid__foot mono", opts.foot);
        box.append(head, pre, foot);
        return { a, b, shown: -1 };
      },
      update(inst, p) {
        const n = Math.round(clamp((p - 0.05) / 0.6, 0, 1) * opts.n);
        if (n === inst.shown) return;
        inst.shown = n;
        const on = Math.round(opts.n * opts.share);
        inst.a.textContent = "#".repeat(Math.min(n, on));
        inst.b.textContent = ".".repeat(Math.max(0, n - on));
      },
    };
  }

  // Pew 2019: 4,272 respondents, 81% say risks of company data collection outweigh benefits
  V.pew = unitGrid({
    n: 4272,
    cols: 89, // 89 × 48 = 4,272: one block, filled column by column
    share: 0.81,
    key: [["#", "위험이 이익보다 크다 81%"], [".", "나머지 응답"]],
    foot: "응답자 4,272명 · 한 칸이 한 명",
  });

  // The Markup / Blacklight: 80,000 popular sites, ~90% with third-party trackers. 800 cells, one cell = 100 sites
  V.blacklight = unitGrid({
    n: 800,
    cols: 40, // 40 × 20
    share: 0.9,
    key: [["#", "서드파티 추적기 발견 약 90%"], [".", "발견되지 않음"]],
    foot: "웹사이트 80,000곳 · 한 칸이 100곳",
  });

  /* placeholder frame for figures that arrive in later milestones (kept visually quiet) */
  ["ijop", "fingerprint", "fourpoints", "inference", "auction", "consent", "checklist", "timeline"].forEach((id) => {
    if (V[id]) return;
    V[id] = {
      mount(box) {
        box.classList.add("vstub");
        box.append(el("span", "mono", "FIG. " + id.toUpperCase()));
        return {};
      },
    };
  });
})();
