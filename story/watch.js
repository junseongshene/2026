/* The observer — what the page shows once it is on paper (articles). Nothing is invented: every line below is read from
   the browser or measured from the reader's own behaviour in this tab.
   · bottom-left: a plain terminal panel (where the reader is, on what, over which line) and a log of what they just did
   · bottom-right: a small ASCII eye that follows the pointer, narrows when the reader skims and stares when they stop */
(() => {
  "use strict";
  const E = window.STORY;
  const P2 = (n) => String(n).padStart(2, "0");
  const clock = (d) => P2(d.getHours()) + ":" + P2(d.getMinutes()) + ":" + P2(d.getSeconds());
  const mmss = (ms) => P2(Math.floor(ms / 60000)) + ":" + P2(Math.floor((ms % 60000) / 1000));
  const CITY = { Seoul: "서울", Busan: "부산", Tokyo: "도쿄", New_York: "뉴욕", London: "런던", Paris: "파리", Berlin: "베를린", Los_Angeles: "로스앤젤레스", Chicago: "시카고", Shanghai: "상하이", Singapore: "싱가포르", Hong_Kong: "홍콩", Sydney: "시드니", Taipei: "타이베이", Jakarta: "자카르타" };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  const W = { on: false, root: null, eye: null, log: [], lastPtr: { x: innerWidth / 2, y: innerHeight / 2 }, lastAct: performance.now(), idleStage: 0, hiddenAt: 0, boot: [], bootAt: 0, started: 0, lastFrame: 0, readKey: "", readSince: 0, passSeen: {}, skimAt: 0, backY: 0, backAt: 0, lastY: scrollY, enter: Date.now() };

  const COUNTRY = { "Asia/Seoul": "대한민국", "Asia/Tokyo": "일본", "Asia/Shanghai": "중국", "Asia/Hong_Kong": "홍콩", "Asia/Taipei": "대만", "Asia/Singapore": "싱가포르", "Asia/Jakarta": "인도네시아", "America/New_York": "미국", "America/Chicago": "미국", "America/Los_Angeles": "미국", "Europe/London": "영국", "Europe/Paris": "프랑스", "Europe/Berlin": "독일", "Australia/Sydney": "호주" };
  function where() {
    let tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    const tail = tz.split("/").pop() || "";
    const city = CITY[tail] || tail.replace(/_/g, " ") || "위치 미상";
    const country = COUNTRY[tz] || "";
    const off = -new Date().getTimezoneOffset() / 60;
    return { tz, city, country, utc: "UTC" + (off >= 0 ? "+" : "") + off };
  }
  function coords() {
    const C = window.COLLECT;
    const l = C && C.loc;
    if (!l) return null;
    return Math.abs(l.lat).toFixed(2) + (l.lat >= 0 ? "N " : "S ") + Math.abs(l.lon).toFixed(2) + (l.lon >= 0 ? "E" : "W") + " ±" + l.acc + "m";
  }
  function prof(k) {
    const C = window.COLLECT;
    const r = C && C.profile().find((x) => x.k === k);
    return r ? String(r.v) : "";
  }

  function camRow() {
    const Cm = window.ASCII.Cam;
    const Fc = window.ASCII.Face;
    if (!Cm || Cm.state !== "live") return "카메라 꺼짐";
    if (!Fc || Fc.state === "loading" || Fc.state === "idle") return "분석 준비 중…";
    if (Fc.state === "error") return "분석 실패";
    if (Fc.state !== "face") return "얼굴 찾는 중…";
    return Fc.label() || "나이·성별 계산 중…";
  }
  function build() {
    const root = el("aside", "watch mono");
    root.setAttribute("aria-hidden", "true");
    const head = el("p", "watch__head");
    const hl = el("span", null, "OBSERVER");
    W.live = el("span", "watch__live", "● LIVE");
    W.since = el("span", "watch__since", "00:00");
    head.append(hl, W.live, W.since);
    W.rows = el("div", "watch__rows");
    W.feed = el("div", "watch__feed");
    root.append(head, W.rows, W.feed);
    const eye = el("aside", "watcheye mono");
    eye.setAttribute("aria-hidden", "true");
    W.eyePre = el("pre", "watcheye__art");
    W.eyeCap = el("p", "watcheye__cap", "");
    eye.append(W.eyePre, W.eyeCap);
    document.body.append(root, eye);
    W.root = root;
    W.eye = eye;
  }

  /* ───────── the log ───────── */
  function log(msg, strong) {
    W.log.push({ t: clock(new Date()), msg, strong: !!strong, at: performance.now() });
    if (W.log.length > 6) W.log.shift();
    W.dirty = true;
  }
  function renderLog(now) {
    W.feed.textContent = "";
    W.log.forEach((l, i) => {
      const p = el("p", "watch__line" + (i === W.log.length - 1 && now - l.at < 1400 ? " is-new" : "") + (l.strong ? " is-strong" : ""));
      p.append(el("span", "watch__t", l.t), document.createTextNode(" " + l.msg));
      W.feed.append(p);
    });
  }
  function renderRows() {
    const w = where();
    const co = coords();
    const C = window.COLLECT;
    const perm = (C && C.perm && C.perm.geolocation) || "";
    const net = [prof("effective_type"), prof("rtt_ms") ? prof("rtt_ms") + "ms" : "", prof("downlink_mbps") ? prof("downlink_mbps") + "Mbps" : ""].filter(Boolean).join(" · ");
    const rows = [
      ["위치", w.city + (w.country ? " · " + w.country : "")],
      ["좌표", co || (perm === "denied" ? "거부됨 → " + w.tz + " 로 추정" : "미확인 → " + w.tz + " 로 추정")],
      ["시각", clock(new Date()) + " " + w.utc],
      ["기기", (navigator.platform || "?") + " · " + screen.width + "×" + screen.height + " @" + (devicePixelRatio || 1) + "x"],
      ["회선", net || "—"],
      ["얼굴", camRow()],
      ["식별", "#" + (C && C.fingerprint ? C.fingerprint() : "--------")],
    ];
    const key = rows.map((r) => r[1]).join("|");
    if (key === W.rowsKey) return;
    W.rowsKey = key;
    W.rows.textContent = "";
    rows.forEach((r) => {
      const p = el("p", "watch__row");
      p.append(el("span", "watch__k", r[0]), el("span", "watch__v", r[1]));
      W.rows.append(p);
    });
  }

  /* ───────── the eye ───────── */
  function eyeArt(px, py, lid) {
    // interior is 9 wide x 3 tall; the pupil is 3 wide
    const rowsT = ["         ", "         ", "         "];
    if (lid === "open" || lid === "half" || lid === "squint") {
      const r = lid === "squint" ? [1] : lid === "half" ? [1, 2] : [0, 1, 2];
      const pr = r.includes(1 + py) ? 1 + py : 1;
      const c = 3 + px;
      rowsT[pr] = " ".repeat(c) + "@@@" + " ".repeat(6 - c);
      // sclera marks
      for (const i of r) if (i !== pr) rowsT[i] = rowsT[i].replace(/ /g, " ");
      if (lid === "squint") { rowsT[0] = "         "; rowsT[2] = "         "; }
      if (lid === "half") rowsT[0] = "         ";
    } else {
      rowsT[1] = "---------";
    }
    return ["    .-~~~~~~~~~-.", "  ,'  " + rowsT[0] + "  ',", " <    " + rowsT[1] + "    >", "  `.  " + rowsT[2] + "  .'", "    '-~~~~~~~~~-'"].join("\n");
  }

  W.tick = (now, D, onPaper) => {
    if (!W.root) build();
    const show = !!onPaper;
    if (show !== W.on) {
      W.on = show;
      W.root.classList.toggle("is-on", show);
      W.eye.classList.toggle("is-on", show);
      if (show && !W.started) {
        W.started = now;
        W.boot = [
          [0, "OBSERVER CONNECTED"],
          [700, "LOCATION " + where().city + (where().country ? " · " + where().country : "") + "  (" + where().tz + ")"],
          [1500, coords() ? "COORDINATES " + coords() : "COORDINATES 없음 — 시간대로 추정 중"],
          [2300, "DEVICE " + (navigator.platform || "?") + " " + screen.width + "×" + screen.height],
          [3100, "POINTER 추적 시작"],
        ];
      }
    }
    if (!show) return;
    // boot lines
    while (W.boot.length && now - W.started >= W.boot[0][0]) log(W.boot.shift()[1], true);
    if (now - W.lastFrame < 100) return;
    W.lastFrame = now;
    const sp = D ? D.speed : 0;
    const idleMs = now - W.lastAct;
    // idle
    if (idleMs > 6000 && W.idleStage === 0) { W.idleStage = 1; log("IDLE " + mmss(idleMs) + " · 화면 앞에 있음"); }
    if (idleMs > 15000 && W.idleStage === 1) { W.idleStage = 2; log("IDLE " + mmss(idleMs) + " · 아직 있음"); }
    if (idleMs < 800 && W.idleStage > 0) { log("ACTIVE · 멈춰 있던 " + mmss(W.idleAt || 0)); W.idleStage = 0; }
    if (idleMs > 1000) W.idleAt = idleMs;
    // skim
    if (sp > 1600 && now - W.skimAt > 4000) { W.skimAt = now; log("SKIM " + Math.round(sp) + " px/s · 읽지 않고 지나감"); }
    // scroll back
    const y = scrollY;
    if (y < W.lastY - 2) { W.backY += W.lastY - y; W.backAt = now; }
    else if (now - W.backAt > 1500) W.backY = 0;
    W.lastY = y;
    // paragraph in view
    const cur = E.reading;
    if (cur) {
      const key = cur.n;
      if (key !== W.readKey) { W.readKey = key; W.readSince = now; W.readLogged = false; }
      if (!W.readLogged && now - W.readSince > 3500) {
        W.readLogged = true;
        const t = (cur.el.textContent || "").replace(/\s+/g, " ").trim();
        log("READING ¶" + P2(cur.n) + " “" + t.slice(0, 14) + "…”  " + mmss(cur.dwell));
      }
      if (cur.passes >= 2 && W.passSeen[cur.n] !== cur.passes) {
        W.passSeen[cur.n] = cur.passes;
        log("RE-READ ¶" + P2(cur.n) + " ×" + cur.passes + " · 되돌아와서 다시 봄", true);
      }
    }
    if (W.dirty || now % 1000 < 100) { renderLog(now); W.dirty = false; }
    W.since.textContent = mmss(Date.now() - W.enter);
    renderRows();
    faceEvents(now);

    // the eye
    const r = W.eye.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (W.lastPtr.x - cx) / innerWidth;
    let dy = (W.lastPtr.y - cy) / innerHeight;
    let state = "open";
    let cap = "WATCHING";
    if (idleMs > 6000) { dx = 0; dy = 0; cap = "STARING " + mmss(idleMs); }
    else if (sp > 1600) { state = "squint"; cap = "SKIM " + Math.round(sp) + " px/s"; }
    else if (W.backY > 300) { state = "half"; cap = "RE-READ"; }
    else if (document.hidden) { state = "closed"; cap = "OFF-SCREEN"; }
    else if (!W.blinkAt || now - W.blinkAt > 5200 + (Math.floor(now / 1000) % 3) * 900) { W.blinkAt = now; W.blinking = now; }
    if (W.blinking && now - W.blinking < 220 && !matchMedia("(prefers-reduced-motion: reduce)").matches) state = "closed";
    const px = Math.max(-3, Math.min(3, Math.round(dx * 7)));
    const py = Math.max(-1, Math.min(1, Math.round(dy * 3)));
    const art = eyeArt(px, py, state);
    if (art !== W.art) { W.art = art; W.eyePre.textContent = art; }
    if (cap !== W.cap) { W.cap = cap; W.eyeCap.textContent = cap; }
  };

  function faceEvents(now) {
    const Fc = window.ASCII.Face;
    if (!Fc) return;
    if (Fc.state === "face") {
      if (!W.faceSeen) { W.faceSeen = true; log("FACE DETECTED · 얼굴 478점 추적 시작", true); }
      if (Fc.age != null && !W.agLogged) { W.agLogged = true; log("ESTIMATE " + Fc.label() + " (추정)", true); }
      if (Fc.lookAway && !W.awayLogged) { W.awayLogged = true; log("LOOK-AWAY · 시선이 화면을 떠남 (yaw " + Math.round(Fc.yaw) + "°)", true); }
      if (!Fc.lookAway && W.awayLogged) { W.awayLogged = false; log("LOOK-BACK · 다시 화면을 봄"); }
      if (Fc.smile > 0.45 && now - (W.smileAt || 0) > 20000) { W.smileAt = now; log("EXPRESSION 미소 " + Math.round(Fc.smile * 100) + "% · 방금 웃었음", true); }
      if (Fc.blinks >= 10 && Fc.blinks !== W.blinkLogged && Fc.blinks % 10 === 0) { W.blinkLogged = Fc.blinks; log("BLINK " + Fc.blinks + "회 · 분당 " + Fc.blinkRate + "회"); }
    } else if (W.faceSeen && Fc.state === "ready" && !W.faceLostAt) {
      W.faceLostAt = now;
    } else if (Fc.state === "face") W.faceLostAt = 0;
    if (W.faceSeen && W.faceLostAt && now - W.faceLostAt > 3000) { W.faceLostAt = 0; W.faceSeen = false; log("FACE LOST · 화면 앞에서 사라짐", true); }
  }

  /* ───────── events ───────── */
  const act = () => { W.lastAct = performance.now(); };
  addEventListener("pointermove", (e) => { W.lastPtr.x = e.clientX; W.lastPtr.y = e.clientY; act(); }, { passive: true });
  addEventListener("scroll", act, { passive: true });
  addEventListener("keydown", act);
  addEventListener("touchstart", (e) => { const t = e.touches[0]; if (t) { W.lastPtr.x = t.clientX; W.lastPtr.y = t.clientY; } act(); }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!W.started) return;
    if (document.hidden) W.hiddenAt = performance.now();
    else if (W.hiddenAt) {
      log("OFF-SCREEN " + mmss(performance.now() - W.hiddenAt) + " · 다른 탭에 있었음. 기록됨", true);
      W.hiddenAt = 0;
    }
  });
  document.addEventListener("selectionchange", () => {
    if (!W.started) return;
    clearTimeout(W.selT);
    W.selT = setTimeout(() => {
      const t = String(getSelection() || "").replace(/\s+/g, " ").trim();
      if (t && t !== W.lastSel) { W.lastSel = t; log("SELECT “" + (t.length > 16 ? t.slice(0, 15) + "…" : t) + "”"); }
    }, 500);
  });
  document.addEventListener("copy", () => { if (W.started) log("COPY · 복사한 내용이 기록됨", true); });
  document.addEventListener("contextmenu", () => { if (W.started) log("RIGHT-CLICK · 메뉴를 열었음"); });
  let rsT = 0;
  addEventListener("resize", () => {
    if (!W.started) return;
    clearTimeout(rsT);
    rsT = setTimeout(() => log("VIEWPORT " + innerWidth + "×" + innerHeight + " · 창 크기가 바뀜"), 600);
  });

  window.WATCH = W;
})();
