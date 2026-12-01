/* Epilogue — the diary.
   1. The telescreen's eye. It can be dimmed (the − control, and the scroll) but never switched off.
   2. Under it, Winston's first diary line in the reader's date ("April 4th, 1984." → today).
   3. The reader writes one sentence. While they type, the page tries to classify it and every label stays UNLABELED
      (staged: nothing is analysed — the labels are set to fail on purpose).
   4. Enter: the glyphs that make the eye are replaced, cell by cell, by the characters of the sentence. The eye keeps
      its shape; only its material changes.
   5. A grey line from l.2603, and two buttons: take it (a .txt of the sentence and the eye), wipe the record.
   In this chapter the eye stops following the pointer: it looks straight out. */
(() => {
  "use strict";
  const { Stage, hash, CONT, isWide } = window.ASCII;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ord = (d) => d + (d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th");
  const P2 = (n) => String(n).padStart(2, "0");

  const ST = { built: false, root: null, input: null, labels: null, words: "", swapAt: 0, bright: 1, wiped: false, eyeRows: null };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function build() {
    const E = window.STORY;
    const st = E && E.stages.find((s) => s.c.id === "epi");
    if (!st) return false;
    const d = new Date();
    const dev = (id) => (window.STORY_DEVICES || []).find((x) => x.id === id) || {};
    const root = el("div", "diary");
    // the dimmer: down only, and never to zero
    const dim = el("div", "diary__dim mono");
    const dimBtn = el("button", "diary__minus mono", "−");
    dimBtn.type = "button";
    dimBtn.setAttribute("aria-label", "텔레스크린 밝기 낮추기");
    const dimBar = el("span", "diary__bar");
    dim.append(el("span", null, "TELESCREEN"), dimBtn, dimBar);
    const sheet = el("div", "diary__sheet");
    const date = el("p", "diary__date mono", MONTHS[d.getMonth()] + " " + ord(d.getDate()) + ", " + d.getFullYear() + ".");
    const src = el("p", "diary__src mono", "cf. \"" + dev("diary-date").quote + "\"  l." + dev("diary-date").line);
    const input = el("input", "diary__in");
    input.type = "text";
    input.maxLength = 90;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-label", "일기 한 줄");
    const labels = el("p", "diary__labels mono", "");
    labels.setAttribute("aria-live", "polite");
    const free = el("p", "diary__free mono", "\"" + dev("freedom").quote + "\"  l." + dev("freedom").line);
    const btns = el("div", "diary__btns");
    const take = el("button", "diary__btn mono", "가져가기");
    take.type = "button";
    const wipe = el("button", "diary__btn diary__btn--wipe mono", "기록 지우기");
    wipe.type = "button";
    btns.append(take, wipe);
    sheet.append(date, src, input, labels, free, btns);
    root.append(dim, sheet);
    st.pin.append(root);
    ST.root = root;
    ST.input = input;
    ST.labels = labels;
    ST.dimBar = dimBar;
    ST.st = st;

    let typingTimer = 0;
    const FIELDS = ["TOPIC", "SENTIMENT", "INTENT", "RISK", "SEGMENT"];
    const show = (resolved) => {
      labels.textContent = FIELDS.map((f) => f + " " + (resolved ? "UNLABELED" : "?")).join("   ");
      labels.classList.toggle("is-resolved", resolved);
    };
    input.addEventListener("input", () => {
      if (ST.words) return;
      show(false);
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => show(true), 700);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      const v = input.value.replace(/\s+/g, " ").trim();
      if (!v) return;
      e.preventDefault();
      ST.words = v;
      ST.swapAt = performance.now();
      input.readOnly = true;
      root.classList.add("is-written");
      show(true);
    });
    dimBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      ST.bright = Math.max(0.18, ST.bright - 0.16);
    });
    take.addEventListener("click", (e) => {
      e.stopPropagation();
      const lines = [date.textContent, "", ST.words || input.value || "", "", ...(ST.eyeRows || [])];
      const blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
      const a = el("a");
      a.href = URL.createObjectURL(blob);
      a.download = "diary-" + d.getFullYear() + P2(d.getMonth() + 1) + P2(d.getDate()) + ".txt";
      document.body.append(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 500);
    });
    wipe.addEventListener("click", (e) => {
      e.stopPropagation();
      if (window.__wipe) window.__wipe();
      ST.wiped = true;
      const t = new Date();
      wipe.textContent = "지움  " + P2(t.getHours()) + ":" + P2(t.getMinutes()) + ":" + P2(t.getSeconds());
      wipe.disabled = true;
    });
    ST.built = true;
    return true;
  }

  // the eye's characters, re-made of the sentence: inked cells in reading order take the sentence's characters in turn
  function materialSwap(buf, info, words, frac) {
    const chars = [...words.replace(/\s+/g, "")];
    if (!chars.length) return;
    const { rect, wc, hc, reg, lvl } = info;
    let k = 0;
    for (let y = 0; y < hc; y += 1) {
      for (let x = 0; x < wc; x += 1) {
        const c = x + y * wc;
        if (!reg[c] || reg[c] === 6) continue;
        const bx = rect.x + x;
        const by = rect.y + y;
        const i = by * buf.c + bx;
        if (buf.ch[i] === 32) continue;
        if (hash(x, y, 41) > frac) continue;
        const chr = chars[k % chars.length];
        const code = chr.codePointAt(0);
        const L = lvl[c] || 255;
        if (isWide(code)) {
          const j = i + 1;
          if (x + 1 < wc && reg[c + 1] && buf.ch[j] !== 32) {
            buf.set(bx, by, code, 0, L);
            buf.set(bx + 1, by, CONT, 0, L);
            x += 1;
            k += 1;
          }
          continue;
        }
        buf.set(bx, by, code, 0, L);
        k += 1;
      }
    }
  }

  const D = {};
  D.draw = (buf, c) => {
    if (!ST.built && !build()) return;
    const { cols, rows, p, t } = c;
    buf.clear(true);
    const E = window.ASCII.Eye;
    const phaseWrite = p > 0.56;
    ST.root.classList.toggle("is-on", phaseWrite);
    ST.root.classList.toggle("is-dim", p > 0.02);
    // the telescreen dims with the scroll and the − control; it never reaches zero
    const scrollDim = 1 - 0.35 * clamp(p / 0.45, 0, 1);
    const b = clamp(ST.bright * scrollDim, 0.16, 1);
    const bars = Math.round(b * 10);
    const barTxt = "#".repeat(bars) + ".".repeat(10 - bars);
    if (ST.dimBar.textContent !== barTxt) ST.dimBar.textContent = barTxt;
    if (!E) return;
    const rect = { x: 0, y: 0, w: cols, h: rows };
    const info = E.draw(buf, rect, {
      lookX: 0,
      lookY: 0,
      open: 1,
      pupil: 0.32,
      dark: true,
      t,
      reduced: c.reduced,
      video: window.ASCII.Cam && window.ASCII.Cam.state === "live" ? window.ASCII.Cam.video : null,
      scale: 0.5,
      shiftY: phaseWrite ? -0.42 : -0.12,
    });
    if (ST.words && info && info.reg.length) {
      const frac = c.reduced ? 1 : clamp((performance.now() - ST.swapAt) / 1400, 0, 1);
      // steps: the substitution advances in 12 visible beats
      materialSwap(buf, info, ST.words, Math.floor(frac * 12) / 12);
    }
    // dim the whole field
    if (b < 1) for (let i = 0; i < buf.lvl.length; i += 1) buf.lvl[i] = Math.round(buf.lvl[i] * b);
    // keep a plain-text copy of the eye for the download
    if (ST.words && performance.now() - ST.swapAt > 1500 && !ST.eyeRows && info) {
      const out = [];
      for (let y = 0; y < info.hc; y += 1) {
        let s = "";
        for (let x = 0; x < info.wc; x += 1) {
          const code = buf.ch[(info.rect.y + y) * buf.c + info.rect.x + x];
          if (code === CONT) continue;
          s += String.fromCodePoint(code || 32);
        }
        if (s.trim()) out.push(s.replace(/\s+$/, ""));
      }
      ST.eyeRows = out;
    }
    // the sheet sits in a cut-out of the field
    const cr = Stage.canvas.getBoundingClientRect();
    [ST.root.querySelector(".diary__sheet"), ST.root.querySelector(".diary__dim")].forEach((node) => {
      if (!node || !node.offsetParent) return;
      const r = node.getBoundingClientRect();
      if (!r.width || getComputedStyle(node).visibility === "hidden") return;
      buf.blank(Math.floor((r.left - cr.left) / Stage.cellW) - 2, Math.floor((r.top - cr.top) / Stage.cellH) - 1, Math.ceil((r.right - cr.left) / Stage.cellW) + 2, Math.ceil((r.bottom - cr.top) / Stage.cellH) + 1);
    });
    (c.holes || []).forEach((h) => buf.blank(h.x0, h.y0, h.x1, h.y1));
  };
  D.state = ST;
  window.ASCII.Diary = D;
})();
