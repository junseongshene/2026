/* II.1 — the file. Two scenes on paper (black ink on white):
   · t1      : the face becomes the file. The reader's webcam (or, without one, the scanned head) fills the screen;
               cell by cell its glyphs are replaced by the characters of the reader's own log, keeping their ink,
               until the picture has drained into a page of field=value text.
   · dossier : a data-broker style subject file built from COLLECT.profile() (every value is the reader's real one),
               beside a head scan (Lee Perry-Smith, CC BY 3.0) that turns from a shaded face into its point cloud as
               the scan line passes. Callouts tie live behaviour values to the head.
   The INFERRED SEGMENTS are computed from the reader's values by simple rules. Their names imitate the format of
   broker segments; they are examples of the format, not real broker categories. */
(() => {
  "use strict";
  const { Stage, hash } = window.ASCII;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const ascii = (s) => String(s == null ? "" : s).replace(/[^\x20-\x7e]/g, "?");
  const P2 = (n) => String(n).padStart(2, "0");
  const stamp = (d) => d.getFullYear() + "-" + P2(d.getMonth() + 1) + "-" + P2(d.getDate()) + " " + P2(d.getHours()) + ":" + P2(d.getMinutes()) + ":" + P2(d.getSeconds());

  /* ───────── the reader's rows ───────── */
  const DATA = { at: 0, rows: [], log: "", segs: [] };
  function cookie(name) {
    const m = new RegExp("(?:^|; )" + name + "=([^;]*)").exec(document.cookie);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function segments(P, D) {
    const v = (k) => (P.find((r) => r.k === k) || {}).v;
    const out = [];
    const h = new Date().getHours();
    out.push(h >= 23 || h < 5 ? "LATE-NIGHT READER" : h < 9 ? "EARLY COMMUTER" : h < 18 ? "DAYTIME BROWSER" : "EVENING READER");
    const tz = String(v("timezone") || "");
    if (tz) out.push((tz.split("/").pop() || tz).replace(/_/g, " ").toUpperCase() + " METRO");
    out.push(v("pointer") === "coarse" ? "MOBILE-FIRST" : screen.width >= 1440 ? "DESKTOP PROFESSIONAL" : "LAPTOP USER");
    if ((window.devicePixelRatio || 1) >= 2) out.push("PREMIUM DEVICE OWNER");
    if (String(v("languages") || "").split(",").length > 1) out.push("MULTILINGUAL");
    if (v("color_scheme") === "dark") out.push("DARK MODE");
    if (v("reduced_motion") === "reduce") out.push("ACCESSIBILITY NEEDS");
    if (v("do_not_track") === "unset" || v("do_not_track") == null) out.push("TRACKING PERMITTED");
    const bat = String(v("battery_level") || "");
    if (bat && parseInt(bat, 10) < 30 && String(v("battery_charging")) === "false") out.push("LOW BATTERY " + bat);
    const sp = D ? D.speed : 0;
    out.push(sp > 900 ? "SKIMMER" : "DEEP READER");
    return out;
  }
  function refresh(D) {
    const now = performance.now();
    if (now - DATA.at < 500 && DATA.rows.length) return DATA;
    DATA.at = now;
    const Co = window.COLLECT;
    const P = Co ? Co.profile() : [];
    const g = (name) => P.filter((r) => r.g === name);
    const fp = Co && Co.fingerprint ? Co.fingerprint() : "--------";
    const ident = [
      { k: "subject", v: "#" + fp },
      { k: "visitor_id", v: cookie("visitor_id") || "-" },
      { k: "visits", v: cookie("visits") || "1" },
      { k: "first_seen", v: (cookie("first_seen") || "").slice(0, 19) || "-" },
      ...g("fingerprint"),
    ];
    const Cm = window.ASCII.Cam;
    const cam = Cm && Cm.state === "live";
    const sensors = [
      ...(window.ASCII.Face && window.ASCII.Face.state === "face"
        ? [
            { k: "face_estimate", v: window.ASCII.Face.label() || "calculating" },
            { k: "head_pose", v: window.ASCII.Face.pose() },
            { k: "blink_rate", v: window.ASCII.Face.blinkRate + "/min" },
          ]
        : []),
      { k: "camera", v: cam ? "LIVE " + Math.round((Cm.stats.lum || 0) * 100) + "% light" : "NO SIGNAL" },
      ...g("optin"),
      ...g("perm"),
    ];
    const behavior = [
      { k: "scroll_speed", v: Math.round(D ? D.speed : 0) + " px/s" },
      { k: "cursor_points", v: D ? D.trail.length : 0 },
      { k: "clicks", v: D ? D.clicks : 0 },
      ...g("behavior"),
    ];
    DATA.rows = [
      ["IDENTIFIERS", ident],
      ["DEVICE", g("device")],
      ["LOCALE / NETWORK", [...g("locale"), ...g("net").filter((r) => r.k !== "url")]],
      ["SENSORS", sensors],
      ["BEHAVIOR", behavior],
      ["PREFERENCES", g("prefs")],
    ];
    DATA.segs = segments(P, D);
    DATA.count = P.length + 4;
    if (!DATA.log) DATA.log = ascii(P.map((r) => r.k + "=" + r.v).join("  ") + "  ") || "BIG BROTHER IS WATCHING YOU  ";
    return DATA;
  }

  /* ───────── source picture: webcam if live, else the head, else the eye ───────── */
  const tmp = { buf: null };
  function tmpBuf(cols, rows) {
    if (!tmp.buf || tmp.buf.c !== cols || tmp.buf.r !== rows) {
      tmp.buf = new window.ASCII.Buf();
      tmp.buf.resize(cols, rows);
    }
    tmp.buf.clear(false);
    return tmp.buf;
  }
  let F = new Float32Array(0);
  function portrait(buf, c) {
    const { cols, rows } = c;
    const Gl = window.ASCII.Glyph;
    const W = window.ASCII.Wall;
    const cf = W && W.camField ? W.camField() : null;
    const LW = cols * 2;
    const LH = rows * 3;
    if (F.length < LW * LH) F = new Float32Array(LW * LH);
    if (cf) {
      // cover-fit the 4:3 frame, ink = darkness
      const A = (cols * Stage.cellW) / (rows * Stage.cellH);
      const fa = cf.w / cf.h;
      for (let y = 0; y < LH; y += 1) {
        for (let x = 0; x < LW; x += 1) {
          let u = x / LW - 0.5;
          let v = y / LH - 0.5;
          if (A > fa) v = (v * fa) / A;
          else u = (u * A) / fa;
          const ix = clamp(Math.floor((u + 0.5) * cf.w), 0, cf.w - 1);
          const iy = clamp(Math.floor((v + 0.5) * cf.h), 0, cf.h - 1);
          F[y * LW + x] = 1 - cf.L[iy * cf.w + ix];
        }
      }
      Gl.blitField(buf, { x: 0, y: 0, w: cols, h: rows }, F, LW, LH, { flat: 0.02, push: 1.3, gamma: 1.1 });
      return "cam";
    }
    const H3 = window.ASCII3D;
    const hs = H3 && H3.headScan ? H3.headScan({ x: 0, y: 0, w: cols, h: rows }, { lookX: (c.ptr.x / cols - 0.5) * 0.6, lookY: 0, halfW: 1.25 * ((cols * Stage.cellW) / (rows * Stage.cellH)) * 0.62, camY: 0.12 }) : null;
    if (hs) {
      for (let i = 0; i < hs.LW * hs.LH; i += 1) F[i] = hs.A[i] * Math.pow(clamp(1 - hs.L[i], 0, 1), 1.6);
      Gl.blitField(buf, { x: 0, y: 0, w: cols, h: rows }, F, hs.LW, hs.LH, { flat: 0.012, push: 1.4, gamma: 0.9 });
      return "head";
    }
    const E = window.ASCII.Eye;
    if (E) E.draw(buf, { x: 0, y: 0, w: cols, h: rows }, { dark: false, t: c.t, lookX: 0, lookY: 0, scale: 0.8, reduced: c.reduced });
    return "eye";
  }

  /* ───────── T1: face → file ───────── */
  const D1 = {};
  D1.t1 = (buf, c) => {
    const { cols, rows, p } = c;
    const d = refresh(c.D);
    buf.clear(false);
    const src = tmpBuf(cols, rows);
    portrait(src, c);
    const log = d.log;
    const L = log.length;
    // q: how much of the picture has turned into text; drain: how much of its ink has evened out
    const q = clamp(p * 1.35, 0, 1);
    const drain = clamp((p - 0.72) / 0.26, 0, 1);
    const lines = clamp((p - 0.35) / 0.55, 0, 1);
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const i = y * cols + x;
        const code = src.ch[i];
        const inked = code !== 32;
        const ch = log.charCodeAt((y * cols + x + y * 7) % L);
        const r = hash(x, y, 17);
        if (inked) {
          const lv = src.lvl[i];
          if (r < q) buf.set(x, y, ch === 32 ? 46 : ch, 0, Math.round(lv + (170 - lv) * drain));
          else buf.set(x, y, code, 0, lv);
        } else if (r < lines * 0.92) {
          // the empty paper fills with the same log, faint at first
          buf.set(x, y, ch, 0, Math.round(46 + 124 * drain));
        }
      }
    }
    // the record counter, set in the margin
    const tag = "FILE #" + (window.COLLECT ? window.COLLECT.fingerprint() : "--------") + "  ·  " + d.count + " FIELDS";
    const x0 = cols - tag.length - Math.round(cols * 0.035);
    buf.blank(x0 - 1, rows - 4, x0 + tag.length + 1, rows - 3);
    buf.text(x0, rows - 4, tag, 0, 255);
  };

  /* ───────── the file ───────── */
  const HS = { idx: null, idleAt: performance.now(), lastTrail: 0, lastSpeed: 0 };
  function dots(n) {
    return n > 0 ? " " + ".".repeat(n) + " " : " ";
  }

  function writeFile(buf, x0, y0, w, hMax, d, reveal, c) {
    const fp = window.COLLECT ? window.COLLECT.fingerprint() : "--------";
    let y = y0;
    const line = (s, lvl) => {
      if (y >= y0 + hMax) return;
      buf.text(x0, y, s.slice(0, w), 0, lvl == null ? 255 : lvl);
      y += 1;
    };
    const rule = (chr) => line(chr.repeat(w));
    // header
    const right = "#" + fp;
    buf.text(x0, y, "SUBJECT FILE", 0, 255);
    buf.text(x0 + w - right.length, y, right, 0, 255);
    y += 1;
    rule("=");
    const meta = "OPENED " + stamp(new Date(window.LIVE_VALUES && window.LIVE_VALUES.enteredAt ? window.LIVE_VALUES.enteredAt : Date.now())) + "   SOURCE THIS PAGE   FIELDS " + d.count;
    line(meta, 150);
    y += 1;
    // sections
    let shown = 0;
    let total = 0;
    d.rows.forEach(([, rows]) => (total += rows.length + 2));
    const limit = Math.floor(reveal * total);
    const kw = Math.min(22, Math.floor(w * 0.36));
    for (const [title, rows] of d.rows) {
      if (shown >= limit || y >= y0 + hMax - 3) break;
      line(title, 255);
      shown += 1;
      for (const r of rows) {
        if (shown >= limit || y >= y0 + hMax - 3) break;
        const k = ascii(r.k).slice(0, kw);
        let v = ascii(r.v);
        const room = w - kw - 2;
        if (v.length > room) v = v.slice(0, room - 1) + "~";
        buf.text(x0, y, k, 0, 120);
        const vx = x0 + w - v.length;
        const dd = dots(vx - (x0 + k.length) - 2);
        buf.text(x0 + k.length, y, dd, 0, 70);
        buf.text(vx, y, v, 0, 255);
        y += 1;
        shown += 1;
      }
      y += 1;
      shown += 1;
    }
    // cursor of the clerk who is still typing
    if (reveal < 1 && Math.floor((c.t || 0) * 2) % 2 === 0) buf.set(x0, y, 0x2588, 0, 255);
    return y;
  }

  function stampSegs(buf, x0, y, w, segs, n, t) {
    buf.text(x0, y, "INFERRED SEGMENTS", 0, 255);
    buf.text(x0 + w - 13, y, "RULE-BASED  " + n, 0, 120);
    y += 2;
    let x = x0;
    for (let i = 0; i < n && i < segs.length; i += 1) {
      const s = "[" + segs[i] + "]";
      if (x + s.length > x0 + w) {
        x = x0;
        y += 2;
      }
      // a stamped label: ink inverted on the paper
      buf.text(x, y, s, 0, 255);
      x += s.length + 2;
    }
    return y + 2;
  }

  D1.dossier = (buf, c) => {
    const { cols, rows, p, t } = c;
    buf.clear(false);
    const d = refresh(c.D);
    const narrow = cols < 130; // phones: the head on top, the file beneath it
    const gx = narrow ? 3 : Math.round(Stage.cellW ? 48 / Stage.cellW : 9);
    const headH = narrow ? Math.round(rows * 0.4) : rows - 4;
    const top = narrow ? headH + 3 : 5;
    // the file: about 36% of the width on wide screens, the full width on phones
    const fw = narrow ? cols - gx * 2 : Math.max(40, Math.min(92, Math.round(cols * 0.36)));
    const reveal = clamp(p / 0.55, 0, 1);
    const yEnd = writeFile(buf, gx, top, fw, rows - top - (narrow ? 22 : 14), d, reveal, c);
    const nSeg = Math.floor(clamp((p - 0.5) / 0.3, 0, 1) * d.segs.length);
    if (nSeg > 0 && !narrow) stampSegs(buf, gx, Math.min(rows - 12, yEnd + 1), fw, d.segs, nSeg, t);

    // the head scan
    const hx0 = narrow ? gx : gx + fw + Math.round(cols * 0.04);
    const hx1 = cols - gx;
    const rect = { x: hx0, y: 2, w: hx1 - hx0, h: headH };
    const H3 = window.ASCII3D;
    const lookX = (c.ptr.x / cols - 0.5) * 2;
    const lookY = (c.ptr.y / rows - 0.5) * 2;
    const spin = c.reduced ? 0 : Math.sin(t * 0.25) * 0.12;
    const A = (rect.w * Stage.cellW) / (rect.h * Stage.cellH);
    const hs = H3 && H3.headScan ? H3.headScan(rect, { lookX: lookX * 0.8, lookY: lookY * 0.6, spin, halfW: Math.max(1.12, 1.18 * A), camY: 0.32 }) : null;
    const scan = clamp((p - 0.08) / 0.7, 0, 1); // 0 = untouched face, 1 = all points
    const scanRow = Math.round(rect.y + scan * rect.h);
    if (hs) {
      const Gl = window.ASCII.Glyph;
      const LW = hs.LW;
      const LH = hs.LH;
      if (F.length < LW * LH) F = new Float32Array(LW * LH);
      const cut = (scanRow - rect.y) * 3;
      for (let y = 0; y < LH; y += 1) {
        for (let x = 0; x < LW; x += 1) {
          const i = y * LW + x;
          F[i] = y < cut ? 0 : hs.A[i] * Math.pow(clamp(1 - hs.L[i], 0, 1), 1.6);
        }
      }
      Gl.blitField(buf, rect, F, LW, LH, { flat: 0.012, push: 1.4, gamma: 0.9 });
      // point cloud above the scan line (depth → ink), sorted implicitly: nearer points overwrite with darker ink
      const pts = hs.pts;
      if (pts) {
        const n = pts.length / 3;
        for (let i = 0; i < n; i += 1) {
          const px = pts[i * 3];
          const py = pts[i * 3 + 1];
          const cy = Math.floor(rect.y + py);
          if (cy >= scanRow || cy < rect.y) continue;
          const cx = Math.floor(rect.x + px);
          if (cx < rect.x || cx >= rect.x + rect.w) continue;
          // the point keeps the shading of the surface it was taken from, so the face survives as data
          const fx = Math.min(LW - 1, Math.max(0, Math.round(px * 2)));
          const fy = Math.min(LH - 1, Math.max(0, Math.round(py * 3)));
          const ink = hs.A[fy * LW + fx] > 0 ? 1 - hs.L[fy * LW + fx] : 0.3;
          const lv = Math.round(clamp(60 + ink * 195, 60, 255));
          const k = cy * buf.c + cx;
          if (buf.ch[k] !== 32 && buf.lvl[k] >= lv) continue;
          buf.set(cx, cy, ink > 0.62 ? 58 : 46, 0, lv);
        }
        // anchors on the head (found once, from the unrotated pose)
        if (!HS.idx && Math.abs(lookX) < 2) {
          let nose = 0;
          let crown = 0;
          let ear = 0;
          let chin = 0;
          for (let i = 0; i < n; i += 1) {
            if (pts[i * 3 + 2] > pts[nose * 3 + 2]) nose = i;
            if (pts[i * 3 + 1] < pts[crown * 3 + 1]) crown = i;
            if (pts[i * 3] > pts[ear * 3] && Math.abs(pts[i * 3 + 1] - rect.h * 0.48) < rect.h * 0.1) ear = i;
          }
          let best = -1e9;
          for (let i = 0; i < n; i += 1) {
            const s = pts[i * 3 + 1] + pts[i * 3 + 2] * 8 - Math.abs(pts[i * 3] - pts[nose * 3]) * 0.6;
            if (pts[i * 3 + 2] > 0 && s > best) {
              best = s;
              chin = i;
            }
          }
          HS.idx = { nose, crown, ear, chin };
        }
        if (HS.idx) callouts(buf, rect, pts, c, d);
      }
      // the scan line
      if (scan > 0 && scan < 1) {
        for (let x = rect.x; x < rect.x + rect.w; x += 1) buf.set(x, scanRow, 0x2500, 0, 255);
        const lab = " SCAN " + String(Math.round(scan * 100)).padStart(3, "0") + "% ";
        buf.text(rect.x + 1, scanRow, lab, 0, 255);
      }
    }
    if (!hs && window.ASCII.Eye) {
      // no WebGL: the eye stands in for the head, on paper
      window.ASCII.Eye.draw(buf, rect, { dark: false, t, lookX, lookY, scale: 0.86, reduced: c.reduced });
      if (scan > 0 && scan < 1) {
        for (let x = rect.x; x < rect.x + rect.w; x += 1) buf.set(x, scanRow, 0x2500, 0, 255);
        buf.text(rect.x + 1, scanRow, " SCAN " + String(Math.round(scan * 100)).padStart(3, "0") + "% ", 0, 255);
      }
    }
    // presence: the file notices when the reader stops moving
    const tr = c.D ? c.D.trail.length + (c.D.trail.length ? c.D.trail[c.D.trail.length - 1][0] * 7 + c.D.trail[c.D.trail.length - 1][1] : 0) : 0;
    const sp = c.D ? c.D.speed : 0;
    const nowMs = performance.now();
    if (tr !== HS.lastTrail || sp > 20) {
      HS.lastTrail = tr;
      HS.idleAt = nowMs;
    }
    const idle = (nowMs - HS.idleAt) / 1000;
    const st = idle > 4 ? "STATUS  IDLE " + P2(Math.floor(idle)) + "s  -  SUBJECT STILL AT SCREEN" : sp > 20 ? "STATUS  SCROLLING " + Math.round(sp) + " px/s" : "STATUS  READING";
    if (!narrow) {
      buf.blank(gx, rows - 5, gx + fw, rows - 4);
      buf.text(gx, rows - 5, st, 0, idle > 4 ? 255 : 150);
    }
    (c.holes || []).forEach((h) => buf.blank(h.x0, h.y0, h.x1, h.y1));
  };

  function callouts(buf, rect, pts, c, d) {
    const O = window.ASCII.Objects;
    const n = pts.length / 3;
    let minX = 1e9;
    let maxX = -1e9;
    for (let i = 0; i < n; i += 1) {
      const py = pts[i * 3 + 1];
      if (py < 0 || py > rect.h) continue;
      minX = Math.min(minX, pts[i * 3]);
      maxX = Math.max(maxX, pts[i * 3]);
    }
    const midX = rect.x + (minX + maxX) / 2;
    const at = (i) => [Math.round(rect.x + pts[i * 3]), Math.round(rect.y + pts[i * 3 + 1])];
    const v = (k) => {
      for (const [, rows] of d.rows) {
        const r = rows.find((x) => x.k === k);
        if (r) return ascii(r.v);
      }
      return "-";
    };
    const gpu = v("gpu").replace(/^ANGLE \(/, "").replace(/\)$/, "").split(",").slice(0, 2).join(",").slice(0, 28) || "-";
    const list = [
      [HS.idx.crown, "SCREEN " + screen.width + "x" + screen.height + " @" + (window.devicePixelRatio || 1) + "x", -1, -2],
      [HS.idx.nose, "CURSOR " + v("mouse_distance_px") + " px", 1, 0],
      [HS.idx.ear, "TZ " + v("timezone") + "  " + v("local_time"), 1, 4],
      [HS.idx.chin, "GPU " + gpu, -1, 3],
    ];
    // silhouette extent around a row (so a label sits just outside the head at that height)
    const extent = (row) => {
      let a = 1e9;
      let b = -1e9;
      for (let i = 0; i < n; i += 1) {
        if (Math.abs(pts[i * 3 + 1] - row) > 2.5) continue;
        a = Math.min(a, pts[i * 3]);
        b = Math.max(b, pts[i * 3]);
      }
      return a > b ? [minX, maxX] : [a, b];
    };
    list.forEach(([i, label, side, dy]) => {
      const [ax, ay] = at(i);
      if (ax < rect.x || ax >= rect.x + rect.w || ay < rect.y || ay >= rect.y + rect.h) return;
      const ly = clamp(ay + dy, rect.y + 1, rect.y + rect.h - 2);
      const [ea, eb] = extent(ly - rect.y);
      const edge = side > 0 ? Math.round(rect.x + eb + 4) : Math.round(rect.x + ea - 4);
      const lx = side > 0 ? Math.min(edge + 2, rect.x + rect.w - label.length) : Math.max(rect.x, edge - 2 - label.length);
      const ex = side > 0 ? lx - 1 : lx + label.length;
      if (O && O.leader) O.leader(buf, ax + side, ay, ex, ly);
      buf.set(ax, ay, 0x25cf, 0, 255);
      buf.blank(lx - 1, ly, lx + label.length + 1, ly + 1);
      buf.text(lx, ly, label, 0, 255);
    });
    return midX;
  }

  window.ASCII.Dossier = D1;
})();
