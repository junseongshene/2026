/* 2026 — orchestration: entry gate, the frame loop (engine → stage renderer → canvas), input, chrome.
   Collected values stay in this tab. */
(() => {
  "use strict";
  const { Stage } = window.ASCII;
  const E = window.STORY;
  const S = window.STAGES;
  /* visitor id (cookie, else per-tab) and session clock — formerly signals.js */
  const sessionStart = performance.now();
  const stateApi = {
    getVisitorId() {
      const m = document.cookie.match(/(?:^|;\s*)visitor_id=([^;]+)/);
      if (m) return m[1];
      const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join("");
      try {
        const k = "exhibition_visitor_id";
        const stored = sessionStorage.getItem(k);
        if (stored) return stored;
        const id = "a83f" + rnd();
        sessionStorage.setItem(k, id);
        return id;
      } catch (e) {
        return "a83f" + rnd();
      }
    },
    getSessionSeconds: () => Math.floor((performance.now() - sessionStart) / 1000),
  };
  const $ = (id) => document.getElementById(id);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;

  /* ═════════════ behaviour the stages read ═════════════ */
  const D = { trail: [], speeds: [], speed: 0, clicks: 0 };

  /* ═════════════ first-party cookies (planted at the gate, removable at the end) ═════════════ */
  function readCookies() {
    if (!document.cookie) return [];
    return document.cookie.split(/;\s*/).map((c) => {
      const i = c.indexOf("=");
      return [c.slice(0, i), c.slice(i + 1)];
    });
  }
  function setCookie(name, value) {
    document.cookie = name + "=" + encodeURIComponent(value) + "; Max-Age=" + 60 * 60 * 24 * 30 + "; Path=/; SameSite=Lax";
  }
  function cookieMap() {
    const m = {};
    readCookies().forEach(([n, v]) => (m[n] = decodeURIComponent(v)));
    return m;
  }
  function plantCookies() {
    const have = cookieMap();
    const visits = (parseInt(have.visits, 10) || 0) + 1;
    setCookie("visitor_id", have.visitor_id || (stateApi ? stateApi.getVisitorId() : ""));
    setCookie("first_seen", have.first_seen || new Date().toISOString());
    setCookie("visits", String(visits));
    return visits;
  }
  function clearCookies() {
    readCookies().forEach(([n]) => (document.cookie = n + "=; Max-Age=0; Path=/"));
  }
  window.__wipe = () => {
    D.trail.length = 0;
    D.speeds.length = 0;
    if (window.COLLECT) window.COLLECT.wipe();
    if (window.ASCII.Cam) window.ASCII.Cam.stop();
    if (window.COLLECT) window.COLLECT.stopMic();
    clearCookies();
    try {
      sessionStorage.removeItem("exhibition_visitor_id");
    } catch (e) {}
  };

  /* ═════════════ entry gate ═════════════ */
  const Gate = { open: true, entering: false, closedAt: 0 };

  function pad(n, k) {
    return String(n).padStart(k || 2, "0");
  }
  function stamp(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function setField(id, state, text) {
    const f = $(id);
    f.dataset.s = state;
    f.textContent = text;
  }

  function fillGate() {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    $("g-term").textContent = [navigator.platform, screen.width + "x" + screen.height + " @" + (window.devicePixelRatio || 1) + "x", tz, navigator.language].filter(Boolean).join("  ·  ");
    const c = cookieMap();
    const n = parseInt(c.visits, 10) || 0;
    $("g-visit").textContent = n ? pad(n + 1, 3) + "  ·  FIRST SEEN " + String(c.first_seen || "").slice(0, 10) : "001  ·  FIRST SEEN —";
    const tick = () => {
      $("gate-clock").textContent = stamp(new Date());
      if (Gate.open) setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
    if (window.COLLECT) window.COLLECT.collect().then(() => ($("g-subj").textContent = "#" + window.COLLECT.fingerprint()));
  }

  async function requestSensors() {
    const Cm = window.ASCII.Cam;
    const Co = window.COLLECT;
    setField("g-cam", "wait", "REQUESTED");
    setField("g-mic", "wait", "REQUESTED");
    setField("g-loc", "wait", "REQUESTED");
    const media = (async () => {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: true });
      } catch (e) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
        } catch (e2) {
          stream = null;
        }
      }
      const camOk = stream && Cm ? await Cm.start(stream) : false;
      setField("g-cam", camOk ? "on" : "off", camOk ? "LIVE" : "NO SIGNAL");
      const micOk = stream && stream.getAudioTracks().length && Co ? await Co.requestMic(stream) : false;
      setField("g-mic", micOk ? "on" : "off", micOk ? "LIVE" : "NO SIGNAL");
    })();
    const loc = (Co ? Co.requestLocation() : Promise.resolve(null)).then((l) => {
      setField("g-loc", l ? "on" : "off", l ? l.lat.toFixed(2) + ", " + l.lon.toFixed(2) : "NO SIGNAL");
    });
    return Promise.all([media, loc]);
  }

  function enter(quick) {
    if (Gate.entering) return;
    Gate.entering = true;
    plantCookies();
    $("gate-btn").disabled = true;
    const done = () => {
      if (!Gate.open) return;
      Gate.open = false;
      Gate.closedAt = performance.now();
      (window.LIVE_VALUES = window.LIVE_VALUES || {}).enteredAt = Date.now();
      $("gate").classList.add("is-gone");
      root.classList.remove("is-locked");
      window.scrollTo(0, 0);
      setTimeout(() => ($("gate").hidden = true), quick ? 0 : 700);
    };
    const settled = navigator.mediaDevices ? requestSensors() : Promise.resolve();
    if (quick) return done();
    // leave once the browser's prompts are answered (or after a few seconds, whichever comes first)
    Promise.race([settled, new Promise((r) => setTimeout(r, 6000))]).then(() => setTimeout(done, 650));
  }

  /* ═════════════ the frame loop ═════════════ */
  const Chrome = { cam: null, mic: null, placed: false };
  function placeDot() {
    // the red dot sits outside the difference-blended chrome so it stays red on paper and on black
    const rec = $("rec-time").parentElement;
    const kids = [...rec.childNodes];
    const txt = kids.find((n) => n.nodeType === 3 && /REC/.test(n.textContent));
    const range = document.createRange();
    if (txt) range.selectNodeContents(txt);
    const r = txt ? range.getBoundingClientRect() : rec.getBoundingClientRect();
    $("rec-dot").style.left = Math.round(r.left - 13) + "px";
  }
  const Mo = window.ASCII.Motion;
  const FX = { scene: "", sceneAt: 0, glitchUntil: 0, clickAt: -1e9, cx: 0, cy: 0 };
  let pinOf = null;
  let lastT = performance.now();
  let lastRail = "";

  function holesFor(rects) {
    const cr = Stage.canvas.getBoundingClientRect();
    return rects.filter((r) => r.width > 0 && r.height > 0).map((r) => ({
      x0: Math.floor((r.left - cr.left) / Stage.cellW) - 1,
      y0: Math.floor((r.top - cr.top) / Stage.cellH),
      x1: Math.ceil((r.right - cr.left) / Stage.cellW) + 1,
      y1: Math.ceil((r.bottom - cr.top) / Stage.cellH),
    }));
  }

  function railText(c) {
    if (!c) return "";
    const d = (window.STORY_DEVICES || []).find((x) => x.id === c.device);
    const part = /^(I|II|III|IV)$/.test(c.part) ? "PART " + c.part : c.part;
    const title = c.title || (d ? d.name : "");
    return [part, c.num, title].filter(Boolean).join("  ·  ");
  }

  function applyMotion(id, dark, now) {
    if (reduced || !Mo) return;
    const O = Stage.O;
    const t = now / 1000;
    if (id !== FX.scene) {
      if (FX.scene) FX.glitchUntil = now + 360;
      FX.scene = id;
      FX.sceneAt = now;
    }
    const intro = clamp((now - Gate.closedAt) / 1700, 0, 1);
    if (!Gate.open && id === "prologue" && intro < 1) Mo.decode(O, intro, t, 1);
    else {
      const enter = clamp((now - FX.sceneAt) / 800, 0, 1);
      if (enter < 1 && id !== "prologue") Mo.decode(O, enter, t, 3);
    }
    Mo.vignette(O, id === "prologue" ? 0.3 : dark ? 0.5 : 0.18);
    Mo.shimmer(O, t, dark ? 0.18 : 0.06);
    Mo.glitch(O, t, now < FX.glitchUntil ? (0.7 * (FX.glitchUntil - now)) / 360 : 0);
    Mo.ripple(O, FX.cx, FX.cy, (now - FX.clickAt) / 1000);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    const m = E.measure();
    const capRects = E.captions(m.stage);
    if (m.stage && !Gate.open) {
      const rr = $("rail").getBoundingClientRect();
      if (rr.width) capRects.push(rr);
      capRects.push($("rec-time").parentElement.getBoundingClientRect());
    }
    const holes = holesFor(capRects);

    // chrome
    const rt = Gate.open ? "" : railText(m.chap);
    if (rt !== lastRail) {
      lastRail = rt;
      $("rail").textContent = rt;
    }
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    $("bar").style.transform = "scaleX(" + clamp(window.scrollY / max, 0, 1) + ")";
    const sec = stateApi ? stateApi.getSessionSeconds() : 0;
    $("rec-time").textContent = pad(Math.floor(sec / 3600)) + ":" + pad(Math.floor(sec / 60) % 60) + ":" + pad(sec % 60);
    const Cm = window.ASCII.Cam;
    const camOn = !!(Cm && Cm.state === "live");
    const micOn = !!(window.COLLECT && window.COLLECT.mic.on);
    $("cam-ind").hidden = !camOn;
    $("mic-ind").hidden = !micOn;
    if (camOn !== Chrome.cam || micOn !== Chrome.mic || !Chrome.placed) {
      Chrome.cam = camOn;
      Chrome.mic = micOn;
      Chrome.placed = true;
      placeDot();
    }
    root.classList.toggle("on-dark", !!(m.stage && m.stage.cover > window.innerHeight * 0.5 && m.stage.c.bg === "dark"));

    E.vizTick({ now, dt, D });
    E.liveTick(now);
    const onPaper = !Gate.open && (!m.stage || m.stage.cover < window.innerHeight * 0.5);
    E.readerTick(now, D, onPaper);
    if (window.ASCII.Face) window.ASCII.Face.tick(now);
    if (window.WATCH) window.WATCH.tick(now, D, onPaper);

    // paper only on screen: the renderer sleeps
    if (!m.stage || !m.scene) return;
    if (pinOf !== m.stage) {
      pinOf = m.stage;
      m.stage.pin.prepend(Stage.canvas);
    }
    const fn = S[m.scene.id];
    if (!fn) return;
    const dark = m.stage.c.bg === "dark";
    fn(Stage.O, {
      cols: Stage.cols,
      rows: Stage.rows,
      aspect: Stage.aspect,
      ptr: Stage.ptr,
      t: reduced ? 0 : now / 1000,
      now,
      dt,
      p: m.p,
      stageP: m.stageP,
      holes,
      gate: Gate.open,
      trail: D.trail,
      speeds: D.speeds,
      reduced,
      D,
    });
    applyMotion(m.scene.id, dark, now);
    Stage.draw(Stage.O);
  }

  /* ═════════════ input ═════════════ */
  const Cursor = {
    el: null,
    xy: null,
    seen: false,
    move(e) {
      if (!this.el) return;
      if (!this.seen) {
        this.seen = true;
        this.el.classList.add("is-seen");
      }
      this.el.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
      this.xy.textContent = pad(Math.round(e.clientX), 4) + "," + pad(Math.round(e.clientY), 4);
      const link = e.target && e.target.closest && e.target.closest("a, button, [role=slider], .is-hot");
      this.el.classList.toggle("is-link", !!link);
    },
  };

  function onPointer(e) {
    Cursor.move(e);
    const cr = Stage.canvas.getBoundingClientRect();
    const c = Stage.cellFromClient(e.clientX - cr.left, e.clientY - cr.top);
    Stage.ptr.x = c.x;
    Stage.ptr.y = c.y;
    Stage.ptr.active = true;
    const last = D.trail[D.trail.length - 1];
    if (!last || Math.abs(last[0] - c.x) + Math.abs(last[1] - c.y) > 2) {
      D.trail.push([Math.round(c.x), Math.round(c.y)]);
      if (D.trail.length > 90) D.trail.shift();
    }
  }

  function onClick(e) {
    D.clicks += 1;
    FX.clickAt = performance.now();
    const cr = Stage.canvas.getBoundingClientRect();
    const c = Stage.cellFromClient(e.clientX - cr.left, e.clientY - cr.top);
    FX.cx = c.x;
    FX.cy = c.y;
    const id = FX.scene;
    if (id && S[id] && S[id].click && !Gate.open) S[id].click(c, e);
  }

  let lastY = window.scrollY;
  let lastYT = performance.now();
  function onScroll() {
    const now = performance.now();
    const dy = window.scrollY - lastY;
    D.speed = D.speed * 0.6 + ((Math.abs(dy) / Math.max(1, now - lastYT)) * 1000) * 0.4;
    lastY = window.scrollY;
    lastYT = now;
  }

  function setVh() {
    root.style.setProperty("--vh", window.innerHeight / 100 + "px");
    root.style.setProperty("--cw", Stage.cellW + "px");
    root.style.setProperty("--ch", Stage.cellH + "px");
  }

  /* capture harness: __jump(sceneOrChapterId, p). Legacy ids still work. */
  const LEGACY = { tower: "prologue", s2: "wall", t23: "t1", s3: "dossier", cam: "dossier", s4: "cylinder", s5: "epilogue" };
  window.__jump = (id, p) => {
    if (id === "gate") return;
    if (Gate.open) enter(true);
    E.scrollTo(LEGACY[id] || id, p == null ? 0.5 : p);
  };
  window.__S5 = {};

  function init() {
    Cursor.el = $("cursor");
    Cursor.xy = $("cursor-xy");
    try {
      history.scrollRestoration = "manual";
    } catch (e) {}
    window.scrollTo(0, 0);
    E.build($("story"));
    Stage.init($("stage"));
    Stage.ptr.x = Stage.cols * 0.5;
    Stage.ptr.y = Stage.rows * 0.45;
    setVh();
    fillGate();
    $("gate-btn").addEventListener("click", () => enter(false));
    $("gate-btn").focus({ preventScroll: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("click", onClick);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => {
      const frac = window.scrollY / Math.max(1, document.documentElement.scrollHeight);
      Stage.resize();
      setVh();
      window.scrollTo(0, frac * document.documentElement.scrollHeight);
    });
    window.setInterval(() => {
      D.speed *= 0.82;
      D.speeds.push(D.speed);
      if (D.speeds.length > 160) D.speeds.shift();
    }, 100);
    const m = /^#(\w[\w-]*):([0-9.]+)/.exec(location.hash);
    if (m) window.__jump(m[1], parseFloat(m[2]));
    requestAnimationFrame(frame);
  }

  const fontReady = Promise.race([
    Promise.all([document.fonts.load('12px "IBM Plex Mono"'), document.fonts.load("600 12px Pretendard")]),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
  fontReady.then(init, init);
})();
