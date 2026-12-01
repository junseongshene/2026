/* I.2 control room — a monitor wall that starts as one feed (you) and pulls back until you are one tile in 192.
   Every tile is a live feed: procedural CCTV scenes rendered as a luminance field and converted by the shared glyph
   matcher, plus three feeds made of the visitor's real signals (webcam, cursor trail, this page's scroll position).
   Late in the scroll the wall "finds" the visitor: tiles flip to the visitor's feed outward from their own tile.
   p (0..1):  0.04–0.56 pull back 1 → 16 tiles across · 0.56–0.68 hold · 0.68–0.88 every feed becomes you · hold */
(() => {
  "use strict";
  const { hash, Stage } = window.ASCII;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const sstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const fract = (x) => x - Math.floor(x);
  const lerp = (a, b, t) => a + (b - a) * t;

  const GC = 16; // wall: tiles across
  const GR = 12; // tiles down
  const YOU = { ix: 6, iy: 5 };

  /* ───────── scenes: prep(t, seed, A) → state; px(x, y, st) → luminance 0..1
     x ∈ [-A/2, A/2] (A = tile aspect), y ∈ [-0.5, 0.5], y down ───────── */
  function silhouette(wx, wy, ph) {
    // a walking person in local units: feet at wy = 0, height 1
    const hd = Math.hypot(wx, (wy + 0.9) * 0.95);
    if (hd < 0.085) return true;
    if (wy > -0.8 && wy < -0.38 && Math.abs(wx) < 0.12 + 0.02 * Math.sin(wy * 8)) return true;
    if (wy >= -0.42 && wy < 0) {
      const sw = Math.sin(ph) * 0.12 * ((wy + 0.42) / 0.42);
      if (Math.abs(wx - sw) < 0.045 || Math.abs(wx + sw) < 0.045) return true;
    }
    // arms
    if (wy > -0.76 && wy < -0.42) {
      const sa = Math.sin(ph + Math.PI) * 0.07 * ((wy + 0.76) / 0.34);
      if (Math.abs(Math.abs(wx) - 0.15 - sa * Math.sign(wx)) < 0.03) return true;
    }
    return false;
  }

  const SCENES = {
    corridor: {
      label: "복도 B",
      prep(t, s) {
        const zf = 1.6 + 9 * fract(t * 0.035 + s);
        return { t, s, zf, fx: 0.25 * Math.sin(s * 9), ph: t * 6 + s * 10, vx: 0.02 * Math.sin(s * 3) };
      },
      px(x, y, st) {
        const dx = x - st.vx;
        const dy = y + 0.04;
        const zs = 0.62 / Math.max(1e-4, Math.abs(dx));
        const zc = 0.42 / Math.max(1e-4, Math.abs(dy));
        let z = Math.min(zs, zc, 14);
        let L;
        if (z >= 14) {
          L = 0.08 + 0.5 * (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.03 ? 1 : 0); // far door, lit seam
        } else if (zs < zc) {
          const wz = z;
          const wy = dy * wz;
          const door = fract(wz / 3.1 + st.s) < 0.18 && wy > -0.3 && wy < 0.42;
          const frame = door && (fract(wz / 3.1 + st.s) < 0.02 || fract(wz / 3.1 + st.s) > 0.16 || wy < -0.27);
          L = (door ? (frame ? 0.15 : 0.32) : 0.48) * Math.exp(-wz * 0.09);
          if (Math.abs(wy - 0.3) < 0.015) L *= 0.4; // skirting
        } else if (dy < 0) {
          const wx = dx * z;
          const lamp = Math.abs(wx) < 0.16 && fract(z / 2.2) < 0.28;
          L = lamp ? 1 : 0.22 * Math.exp(-z * 0.07);
        } else {
          const wx = dx * z;
          const refl = Math.abs(wx) < 0.2 && fract(z / 2.2 + 0.07) < 0.2 ? 0.28 : 0;
          const grout = fract(z * 1.2) < 0.06 || fract(wx * 3) < 0.05 ? -0.12 : 0;
          L = (0.42 + refl + grout) * Math.exp(-z * 0.08);
        }
        // the walker: dark against the lit corridor
        const wx = (dx - st.fx / st.zf) * st.zf;
        const wy = (dy - 0.42 / st.zf) * st.zf / 0.84;
        if (z > st.zf - 0.2 && silhouette(wx, wy, st.ph)) L = 0.03;
        return L;
      },
    },
    crosswalk: {
      label: "횡단보도 04",
      prep(t, s, A) {
        const cyc = fract(t / 14 + s);
        const walk = cyc > 0.5;
        const peds = [];
        for (let i = 0; i < 9; i += 1) {
          const sp = 0.05 + 0.05 * hash(i, 1, s * 99);
          const dir = hash(i, 2, s * 99) < 0.5 ? 1 : -1;
          if (i < 5) {
            // crossing: only during the walk phase
            const q = walk ? (cyc - 0.5) * 2 : -1;
            const yy = dir * (-0.42 + 0.84 * fract(q * (0.8 + 0.4 * hash(i, 3, s)) + hash(i, 4, s) * 0.2));
            if (q >= 0) peds.push([(hash(i, 5, s) - 0.5) * 0.28, yy]);
          } else {
            peds.push([dir * (-A / 2 + A * fract(t * sp + hash(i, 6, s))), (hash(i, 7, s) < 0.5 ? -0.4 : 0.38) + 0.03 * hash(i, 8, s)]);
          }
        }
        const cars = [];
        if (!walk) for (let i = 0; i < 4; i += 1) cars.push([-A / 2 - 0.3 + (A + 0.6) * fract(t * 0.18 + i * 0.27 + s), i % 2 ? 0.13 : -0.13, i % 2 ? -1 : 1]);
        return { peds, cars, A };
      },
      px(x, y, st) {
        let L;
        if (Math.abs(y) < 0.28) {
          L = 0.2;
          if (Math.abs(x) < 0.17 && fract(y * 11 + 0.25) < 0.5) L = 0.82; // zebra
          if (Math.abs(y) < 0.008 && fract(x * 4) < 0.5 && Math.abs(x) > 0.2) L = 0.7; // centre line
          if (Math.abs(Math.abs(y) - 0.275) < 0.006) L = 0.65; // kerb
        } else {
          L = 0.55 - (fract(x * 6) < 0.04 || fract(y * 6) < 0.04 ? 0.12 : 0);
        }
        for (const c of st.cars) {
          const lx = (x - c[0]) * c[2];
          const ly = y - c[1];
          if (Math.abs(lx) < 0.12 && Math.abs(ly) < 0.055) {
            L = Math.abs(lx - 0.04) < 0.035 ? 0.12 : 0.9;
            if (lx > 0.1 && Math.abs(Math.abs(ly) - 0.035) < 0.012) L = 1;
          }
        }
        for (const p of st.peds) {
          const d = Math.hypot(x - p[0], y - p[1]);
          if (d < 0.024) L = 0.02;
          else if (Math.hypot(x - p[0] - 0.02, y - p[1] - 0.012) < 0.024) L *= 0.55; // shadow
        }
        return L;
      },
    },
    lobby: {
      label: "2호기 엘리베이터",
      prep(t, s) {
        const cyc = fract(t / 11 + s);
        const open = sstep(0.1, 0.22, cyc) * (1 - sstep(0.62, 0.74, cyc));
        const out = sstep(0.2, 0.6, cyc);
        return { open, out, ph: t * 5, floorN: 1 + Math.floor(fract(t / 30 + s) * 9) };
      },
      px(x, y, st) {
        let L = 0.42 + (fract(x * 2.2) < 0.02 ? -0.15 : 0);
        if (y > 0.36) {
          L = 0.3 + (fract(x * 3 + y * 0.5) < 0.04 ? -0.12 : 0);
          if (Math.abs(x) < 0.2 && y < 0.48) L += 0.18 * st.open; // light spilling from the cabin
        }
        const inDoor = Math.abs(x) < 0.2 && y > -0.36 && y < 0.36;
        if (inDoor) {
          const gap = 0.2 * st.open;
          if (Math.abs(x) < gap) L = 0.92 - (y > 0.25 ? 0.25 : 0);
          else {
            L = 0.62 + 0.08 * Math.sin(x * 30);
            if (Math.abs(Math.abs(x) - gap) < 0.008) L = 0.15;
          }
        }
        if (Math.abs(Math.abs(x) - 0.205) < 0.01 && y > -0.38 && y < 0.36) L = 0.15;
        if (y > -0.47 && y < -0.41 && Math.abs(x) < 0.06) L = 0.08; // floor indicator
        if (y > -0.46 && y < -0.42 && Math.abs(x) < 0.02) L = 0.95;
        // someone steps out
        if (st.out > 0 && st.out < 1) {
          const sx = -0.05 + 0.35 * st.out;
          const sc = 0.5 + 0.35 * st.out;
          if (silhouette((x - sx) / sc, (y - (0.36 + 0.1 * st.out)) / sc, st.ph)) L = 0.04;
        }
        return L;
      },
    },
    parking: {
      label: "지하2층 주차장",
      prep(t, s, A) {
        const mv = -A / 2 - 0.3 + (A + 0.6) * fract(t * 0.07 + s);
        return { mv, s, A };
      },
      px(x, y, st) {
        let L = 0.24 + 0.05 * hash(Math.floor(x * 40), Math.floor(y * 40), 3);
        const row = y < -0.1 ? -0.28 : y > 0.1 ? 0.28 : 0;
        if (row) {
          const slot = Math.floor(x / 0.13 + 50);
          const lx = fract(x / 0.13) * 0.13;
          if (lx < 0.006) L = 0.78; // bay line
          const filled = hash(slot, row > 0 ? 1 : 2, st.s * 77) < 0.72;
          if (filled) {
            const cx = Math.abs(lx - 0.065);
            const cy = Math.abs(y - row);
            if (cx < 0.045 && cy < 0.14) {
              L = 0.68 + 0.2 * hash(slot, 9, st.s);
              if (cy < 0.06 && cy > 0.02) L = 0.14; // windscreen band
              if (cx > 0.04) L = 0.4;
            }
          }
        } else {
          if (Math.abs(y) < 0.004 && fract(x * 5) < 0.5) L = 0.7;
          const lx = x - st.mv;
          if (Math.abs(lx) < 0.13 && Math.abs(y) < 0.05) L = Math.abs(lx + 0.03) < 0.035 ? 0.1 : 0.85;
          if (lx > 0.13 && lx < 0.5 && Math.abs(y) < 0.03 + (lx - 0.13) * 0.25) L = Math.max(L, 0.75 - (lx - 0.13) * 1.4); // headlights
        }
        // pillars
        const pxp = fract(x / 0.52 + 0.25);
        if (pxp < 0.07 && Math.abs(Math.abs(y) - 0.08) < 0.035) L = 0.92;
        return L;
      },
    },
    platform: {
      label: "승강장 2-3",
      prep(t, s) {
        const cyc = fract(t / 9 + s);
        return { train: cyc < 0.45, off: t * 3.2, s, cyc };
      },
      px(x, y, st) {
        // floor in perspective: platform on the right, track on the left
        const hor = -0.08;
        if (y < hor) {
          let L = 0.12 + (fract(x * 3) < 0.03 ? 0.2 : 0);
          if (y < -0.38 && fract(x * 2.2) < 0.3) L = 0.9; // ceiling lights
          if (st.train && y > -0.34) {
            const u = x + st.off;
            L = 0.55;
            if (y > -0.28 && y < -0.14 && fract(u * 3.3) < 0.7) L = 0.95; // windows
            if (fract(u * 0.7) < 0.03) L = 0.1; // car gaps
          }
          return L;
        }
        const d = 0.18 / (y - hor + 1e-3);
        const wx = x * d;
        if (wx < -0.35) {
          if (st.train && y < hor + 0.12) return 0.5;
          return 0.06 + (Math.abs(fract(wx * 0.8) - 0.5) < 0.04 ? 0.4 : 0) + (fract(d * 2) < 0.08 ? 0.12 : 0);
        }
        let L = 0.5 * Math.min(1, 1.4 / d) + 0.1;
        if (wx > -0.35 && wx < -0.27) L = 0.95; // edge line
        if (fract(d * 1.5) < 0.04) L -= 0.1;
        return L;
      },
    },
    stairs: {
      label: "3번 출구 계단",
      prep(t, s) {
        const ppl = [];
        for (let i = 0; i < 3; i += 1) ppl.push(fract(t * (0.05 + 0.02 * i) + hash(i, 1, s)));
        return { t, ppl, ph: t * 5 };
      },
      px(x, y, st) {
        const d = y + x * 0.55;
        let L = fract((d + st.t * 0.03) * 16) < 0.16 ? 0.15 : 0.62 - 0.25 * (y + 0.5);
        if (Math.abs(x + 0.42 - y * 0.2) < 0.012 || Math.abs(x - 0.42 + y * 0.2) < 0.012) L = 0.9; // rails
        if (Math.abs(x) > 0.44 - y * 0.2) L = 0.18;
        for (let i = 0; i < st.ppl.length; i += 1) {
          const q = st.ppl[i];
          const px = -0.2 + 0.2 * i + (q - 0.5) * 0.2;
          const py = 0.55 - q * 1.1;
          const sc = 0.25 + 0.2 * (py + 0.5);
          if (silhouette((x - px) / sc, (y - py) / sc, st.ph + i)) L = 0.03;
        }
        return L;
      },
    },
    plaza: {
      label: "중앙 광장",
      prep(t, s, A) {
        const p = [];
        for (let i = 0; i < 34; i += 1) {
          const a = hash(i, 1, s) * 6.283;
          const sp = 0.02 + 0.03 * hash(i, 2, s);
          const x = fract(hash(i, 3, s) + Math.cos(a) * sp * t);
          const y = fract(hash(i, 4, s) + Math.sin(a) * sp * t);
          p.push([(x - 0.5) * A, y - 0.5]);
        }
        return { p, tr: Math.floor(hash(Math.floor(t / 6), 5, s) * 34) };
      },
      px(x, y, st) {
        let L = 0.66 - (fract(x * 2.5) < 0.012 || fract(y * 2.5) < 0.012 ? 0.2 : 0);
        const r = Math.hypot(x, y);
        if (Math.abs(r - 0.22) < 0.01) L = 0.35; // fountain ring
        if (r < 0.2) L = 0.3 + 0.1 * Math.sin(r * 90);
        for (let i = 0; i < st.p.length; i += 1) {
          const p = st.p[i];
          const d = Math.hypot(x - p[0], y - p[1]);
          if (d < 0.018) L = 0.03;
          if (i === st.tr) {
            const bx = Math.abs(x - p[0]);
            const by = Math.abs(y - p[1]);
            if (Math.max(bx, by) < 0.06 && Math.max(bx, by) > 0.05) L = 1; // tracking box
          }
        }
        return L;
      },
    },
    door: {
      label: "502호 현관",
      prep(t, s) {
        const cyc = fract(t / 16 + s);
        return { v: sstep(0.3, 0.45, cyc) * (1 - sstep(0.8, 0.95, cyc)), ph: t * 4 };
      },
      px(x, y, st) {
        // peephole: strong barrel distortion, black outside the lens
        const r = Math.hypot(x, y);
        if (r > 0.49) return 0;
        const k = 1 + 2.4 * r * r;
        const u = x * k;
        const v = y * k;
        let L = 0.4 + (fract(u * 3) < 0.03 ? -0.15 : 0);
        if (v > 0.32) L = 0.25 + (fract(u * 4 + v * 2) < 0.06 ? 0.15 : 0);
        if (Math.abs(u) < 0.22 && v > -0.5 && v < 0.32) {
          L = 0.62;
          if (Math.abs(u) > 0.2 || v < -0.48) L = 0.2;
          if (Math.abs(Math.abs(u) - 0.1) < 0.07 && (Math.abs(v + 0.22) < 0.17 || Math.abs(v - 0.12) < 0.13)) L = 0.5; // panels
        }
        if (st.v > 0) {
          const sc = 0.9;
          if (silhouette((u - 0.32 + 0.3 * st.v) / sc, (v - 0.55) / sc, st.ph)) L = 0.04;
        }
        return L * (1 - 0.6 * sstep(0.32, 0.49, r));
      },
    },
    road: {
      label: "북측 램프 (야간)",
      prep(t, s) {
        return { t, s };
      },
      px(x, y, st) {
        // night, from a pole: two carriageways converge to the horizon; head/tail lights stream
        const hor = -0.32;
        if (y < hor) return 0.02 + (hash(Math.floor(x * 60), Math.floor(y * 60), 7) < 0.012 ? 0.6 : 0);
        const d = 0.25 / (y - hor);
        const wx = x * d;
        let L = 0.04;
        if (Math.abs(wx) < 0.02) L = 0.2;
        if (Math.abs(Math.abs(wx) - 0.7) < 0.03) L = 0.16;
        for (let lane = 0; lane < 4; lane += 1) {
          const lx = (lane < 2 ? -0.5 : 0.18) + (lane % 2) * 0.3;
          if (Math.abs(wx - lx) < 0.08 || Math.abs(wx - lx - 0.12) < 0.035) {
            const dir = lane < 2 ? 1 : -1;
            const z = fract(d * 0.25 + dir * st.t * 0.6 + lane * 0.31 + st.s);
            if (z < 0.05 && Math.abs(wx - lx - 0.06) > 0.03) L = lane < 2 ? 1 : 0.6;
          }
        }
        return L;
      },
    },
    noise: {
      label: "신호 없음",
      prep(t, s) {
        return { f: Math.floor(t * 14), s, bars: fract(t / 20 + s) < 0.35 };
      },
      px(x, y, st) {
        if (st.bars) return Math.floor((x / 1.4 + 0.5) * 7) / 7 * 0.9 + 0.05;
        return hash(Math.floor((x + 1) * 220), Math.floor((y + 1) * 160), st.f) * 0.7;
      },
    },
  };
  const ORDER = ["corridor", "crosswalk", "lobby", "parking", "platform", "stairs", "plaza", "door", "road", "corridor", "parking", "crosswalk", "noise"];

  /* ───────── the visitor's feeds ───────── */
  const CF = { c: null, g: null, L: null, w: 96, h: 72, at: 0 };
  function camField() {
    const Cm = window.ASCII.Cam;
    const v = Cm && Cm.state === "live" ? Cm.video : null;
    if (!v || v.readyState < 2 || !v.videoWidth) return null;
    if (!CF.c) {
      CF.c = document.createElement("canvas");
      CF.c.width = CF.w;
      CF.c.height = CF.h;
      CF.g = CF.c.getContext("2d", { willReadFrequently: true });
      CF.L = new Float32Array(CF.w * CF.h);
    }
    const now = performance.now();
    if (now - CF.at > 50) {
      CF.at = now;
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      const sw = Math.min(vw, vh * (CF.w / CF.h));
      CF.g.save();
      CF.g.translate(CF.w, 0);
      CF.g.scale(-1, 1);
      CF.g.drawImage(v, (vw - sw) / 2, 0, sw, vh, 0, 0, CF.w, CF.h);
      CF.g.restore();
      const d = CF.g.getImageData(0, 0, CF.w, CF.h).data;
      let mn = 1;
      let mx = 0;
      for (let i = 0; i < CF.w * CF.h; i += 1) {
        const l = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
        CF.L[i] = l;
        mn = Math.min(mn, l);
        mx = Math.max(mx, l);
      }
      const rg = Math.max(0.1, mx - mn);
      for (let i = 0; i < CF.L.length; i += 1) CF.L[i] = clamp((CF.L[i] - mn) / rg, 0, 1);
    }
    return CF;
  }

  // the visitor without a camera: their own eye stands in (luminance field from the eye asset)
  const youScene = {
    prep(t, s, A, c, cw) {
      // small tiles crop in on the iris so the eye still reads as an eye at 8 cells wide
      return { cf: camField(), A, t, zs: cw && cw < 16 ? 1.15 : cw && cw < 28 ? 1.7 : 2.3 };
    },
    px(x, y, st) {
      const cf = st.cf;
      if (cf) {
        // cover-fit 4:3 into the tile
        const fa = cf.w / cf.h / 1.0;
        let u = x / st.A;
        let v = y;
        if (st.A > fa) v = (y * fa) / st.A;
        else u = x / fa;
        const ix = clamp(Math.floor((u + 0.5) * cf.w), 0, cf.w - 1);
        const iy = clamp(Math.floor((v + 0.5) * cf.h), 0, cf.h - 1);
        return cf.L[iy * cf.w + ix];
      }
      const E = window.ASCII.Eye;
      return E && E.sample ? E.sample(x * st.zs, y * st.zs - 0.05) : 0;
    },
  };

  const pointerScene = {
    prep(t, s, A, c) {
      return { trail: (c.trail || []).slice(-90), cols: c.cols, rows: c.rows, ptr: c.ptr, A };
    },
    px(x, y, st) {
      const u = (x / st.A + 0.5) * st.cols;
      const v = (y + 0.5) * st.rows;
      let L = (fract(u / 8) < 0.04 || fract(v / 4) < 0.08) ? 0.12 : 0.03;
      const tr = st.trail;
      for (let i = 0; i < tr.length; i += 1) {
        const d = Math.hypot(u - tr[i][0], (v - tr[i][1]) * 2);
        if (d < 6) L = Math.max(L, (1 - d / 6) * (0.2 + 0.8 * (i / tr.length)));
      }
      if (Math.abs(u - st.ptr.x) < 0.8 || Math.abs(v - st.ptr.y) < 0.4) L = Math.max(L, 0.5);
      return L;
    },
  };

  const pageScene = {
    prep(t, s, A) {
      const E = window.STORY;
      const H = document.documentElement.scrollHeight;
      const bands = E ? E.sections.map((x) => [x.sec.offsetTop / H, (x.sec.offsetTop + x.sec.offsetHeight) / H, x.c.kind === "stage"]) : [];
      return { bands, y0: window.scrollY / H, y1: (window.scrollY + window.innerHeight) / H, A, t };
    },
    px(x, y, st) {
      // the whole document, top to bottom, folded into four columns
      const col = Math.floor((x / st.A + 0.5) * 4);
      const lx = fract((x / st.A + 0.5) * 4);
      if (lx < 0.08 || lx > 0.92) return 0;
      const q = (col + (y + 0.5)) / 4;
      let L = 0.05;
      for (const b of st.bands) {
        if (q >= b[0] && q < b[1]) {
          L = b[2] ? 0.08 : (fract(q * 900) < 0.5 && lx > 0.2 && lx < 0.8 - 0.3 * hash(Math.floor(q * 900), 1, 1) ? 0.85 : 0.35);
          break;
        }
      }
      if (q >= st.y0 && q < st.y1) L = 1 - L * 0.6; // where you are reading now
      return L;
    },
  };

  /* a small tile with no camera: a set eye, every one of them turned toward the viewer */
  const MICRO = [
    { w: 15, rows: ["   _.-~~~-._   ", " .'  .---.  '. ", "(   ( (@) )   )", " '.  '---'  .' ", "   '-.___.-'   "] },
    { w: 13, rows: ["  .-~~~~~-.  ", "-'  ( @ )  '-", "  '-.___.-'  "] },
    { w: 9, rows: [" .-~~~-. ", "( (@) )", " '-._.-' "] },
    { w: 5, rows: ["(@)"] },
  ];
  function microEye(buf, x0, y0, w, h, t, seed, lvl) {
    const m = MICRO.find((q) => q.w <= w - 1 && q.rows.length <= h) || MICRO[MICRO.length - 1];
    const blink = Math.floor(t * 0.7 + seed * 11) % 9 === 0 && fract(t * 0.7 + seed * 11) < 0.18;
    const ry = y0 + Math.floor((h - m.rows.length + 1) / 2);
    m.rows.forEach((row, i) => {
      const line = blink ? (i === Math.floor(m.rows.length / 2) ? row.replace(/[^ ]/g, "-") : " ".repeat(row.length)) : row;
      const rx = x0 + Math.floor((w - line.length) / 2);
      for (let j = 0; j < line.length; j += 1) {
        const ch = line.charCodeAt(j);
        if (ch !== 32) buf.set(rx + j, ry + i, ch, 0, ch === 64 ? 255 : Math.round(205 * lvl));
      }
    });
  }

  /* ───────── tile table ───────── */
  const TILES = [];
  (function buildTiles() {
    let id = 1;
    for (let iy = 0; iy < GR; iy += 1) {
      for (let ix = 0; ix < GC; ix += 1) {
        const k = iy * GC + ix;
        const you = ix === YOU.ix && iy === YOU.iy;
        let kind;
        if (you) kind = "you";
        else if (ix === YOU.ix + 1 && iy === YOU.iy) kind = "pointer";
        else if (ix === YOU.ix && iy === YOU.iy + 1) kind = "page";
        else kind = ORDER[Math.floor(hash(ix, iy, 31) * ORDER.length)];
        if (id === 7) id += 1;
        const label = you ? "YOU" : kind === "pointer" ? "POINTER" : kind === "page" ? "THIS PAGE" : SCENES[kind].label;
        TILES.push({ ix, iy, k, kind, you, id: you ? 7 : id, seed: hash(ix, iy, 5), label, night: kind !== "road" && hash(ix, iy, 8) < 0.18 });
        if (!you) id += 1;
      }
    }
    const max = Math.hypot(GC, GR);
    TILES.forEach((t) => (t.dist = Math.hypot(t.ix - YOU.ix, (t.iy - YOU.iy) * 1.3) / max + hash(t.ix, t.iy, 61) * 0.08));
  })();

  /* ───────── render a tile's visible part ───────── */
  let F = new Float32Array(0);
  function renderTile(buf, tile, scene, st, sx0, sy0, sw, sh, cx0, cy0, cw, ch, o) {
    // (sx0,sy0,sw,sh): tile rect in fractional cells; (cx0..cx0+cw, cy0..cy0+ch): visible cells
    const LW = cw * 2;
    const LH = ch * 3;
    if (F.length < LW * LH) F = new Float32Array(LW * LH);
    const A = (sw * Stage.cellW) / (sh * Stage.cellH);
    const glitchRow = o.glitch ? Math.floor(hash(tile.k, Math.floor(o.t * 8), 4) * LH) : -99;
    const scan = fract(o.t * 0.25 + tile.seed); // a brighter scanline rolls down
    const night = tile.night && !tile.you;
    for (let py = 0; py < LH; py += 1) {
      const fy = (cy0 + (py + 0.5) / 3 - sy0) / sh; // 0..1 in the tile
      const y = fy - 0.5;
      const gdx = Math.abs(py - glitchRow) < 4 ? (hash(py, Math.floor(o.t * 20), tile.k) - 0.5) * 0.3 : 0;
      const sl = Math.abs(fy - scan) < 0.012 ? 0.18 : 0;
      for (let px = 0; px < LW; px += 1) {
        const fx = (cx0 + (px + 0.5) / 2 - sx0) / sw;
        const x = (fx - 0.5 + gdx) * A;
        let L = scene.px(x, y, st);
        if (night) L = L * L * 0.9; // IR night: crushed shadows
        F[py * LW + px] = clamp(L * o.gain * 0.82 + sl, 0, 1);
      }
    }
    window.ASCII.Glyph.blitField(buf, { x: cx0, y: cy0, w: cw, h: ch }, F, LW, LH, { flat: 0.035, push: 1.25, lvl: o.lvl, solid: true, tone: 0, gamma: 1.35 });
  }

  function stamp(d) {
    const p2 = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds());
  }

  function hud(buf, tile, x0, y0, x1, y1, o) {
    const w = x1 - x0;
    const h = y1 - y0;
    if (w < 22 || h < 6) return;
    const id = "CAM " + String(tile.id).padStart(3, "0");
    const top = w >= 34 ? id + "  " + tile.label : id;
    buf.blank(x0, y0, x0 + Math.min(w, window.ASCII.textWidth(top) + 2), y0 + 1);
    buf.text(x0 + 1, y0, top, 0, 255);
    if (w >= 24) {
      buf.blank(x1 - 6, y0, x1, y0 + 1);
      buf.text(x1 - 5, y0, "REC", 0, 255);
      if (Math.floor(o.t * 1.2 + tile.seed * 3) % 2 === 0) buf.set(x1 - 1, y0, 0x25cf, 1, 255);
    }
    if (h >= 7 && w >= 26) {
      const s = stamp(o.now);
      buf.blank(x0, y1 - 1, x0 + s.length + 2, y1);
      buf.text(x0 + 1, y1 - 1, s, 0, 200);
    }
    if (o.match && w >= 22 && h >= 8) {
      const m = "MATCH #" + o.subject;
      buf.blank(x1 - m.length - 2, y1 - 1, x1, y1);
      buf.text(x1 - m.length - 1, y1 - 1, m, 1, 255);
    }
  }

  const Wall = { focus: -1, hover: -1 };

  Wall.draw = (buf, c) => {
    const { cols, rows, p, t } = c;
    buf.clear(true);
    const now = new Date();
    // camera: how many tiles across are visible (log scale), and where it looks
    const f = clamp((p - 0.04) / 0.52, 0, 1);
    const z = Math.pow(GC, f);
    const tw = cols / GC; // tile size at full pull-back, in cells
    const th = rows / GR;
    const k = GC / z; // magnification
    const youCx = (YOU.ix + 0.5) * tw;
    const youCy = (YOU.iy + 0.5) * th;
    const m = Math.pow(f, 1.6);
    const camX = lerp(youCx, cols / 2, m);
    const camY = lerp(youCy, rows / 2, m);
    const toSx = (vx) => cols / 2 + (vx - camX) * k;
    const toSy = (vy) => rows / 2 + (vy - camY) * k;
    const gap = k > 6 ? 0 : 1;
    const flip = clamp((p - 0.68) / 0.2, 0, 1); // the wall finds you
    const subject = window.COLLECT && window.COLLECT.fingerprint ? window.COLLECT.fingerprint().slice(0, 8) : "--------";
    const tq = Math.floor(t * 12) / 12; // CCTV frame rate
    let hover = -1;
    const rects = [];
    for (const tile of TILES) {
      const sx0 = toSx(tile.ix * tw);
      const sy0 = toSy(tile.iy * th);
      const sw = tw * k;
      const sh = th * k;
      const x0 = Math.round(sx0);
      const y0 = Math.round(sy0);
      const x1 = Math.round(sx0 + sw) - gap;
      const y1 = Math.round(sy0 + sh) - gap;
      if (x1 <= 0 || y1 <= 0 || x0 >= cols || y0 >= rows || x1 - x0 < 2 || y1 - y0 < 1) continue;
      const cx0 = Math.max(0, x0);
      const cy0 = Math.max(0, y0);
      const cw = Math.min(cols, x1) - cx0;
      const ch = Math.min(rows, y1) - cy0;
      if (cw <= 0 || ch <= 0) continue;
      const matched = !tile.you && flip > 0 && tile.dist < flip * 1.08;
      const kind = matched ? "you" : tile.kind;
      const scene = kind === "you" ? youScene : kind === "pointer" ? pointerScene : kind === "page" ? pageScene : SCENES[kind];
      const lt = tq + tile.seed * 40;
      const A = (sw * Stage.cellW) / (sh * Stage.cellH);
      const st = scene.prep(lt, tile.seed, A, c, cw);
      const glitch = !c.reduced && hash(tile.k, Math.floor(t * 2), 9) < 0.03;
      if (kind === "you" && !st.cf && x1 - x0 < 30 && x0 >= 0 && y0 >= 0 && x1 <= cols && y1 <= rows) {
        buf.blank(x0, y0, x1, y1);
        microEye(buf, x0, y0, x1 - x0, y1 - y0, c.reduced ? 0.5 : t, tile.seed, tile.you ? 1 : 0.8);
      } else renderTile(buf, tile, scene, st, sx0, sy0, sw, sh, cx0, cy0, cw, ch, { t, glitch, gain: matched ? 1.1 : 0.92, lvl: matched || tile.you ? 1 : 0.86 });
      hud(buf, tile, x0, y0, x1, y1, { t, now, match: matched || (tile.you && flip > 0), subject });
      if (c.ptr && c.ptr.x >= x0 && c.ptr.x < x1 && c.ptr.y >= y0 && c.ptr.y < y1) hover = tile.k;
      rects.push([tile, x0, y0, x1, y1]);
    }
    Wall.hover = hover;
    // the hovered feed: bracketed, named in full even when the tile is too small for its HUD
    const O = window.ASCII.Objects;
    const hr = rects.find((r) => r[0].k === hover);
    if (hr && O && k < 6) {
      const [tile, x0, y0, x1, y1] = hr;
      O.bracket(buf, x0 - 1, y0 - 1, x1, y1, 2);
      const lab = "CAM " + String(tile.id).padStart(3, "0") + "  " + tile.label;
      const ly = y1 + 1 < rows ? y1 : y0 - 2;
      buf.blank(x0 - 1, ly, x0 + window.ASCII.textWidth(lab) + 1, ly + 1);
      buf.text(x0, ly, lab, 0, 255);
    }
    // focused feed (click): enlarged over the wall
    if (Wall.focus >= 0 && f > 0.35) {
      const tile = TILES[Wall.focus];
      const w = Math.round(cols * 0.46);
      const h = Math.round((w * Stage.cellW) / (Stage.cellH * 1.333));
      const x0 = Math.round((cols - w) / 2);
      const y0 = Math.round((rows - h) / 2) - 2;
      buf.blank(x0 - 2, y0 - 2, x0 + w + 2, y0 + h + 2);
      const matched = !tile.you && flip > 0 && tile.dist < flip * 1.08;
      const kind = matched ? "you" : tile.kind;
      const scene = kind === "you" ? youScene : kind === "pointer" ? pointerScene : kind === "page" ? pageScene : SCENES[kind];
      const st = scene.prep(tq + tile.seed * 40, tile.seed, (w * Stage.cellW) / (h * Stage.cellH), c);
      renderTile(buf, tile, scene, st, x0, y0, w, h, x0, y0, w, h, { t, glitch: false, gain: 1, lvl: 1 });
      hud(buf, tile, x0, y0, x0 + w, y0 + h, { t, now, match: matched, subject });
      if (O) O.bracket(buf, x0 - 1, y0 - 1, x0 + w, y0 + h, 4);
    }
    (c.holes || []).forEach((hh) => buf.blank(hh.x0, hh.y0, hh.x1, hh.y1));
    return { zoom: z, flip };
  };

  Wall.click = () => {
    if (Wall.hover < 0) {
      Wall.focus = -1;
      return;
    }
    Wall.focus = Wall.focus === Wall.hover ? -1 : Wall.hover;
  };

  Wall._tiles = TILES;
  Wall.camField = camField; // the visitor's mirrored luminance (96×72), shared with the file scenes
  window.ASCII.Wall = Wall;
})();
