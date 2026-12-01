/* Webcam → ASCII self-portrait.
   The camera starts from the entry gate (a user gesture) and the browser's own permission prompt.
   Frames are drawn into the cell buffer and analysed in memory; nothing is recorded or sent.
   Inferences are deliberately mundane (light, motion, colour, face count when the browser can do it) — never identity,
   emotion, age, gender or ethnicity. */
(() => {
  const { Stage } = window.ASCII;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const ch = (s) => s.charCodeAt(0);

  const Cam = {
    state: "idle", // idle | asking | live | off | denied | unavailable
    video: null,
    stream: null,
    stats: { lum: 0, motion: 0, r: 0, g: 0, b: 0, box: null, faces: null, fps: 0 },
    strip: [], // filmstrip of tiny ASCII stills — memory only
    detector: null,
    prev: null,
    lastStill: 0,
    lastFace: 0,
    frames: 0,
    startedAt: 0,
  };

  Cam.supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  /* stream (optional): a MediaStream already granted at the gate, so the visitor sees one prompt, not two */
  Cam.start = async (shared) => {
    if (Cam.state === "live" || Cam.state === "asking") return Cam.state === "live";
    if (!Cam.supported()) {
      Cam.state = "unavailable";
      return false;
    }
    Cam.state = "asking";
    try {
      const vt = shared && shared.getVideoTracks()[0];
      const stream = vt ? new MediaStream([vt]) : await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.srcObject = stream;
      await v.play();
      Cam.video = v;
      Cam.stream = stream;
      Cam.state = "live";
      Cam.startedAt = performance.now();
      if (window.FaceDetector) {
        try {
          Cam.detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 4 });
        } catch (e) {
          Cam.detector = null;
        }
      }
      return true;
    } catch (e) {
      Cam.state = e && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "denied" : "unavailable";
      return false;
    }
  };

  /* turn the camera off (the light goes out) — the stills already in memory stay until the visitor erases them */
  Cam.release = () => {
    if (Cam.stream) Cam.stream.getTracks().forEach((t) => t.stop());
    Cam.stream = null;
    Cam.video = null;
    Cam.prev = null;
    Cam.detector = null;
    if (Cam.state === "live" || Cam.state === "asking") Cam.state = "off";
  };

  /* stop the camera and destroy every frame held in memory */
  Cam.stop = () => {
    if (Cam.stream) Cam.stream.getTracks().forEach((t) => t.stop());
    Cam.stream = null;
    Cam.video = null;
    Cam.strip = [];
    Cam.prev = null;
    Cam.detector = null;
    Cam.stats = { lum: 0, motion: 0, r: 0, g: 0, b: 0, box: null, faces: null, fps: 0 };
    if (Cam.state === "live") Cam.state = "idle";
  };

  /* per-frame analysis on the pixels Video.draw already sampled (one cell = one pixel) */
  function analyse(px, w, h) {
    const n = w * h;
    let sl = 0;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let mot = 0;
    let mx0 = w;
    let my0 = h;
    let mx1 = -1;
    let my1 = -1;
    let cnt = 0;
    const lum = new Uint8Array(n);
    const prev = Cam.prev && Cam.prev.length === n ? Cam.prev : null;
    for (let i = 0; i < n; i += 1) {
      const r = px[i * 4];
      const g = px[i * 4 + 1];
      const b = px[i * 4 + 2];
      const l = (r * 299 + g * 587 + b * 114) / 1000;
      lum[i] = l;
      sl += l;
      sr += r;
      sg += g;
      sb += b;
      if (prev) {
        const d = Math.abs(l - prev[i]);
        if (d > 26) {
          mot += 1;
          const x = i % w;
          const y = (i / w) | 0;
          if (x < mx0) mx0 = x;
          if (x > mx1) mx1 = x;
          if (y < my0) my0 = y;
          if (y > my1) my1 = y;
          cnt += 1;
        }
      }
    }
    Cam.prev = lum;
    const s = Cam.stats;
    s.lum = sl / n / 255;
    s.r = sr / n;
    s.g = sg / n;
    s.b = sb / n;
    s.motion = mot / n;
    // motion box (only trusted when enough cells moved)
    s.box = cnt > n * 0.012 ? { x0: mx0, y0: my0, x1: mx1, y1: my1, kind: "motion" } : null;
    Cam.frames += 1;
  }

  /* browser face detector (Chrome flag / some Android) — optional, honest fallback is the motion box */
  async function detectFaces() {
    if (!Cam.detector || !Cam.video) return;
    const now = performance.now();
    if (now - Cam.lastFace < 400) return;
    Cam.lastFace = now;
    try {
      const faces = await Cam.detector.detect(Cam.video);
      Cam.stats.faces = faces.length;
      Cam.faceBoxes = faces.map((f) => f.boundingBox);
    } catch (e) {
      Cam.detector = null;
    }
  }

  /* tiny still (20x8 cells) stored in the memory strip */
  function snapStill(buf, rect) {
    const W = 20;
    const H = 8;
    const cells = [];
    for (let y = 0; y < H; y += 1) {
      let line = "";
      for (let x = 0; x < W; x += 1) {
        const sx = rect.x + Math.floor((x / W) * rect.w);
        const sy = rect.y + Math.floor((y / H) * rect.h);
        const i = sy * buf.c + sx;
        const c = sx >= 0 && sx < buf.c && sy >= 0 && sy < buf.r ? buf.ch[i] : 32;
        line += c > 32 && c < 127 ? String.fromCharCode(c) : " ";
      }
      cells.push(line);
    }
    Cam.strip.push({ t: performance.now(), cells });
    if (Cam.strip.length > 6) Cam.strip.shift();
  }

  /* label rows describing what a camera frame lets software guess */
  Cam.inferences = () => {
    const s = Cam.stats;
    const l = s.lum;
    const out = [];
    out.push(["LIGHT", l < 0.18 ? "very dark / night, screen-lit" : l < 0.4 ? "dim room" : l < 0.7 ? "indoor light" : "bright / daylight"]);
    out.push(["MOTION", s.motion < 0.01 ? "still" : s.motion < 0.05 ? "slight" : "active"]);
    const warm = s.r - s.b;
    out.push(["COLOR", "rgb(" + Math.round(s.r) + "," + Math.round(s.g) + "," + Math.round(s.b) + ") " + (warm > 14 ? "warm" : warm < -14 ? "cool" : "neutral")]);
    if (s.faces != null) out.push(["FACES", s.faces + " (browser detector)"]);
    else out.push(["FACES", "detector n/a - motion box only"]);
    if (Cam.video) out.push(["FEED", Cam.video.videoWidth + "x" + Cam.video.videoHeight]);
    return out;
  };

  /* draw the live portrait + HUD into buf. rect in cells. returns true when a live frame was drawn */
  Cam.draw = (buf, rect, opts) => {
    opts = opts || {};
    if (Cam.state !== "live" || !Cam.video) return false;
    const ok = window.ASCII.Video.draw(buf, rect, { source: Cam.video, mirror: true, gain: opts.gain === undefined ? 1 : opts.gain, stats: analyse });
    if (!ok) return false;
    detectFaces();
    const O = window.ASCII.Objects;
    const s = Cam.stats;
    // box: browser faces if present, otherwise the motion region
    let box = null;
    if (Cam.faceBoxes && Cam.faceBoxes.length && Cam.detector) {
      const f = Cam.faceBoxes[0];
      const vw = Cam.video.videoWidth;
      const vh = Cam.video.videoHeight;
      box = { x0: (1 - (f.x + f.width) / vw) * rect.w, x1: (1 - f.x / vw) * rect.w, y0: (f.y / vh) * rect.h, y1: ((f.y + f.height) / vh) * rect.h, kind: "face" };
    } else if (s.box) {
      box = { x0: s.box.x0, x1: s.box.x1, y0: s.box.y0, y1: s.box.y1, kind: "motion" };
    }
    if (box && O) {
      const pad = 1;
      O.bracket(buf, rect.x + box.x0 - pad, rect.y + box.y0 - pad, rect.x + box.x1 + pad, rect.y + box.y1 + pad, 4);
      buf.text(rect.x + box.x0 + 1, rect.y + box.y0 + 1, box.kind === "face" ? "FACE" : "MOTION", 0);
    }
    // outer frame + REC
    if (O) O.bracket(buf, rect.x - 1, rect.y - 1, rect.x + rect.w, rect.y + rect.h, 6);
    buf.text(rect.x, rect.y - 2, "CAM 02  LIVE  " + (opts.id ? "SUBJECT #" + opts.id : ""), 0);
    // keep a still every 4s (memory only)
    const now = performance.now();
    if (now - Cam.lastStill > 4000) {
      Cam.lastStill = now;
      snapStill(buf, rect);
    }
    return true;
  };

  /* filmstrip of stills below the portrait: the "memory" the system keeps */
  Cam.drawStrip = (buf, x, y, maxW) => {
    const n = Cam.strip.length;
    if (!n) return;
    const w = 20;
    const gap = 2;
    const per = Math.max(1, Math.floor((maxW + gap) / (w + gap)));
    const list = Cam.strip.slice(-per);
    list.forEach((st, k) => {
      const age = clamp((performance.now() - st.t) / 30000, 0, 1);
      const lvl = Math.round(255 - age * 150);
      const x0 = x + k * (w + gap);
      st.cells.forEach((line, row) => {
        for (let i = 0; i < w; i += 1) {
          const c = line.charCodeAt(i);
          if (c > 32) buf.set(x0 + i, y + row, c, 0, lvl);
        }
      });
      buf.text(x0, y + st.cells.length, "t-" + String(Math.round((performance.now() - st.t) / 1000)).padStart(2, "0") + "s", 0, lvl);
    });
  };

  window.ASCII.Cam = Cam;
})();
