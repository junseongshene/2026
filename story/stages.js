/* Stage renderers — one function per scene id. Each draws a full frame into buf.
   ctx: { cols, rows, aspect, ptr, t, p, holes: [{x0,y0,x1,y1}] in cells, gate, now }
   Scenes marked TEMP reuse the previous objects until their milestone replaces them. */
(() => {
  "use strict";
  const OB = window.ASCII.Objects;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const ascii = (s) => String(s == null ? "" : s).replace(/[^\x20-\x7e]/g, "?");

  function cut(buf, holes) {
    (holes || []).forEach((h) => buf.blank(h.x0, h.y0, h.x1, h.y1));
  }

  const S = {};

  /* ── P0 prologue: up the panopticon shaft to the eye ── */
  S.prologue = (buf, c) => {
    const p = c.gate ? 0 : c.p;
    // the shaft is climbed in the first 60% of the scroll; the eye then holds for the title
    const q = clamp(p / 0.6, 0, 1);
    // when the title card arrives the eye rises so the headline sits beneath it
    const lift = 0.13 * clamp((p - 0.56) / 0.08, 0, 1);
    OB.tower(buf, Object.assign({}, c, { p: q, lift: Math.round(lift * c.rows) / c.rows }));
    if (c.gate) for (let i = 0; i < buf.lvl.length; i += 1) buf.lvl[i] = buf.lvl[i] >> 1;
    cut(buf, c.holes);
  };

  /* ── I.2 control room: the wall pulls back from your own feed ── */
  S.wall = (buf, c) => {
    window.ASCII.Wall.draw(buf, c);
  };
  S.wall.click = () => window.ASCII.Wall.click();

  /* ── T1 face → file, II.1 the subject file + head scan (ascii/dossier.js) ── */
  S.t1 = (buf, c) => {
    window.ASCII.Dossier.t1(buf, c);
    cut(buf, c.holes);
  };
  S.dossier = (buf, c) => window.ASCII.Dossier.dossier(buf, c);

  /* ── II.5 the feed cylinder (ascii/feed.js) ── */
  S.cylinder = (buf, c) => window.ASCII.Feed.draw(buf, c);
  S.cylinder.click = () => window.ASCII.Feed.click();

  /* ── Epilogue: the telescreen's eye, the diary, the material swap (ascii/diary.js) ── */
  S.epilogue = (buf, c) => window.ASCII.Diary.draw(buf, c);

  window.STAGES = S;
})();
