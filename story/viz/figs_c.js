/* Inline figures, part C — fourpoints · consent · checklist · timeline.
   Loads after figures.js and overwrites window.STORY_VIZ.<id>. Monospace text on a character grid only.
   Module API: mount(box, ctx) -> inst · update(inst, p, ctx) every frame · destroy(inst). */
(() => {
  "use strict";
  const V = (window.STORY_VIZ = window.STORY_VIZ || {});
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => RM.matches;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  const hhmmss = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  const nowMs = (ctx) => (ctx && ctx.now) || performance.now();
  const safe = (fn, d) => {
    try {
      const v = fn();
      return v === undefined || v === null || v === "" ? d : v;
    } catch (e) {
      return d;
    }
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const span = (cls, text) => el("span", cls, text);
  const h01 = (a, b, c) => {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const stepOf = (p, a, b, n) => Math.floor(clamp((p - a) / (b - a), 0, 1) * n + 1e-6);
  const lerp = (a, b, t) => a + (b - a) * t;

  function charW(parent, px) {
    const s = span("mono", "0".repeat(40));
    s.style.cssText = "position:absolute;left:-9999px;top:0;white-space:pre;font-size:" + px + "px";
    parent.append(s);
    const w = s.getBoundingClientRect().width / 40;
    s.remove();
    return w > 0 ? w : px * 0.6;
  }
  function frame(box, kind, title, meta, opts = {}) {
    box.textContent = "";
    box.className = "viz__box fz fz--" + kind + (opts.bare ? " fz--bare" : "");
    if (opts.label) {
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", opts.label);
    }
    const head = el("div", "fz__head mono");
    const t = span("fz__t", title);
    const m = span("fz__m", meta || "");
    head.append(t, m);
    const body = el("div", "fz__body mono");
    box.append(head, body);
    return { head, title: t, meta: m, body };
  }
  function mod(def) {
    return {
      mount(box, ctx) {
        const inst = def.mount(box, ctx) || {};
        inst.box = box;
        inst.cw = charW(box, 12);
        inst.W = box.clientWidth;
        inst.cols = Math.max(20, Math.floor(inst.W / inst.cw));
        inst.narrow = inst.W < 600;
        box.classList.toggle("is-narrow", inst.narrow);
        box.classList.toggle("is-xs", inst.cols < 46);
        if (def.layout) def.layout(inst);
        if (window.ResizeObserver) {
          inst.ro = new ResizeObserver(() => {
            const w = box.clientWidth;
            if (Math.abs(w - inst.W) >= 1) {
              inst.W = w;
              inst.dirty = true;
            }
          });
          inst.ro.observe(box);
        }
        return inst;
      },
      update(inst, p, ctx) {
        if (inst.dirty) {
          inst.dirty = false;
          inst.cols = Math.max(20, Math.floor(inst.W / inst.cw));
          inst.narrow = inst.W < 600;
          inst.box.classList.toggle("is-narrow", inst.narrow);
          inst.box.classList.toggle("is-xs", inst.cols < 46);
          if (def.layout) def.layout(inst);
        }
        if (def.update) def.update(inst, reduced() ? 1 : p, ctx);
      },
      destroy(inst) {
        if (inst.ro) inst.ro.disconnect();
        if (def.destroy) def.destroy(inst);
      },
    };
  }
  // chars/classes grid -> fragment of rows made of runs
  function gridFrag(ch, cl, W, H, CLS, rowCls) {
    const frag = document.createDocumentFragment();
    for (let y = 0; y < H; y += 1) {
      const line = el("div", rowCls);
      let run = "";
      let rc = cl[y][0];
      for (let x = 0; x <= W; x += 1) {
        const c = x < W ? cl[y][x] : null;
        if (c !== rc) {
          line.append(rc ? span(CLS[rc], run) : document.createTextNode(run));
          run = "";
          rc = c;
        }
        if (x < W) run += ch[y][x];
      }
      frag.append(line);
    }
    return frag;
  }

  /* ═════════════ fourpoints: candidate crowd thins as a trail is drawn point by point (schematic) ═════════════ */
  const FP_PTS = [[0.1, 0.3, "08:12"], [0.52, 0.12, "09:03"], [0.8, 0.62, "12:47"], [0.3, 0.86, "19:30"]];
  const FP_COUNT = ["1,500,000", "~34,000", "~1,900", "~61", "1"];
  const FP_KEEP = [1, 0.16, 0.035, 0.007, 0];
  const FP_LOG = FP_COUNT.map((c) => Math.log10(+c.replace(/[~,]/g, "")));
  const FP_CLS = { b: "fc-fp__b", c: "fc-fp__c", d: "fc-fp__d", r: "fc-fp__r", p: "fc-fp__p", t: "fc-fp__t", y: "fz-inv fc-fp__y" };

  V.fourpoints = mod({
    mount(box) {
      const f = frame(box, "4p", "UNIQUE IN THE CROWD", "ILLUSTRATIVE", {
        label: "도식(실제 데이터 아님): 시간과 장소가 찍힌 점을 하나씩 더할수록 후보가 150만 명에서 1명으로 줄어든다. 중간 수치는 설명을 위한 값이다.",
      });
      const map = el("div", "fc-fp__map");
      const pts = el("p", "fc-fp__pts");
      const big = el("p", "fc-fp__big");
      const bar = el("p", "fc-fp__bar");
      const cnt = el("p", "fc-fp__cnt");
      f.body.append(map, pts, big, bar, cnt);
      const foot = el("p", "fz__foot mono", "150만 명 · 15개월 · 점 4개 → 95%가 한 명으로 특정 (de Montjoye 외 2013). 중간 수치는 도식.");
      box.append(foot);
      return { f, map, pts, big, bar, cnt, key: "" };
    },
    layout(inst) {
      const W = Math.min(inst.cols - 2, 116);
      const H = inst.cols < 46 ? 13 : 17;
      const xs = new Set();
      const ys = new Set();
      const xl = [];
      for (let x = 3; x < W - 1; x += 8 + Math.floor(h01(x, 7, 1) * 4)) {
        xl.push(x);
        xs.add(x);
        xs.add(x + 1);
      }
      for (let y = 1; y < H; y += 3 + Math.floor(h01(y, 9, 2) * 2)) ys.add(y);
      const yl = [...ys];
      const snap = (list, v, lo, hi) => list.filter((q) => q >= lo && q <= hi).reduce((b, q) => (Math.abs(q - v) < Math.abs(b - v) ? q : b), list.find((q) => q >= lo) || lo);
      const P = FP_PTS.map(([nx, ny, t]) => ({ x: snap(xl, nx * W, 1, W - 11), y: snap(yl, ny * (H - 1), 0, H - 1), t }));
      const you = { x: P[3].x + 3, y: P[3].y - 1 };
      if (ys.has(you.y) || you.y < 0) you.y = P[3].y + 1;
      if (you.x > W - 4) you.x = P[3].x - 4;
      // street route cells between consecutive points
      const segs = [];
      for (let i = 1; i < 4; i += 1) {
        const a = P[i - 1];
        const b = P[i];
        const sx = Math.sign(b.x - a.x);
        const sy = Math.sign(b.y - a.y);
        const cells = [];
        for (let x = a.x; x !== b.x; x += sx) cells.push([x, a.y, "-"]);
        cells.push([b.x, a.y, "+"]);
        for (let y = a.y + sy; sy && y !== b.y + sy; y += sy) cells.push([b.x, y, "|"]);
        segs.push(cells);
      }
      inst.geo = { W, H, xs, ys, P, you, segs };
      inst.key = "";
    },
    update(inst, p) {
      let k = 0;
      let fr = 0;
      if (p >= 0.4) {
        const u = clamp((p - 0.4) / 0.5, 0, 1) * 4;
        k = Math.min(4, Math.floor(u) + 1);
        fr = u >= 4 ? 1 : u - Math.floor(u);
      }
      const g = inst.geo;
      const tr = clamp(fr / 0.5, 0, 1);
      const seg = k >= 2 ? g.segs[k - 2] : [];
      const trailN = k >= 2 ? Math.floor(tr * seg.length + 1e-6) : 0;
      const labN = k >= 1 ? Math.floor(tr * 9 + 1e-6) : 0;
      const s = k >= 1 ? Math.floor(clamp((fr - 0.5) / 0.5, 0, 1) * 5 + 1e-6) : 0;
      const key = [k, trailN, labN, s, g.W, g.H].join(":");
      if (key === inst.key) return;
      inst.key = key;
      const { W, H, xs, ys, P, you } = g;
      const sub = (n) => (k === 0 ? 1 : lerp(FP_KEEP[k - 1], FP_KEEP[k], n / 5));
      const keepCur = sub(s);
      const keepPrev = s >= 1 ? sub(s - 1) : keepCur;
      const ch = [];
      const cl = [];
      for (let y = 0; y < H; y += 1) {
        ch.push(new Array(W).fill(" "));
        cl.push(new Array(W).fill(""));
      }
      for (let y = 0; y < H; y += 1) {
        for (let x = 0; x < W; x += 1) {
          if (xs.has(x) || ys.has(y)) continue;
          const isYou = x === you.x && y === you.y;
          if (h01(x, y, 3) < 0.42 || isYou) {
            const r = h01(x, y, 4);
            const alive = isYou || r < keepCur;
            const died = !alive && r < keepPrev;
            ch[y][x] = alive ? "o" : died ? "*" : ".";
            cl[y][x] = alive ? "c" : died ? "d" : "b";
          } else {
            ch[y][x] = ".";
            cl[y][x] = "b";
          }
        }
      }
      for (let i = 0; i < k - 1; i += 1) {
        const cells = g.segs[i];
        const n = i === k - 2 ? trailN : cells.length;
        for (let j = 0; j < n; j += 1) {
          const [x, y, c] = cells[j];
          ch[y][x] = c;
          cl[y][x] = "r";
        }
      }
      for (let i = 0; i < k; i += 1) {
        const q = P[i];
        const lab = "[" + (i + 1) + "] " + q.t;
        const n = i === k - 1 ? Math.max(1, labN) : lab.length;
        for (let j = 0; j < n && j < lab.length; j += 1) {
          const x = q.x - 1 + j;
          if (x < 0 || x >= W) continue;
          ch[q.y][x] = lab[j];
          cl[q.y][x] = j < 3 ? "p" : "t";
        }
      }
      const final = k === 4 && s === 5;
      if (final) {
        "YOU".split("").forEach((c, j) => {
          const x = you.x - 1 + j;
          if (x >= 0 && x < W) {
            ch[you.y][x] = c;
            cl[you.y][x] = "y";
          }
        });
      }
      inst.map.textContent = "";
      inst.map.append(gridFrag(ch, cl, W, H, FP_CLS, "fc-fp__row"));
      // readouts
      const idx = k === 0 ? 0 : s === 5 ? k : k - 1;
      inst.pts.textContent = "";
      inst.pts.append(span("fz-dim", "POINTS  "));
      P.forEach((q, i) => inst.pts.append(span("fz-nw " + (i < k ? "fz-ink" : "fz-faint"), "[" + (i + 1) + "] " + (i < k ? q.t : "--:--") + "  ")));
      inst.big.textContent = "";
      inst.big.append(span("fz-dim fc-fp__bl", "MATCH "), span("fc-fp__bn" + (final ? " fz-inv" : ""), FP_COUNT[idx]));
      const S = clamp(inst.cols - 12, 10, 60);
      const lg = k === 0 ? FP_LOG[0] : lerp(FP_LOG[k - 1], FP_LOG[k], s / 5);
      const nb = Math.round((lg / FP_LOG[0]) * S);
      inst.bar.textContent = "";
      inst.bar.append(span("fz-dim", "LOG  "), span("on", "#".repeat(nb)), span("fz-faint", ".".repeat(S - nb)));
      inst.cnt.textContent = "";
      FP_COUNT.forEach((c, i) => {
        const item = span("fz-nw");
        if (i) item.append(span(i <= idx ? "fz-dim" : "fz-faint", " -> "));
        item.append(span(i === idx ? "fz-b" : i < idx ? "fz-dim" : "fz-faint", c));
        inst.cnt.append(item);
      });
    },
  });

  const POLICY = (() => {
    const A = [
      ["목적", ["이 방침은 회사가 제공하는 서비스와 관련하여 이용자의 개인정보를 어떻게 수집·이용·제공·보관·파기하는지를 정한다."]],
      ["정의", ["① 이 방침에서 사용하는 용어의 뜻은 다음과 같다.", "1. \"이용자\"란 서비스에 접속하여 이 방침에 따라 회사가 제공하는 서비스를 받는 회원 및 비회원을 말한다.", "2. \"행태정보\"란 웹사이트 및 앱 방문 이력, 구매 및 검색 이력 등 이용자의 관심, 흥미, 기호 및 성향 등을 파악하고 분석할 수 있는 온라인상의 이용자 활동정보를 말한다.", "3. \"제휴사\"란 회사와 계약을 맺고 광고, 측정, 분석, 결제, 배송 등 업무를 수행하는 자를 말한다.", "② 이 방침에서 정하지 아니한 용어는 관계 법령 및 일반적인 상관례에 따른다."]],
      ["수집하는 개인정보의 항목", ["① 회사는 회원가입, 서비스 이용, 고객 상담을 위하여 다음의 개인정보를 수집한다.", "1. 필수항목: 이름, 생년월일, 성별, 휴대전화번호, 이메일 주소, 비밀번호", "2. 선택항목: 프로필 사진, 관심 분야, 거주 지역, 직업, 결혼 여부, 자녀 유무", "② 서비스 이용 과정에서 다음의 정보가 자동으로 생성되어 수집될 수 있다.", "1. 기기 정보: 기기 모델명, 운영체제 버전, 화면 해상도, 언어 및 시간대 설정, 광고 식별자", "2. 로그 정보: 접속 일시, IP 주소, 쿠키, 방문 및 이용 기록, 서비스 이용 중 발생한 오류 기록", "3. 위치 정보: 이용자가 기기에서 허용한 경우의 대략적 위치 및 정확한 위치", "4. 행태정보: 다른 웹사이트 및 앱에서의 방문, 검색, 구매, 광고 반응 기록"]],
      ["수집 방법", ["① 회사는 다음의 방법으로 개인정보를 수집한다.", "1. 회원가입 및 서비스 이용 과정에서 이용자가 직접 입력하는 방법", "2. 웹페이지, 앱, 픽셀, 소프트웨어 개발 키트(SDK) 등 자동 수집 장치를 통한 방법", "3. 제휴사로부터 제공받는 방법. 이 경우 회사는 제휴사가 적법한 동의를 받았는지 확인한다."]],
      ["개인정보의 이용 목적", ["① 회사는 수집한 개인정보를 다음의 목적으로 이용한다.", "1. 회원 식별, 본인 확인, 부정 이용 방지 및 비인가 사용 방지", "2. 서비스의 제공, 개선, 신규 서비스 개발 및 이용 통계 분석", "3. 이용자의 관심사에 기반한 맞춤형 콘텐츠 및 맞춤형 광고의 제공", "4. 광고의 노출 빈도 조절, 광고 성과 측정 및 제휴사에 대한 통계 제공", "5. 고객 상담, 분쟁 조정, 민원 처리 및 법령상 의무의 이행"]],
      ["보유 및 이용 기간", ["① 회사는 개인정보의 수집·이용 목적이 달성되면 지체 없이 파기한다. 다만 다음의 경우에는 명시한 기간 동안 보관한다.", "1. 계약 또는 청약철회 등에 관한 기록: 5년", "2. 대금 결제 및 재화 등의 공급에 관한 기록: 5년", "3. 소비자의 불만 또는 분쟁 처리에 관한 기록: 3년", "4. 웹사이트 방문에 관한 기록: 3개월", "② 이용자가 1년 동안 서비스를 이용하지 않은 경우 해당 이용자의 개인정보는 별도로 분리하여 보관한다."]],
      ["제3자 제공", ["① 회사는 이용자의 개인정보를 제5조에서 고지한 범위 내에서 이용하며, 이용자의 사전 동의 없이 이를 넘어 이용하거나 제3자에게 제공하지 않는다.", "② 회사는 이용자가 동의한 경우 별표 1에 적은 자에게 개인정보를 제공한다.", "③ 회사는 법령에 특별한 규정이 있거나 수사기관이 법령에 정해진 절차와 방법에 따라 요청한 경우 개인정보를 제공할 수 있다."]],
      ["처리의 위탁", ["① 회사는 원활한 서비스 제공을 위하여 개인정보 처리 업무를 외부에 위탁할 수 있다.", "② 수탁자와 위탁 업무의 내용은 별표 2와 같으며, 변경이 있는 경우 이 방침을 통하여 알린다."]],
      ["국외 이전", ["① 회사는 서비스 제공, 데이터 저장 및 분석을 위하여 개인정보를 국외에 이전할 수 있다.", "② 이전되는 항목, 이전 국가, 이전 일시 및 방법, 이전받는 자의 보유 기간은 별표 3과 같다."]],
      ["행태정보의 수집·이용 및 거부", ["① 회사는 맞춤형 광고 제공을 위하여 행태정보를 수집·이용한다.", "② 회사는 웹사이트 및 앱에 설치된 자동 수집 장치를 통하여 제휴사의 서비스에서 발생한 행태정보를 받을 수 있다.", "③ 이용자는 기기의 설정 메뉴에서 광고 식별자를 재설정하거나 맞춤형 광고 수신을 거부할 수 있다. 이 경우 일부 서비스 이용이 제한될 수 있다."]],
      ["쿠키 등 자동 수집 장치", ["① 회사는 이용자에게 개별적인 맞춤 서비스를 제공하기 위하여 이용 정보를 저장하고 수시로 불러오는 쿠키를 사용한다.", "② 이용자는 웹 브라우저의 옵션을 설정함으로써 모든 쿠키를 허용하거나, 쿠키가 저장될 때마다 확인을 거치거나, 모든 쿠키의 저장을 거부할 수 있다."]],
      ["개인정보의 파기", ["① 회사는 보유 기간이 경과하거나 처리 목적이 달성된 개인정보를 지체 없이 파기한다.", "② 전자적 파일 형태의 정보는 기록을 재생할 수 없는 기술적 방법을 사용하여 삭제하며, 종이에 출력된 정보는 분쇄하거나 소각한다."]],
      ["이용자의 권리와 행사 방법", ["① 이용자는 언제든지 자신의 개인정보에 대한 열람, 정정, 삭제, 처리정지를 요구할 수 있다.", "② 권리 행사는 서면, 전자우편 등을 통하여 할 수 있으며, 회사는 이에 대하여 지체 없이 조치한다.", "③ 회사는 법령에 따라 요구를 거절할 수 있으며, 이 경우 그 사유를 알린다."]],
      ["안전성 확보 조치", ["① 회사는 개인정보의 안전성 확보를 위하여 내부관리계획의 수립·시행, 접근 권한의 관리, 접속 기록의 보관, 암호화 기술의 적용 등 필요한 조치를 한다."]],
      ["아동의 개인정보", ["① 회사는 만 14세 미만 아동의 개인정보를 처리하기 위하여 법정대리인의 동의가 필요한 경우 그 동의를 받는다."]],
      ["개인정보 보호책임자", ["① 회사는 개인정보 처리에 관한 업무를 총괄하여 책임지는 개인정보 보호책임자를 지정한다.", "② 이용자는 서비스를 이용하면서 발생한 모든 개인정보 보호 관련 문의를 개인정보 보호책임자에게 할 수 있다."]],
      ["방침의 변경", ["① 이 방침은 법령, 정책 또는 보안 기술의 변경에 따라 내용이 추가, 삭제 및 수정될 수 있으며, 변경되는 경우 시행 7일 전부터 공지한다."]],
    ];
    const units = (c) => (c.charCodeAt(0) > 0x2e7f ? 1 : 0.55);
    const wrap = (text, max, indent) => {
      const out = [];
      let line = "";
      let u = 0;
      text.split(" ").forEach((w) => {
        const wu = [...w].reduce((s, c) => s + units(c), 0);
        if (line && u + 0.4 + wu > max) {
          out.push(line);
          line = indent + w;
          u = indent.length * 0.55 + wu;
        } else {
          line += (line ? " " : "") + w;
          u += (line === w ? 0 : 0.4) + wu;
        }
      });
      if (line) out.push(line);
      return out;
    };
    const L = [];
    A.forEach(([title, paras], i) => {
      L.push("제" + (i + 1) + "조(" + title + ")");
      paras.forEach((t) => wrap(t, 27, "   ").forEach((x) => L.push(x)));
    });
    const who = ["광고 측정 파트너", "데이터 분석 파트너", "광고 플랫폼 운영사", "결제 대행사", "본인확인 기관", "클라우드 사업자", "고객 상담 위탁사", "마케팅 대행사", "계열회사", "앱 분석 도구 제공사"];
    const items = ["기기 식별자, 방문 기록", "광고 식별자, 광고 반응 기록", "이메일 주소, 구매 이력", "대략적 위치, 접속 일시", "이름, 휴대전화번호", "관심 분야, 검색 기록", "IP 주소, 쿠키", "결제 정보, 배송지"];
    const why = ["광고 성과 측정", "맞춤형 광고 제공", "서비스 이용 통계", "부정 이용 방지", "결제 처리", "본인 확인", "데이터 보관", "고객 문의 처리"];
    const keep = ["제공 목적 달성 시까지", "회원 탈퇴 시까지", "계약 종료 시까지", "관계 법령에 따른 기간"];
    const annex = [["[별표 1] 개인정보를 제공받는 자", "제공받는 자"], ["[별표 2] 개인정보 처리 위탁 현황", "수탁자"], ["[별표 3] 개인정보의 국외 이전", "이전받는 자"]];
    const TOTAL = 694;
    const tail = ["부칙", "① 이 방침은 2026년 1월 1일부터 시행한다."];
    const notes = [
      ["※ 위 현황은 제휴 계약에 따라 변경될 수 있다.", "※ 변경 시 이 방침을 통하여 알린다.", "※ 제공받는 자의 상세 목록은 고객센터에서 열람할 수 있다.", "※ 이용자는 제3자 제공 동의를 철회할 수 있다."],
      ["※ 위탁 업무의 내용은 계약에 따라 달라질 수 있다.", "※ 회사는 수탁자를 관리·감독한다.", "※ 재위탁이 있는 경우 별도로 알린다.", "※ 위탁 계약 종료 시 수탁자는 정보를 파기한다."],
      ["※ 이전받는 자의 보유 기간은 각 계약에 따른다.", "※ 이전을 원하지 않는 경우 회원 탈퇴를 할 수 있다.", "※ 이 방침은 국문을 정본으로 한다.", "※ 이 방침의 이전 판은 고객센터에서 열람할 수 있다."],
    ];
    let n = 0;
    for (let a = 0; a < annex.length; a += 1) {
      const end = L.length + Math.floor((TOTAL - tail.length - L.length) / (annex.length - a)); // this annex's share
      L.push(annex[a][0]);
      for (let k = 0; L.length + 4 <= end - 1; k += 1) {
        n += 1;
        const h = (x) => Math.floor(h01(n, x, a) * 1000);
        L.push(pad(k + 1) + ". " + annex[a][1] + ": " + who[h(1) % who.length] + " " + String.fromCharCode(65 + (h(2) % 26)) + "사");
        L.push("   항목: " + items[h(3) % items.length]);
        L.push("   목적: " + why[h(4) % why.length]);
        L.push("   보유: " + keep[h(5) % keep.length]);
      }
      for (let j = 0; L.length < end; j += 1) L.push(notes[a][j % 4]);
    }
    L.length = TOTAL - tail.length;
    return L.concat(tail);
  })();
  const WIN = 5;
  const WINDOWS = Math.ceil(POLICY.length / WIN); // 139

  /* ═════════════ consent: 5-line window + minimap of all lines ═════════════ */
  const CON_CLS = { w: "fc-con__w", r: "fc-con__r", u: "fc-con__u", s: "fc-con__s" };
  V.consent = mod({
    mount(box) {
      const L = POLICY.length;
      const f = frame(box, "con", "POLICY · MOCK TEXT", "LINE 001–005 / " + L, {
        label: "694줄의 약관을 5줄 창으로 보여 주는 모의 화면. 끝까지 읽으려면 창을 139번 넘겨야 한다.",
      });
      const main = el("div", "fc-con__main");
      const win = el("div", "fz-con__win fc-con__win");
      win.tabIndex = 0;
      win.setAttribute("aria-label", "약관 창, 5줄");
      const lines = [];
      for (let i = 0; i < WIN; i += 1) {
        const r = el("div", "fc-con__line");
        const ln = span("fc-con__ln fz-dim", "");
        const tx = span("fc-con__tx", "");
        r.append(ln, tx);
        win.append(r);
        lines.push({ r, ln, tx });
      }
      const map = el("div", "fc-con__map");
      map.setAttribute("aria-hidden", "true");
      const meter = el("p", "fc-con__meter");
      const clock = el("p", "fc-con__clock");
      const left = el("div", "fc-con__left");
      left.append(win, meter, clock);
      main.append(left, map);
      const ctl = el("div", "fz-con__ctl fc-con__ctl");
      const agree = el("button", "fz-btn fz-btn--main", "[ 모두 동의 ]");
      agree.type = "button";
      const next = el("button", "fz-btn fz-btn--sub mono", "[ 다음 5줄 ]");
      next.type = "button";
      const cnt = span("fz-con__cnt", "");
      ctl.append(agree, next, cnt);
      const stamp = el("p", "fz-con__stamp is-hidden", "");
      stamp.setAttribute("aria-live", "polite");
      f.body.append(main, ctl, stamp);
      const inst = { f, win, lines, map, meter, clock, agree, next, cnt, stamp, user: 0, auto: 0, off: -1, seen: WIN, agreed: false, acc: 0, mapKey: "", meterKey: "", clockKey: "", t0: -1 };
      const maxOff = L - WIN;
      const cur = () => clamp(inst.user + inst.auto, 0, maxOff);
      next.addEventListener("click", () => {
        inst.user = clamp(cur() + WIN, 0, maxOff) - inst.auto;
      });
      agree.addEventListener("click", () => {
        if (inst.agreed) return;
        inst.agreed = true;
        inst.seen = Math.max(inst.seen, cur() + WIN);
        const d = new Date();
        stamp.textContent = "";
        stamp.append(span("fz-inv fz-b", " AGREED "), span("", "  " + hhmmss(d) + "  ·  읽은 줄 " + inst.seen + " / " + L + "  ·  안 읽은 줄 " + (L - inst.seen)));
        stamp.classList.remove("is-hidden");
        agree.textContent = "[ 동의함 ]";
        agree.setAttribute("aria-pressed", "true");
        inst.mapKey = "";
      });
      inst.onWheel = (e) => {
        const o = cur();
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
        if ((dy < 0 && o <= 0) || (dy > 0 && o >= maxOff)) return;
        e.preventDefault();
        inst.acc += dy;
        const step = Math.trunc(inst.acc / 36);
        if (step) {
          inst.acc -= step * 36;
          inst.user = clamp(o + step, 0, maxOff) - inst.auto;
        }
      };
      win.addEventListener("wheel", inst.onWheel, { passive: false });
      inst.onKey = (e) => {
        const o = cur();
        const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : e.key === "PageDown" ? WIN : e.key === "PageUp" ? -WIN : 0;
        if (!d) return;
        const t = clamp(o + d, 0, maxOff);
        if (t === o) return;
        e.preventDefault();
        inst.user = t - inst.auto;
      };
      win.addEventListener("keydown", inst.onKey);
      inst.cur = cur;
      return inst;
    },
    layout(inst) {
      // minimap: tall strip beside the window, or a short wide strip below it
      const wide = !inst.narrow;
      inst.mw = wide ? 8 : clamp(inst.cols - 4, 12, 56);
      inst.mh = wide ? 24 : 4;
      inst.box.classList.toggle("fc-con--wide", wide);
      const mapPx = wide ? (inst.mw + 5) * inst.cw : 0;
      const avail = inst.W - mapPx - 8 * inst.cw - 28;
      const px = clamp(Math.floor(avail / 28.5), inst.cols < 46 ? 9 : 10, 14);
      inst.f.body.style.setProperty("--fc-tx", px + "px");
      inst.mapKey = "";
      inst.meterKey = "";
    },
    update(inst, p, ctx) {
      const L = POLICY.length;
      inst.auto = reduced() ? 0 : stepOf(p, 0.3, 0.95, 45);
      const off = inst.cur();
      if (off !== inst.off) {
        inst.off = off;
        inst.seen = Math.max(inst.seen, off + WIN);
        inst.lines.forEach((l, i) => {
          l.ln.textContent = pad(off + i + 1, 3);
          l.tx.textContent = POLICY[off + i];
          if (!reduced()) {
            l.r.classList.remove("is-new");
            void l.r.offsetWidth;
            l.r.classList.add("is-new");
          }
        });
        const w = Math.ceil((off + WIN) / WIN);
        inst.f.meta.textContent = "LINE " + pad(off + 1, 3) + "–" + pad(off + WIN, 3) + " / " + L;
        inst.cnt.textContent = "WINDOW " + pad(w, 3) + " / " + WINDOWS;
      }
      // minimap
      const { mw, mh } = inst;
      const mkey = [off, inst.seen, mw, mh, inst.agreed ? 1 : 0].join(":");
      if (mkey !== inst.mapKey) {
        inst.mapKey = mkey;
        const N = mw * mh;
        const frag = document.createDocumentFragment();
        for (let r = 0; r < mh; r += 1) {
          const row = el("div", "fc-con__mrow");
          const a = Math.floor((r * mw * L) / N);
          row.append(span("fz-faint fc-con__mn", inst.narrow ? "" : pad(a + 1, 3) + " "));
          let run = "";
          let rc = "";
          for (let c = 0; c <= mw; c += 1) {
            let k = null;
            if (c < mw) {
              const i = r * mw + c;
              const s0 = Math.floor((i * L) / N);
              const e0 = Math.floor(((i + 1) * L) / N);
              k = s0 < off + WIN && e0 > off ? "w" : e0 <= inst.seen ? "r" : inst.agreed ? "s" : "u";
            }
            if (k !== rc) {
              if (run) row.append(span(rc === "w" ? "fz-inv fc-con__w" : CON_CLS[rc], run));
              run = "";
              rc = k;
            }
            if (c < mw) run += k === "w" ? "@" : k === "r" ? "#" : k === "s" ? "x" : ".";
          }
          frag.append(row);
        }
        inst.map.textContent = "";
        inst.map.append(frag);
      }
      // progress meter
      const S = clamp(inst.cols - 24, 8, 60);
      const nb = Math.ceil((inst.seen / L) * S);
      const pct = Math.floor((inst.seen / L) * 100);
      const key = S + ":" + nb + ":" + inst.seen;
      if (key !== inst.meterKey) {
        inst.meterKey = key;
        inst.meter.textContent = "";
        inst.meter.append(span("fz-dim", "READ "), span("on", "#".repeat(nb)), span("fz-faint", ".".repeat(S - nb)), span("fz-dim", " " + pad(inst.seen, 3) + "/" + L + " " + pad(pct) + "%"));
      }
      // elapsed clock (stopped under reduced motion)
      const now = nowMs(ctx);
      if (inst.t0 < 0) inst.t0 = now;
      const sec = reduced() ? -1 : Math.floor((now - inst.t0) / 1000);
      const left = WINDOWS - Math.ceil((off + WIN) / WIN);
      const ck = sec + ":" + left;
      if (ck !== inst.clockKey) {
        inst.clockKey = ck;
        const t = sec < 0 ? "--:--" : pad(Math.floor(sec / 60)) + ":" + pad(sec % 60);
        inst.clock.textContent = "경과 " + t + "  ·  남은 창 " + left;
      }
    },
    destroy(inst) {
      inst.win.removeEventListener("wheel", inst.onWheel);
    },
  });

  /* ═════════════ checklist: stamped checks, strike-through written in steps, block meters ═════════════ */
  const CHK = [
    ["오늘 5분", [
      ["cookie3p", "브라우저 설정에서 서드파티 쿠키 차단", ["cookies_enabled"]],
      ["geo", "위치 권한을 '앱 사용 중에만'으로 변경", ["permission.geolocation", "timezone"]],
      ["camic", "카메라·마이크 권한이 켜진 앱과 사이트 확인", ["permission.camera", "permission.microphone"]],
      ["adid", "휴대전화 광고 ID 재설정 또는 삭제", []],
      ["gpc", "브라우저의 추적 방지·GPC(Global Privacy Control) 켜기", ["global_privacy_control", "do_not_track"]],
    ]],
    ["이번 주", [
      ["pw", "비밀번호 관리자 도입, 주요 계정에 2단계 인증", []],
      ["apps", "앱별 권한 정리: 연락처·사진·위치·블루투스", []],
      ["ext", "쓰지 않는 브라우저 확장 프로그램 삭제", []],
      ["fp", "핑거프린팅 방지 기능이 있는 브라우저 설정 사용", ["canvas_hash"]],
      ["acct", "쓰지 않는 계정 탈퇴", []],
    ]],
    ["이번 달", [
      ["telco", "통신사에 통신자료 제공내역 열람 요청", []],
      ["clean", "e프라이버시 클린서비스에서 가입 사이트 확인·탈퇴", []],
      ["search", "검색엔진에 내 개인정보가 담긴 결과 삭제 요청", []],
      ["access", "자주 쓰는 서비스에 개인정보 열람·처리정지 요구", []],
    ]],
  ];
  const CHK_KEY = "wa-checklist-v1";
  const CHK_TOTAL = CHK.reduce((s, g) => s + g[1].length, 0);
  const chkLoad = () => new Set(safe(() => JSON.parse(localStorage.getItem(CHK_KEY)), []));
  const chkSave = (set) => safe(() => localStorage.setItem(CHK_KEY, JSON.stringify([...set])), null);
  const ST_X = ["[ ]", "[-]", "[+]", "[x]"];
  const ST_M = [".", ":", "+", "#"];

  V.checklist = mod({
    mount(box) {
      const f = frame(box, "chk", "CHECKLIST", "DONE 00 / " + pad(CHK_TOTAL), {
        label: "개인이 할 수 있는 일 " + CHK_TOTAL + "가지: 오늘 5분, 이번 주, 이번 달.",
      });
      const done = chkLoad();
      const tot = el("p", "fc-chk__tot");
      tot.setAttribute("aria-hidden", "true");
      const grid = el("div", "fc-chk");
      const items = [];
      const timers = new Set();
      const inst = { f, groups: null, items, done, at: 0, tot, timers, wTot: 2 };
      const groups = CHK.map(([title, list]) => {
        const g = el("section", "fc-chk__g");
        const h = el("div", "fc-chk__h");
        const c = span("fc-chk__c mono fz-dim", "");
        const stampEl = span("fc-chk__stamp mono fz-inv", " 완료 ");
        stampEl.setAttribute("aria-hidden", "true");
        const m = el("div", "fc-chk__m mono");
        m.setAttribute("aria-hidden", "true");
        const right = span("fc-chk__r");
        right.append(stampEl, c);
        h.append(span("fc-chk__ht", title), right);
        g.append(h, m);
        const gr = { g, c, m, stampEl, its: [] };
        list.forEach(([id, text, keys]) => {
          const b = el("button", "fc-chk__it");
          b.type = "button";
          const x = span("fc-chk__x mono", "[ ]");
          const body = span("fc-chk__b");
          const t = span("fc-chk__t");
          t.append(span("fc-chk__t0", text));
          const t1 = span("fc-chk__t1", text);
          t1.setAttribute("aria-hidden", "true");
          t.append(t1);
          const live = span("fc-chk__v mono", "");
          body.append(t, live);
          b.append(x, body);
          const it = { id, b, x, live, keys, v: "", st: done.has(id) ? 3 : 0, gr };
          b.setAttribute("aria-pressed", String(it.st === 3));
          b.classList.toggle("is-on", it.st === 3);
          b.addEventListener("click", () => {
            if (done.has(id)) {
              done.delete(id);
              it.st = 0;
              b.classList.remove("is-on", "is-anim");
              b.setAttribute("aria-pressed", "false");
              inst.paint();
            } else {
              done.add(id);
              b.setAttribute("aria-pressed", "true");
              b.classList.add("is-on");
              if (reduced()) {
                it.st = 3;
                inst.paint();
              } else {
                b.classList.remove("is-anim");
                void b.offsetWidth;
                b.classList.add("is-anim");
                it.st = 1;
                inst.paint();
                [2, 3].forEach((s, i) => {
                  const tm = setTimeout(() => {
                    timers.delete(tm);
                    if (done.has(id)) {
                      it.st = s;
                      inst.paint(s === 3 ? gr : null);
                    }
                  }, 80 * (i + 1));
                  timers.add(tm);
                });
              }
            }
            chkSave(done);
          });
          g.append(b);
          items.push(it);
          gr.its.push(it);
        });
        grid.append(g);
        return gr;
      });
      inst.groups = groups;
      f.body.append(tot, grid);
      inst.paint = (stampGroup) => {
        let all = 0;
        const w = inst.wTot;
        const mk = (its, ww) => its.map((i) => ST_M[i.st].repeat(ww)).join("");
        groups.forEach((g) => {
          const n = g.its.filter((i) => i.st === 3).length;
          all += n;
          g.c.textContent = n + " / " + g.its.length;
          g.m.textContent = "[" + mk(g.its, 2) + "]";
          const full = n === g.its.length;
          g.stampEl.classList.toggle("is-full", full);
          if (full && stampGroup === g && !reduced()) {
            g.stampEl.classList.remove("is-stamp");
            void g.stampEl.offsetWidth;
            g.stampEl.classList.add("is-stamp");
          }
          g.its.forEach((i) => {
            if (i.x.textContent !== ST_X[i.st]) i.x.textContent = ST_X[i.st];
          });
        });
        f.meta.textContent = "DONE " + pad(all) + " / " + pad(CHK_TOTAL);
        tot.textContent = "TOTAL [" + mk(items, w) + "] " + pad(all) + "/" + pad(CHK_TOTAL);
      };
      inst.paint();
      return inst;
    },
    layout(inst) {
      inst.wTot = clamp(Math.floor((inst.cols - 18) / CHK_TOTAL), 1, 3);
      inst.paint();
    },
    update(inst, p, ctx) {
      const now = nowMs(ctx);
      if (inst.at && now - inst.at < 1000) return;
      inst.at = now;
      const prof = safe(() => window.COLLECT.profile(), []);
      const map = {};
      prof.forEach((r) => (map[r.k] = r.v));
      inst.items.forEach((it) => {
        if (!it.keys.length) return;
        const v = "지금  " + it.keys.map((k) => k + "=" + (map[k] == null || map[k] === "" ? "—" : map[k])).join("  ");
        if (v !== it.v) {
          it.v = v;
          it.live.textContent = v;
        }
      });
    },
    destroy(inst) {
      inst.timers.forEach((t) => clearTimeout(t));
      inst.timers.clear();
    },
  });

  /* ═════════════ timeline: gaps collapsed, spine drawn as you scroll, typed events ═════════════ */
  const TL = [
    ["2013", "06", "o", "가디언·워싱턴포스트, NSA 프리즘(PRISM) 보도"],
    ["2018", "01", "o", "스트라바 히트맵에서 해외 군사기지 윤곽 드러나"],
    ["2019", "05", "o", "휴먼라이츠워치, 신장 IJOP 앱 역설계 보고서"],
    ["2020", "01", "o", "뉴욕타임스, 클리어뷰 AI 얼굴 검색 보도"],
    ["2022", "07", "#", "헌법재판소, 통신자료 제공 사후통지 부재에 헌법불합치"],
    ["2022", "09", "#", "개인정보위, 구글 692억·메타 308억 원 과징금"],
    ["2024", "09", "#", "네덜란드 감독기구, 클리어뷰 과징금 3,050만 유로"],
    ["2025", "01", "#", "개인정보위, 구글·메타 행정소송 승소 발표"],
    ["2025", "04", "o", "SK텔레콤 해킹, 유심 인증키 등 25종 유출"],
    ["2025", "08", "#", "개인정보위, SK텔레콤 과징금 1,347억 9,100만 원"],
    ["2025", "11", "o", "쿠팡, 회원 계정 3,370만 개 정보 노출 발표"],
    ["2026", "06", "#", "개인정보위, 쿠팡 과징금 6,246억 8,100만 원"],
  ];
  const TL_DOT = {
    o: ["   ", " . ", "(.)", "(o)"],
    "#": ["   ", "[ ]", "[+]", "[#]"],
    g: [" ", ":", ":", ":"],
  };
  const TL_Y0 = 2013;
  const TL_Y1 = 2026;

  V.timeline = mod({
    mount(box) {
      const f = frame(box, "tl", "2013 — 2026", "o 사건·보도   # 결정·처분", {
        label: "이 기사에 나온 사건과 결정 12건, 2013년 6월 프리즘 보도부터 2026년 6월 쿠팡 과징금까지.",
      });
      const strip = el("div", "fc-tl__strip");
      strip.setAttribute("aria-hidden", "true");
      const list = el("ol", "fc-tl");
      const rows = [];
      const mkRow = (type, year, month, text, yEnd, nextGap) => {
        const li = el("li", "fc-tl__r" + (type === "g" ? " is-gap" : type === "#" ? " is-rule" : ""));
        const y = span("fc-tl__y", year);
        const m = span("fc-tl__m fz-dim", month);
        const k = span("fc-tl__k");
        const dot = span("fc-tl__dot", TL_DOT[type][3]);
        const stem = span("fc-tl__stem fz-faint", (nextGap ? ":\n" : "|\n").repeat(14));
        k.append(dot, stem);
        const t = span("fc-tl__t");
        const t0 = span("", text);
        const t1 = span("fc-tl__hid", "");
        t.append(t0, t1);
        li.append(y, m, k, t);
        if (type === "g") li.setAttribute("aria-hidden", "true");
        list.append(li);
        const r = { li, y, m, dot, stem, t0, t1, type, text, yEnd, year, month, key: "", chars: [...text] };
        rows.push(r);
        return r;
      };
      let gapStart = 0;
      for (let yr = TL_Y0; yr <= TL_Y1; yr += 1) {
        const evs = TL.filter((e) => +e[0] === yr);
        if (!evs.length) {
          if (!gapStart) gapStart = yr;
          continue;
        }
        if (gapStart) {
          const lab = gapStart === yr - 1 ? String(gapStart) : gapStart + "–" + (yr - 1);
          mkRow("g", "", "", lab, yr - 1, true);
          gapStart = 0;
        }
        evs.forEach((e, i) => mkRow(e[2], i === 0 ? String(yr) : "", "." + e[1], e[3], yr, false));
      }
      // stem of a row runs into the next row; the last row has none
      rows.forEach((r, i) => {
        const nx = rows[i + 1];
        r.stem.textContent = nx ? ((nx.type === "g" || r.type === "g") ? ":\n" : "|\n").repeat(14) : "";
      });
      f.body.append(strip, list);
      return { f, rows, strip, stripKey: "", cur: -1 };
    },
    layout(inst) {
      inst.cw2 = inst.cols >= 50 ? 3 : 2;
      inst.stripKey = "";
      inst.sKey = "";
    },
    update(inst, p) {
      const R = inst.rows.length;
      const v = clamp((p - 0.1) / 0.5, 0, 1) * R;
      let yr = TL_Y0 - 1;
      inst.rows.forEach((r, i) => {
        const t = v - i;
        // stem of the previous row grows into this row
        if (i > 0) {
          const pr = inst.rows[i - 1];
          const sp = t >= 0.35 ? 4 : t < 0 ? 0 : Math.floor((t / 0.35) * 4);
          if (pr.stemN !== sp) {
            pr.stemN = sp;
            pr.stem.style.clipPath = "inset(0 0 " + (100 - sp * 25) + "% 0)";
          }
        }
        const d = t < 0.25 ? 0 : t < 0.4 ? 1 : t < 0.6 ? 2 : 3;
        const n = t < 0.3 ? 0 : t >= 1 ? r.chars.length : Math.floor(((t - 0.3) / 0.7) * r.chars.length);
        const key = (t < 0 ? -1 : 0) + ":" + d + ":" + n;
        if (key === r.key) {
          if (d >= 1) yr = r.yEnd;
          return;
        }
        r.key = key;
        r.li.classList.toggle("is-hidden", t < 0);
        r.dot.textContent = TL_DOT[r.type][d];
        r.dot.classList.toggle("is-ink", d === 3);
        r.y.classList.toggle("is-hidden", d === 0);
        r.m.classList.toggle("is-hidden", d === 0);
        r.t0.textContent = r.chars.slice(0, n).join("");
        r.t1.textContent = r.chars.slice(n).join("");
        if (d >= 1) yr = r.yEnd;
      });
      // the last row has no stem below it; row 0 stem handled above (i > 0)
      // density strip: events (o) and decisions (#) per year, filled as the spine reaches that year
      const key = yr + ":" + inst.cw2;
      if (key === inst.stripKey) return;
      inst.stripKey = key;
      const cw = inst.cw2;
      const years = [];
      for (let y = TL_Y0; y <= TL_Y1; y += 1) years.push(y);
      const cell = (s) => s.padEnd(cw, " ");
      const mkLine = (lab, kind) => {
        const line = el("div", "fc-tl__sl");
        line.append(span("fz-dim", lab + " "));
        years.forEach((y) => {
          const n = TL.filter((e) => +e[0] === y && e[2] === kind).length;
          const on = n > 0 && y <= yr;
          line.append(span(on ? (y === yr ? "fz-inv fz-b" : "fz-b") : "fz-faint", cell(n > 0 && y <= yr ? String(n) : ".")));
        });
        return line;
      };
      const yl = el("div", "fc-tl__sl");
      yl.append(span("fz-dim", "  "));
      years.forEach((y, i) => {
        const show = cw >= 3 || i % 2 === 0;
        yl.append(span(y <= yr ? "fz-ink" : "fz-faint", cell(show ? String(y).slice(2) : "")));
      });
      inst.strip.textContent = "";
      inst.strip.append(mkLine("o", "o"), mkLine("#", "#"), yl);
    },
  });
})();
