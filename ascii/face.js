/* The reader's face, read while the webcam is live. One pipeline:
   · MediaPipe Face Landmarker (478 points + 52 blendshapes + head pose) every frame → where the face is, which way the head
     and the eyes point, blinks, expression
   · face-api AgeGenderNet on the face crop MediaPipe found, about once a second → apparent age and gender
   Libraries and models are served from assets/models (no CDN) and fetched on first use. Frames stay in this tab. */
(() => {
  "use strict";
  const F = {
    state: "idle", // idle | loading | ready | face | error
    err: "",
    box: null, // normalised {x,y,w,h} of the face in the video
    yaw: 0, pitch: 0, roll: 0, // degrees
    gaze: { x: 0, y: 0 }, // -1..1, from the eye blendshapes
    blink: 0, // 0..1 now
    blinks: 0, blinkRate: 0, // count since the face was first seen, per minute
    smile: 0, mouth: 0, brow: 0,
    lookAway: false, lookAwayMs: 0,
    age: null, gender: "", prob: 0,
    lm: null, // Float32Array of 478*3 (normalised x,y,z)
    seenAt: 0, ms: 0,
  };
  let landmarker = null;
  let loading = null;
  let lastVT = -1;
  let busyAG = false;
  let lastAG = 0;
  let blinkOpen = true;
  let awaySince = 0;
  const ages = [];
  const crop = document.createElement("canvas");
  crop.width = 112;
  crop.height = 112;
  const cx = crop.getContext("2d");

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error("script " + src));
      document.head.append(s);
    });
  }
  function load() {
    if (loading) return loading;
    F.state = "loading";
    loading = (async () => {
      const mp = await import("../assets/models/mp/vision_bundle.mjs");
      const fileset = await mp.FilesetResolver.forVisionTasks("assets/models/mp/wasm");
      const mk = (delegate) =>
        mp.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: "assets/models/mp/face_landmarker.task", delegate },
          runningMode: "VIDEO",
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        });
      try {
        landmarker = await mk("GPU");
      } catch (e) {
        landmarker = await mk("CPU");
      }
      F.state = "ready";
      // age / gender: loaded after the landmarks work, so a failure here never costs the face tracking
      try {
        await loadScript("assets/models/face-api.js");
        const tf = window.faceapi.tf;
        let ok = false;
        for (const be of ["webgl", "cpu"]) {
          try { ok = await tf.setBackend(be); } catch (e) { ok = false; }
          if (ok) break;
        }
        await tf.ready();
        await window.faceapi.nets.ageGenderNet.loadFromUri("assets/models");
        F.ag = true;
      } catch (e) {
        F.ag = false;
      }
    })().catch((e) => {
      F.state = "error";
      F.err = String((e && e.message) || e);
    });
    return loading;
  }

  async function estimateAG(video) {
    if (!F.ag || busyAG || !F.box) return;
    busyAG = true;
    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const b = F.box;
      const side = Math.max(b.w * vw, b.h * vh) * 1.25;
      const mx = (b.x + b.w / 2) * vw;
      const my = (b.y + b.h / 2) * vh;
      cx.drawImage(video, mx - side / 2, my - side / 2, side, side, 0, 0, 112, 112);
      const r = await window.faceapi.nets.ageGenderNet.predictAgeAndGender(crop);
      if (r) {
        const one = Array.isArray(r) ? r[0] : r;
        ages.push(one.age);
        if (ages.length > 12) ages.shift();
        F.age = ages.reduce((a, c) => a + c, 0) / ages.length;
        F.gender = one.gender;
        F.prob = one.genderProbability;
      }
    } catch (e) {
      F.ag = false;
    }
    busyAG = false;
  }

  const EULER = (m) => {
    // column-major 4x4 → yaw/pitch/roll (degrees)
    const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
    const pitch = Math.atan2(-r21, r22);
    const yaw = Math.asin(Math.max(-1, Math.min(1, r20)));
    const roll = Math.atan2(-m[4], m[5]);
    void r00; void r10;
    return [yaw * 57.2958, pitch * 57.2958, roll * 57.2958];
  };

  // called every frame by main.js; cheap when the webcam is off
  F.tick = (now) => {
    const Cm = window.ASCII.Cam;
    const live = Cm && Cm.state === "live" && Cm.video && Cm.video.readyState >= 2 && Cm.video.videoWidth > 0;
    if (!live) {
      if (F.state === "face" || F.state === "ready") {
        F.state = "idle";
        F.box = null;
        F.lm = null;
      }
      return;
    }
    if (F.state === "idle") load();
    if (!landmarker || (F.state !== "ready" && F.state !== "face")) return;
    const v = Cm.video;
    if (v.currentTime === lastVT) return;
    lastVT = v.currentTime;
    const t0 = performance.now();
    let res = null;
    try {
      res = landmarker.detectForVideo(v, t0);
    } catch (e) {
      return;
    }
    F.ms = Math.round(performance.now() - t0);
    const L = res && res.faceLandmarks && res.faceLandmarks[0];
    if (!L) {
      F.state = "ready";
      F.box = null;
      F.lm = null;
      return;
    }
    if (!F.seenAt) F.seenAt = now;
    F.state = "face";
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    if (!F.lm) F.lm = new Float32Array(L.length * 3);
    for (let i = 0; i < L.length; i += 1) {
      const p = L[i];
      F.lm[i * 3] = p.x;
      F.lm[i * 3 + 1] = p.y;
      F.lm[i * 3 + 2] = p.z;
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
    F.box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const m = res.facialTransformationMatrixes && res.facialTransformationMatrixes[0];
    if (m && m.data) {
      const [yw, pt, rl] = EULER(m.data);
      F.yaw = yw;
      F.pitch = pt;
      F.roll = rl;
    }
    const bs = {};
    const cats = res.faceBlendshapes && res.faceBlendshapes[0] && res.faceBlendshapes[0].categories;
    if (cats) for (const c of cats) bs[c.categoryName] = c.score;
    const g = (k) => bs[k] || 0;
    F.blink = (g("eyeBlinkLeft") + g("eyeBlinkRight")) / 2;
    F.smile = (g("mouthSmileLeft") + g("mouthSmileRight")) / 2;
    F.mouth = g("jawOpen");
    F.brow = (g("browInnerUp") + g("browOuterUpLeft") + g("browOuterUpRight")) / 3;
    F.gaze.x = (g("eyeLookOutLeft") + g("eyeLookInRight") - g("eyeLookInLeft") - g("eyeLookOutRight")) / 2;
    F.gaze.y = (g("eyeLookDownLeft") + g("eyeLookDownRight") - g("eyeLookUpLeft") - g("eyeLookUpRight")) / 2;
    if (blinkOpen && F.blink > 0.55) { blinkOpen = false; F.blinks += 1; }
    else if (!blinkOpen && F.blink < 0.3) blinkOpen = true;
    F.blinkRate = F.seenAt ? Math.round((F.blinks / Math.max(10000, now - F.seenAt)) * 60000) : 0;
    // looking away: head turned, or the eyes pointing well off the screen
    const off = Math.abs(F.yaw) > 28 || Math.abs(F.pitch) > 24 || Math.abs(F.gaze.x) > 0.5;
    if (off) {
      if (!awaySince) awaySince = now;
      F.lookAwayMs = now - awaySince;
    } else {
      awaySince = 0;
      F.lookAwayMs = 0;
    }
    F.lookAway = F.lookAwayMs > 1800;
    if (now - lastAG > 1000) {
      lastAG = now;
      estimateAG(v);
    }
  };

  F.label = () => {
    if (F.state !== "face" || F.age == null) return "";
    return (F.gender === "male" ? "남성" : "여성") + " " + Math.round(F.prob * 100) + "% · " + Math.round(F.age) + "세";
  };
  F.pose = () => (F.state === "face" ? "yaw " + Math.round(F.yaw) + "° pitch " + Math.round(F.pitch) + "°" : "");
  window.ASCII.Face = F;
})();
