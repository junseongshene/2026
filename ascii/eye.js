/* The eye — one asset, used everywhere a camera would look back (prologue, wall fallback, epilogue).
   Source plate: a photograph of a human eye (Wikimedia Commons, "A blue eye", 8thstar, CC BY-SA 3.0), reduced offline
   to three grey channels in assets/eye/: lum (the photo), globe (the eyeball with an enhanced iris, extended past the
   lids so it can turn), detail (lashes, crease and pores as positive ink). Nothing of the photo is shown as an image:
   every frame is sampled into cells and matched to IBM Plex Mono glyph shapes (ascii/glyph.js).
   Live parts: the globe turns with the gaze (the iris slides under fixed lids), the pupil dilates by a radial warp,
   the upper lid slides down to blink, and the cornea can reflect the webcam.
   Tone map (white ink on black): the iris is the brightest thing on screen, the sclera is held down, the skin is a
   negative so lashes and creases become bright strokes — the eye reads at thumbnail size.
   Regions (for the epilogue's material swap): 0 empty · 1 skin · 2 lash/lid · 3 sclera · 4 iris · 5 pupil · 6 highlight */
(() => {
  "use strict";
  const { Stage, hash } = window.ASCII;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const sstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* ───────── plate ───────── */
  const P = { ready: false, w: 0, h: 0, lum: null, globe: null, det: null, meta: null, top: null, bot: null };
  function loadGrey(url) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        const out = new Float32Array(c.width * c.height);
        for (let i = 0; i < out.length; i += 1) out[i] = d[i * 4] / 255;
        res({ w: c.width, h: c.height, a: out });
      };
      im.onerror = rej;
      im.src = url;
    });
  }
  const base = "assets/eye/";
  Promise.all([fetch(base + "eye.json").then((r) => r.json()), loadGrey(base + "eye-lum.jpg"), loadGrey(base + "eye-globe.jpg"), loadGrey(base + "eye-detail.jpg")])
    .then(([meta, lum, globe, det]) => {
      P.meta = meta;
      P.w = lum.w;
      P.h = lum.h;
      P.lum = lum.a;
      P.globe = globe.a;
      P.det = det.a;
      // per-column lid curves (photo px)
      P.top = new Float32Array(P.w).fill(-1);
      P.bot = new Float32Array(P.w).fill(-1);
      const cx = meta.curve.x;
      for (let x = meta.x0; x <= meta.x1; x += 1) {
        let k = 0;
        while (k < cx.length - 2 && cx[k + 1] < x) k += 1;
        const t = clamp((x - cx[k]) / (cx[k + 1] - cx[k]), 0, 1);
        P.top[x] = meta.curve.top[k] + (meta.curve.top[k + 1] - meta.curve.top[k]) * t;
        P.bot[x] = meta.curve.bot[k] + (meta.curve.bot[k + 1] - meta.curve.bot[k]) * t;
      }
      P.cx = (meta.x0 + meta.x1) / 2; // fissure centre
      P.cy = 438;
      P.hw = (meta.x1 - meta.x0) / 2; // fissure half-width
      [P.ix, P.iy, P.ir] = meta.iris;
      [P.px, P.py, P.pr] = meta.pupil;
      P.ready = true;
      EYE.cache = null;
    })
    .catch(() => {});

  const at = (A, x, y) => {
    const xi = x | 0;
    const yi = y | 0;
    if (xi < 0 || yi < 0 || xi >= P.w || yi >= P.h) return -1;
    return A[yi * P.w + xi];
  };

  /* ───────── per-frame state ───────── */
  const F = { open: 1, gx: 0, gy: 0, pupil: 0.3, light: false, refl: null, hx: 0, hy: 0, hw: 0, hh: 0 };
  const R = { r: 0 };

  /* the eye as a function of plate position (photo px) → ink 0..1 (white ink on black), region in R.r */
  function shade(X, Y) {
    const xi = X | 0;
    if (xi < 0 || xi >= P.w || Y < 0 || Y >= P.h) {
      R.r = 0;
      return 0;
    }
    // soft oval: the face falls away from the eye
    const fu = (X - P.cx) / P.hw;
    const fv = (Y - P.cy) / P.hw;
    const fade = 1 - sstep(0.78, 1.18, Math.hypot(fu / 1.22, fv / 1.04));
    if (fade <= 0) {
      R.r = 0;
      return 0;
    }
    const T = P.top[xi];
    const B = P.bot[xi];
    const inLids = T >= 0;
    // blink / opening: the upper lid slides down over the globe
    const Tc = inLids ? T + (B - T) * (1 - F.open) * 0.985 : -1;
    if (inLids && Y >= Tc && Y <= B) return globe(X, Y, Tc, B);
    let sy = Y;
    if (inLids && Y < Tc && F.open < 0.999) {
      // the lid region above the current margin is stretched down from 150 px above the crease
      const top0 = T - 150;
      if (Y > top0) sy = top0 + ((Y - top0) * (T - top0)) / (Tc - top0);
    }
    const d = at(P.det, X, sy);
    const l = at(P.lum, X, sy);
    if (d < 0) {
      R.r = 0;
      return 0;
    }
    R.r = d > 0.32 ? 2 : 1;
    if (F.light) return clamp((d * 0.95 + 0.14 * (1 - l)) * fade, 0, 1);
    return clamp((d * 1.05 + 0.04) * fade, 0, 1);
  }

  function globe(X, Y, Tc, B) {
    // lids cast a shadow on the top of the globe
    const sh = 0.45 + 0.55 * sstep(Tc, Tc + 48, Y);
    // corneal reflection: a window that follows the light, not the gaze (webcam if given, else a four-pane window)
    {
      const hx = (X - F.hx) / F.hw;
      const hy = (Y - F.hy) / F.hh;
      if (Math.abs(hx) < 1 && Math.abs(hy) < 1) {
        R.r = 6;
        if (Math.abs(hx) > 0.9 || Math.abs(hy) > 0.88) return F.light ? 0.9 : 1;
        const v = F.refl ? F.refl((hx + 1) / 2, (hy + 1) / 2) : Math.abs(hx) < 0.14 || Math.abs(hy) < 0.16 ? 0.12 : 0.96;
        return F.light ? 1 - v * 0.9 : 0.1 + 0.88 * v;
      }
    }
    // the globe turns: sample it shifted against the gaze, the iris narrowing as it rotates away
    const sx = F.gx * 150;
    const sy = F.gy * 70;
    const ix = P.ix + sx;
    const iy = P.iy + sy;
    let gx = P.ix + (X - ix) * (1 + 0.16 * Math.abs(F.gx));
    let gy = P.iy + (Y - iy) * (1 + 0.12 * Math.abs(F.gy));
    // pupil: radial warp around the pupil centre
    const dx = gx - P.px;
    const dy = gy - P.py;
    const r = Math.hypot(dx, dy);
    const rp = F.pupil * P.ir;
    const ri = P.ir * 0.98;
    let rs = r;
    if (r < rp) rs = (r * P.pr) / rp;
    else if (r < ri) rs = P.pr + ((r - rp) * (ri - P.pr)) / (ri - rp);
    if (r > 1e-3 && rs !== r) {
      gx = P.px + (dx * rs) / r;
      gy = P.py + (dy * rs) / r;
    }
    const g = at(P.globe, gx, gy);
    if (g < 0) {
      R.r = 3;
      return 0.05;
    }
    const di = Math.hypot(gx - P.ix, gy - P.iy);
    if (r < rp * 1.02) {
      R.r = 5;
      return F.light ? 1 : clamp((g - 0.5) * 1.6, 0, 1); // only the photo's own glints survive in the pupil
    }
    if (di < P.ir) {
      R.r = 4;
      // a steep curve keeps fibres and crypts apart instead of saturating the disc
      const v = sstep(0.16, 0.92, g);
      const limb = 1 - 0.6 * sstep(0.85, 1, di / P.ir); // the dark limbal ring
      if (F.light) return clamp(0.06 + 0.46 * Math.pow(1 - v, 1.4) + 0.3 * (1 - sh) + 0.5 * sstep(0.86, 1, di / P.ir), 0, 0.82);
      return clamp((0.04 + 0.9 * Math.pow(v, 1.35)) * limb * sh, 0, 1);
    }
    R.r = 3;
    const v = clamp((g - 0.3) / 0.65, 0, 1);
    if (F.light) return clamp(0.01 + 0.1 * (1 - v) + 0.32 * (1 - sh), 0, 1);
    return clamp((0.05 + 0.26 * v * v) * sh, 0, 1);
  }

  /* ───────── a live video reflected in the cornea (mirrored, luminance only) ───────── */
  const RV = { c: null, g: null, w: 64, h: 48, at: 0, L: null };
  function videoReflect(video) {
    if (!video || video.readyState < 2 || !video.videoWidth) return null;
    if (!RV.c) {
      RV.c = document.createElement("canvas");
      RV.c.width = RV.w;
      RV.c.height = RV.h;
      RV.g = RV.c.getContext("2d", { willReadFrequently: true });
      RV.L = new Float32Array(RV.w * RV.h);
    }
    const now = performance.now();
    if (now - RV.at > 60) {
      RV.at = now;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const sw = Math.min(vw, vh * (RV.w / RV.h));
      RV.g.save();
      RV.g.translate(RV.w, 0);
      RV.g.scale(-1, 1);
      RV.g.drawImage(video, (vw - sw) / 2, 0, sw, vh, 0, 0, RV.w, RV.h);
      RV.g.restore();
      const d0 = RV.g.getImageData(0, 0, RV.w, RV.h).data;
      let mn = 1;
      let mx = 0;
      for (let i = 0; i < RV.w * RV.h; i += 1) {
        const l = (d0[i * 4] * 0.3 + d0[i * 4 + 1] * 0.59 + d0[i * 4 + 2] * 0.11) / 255;
        RV.L[i] = l;
        if (l < mn) mn = l;
        if (l > mx) mx = l;
      }
      const rg = Math.max(0.08, mx - mn);
      for (let i = 0; i < RV.L.length; i += 1) RV.L[i] = (RV.L[i] - mn) / rg;
    }
    const L = RV.L;
    return (x, y) => {
      const cxn = x * 2 - 1;
      const cyn = y * 2 - 1;
      const k = 1 + 0.25 * (cxn * cxn + cyn * cyn); // the cornea is convex: edges compress
      const ix = clamp(Math.floor(((cxn / k) * 0.5 + 0.5) * RV.w), 0, RV.w - 1);
      const iy = clamp(Math.floor(((cyn / k) * 0.5 + 0.5) * RV.h), 0, RV.h - 1);
      return L[iy * RV.w + ix];
    };
  }

  /* ───────── motion: saccades (constant-speed jumps), tremor, blink, pupil ───────── */
  const M = { gx: 0, gy: 0, tx: 0, ty: 0, nextSac: 0, blinkAt: 2.5, blinkDur: 0.16, pupil: 0.3, lastT: 0 };
  function motion(o, t) {
    const dt = clamp(t - M.lastT, 0, 0.1);
    M.lastT = t;
    const want = { x: clamp(o.lookX, -1, 1), y: clamp(o.lookY, -1, 1) };
    if (t > M.nextSac || Math.hypot(want.x - M.tx, want.y - M.ty) > 0.25) {
      M.tx = want.x;
      M.ty = want.y;
      M.nextSac = t + 0.25 + hash(Math.floor(t * 10), 1, 4) * 0.9;
    }
    // a saccade covers the distance at a constant speed (about 4 widths a second), then holds
    const step = o.reduced ? 9 : 4 * dt;
    const ddx = M.tx - M.gx;
    const ddy = M.ty - M.gy;
    const dist = Math.hypot(ddx, ddy);
    if (dist <= step) {
      M.gx = M.tx;
      M.gy = M.ty;
    } else {
      M.gx += (ddx / dist) * step;
      M.gy += (ddy / dist) * step;
    }
    const tr = o.reduced ? 0 : 0.01;
    const jx = (hash(Math.floor(t * 24), 3, 1) - 0.5) * tr;
    const jy = (hash(Math.floor(t * 24), 4, 1) - 0.5) * tr;
    let lid = 1;
    if (!o.reduced) {
      if (t > M.blinkAt + M.blinkDur) {
        M.blinkAt = t + 2.4 + hash(Math.floor(t), 9, 9) * 4.5;
        M.blinkDur = 0.14 + hash(Math.floor(t), 8, 9) * 0.08;
      }
      if (t > M.blinkAt) {
        const q = (t - M.blinkAt) / M.blinkDur;
        lid = clamp(q < 0.4 ? 1 - q / 0.4 : (q - 0.4) / 0.6, 0, 1);
      }
    }
    // the pupil moves at a constant rate toward its target
    const target = clamp(o.pupil != null ? o.pupil : 0.3, 0.16, 0.6);
    const pr = (o.reduced ? 1 : 0.5) * Math.max(dt, 0.016);
    M.pupil += clamp(target - M.pupil, -pr, pr);
    return { gx: M.gx + jx, gy: M.gy + jy, lid };
  }

  /* ───────── draw ───────── */
  const EYE = { last: null, cache: null };
  const SX = 4;
  const SY = 6;
  const zone = new Float32Array(6);
  const regCount = new Uint16Array(7);

  /* rect: cells. opts: lookX, lookY (-1..1), open (0..1), pupil (0.16..0.6 of the iris), dark (white ink on black),
     t (s), reduced, video (webcam for the cornea), reflect fn(u,v), scale (fissure half-width as a fraction of rect.w/2),
     shiftY (in fissure half-widths), gain, gamma, material(cellIndex, region, code) → code */
  EYE.draw = (buf, rect, o) => {
    const wc = rect.w;
    const hc = rect.h;
    const asp = Stage.aspect;
    const W = (wc / 2) * (o.scale || 0.62);
    const ccx = wc / 2;
    const ccy = (hc / 2) * asp + (o.shiftY || 0) * W;
    const blank = { rect, wc, hc, reg: new Uint8Array(0), code: new Uint16Array(0), lvl: new Uint8Array(0), cx: rect.x + ccx, cy: rect.y + ccy / asp, irisX: rect.x + ccx, irisY: rect.y + ccy / asp, irisR: W * 0.45, W, open: 0 };
    if (!P.ready) return (EYE.last = blank);
    const t = o.t || 0;
    const mv = motion(o, t);
    F.open = clamp((o.open == null ? 1 : o.open) * mv.lid, 0, 1);
    F.pupil = M.pupil;
    F.gx = mv.gx;
    F.gy = mv.gy;
    F.light = o.dark === false;
    F.refl = o.video ? videoReflect(o.video) : o.reflect || null;
    // the reflection sits up and to the left of the iris; it drifts a little with the eye
    F.hx = P.ix - P.ir * 0.36 + F.gx * 60;
    F.hy = P.iy - P.ir * 0.3 + F.gy * 30;
    F.hw = P.ir * (F.refl ? 0.36 : 0.17);
    F.hh = P.ir * (F.refl ? 0.27 : 0.15);
    const k = P.hw / W; // photo px per cell width
    const ky = k * asp; // photo px per cell height
    const X0 = P.cx - ccx * k;
    const Y0 = P.cy - ccy * k;
    const dark = o.dark !== false;
    const gain = o.gain == null ? 1 : o.gain;
    const gamma = o.gamma || 0.82;
    const n = wc * hc;
    const key = [wc, hc, W.toFixed(2), ccy.toFixed(2), Math.round(F.open * 80), dark, gain.toFixed(2), gamma, Stage.cellW].join("|");
    let C = EYE.cache;
    const full = !C || C.key !== key;
    if (full) {
      let top = 1e9;
      let bot = -1e9;
      for (let x = P.meta.x0; x <= P.meta.x1; x += 1) {
        top = Math.min(top, P.top[x]);
        bot = Math.max(bot, P.bot[x]);
      }
      C = EYE.cache = {
        key,
        reg: new Uint8Array(n),
        code: new Uint16Array(n),
        lvl: new Uint8Array(n),
        bx0: Math.max(0, Math.floor((P.meta.x0 - X0) / k) - 1),
        bx1: Math.min(wc, Math.ceil((P.meta.x1 - X0) / k) + 1),
        by0: Math.max(0, Math.floor((top - Y0) / ky) - 1),
        by1: Math.min(hc, Math.ceil((bot - Y0) / ky) + 1),
      };
    }
    const { reg, code: codeOut, lvl: lvlOut } = C;
    const Gl = window.ASCII.Glyph;
    const x0 = full ? 0 : C.bx0;
    const x1 = full ? wc : C.bx1;
    const y0 = full ? 0 : C.by0;
    const y1 = full ? hc : C.by1;
    for (let cy = y0; cy < y1; cy += 1) {
      for (let cx = x0; cx < x1; cx += 1) {
        const c = cx + cy * wc;
        reg[c] = 0;
        codeOut[c] = 0;
        lvlOut[c] = 0;
        const Xc = X0 + (cx + 0.5) * k;
        const Yc = Y0 + (cy + 0.5) * ky;
        if (Xc < -k || Yc < -ky || Xc > P.w + k || Yc > P.h + ky) continue;
        zone.fill(0);
        regCount.fill(0);
        let any = 0;
        for (let sy = 0; sy < SY; sy += 1) {
          const Y = Y0 + (cy + (sy + 0.5) / SY) * ky;
          const zy = (sy / 2) | 0;
          for (let sx = 0; sx < SX; sx += 1) {
            const X = X0 + (cx + (sx + 0.5) / SX) * k;
            let ink = shade(X, Y);
            if (ink > 0) ink = Math.pow(ink, gamma);
            zone[zy * 2 + (sx >> 1)] += ink;
            regCount[R.r] += 1;
            if (R.r) any += 1;
          }
        }
        if (!any) continue;
        let rb = 0;
        for (let q = 1; q < 7; q += 1) if (regCount[q] > regCount[rb] || (rb === 0 && regCount[q])) rb = q;
        reg[c] = rb;
        for (let z = 0; z < 6; z += 1) zone[z] = (zone[z] / 4) * gain;
        const code = Gl.cell(zone, cx, cy, 0.0045, 1.4);
        if (!code) continue;
        codeOut[c] = code;
        lvlOut[c] = Gl.lvl;
      }
    }
    const sub = o.material || null;
    for (let c = 0; c < n; c += 1) {
      const rg = reg[c];
      if (!rg) continue;
      const x = rect.x + (c % wc);
      const y = rect.y + ((c / wc) | 0);
      if (codeOut[c]) buf.set(x, y, sub ? sub(c, rg, codeOut[c]) : codeOut[c], 0, lvlOut[c]);
      else if (rg >= 3) buf.set(x, y, 32, 0);
    }
    const irisPx = P.ix + F.gx * 150;
    const irisPy = P.iy + F.gy * 70;
    const info = {
      rect,
      wc,
      hc,
      reg,
      code: codeOut,
      lvl: lvlOut,
      cx: rect.x + ccx,
      cy: rect.y + ccy / asp,
      irisX: rect.x + (irisPx - X0) / k,
      irisY: rect.y + (irisPy - Y0) / ky,
      irisR: P.ir / k,
      W,
      open: F.open,
    };
    EYE.last = info;
    return info;
  };

  /* point sample for small feeds (the wall): u,v in fissure half-widths around the eye's centre; white ink */
  EYE.sample = (u, v) => {
    if (!P.ready) return 0;
    F.light = false;
    F.refl = null;
    return shade(P.cx + u * P.hw, P.cy + v * P.hw);
  };
  EYE.ready = () => P.ready;
  EYE.pupil = () => M.pupil;
  EYE.reset = () => {
    EYE.cache = null;
  };

  window.ASCII.Eye = EYE;
})();
