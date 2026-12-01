/* Glyph matcher — shared by the eye, the monitor wall, the webcam and the inline figures.
   A cell is described by six zone values (2 columns × 3 rows, 0..1 ink). Flat cells take a density ramp with ordered
   dither; structured cells take the printable character whose real IBM Plex Mono shape (measured once at runtime)
   best matches the six zones. The cell's ink level (lvl) carries the remaining tone. */
(() => {
  "use strict";
  const { Stage } = window.ASCII;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  const CHARS = " .'`,:;-_~\"^=+*<>|/\\()vxco0O%#&8@";
  const RAMP = " .:-=+*#%@";
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const Q = 7;
  const INKS = [1, 0.8, 0.62, 0.46, 0.33];
  const G = { codes: [], vec: [], lut: null, ready: false, cw: 0 };

  function build() {
    const S = 8;
    const w = Math.max(6, Math.round(Stage.cellW * S));
    const h = Math.max(12, Math.round(Stage.cellH * S));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    const fs = Stage.fs * S;
    const base = fs * 0.93 + (Stage.cellH * S - fs * 1.2) / 2;
    const raw = [];
    let maxZ = 0;
    for (const chr of CHARS) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = "#fff";
      g.font = fs + 'px "IBM Plex Mono", monospace';
      g.textBaseline = "alphabetic";
      g.fillText(chr, 0, base);
      const d = g.getImageData(0, 0, w, h).data;
      const z = new Float32Array(6);
      const n = new Float32Array(6);
      for (let y = 0; y < h; y += 1) {
        const zy = Math.min(2, Math.floor((y / h) * 3));
        for (let x = 0; x < w; x += 1) {
          const k = zy * 2 + Math.min(1, Math.floor((x / w) * 2));
          z[k] += d[(y * w + x) * 4 + 3] / 255;
          n[k] += 1;
        }
      }
      for (let k = 0; k < 6; k += 1) {
        z[k] /= n[k];
        maxZ = Math.max(maxZ, z[k]);
      }
      raw.push({ code: chr.charCodeAt(0), z });
    }
    G.codes = raw.map((r) => r.code);
    G.vec = raw.map((r) => r.z.map((v) => v / maxZ));
    G.lut = new Int32Array(Math.pow(Q, 6)).fill(-1);
    G.cw = Stage.cellW;
    G.ready = true;
  }

  function lookup(qv, key) {
    let r = G.lut[key];
    if (r >= 0) return r;
    let best = 1e9;
    let bi = 0;
    let bk = 0;
    for (let i = 0; i < G.vec.length; i += 1) {
      const gv = G.vec[i];
      for (let j = 0; j < INKS.length; j += 1) {
        const k = INKS[j];
        let e = 0;
        for (let z = 0; z < 6; z += 1) {
          const d = qv[z] - gv[z] * k;
          e += d * d;
        }
        e += 0.012 * j; // density should come from the glyph, not from grey
        if (e < best) {
          best = e;
          bi = i;
          bk = j;
        }
      }
    }
    r = bi * 8 + bk;
    G.lut[key] = r;
    return r;
  }

  const qv = new Float32Array(6);
  const Glyph = {
    RAMP,
    /* zone: 6 ink values (row-major 2×3). Returns a char code (0 = empty) and leaves the ink level in Glyph.lvl.
       opts: flat (variance threshold), push (edge contrast), lo/hi (lvl range) */
    cell(zone, x, y, flatT, push) {
      if (!G.ready || G.cw !== Stage.cellW) build();
      let mean = 0;
      for (let z = 0; z < 6; z += 1) mean += zone[z];
      mean /= 6;
      let varc = 0;
      for (let z = 0; z < 6; z += 1) varc += (zone[z] - mean) * (zone[z] - mean);
      if (varc < (flatT == null ? 0.006 : flatT)) {
        const tq = BAYER[(x & 3) + (y & 3) * 4] / 16 - 0.5;
        const idx = clamp(Math.round(mean * (RAMP.length - 1) + tq * 0.9), 0, RAMP.length - 1);
        if (idx === 0) return 0;
        Glyph.lvl = Math.round(255 * clamp(0.5 + mean * 0.8, 0, 1));
        return RAMP.charCodeAt(idx);
      }
      const k = push == null ? 1.45 : push;
      let key = 0;
      for (let z = 0; z < 6; z += 1) {
        const e = clamp(mean + (zone[z] - mean) * k, 0, 1);
        const q = Math.min(Q - 1, Math.round(e * (Q - 1)));
        qv[z] = q / (Q - 1);
        key = key * Q + q;
      }
      if (key === 0) return 0;
      const r = lookup(qv, key);
      const code = G.codes[r >> 3];
      if (code === 32) return 0;
      Glyph.lvl = Math.round(255 * INKS[r & 7] * clamp(0.55 + mean * 0.9, 0, 1));
      return code;
    },
    lvl: 255,
    reset() {
      G.ready = false;
    },
  };

  /* a luminance field (Float32Array, LW×LH, 0..1) → cells of rect. Each cell reads a 2×3 block of the field. */
  const zone = new Float32Array(6);
  Glyph.blitField = (buf, rect, L, LW, LH, o) => {
    o = o || {};
    const gain = o.gain == null ? 1 : o.gain;
    const gamma = o.gamma || 1;
    const lvlMul = o.lvl == null ? 1 : o.lvl;
    const ox = o.cx0 || 0; // cell offset of the field inside rect (for clipped tiles)
    const oy = o.cy0 || 0;
    for (let cy = 0; cy < rect.h; cy += 1) {
      const by = rect.y + cy;
      if (by < 0 || by >= buf.r) continue;
      for (let cx = 0; cx < rect.w; cx += 1) {
        const bx = rect.x + cx;
        if (bx < 0 || bx >= buf.c) continue;
        const fx = (cx + ox) * 2;
        const fy = (cy + oy) * 3;
        for (let zy = 0; zy < 3; zy += 1) {
          const row = Math.min(LH - 1, fy + zy) * LW;
          for (let zx = 0; zx < 2; zx += 1) {
            let v = L[row + Math.min(LW - 1, fx + zx)] * gain;
            if (gamma !== 1 && v > 0) v = Math.pow(v, gamma);
            zone[zy * 2 + zx] = v;
          }
        }
        const code = Glyph.cell(zone, bx, by, o.flat, o.push);
        if (code) buf.set(bx, by, code, o.tone || 0, Math.round(Glyph.lvl * lvlMul));
        else if (o.solid) buf.set(bx, by, 32, 0);
      }
    }
  };

  window.ASCII.Glyph = Glyph;
})();
