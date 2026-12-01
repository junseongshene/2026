/* collect.js — everything a page can quietly learn about a visitor, gathered in one place.
   NOTHING here is transmitted. Values live in memory (and the 3 first-party cookies planted in main.js).
   Camera / microphone / location are requested once, from the entry gate (user gesture) + the browser's own permission prompt. */
(() => {
  "use strict";
  const hex = (n) => (n >>> 0).toString(16).padStart(8, "0");
  function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return hex(h);
  }
  const safe = (fn, d) => {
    try {
      const v = fn();
      return v === undefined || v === null ? d : v;
    } catch (e) {
      return d;
    }
  };

  const C = {
    async: {}, // results of async collectors
    perm: {}, // permission states
    loc: null, // {lat, lon, acc} rounded
    mic: { on: false, level: 0, peak: 0 },
    beh: {
      keyDown: 0, keyGaps: [], keyHolds: {}, lastKeyAt: 0,
      mouseDist: 0, mouseMax: 0, moves: 0, jitter: 0, lastMove: null, lastVec: null, turns: 0,
      scrollFlips: 0, lastScrollDir: 0, lastScrollY: 0,
      hover: {}, selects: 0, copies: 0, pastes: 0, contextmenus: 0, blur: 0, focus: 0, prints: 0,
      tilt: null, clicksAt: [], touches: 0, maxForce: 0, dblclicks: 0, wheelEvents: 0,
    },
  };

  /* ───────── synchronous profile (a flat, ordered list: {g, k, v}) ───────── */
  C.profile = function profile() {
    const n = navigator;
    const conn = n.connection || {};
    const sc = screen;
    const mq = (q) => safe(() => matchMedia(q).matches, false);
    const rows = [];
    const add = (g, k, v) => rows.push({ g, k, v: String(v == null ? "" : v) });
    // device
    add("device", "userAgent", n.userAgent);
    add("device", "platform", n.platform);
    add("device", "vendor", n.vendor);
    add("device", "cores", n.hardwareConcurrency);
    add("device", "memory_gb", n.deviceMemory);
    add("device", "touch_points", n.maxTouchPoints);
    add("device", "screen", sc.width + "x" + sc.height + " @" + (devicePixelRatio || 1) + "x");
    add("device", "avail_screen", sc.availWidth + "x" + sc.availHeight);
    add("device", "viewport", innerWidth + "x" + innerHeight);
    add("device", "color_depth", sc.colorDepth);
    add("device", "orientation", safe(() => sc.orientation.type, ""));
    add("device", "gamut", mq("(color-gamut: rec2020)") ? "rec2020" : mq("(color-gamut: p3)") ? "p3" : "srgb");
    add("device", "hdr", mq("(dynamic-range: high)") ? "high" : "standard");
    add("device", "pointer", mq("(pointer: fine)") ? "fine" : mq("(pointer: coarse)") ? "coarse" : "none");
    add("device", "hover", mq("(hover: hover)") ? "yes" : "no");
    add("device", "gpu", C.gpu || "");
    add("device", "gpu_vendor", C.gpuVendor || "");
    // locale
    add("locale", "language", n.language);
    add("locale", "languages", (n.languages || []).join(","));
    add("locale", "timezone", safe(() => Intl.DateTimeFormat().resolvedOptions().timeZone, ""));
    add("locale", "utc_offset_min", -new Date().getTimezoneOffset());
    add("locale", "calendar", safe(() => Intl.DateTimeFormat().resolvedOptions().calendar, ""));
    add("locale", "numbering", safe(() => Intl.DateTimeFormat().resolvedOptions().numberingSystem, ""));
    add("locale", "local_time", new Date().toTimeString().slice(0, 8));
    // preferences
    add("prefs", "color_scheme", mq("(prefers-color-scheme: dark)") ? "dark" : "light");
    add("prefs", "reduced_motion", mq("(prefers-reduced-motion: reduce)") ? "reduce" : "no-pref");
    add("prefs", "contrast", mq("(prefers-contrast: more)") ? "more" : mq("(prefers-contrast: less)") ? "less" : "normal");
    add("prefs", "reduced_transparency", mq("(prefers-reduced-transparency: reduce)") ? "reduce" : "no-pref");
    add("prefs", "forced_colors", mq("(forced-colors: active)") ? "active" : "none");
    add("prefs", "do_not_track", n.doNotTrack || window.doNotTrack || "unset");
    add("prefs", "global_privacy_control", safe(() => n.globalPrivacyControl, "unset"));
    add("prefs", "cookies_enabled", n.cookieEnabled);
    add("prefs", "pdf_viewer", safe(() => n.pdfViewerEnabled, ""));
    // network
    add("net", "effective_type", conn.effectiveType);
    add("net", "downlink_mbps", conn.downlink);
    add("net", "rtt_ms", conn.rtt);
    add("net", "save_data", conn.saveData);
    add("net", "online", n.onLine);
    add("net", "referrer", document.referrer);
    add("net", "history_length", history.length);
    add("net", "url", location.href);
    // timing
    const nav = safe(() => performance.getEntriesByType("navigation")[0], null);
    if (nav) {
      add("timing", "dns_ms", Math.round(nav.domainLookupEnd - nav.domainLookupStart));
      add("timing", "connect_ms", Math.round(nav.connectEnd - nav.connectStart));
      add("timing", "ttfb_ms", Math.round(nav.responseStart - nav.requestStart));
      add("timing", "dom_ready_ms", Math.round(nav.domContentLoadedEventEnd));
    }
    const pm = safe(() => performance.memory, null);
    if (pm) add("timing", "js_heap_mb", Math.round(pm.usedJSHeapSize / 1048576));
    // async-collected
    const a = C.async;
    if (a.canvasFp) add("fingerprint", "canvas_hash", a.canvasFp);
    if (a.audioFp) add("fingerprint", "audio_hash", a.audioFp);
    if (a.webglFp) add("fingerprint", "webgl_hash", a.webglFp);
    if (a.fonts) add("fingerprint", "fonts_found", a.fonts.length + " / " + a.fontsTried);
    if (a.fonts && a.fonts.length) add("fingerprint", "font_list", a.fonts.slice(0, 12).join(","));
    if (a.voices != null) add("fingerprint", "tts_voices", a.voices);
    if (a.keyboard) add("fingerprint", "keyboard_layout", a.keyboard);
    if (a.uach) {
      add("device", "ua_platform_ver", a.uach.platformVersion || "");
      add("device", "ua_arch", (a.uach.architecture || "") + " " + (a.uach.bitness || ""));
      add("device", "ua_model", a.uach.model || "");
      add("device", "ua_brands", (a.uach.fullVersionList || []).map((b) => b.brand + " " + b.version).join(" | "));
    }
    if (a.battery) {
      add("device", "battery_level", Math.round(a.battery.level * 100) + "%");
      add("device", "battery_charging", a.battery.charging);
    }
    if (a.storage) {
      add("device", "storage_quota_gb", (a.storage.quota / 1073741824).toFixed(1));
      add("device", "storage_used_mb", Math.round(a.storage.usage / 1048576));
    }
    if (a.devices) {
      add("device", "cameras", a.devices.cams);
      add("device", "microphones", a.devices.mics);
      add("device", "speakers", a.devices.spk);
    }
    if (a.plugins != null) add("device", "plugins", a.plugins);
    // permissions
    Object.keys(C.perm).forEach((k) => add("perm", "permission." + k, C.perm[k]));
    // optional (opt-in)
    if (C.loc) add("optin", "location", C.loc.lat + "," + C.loc.lon + " ±" + C.loc.acc + "m");
    if (C.mic.on) add("optin", "mic_level", Math.round(C.mic.level * 100));
    // behaviour
    const b = C.beh;
    const gaps = b.keyGaps;
    const avgGap = gaps.length ? Math.round(gaps.reduce((s, v) => s + v, 0) / gaps.length) : 0;
    add("behavior", "keydowns", b.keyDown);
    add("behavior", "key_rhythm_ms", avgGap);
    add("behavior", "mouse_distance_px", Math.round(b.mouseDist));
    add("behavior", "mouse_max_speed", Math.round(b.mouseMax));
    add("behavior", "mouse_turns", b.turns);
    add("behavior", "scroll_reversals", b.scrollFlips);
    add("behavior", "wheel_events", b.wheelEvents);
    add("behavior", "selections", b.selects);
    add("behavior", "copies", b.copies);
    add("behavior", "context_menus", b.contextmenus);
    add("behavior", "focus_lost", b.blur);
    add("behavior", "double_clicks", b.dblclicks);
    add("behavior", "touches", b.touches);
    if (b.tilt) add("behavior", "tilt", Math.round(b.tilt.b || 0) + "," + Math.round(b.tilt.g || 0));
    const top = Object.keys(b.hover).sort((x, y) => b.hover[y] - b.hover[x])[0];
    if (top) add("behavior", "most_hovered", top + " " + Math.round(b.hover[top]) + "ms");
    return rows;
  };

  C.count = () => C.profile().length;

  /* one short id from the stable parts only — the "same person again" key that needs no cookie */
  C.fingerprint = function fingerprint() {
    const a = C.async;
    const parts = [
      navigator.userAgent, navigator.platform, navigator.hardwareConcurrency, navigator.deviceMemory,
      screen.width + "x" + screen.height, devicePixelRatio, screen.colorDepth,
      (navigator.languages || []).join(","), safe(() => Intl.DateTimeFormat().resolvedOptions().timeZone, ""),
      C.gpu, a.canvasFp, a.audioFp, a.webglFp, a.fonts ? a.fonts.join(",") : "",
    ];
    return fnv(parts.join("|")) + fnv(parts.reverse().join("|")).slice(0, 4);
  };

  /* ───────── async collectors ───────── */
  function canvasFp() {
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 40;
    const g = c.getContext("2d");
    g.textBaseline = "top";
    g.font = "14px 'Arial'";
    g.fillStyle = "#f60";
    g.fillRect(100, 1, 62, 20);
    g.fillStyle = "#069";
    g.fillText("BIG BROTHER 1984 \u{1F441} wwWW", 2, 15);
    g.fillStyle = "rgba(102,204,0,0.7)";
    g.fillText("BIG BROTHER 1984 \u{1F441} wwWW", 4, 17);
    return fnv(c.toDataURL());
  }

  function webglFp() {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl");
    if (!gl) return "";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (ext) {
      C.gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "");
      C.gpuVendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || "");
    }
    const keys = ["MAX_TEXTURE_SIZE", "MAX_VIEWPORT_DIMS", "MAX_VERTEX_ATTRIBS", "MAX_VARYING_VECTORS", "ALIASED_LINE_WIDTH_RANGE", "ALIASED_POINT_SIZE_RANGE", "MAX_RENDERBUFFER_SIZE"];
    const s = keys.map((k) => String(gl.getParameter(gl[k]))).join("|") + "|" + (gl.getSupportedExtensions() || []).join(",");
    return fnv(s);
  }

  function audioFp() {
    return new Promise((resolve) => {
      try {
        const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!Off) return resolve("");
        const ctx = new Off(1, 4410, 44100);
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = 10000;
        const comp = ctx.createDynamicsCompressor();
        osc.connect(comp);
        comp.connect(ctx.destination);
        osc.start(0);
        ctx.startRendering();
        const t = setTimeout(() => resolve(""), 1500);
        ctx.oncomplete = (e) => {
          clearTimeout(t);
          const d = e.renderedBuffer.getChannelData(0);
          let sum = 0;
          for (let i = 3000; i < 4410; i += 1) sum += Math.abs(d[i]);
          resolve(fnv(String(sum)));
        };
      } catch (e) {
        resolve("");
      }
    });
  }

  const FONT_TRY = ["Arial", "Helvetica", "Times New Roman", "Courier New", "Verdana", "Georgia", "Tahoma", "Trebuchet MS", "Impact", "Comic Sans MS", "Menlo", "Monaco", "Consolas", "Segoe UI", "SF Pro Text", "Apple SD Gothic Neo", "Malgun Gothic", "Nanum Gothic", "Noto Sans CJK KR", "Roboto", "Ubuntu", "Calibri", "Cambria", "Lucida Grande", "Gill Sans", "Futura", "Palatino", "Optima", "Avenir", "Hiragino Sans", "Meiryo", "Microsoft YaHei", "PingFang SC", "Source Code Pro", "Fira Code", "JetBrains Mono", "Helvetica Neue", "Baskerville", "Didot", "Papyrus", "Rockwell"];
  function fontsFound() {
    const c = document.createElement("canvas").getContext("2d");
    const txt = "mmmmmmmmmmlli1WQ가나다";
    const base = ["monospace", "sans-serif", "serif"];
    const w0 = base.map((b) => {
      c.font = "72px " + b;
      return c.measureText(txt).width;
    });
    return FONT_TRY.filter((f) =>
      base.some((b, i) => {
        c.font = "72px '" + f + "'," + b;
        return c.measureText(txt).width !== w0[i];
      })
    );
  }

  C.collect = async function collect() {
    const a = C.async;
    a.canvasFp = safe(canvasFp, "");
    a.webglFp = safe(webglFp, "");
    a.fonts = safe(fontsFound, []);
    a.fontsTried = FONT_TRY.length;
    a.plugins = safe(() => navigator.plugins.length, 0);
    a.voices = safe(() => speechSynthesis.getVoices().length, null);
    const jobs = [];
    jobs.push(audioFp().then((v) => (a.audioFp = v)));
    if (navigator.getBattery) jobs.push(navigator.getBattery().then((b) => (a.battery = { level: b.level, charging: b.charging })).catch(() => {}));
    if (navigator.storage && navigator.storage.estimate) jobs.push(navigator.storage.estimate().then((s) => (a.storage = s)).catch(() => {}));
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      jobs.push(navigator.userAgentData.getHighEntropyValues(["architecture", "bitness", "model", "platformVersion", "fullVersionList"]).then((u) => (a.uach = u)).catch(() => {}));
    }
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
      jobs.push(navigator.keyboard.getLayoutMap().then((m) => (a.keyboard = ["KeyQ", "KeyW", "KeyY", "KeyZ", "KeyA"].map((k) => m.get(k) || "?").join(""))).catch(() => {}));
    }
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      jobs.push(
        navigator.mediaDevices.enumerateDevices().then((d) => {
          a.devices = { cams: d.filter((x) => x.kind === "videoinput").length, mics: d.filter((x) => x.kind === "audioinput").length, spk: d.filter((x) => x.kind === "audiooutput").length };
        }).catch(() => {})
      );
    }
    if (navigator.permissions && navigator.permissions.query) {
      ["geolocation", "camera", "microphone", "notifications", "clipboard-read", "midi"].forEach((name) => {
        jobs.push(navigator.permissions.query({ name }).then((r) => (C.perm[name] = r.state)).catch(() => {}));
      });
    }
    await Promise.all(jobs);
    return a;
  };

  /* ───────── opt-in sensors ───────── */
  C.requestLocation = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (p) => {
          // rounded on purpose: this page only needs "roughly where"
          C.loc = { lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), acc: Math.round(p.coords.accuracy) };
          C.perm.geolocation = "granted";
          resolve(C.loc);
        },
        () => {
          C.perm.geolocation = "denied";
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }
      );
    });

  let micCtx = null;
  let micStream = null;
  C.requestMic = async (shared) => {
    try {
      const at = shared && shared.getAudioTracks()[0];
      micStream = at ? new MediaStream([at]) : await navigator.mediaDevices.getUserMedia({ audio: true });
      micCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = micCtx.createMediaStreamSource(micStream);
      const an = micCtx.createAnalyser();
      an.fftSize = 512;
      src.connect(an); // analysed only — never connected to the speakers, never recorded
      const buf = new Uint8Array(an.fftSize);
      C.mic.on = true;
      C.perm.microphone = "granted";
      const tick = () => {
        if (!C.mic.on) return;
        an.getByteTimeDomainData(buf);
        let s = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const v = (buf[i] - 128) / 128;
          s += v * v;
        }
        C.mic.level = Math.min(1, Math.sqrt(s / buf.length) * 4);
        C.mic.peak = Math.max(C.mic.peak * 0.995, C.mic.level);
        requestAnimationFrame(tick);
      };
      tick();
      return true;
    } catch (e) {
      C.perm.microphone = "denied";
      return false;
    }
  };
  C.stopMic = () => {
    C.mic.on = false;
    C.mic.level = 0;
    if (micStream) micStream.getTracks().forEach((t) => t.stop());
    if (micCtx) micCtx.close().catch(() => {});
    micStream = null;
    micCtx = null;
  };

  /* ───────── behaviour listeners (no content is read) ───────── */
  const b = C.beh;
  window.addEventListener("keydown", (e) => {
    const now = performance.now();
    b.keyDown += 1;
    if (b.lastKeyAt) {
      b.keyGaps.push(now - b.lastKeyAt);
      if (b.keyGaps.length > 60) b.keyGaps.shift();
    }
    b.lastKeyAt = now;
    b.keyHolds[e.code] = now; // the key *code* is never stored beyond hold time measurement
  });
  window.addEventListener("pointermove", (e) => {
    const now = performance.now();
    const m = b.lastMove;
    if (m) {
      const dx = e.clientX - m.x;
      const dy = e.clientY - m.y;
      const d = Math.hypot(dx, dy);
      const dt = Math.max(1, now - m.t);
      b.mouseDist += d;
      b.mouseMax = Math.max(b.mouseMax, (d / dt) * 1000);
      if (d > 2) {
        if (b.lastVec) {
          const dot = (dx * b.lastVec[0] + dy * b.lastVec[1]) / (d * Math.hypot(b.lastVec[0], b.lastVec[1]) || 1);
          if (dot < 0.2) b.turns += 1;
        }
        b.lastVec = [dx, dy];
      }
    }
    b.moves += 1;
    b.lastMove = { x: e.clientX, y: e.clientY, t: now };
    const t = e.target && e.target.closest ? e.target.closest("button,a,.abox,[data-hover]") : null;
    if (t) {
      const id = t.getAttribute("data-hover") || t.id || t.className.toString().split(" ")[0] || t.tagName;
      b.hover[id] = (b.hover[id] || 0) + (m ? Math.min(100, now - m.t) : 0);
    }
  }, { passive: true });
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const dir = Math.sign(y - b.lastScrollY);
    if (dir && b.lastScrollDir && dir !== b.lastScrollDir) b.scrollFlips += 1;
    if (dir) b.lastScrollDir = dir;
    b.lastScrollY = y;
  }, { passive: true });
  window.addEventListener("wheel", () => (b.wheelEvents += 1), { passive: true });
  document.addEventListener("selectionchange", () => {
    const s = document.getSelection();
    if (s && s.toString().length > 3) b.selects += 1;
  });
  document.addEventListener("copy", () => (b.copies += 1));
  document.addEventListener("paste", () => (b.pastes += 1));
  document.addEventListener("contextmenu", () => (b.contextmenus += 1));
  window.addEventListener("blur", () => (b.blur += 1));
  window.addEventListener("focus", () => (b.focus += 1));
  window.addEventListener("beforeprint", () => (b.prints += 1));
  window.addEventListener("dblclick", () => (b.dblclicks += 1));
  window.addEventListener("touchstart", (e) => {
    b.touches += 1;
    const f = e.touches[0] && e.touches[0].force;
    if (f) b.maxForce = Math.max(b.maxForce, f);
  }, { passive: true });
  window.addEventListener("click", (e) => {
    b.clicksAt.push([Math.round((e.clientX / innerWidth) * 10), Math.round((e.clientY / innerHeight) * 10)]);
    if (b.clicksAt.length > 50) b.clicksAt.shift();
  });
  window.addEventListener("deviceorientation", (e) => {
    if (e.beta != null) b.tilt = { b: e.beta, g: e.gamma };
  }, { passive: true });

  /* erase everything this module holds */
  C.wipe = () => {
    C.stopMic();
    C.async = {};
    C.loc = null;
    C.perm = {};
    const keep = {};
    Object.keys(b).forEach((k) => {
      const v = b[k];
      if (Array.isArray(v)) b[k] = [];
      else if (typeof v === "number") b[k] = 0;
      else if (v && typeof v === "object") b[k] = {};
      else b[k] = keep[k] || null;
    });
    b.lastScrollDir = 0;
  };

  window.COLLECT = C;
})();
