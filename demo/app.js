import { FilesetResolver, PoseLandmarker } from "./vendor/vision_bundle.mjs";
import { bigFile, SIZES } from "./assets.js";
import { SqModel } from "./model.js";
import { RepJudge, RULES } from "./judge.js?v=fold1";

/* ================= Config ================= */
const CFG = {
  modelPath: "models/pose_landmarker_full.task",
  wasmPath: "./vendor/wasm/",

  minVis: 0.35, // drawing only; judging rules live in judge.js
};

/* BlazePose landmark indices */
const LM = {
  NOSE: 0, LSH: 11, RSH: 12, LE: 13, RE: 14, LW: 15, RW: 16,
  LHIP: 23, RHIP: 24, LK: 25, RK: 26, LA: 27, RA: 28, LFOOT: 31, RFOOT: 32,
};
const SKELETON = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32],
];

/* ================= DOM ================= */
const $ = (id) => document.getElementById(id);
const el = {
  statusPill: $("statusPill"), statusText: $("statusText"),
  startScreen: $("startScreen"), startBtn: $("startBtn"),
  badge: $("formBadge"), badgeIcon: $("badgeIcon"), badgeText: $("badgeText"),
  repsPill: $("repsPill"), repCount: $("repCount"),
  lastRep: $("lastRep"), lastRepText: $("lastRepText"),
  stage: $("stage"), view: $("view"),
  verdictLabel: $("verdictLabel"), verdictSub: $("verdictSub"),
  confNum: $("confNum"), confFill: $("confFill"),
  kneeAngleVal: $("kneeAngleVal"), hipAngleVal: $("hipAngleVal"),
  torsoAngleVal: $("torsoAngleVal"), valgusVal: $("valgusVal"),
  kneeMeter: $("kneeMeter"), hipMeter: $("hipMeter"),
  torsoMeter: $("torsoMeter"), valgusMeter: $("valgusMeter"),
  bodyState: $("bodyState"), poseQuality: $("poseQuality"),
  bufCount: $("bufCount"), fpsVal: $("fpsVal"),
  dbgPhase: $("dbgPhase"), dbgFold: $("dbgFold"), dbgLines: $("dbgLines"),
  dbgRise: $("dbgRise"), dbgLast: $("dbgLast"), copyLog: $("copyLog"), logNote: $("logNote"),
};
const ctx = el.view.getContext("2d");

/* ================= State ================= */
const state = {
  running: false,
  landmarker: null,
  video: null,

  judge: null,
  angles: null,
  verdict: null,           // 'good' | 'bad' | null
  hint: null,              // live coaching message
  prob: null,
  frontal: true,
  lastVideoTime: -1,
  lastRepResult: null,
  lastRepHideT: 0,
  log: [],                 // the last ~40 s of what the counter saw, for "copy log"
  dbgT: 0,

  // perf
  fps: 0, lastT: 0, fpsAcc: 0, fpsN: 0,
};

/* ================= Model ================= */
let sqModel = null;

async function loadAssets() {
  setStatus("تحميل ملفات MediaPipe…", "load");
  const fileset = await FilesetResolver.forVisionTasks(CFG.wasmPath);

  // Fetch the two big files ourselves. MediaPipe would download the model with no
  // timeout and no retry, which is why the page could hang on "تحميل موديل Pose".
  const wasmFile = "vendor/wasm/" + fileset.wasmBinaryPath.split("/").pop();
  const got = [0, 0], total = (SIZES[wasmFile] ?? 0) + SIZES[CFG.modelPath];
  const progress = (i) => (bytes) => {
    got[i] = bytes;
    const pct = Math.floor(((got[0] + got[1]) / total) * 100);
    setStatus(`تحميل الموديل ${pct}%`, "load");
    el.startBtn.textContent = `تحميل الموديل ${pct}%`;
  };
  const [wasm, model] = await Promise.all([
    SIZES[wasmFile] ? bigFile(wasmFile, progress(0)) : null,
    bigFile(CFG.modelPath, progress(1)),
  ]);
  if (wasm) fileset.wasmBinaryPath = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));

  setStatus("تشغيل موديل Pose…", "load");
  el.startBtn.textContent = "بيشغّل الموديل…";
  const create = (delegate) => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    runningMode: "VIDEO",
    outputSegmentationMasks: false,
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  try {
    state.landmarker = await create("GPU");
  } catch (e) {
    console.warn("GPU delegate unavailable, using CPU", e);
    state.landmarker = await create("CPU");
  }

  setStatus("تحميل موديل الحكم…", "load");
  sqModel = new SqModel();
  await sqModel.load("./models/squat-model/model.json");
  state.judge = new RepJudge(sqModel);

  el.startBtn.disabled = false;
  el.startBtn.textContent = "افتح الكاميرا وابدأ";
  setStatus("جاهز", "online");
}

/* ================= Camera ================= */
async function startCamera() {
  let stream = null;
  try {
    el.startBtn.disabled = true;
    el.startBtn.textContent = "بانتظار إذن الكاميرا…";
    setStatus("بانتظار إذن الكاميرا…", "load");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("افتح الصفحة عبر localhost أو HTTPS للسماح باستخدام الكاميرا.");
    }
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      audio: false,
    });
    const video = document.createElement("video");
    video.srcObject = stream; video.muted = true; video.playsInline = true;
    await new Promise((res) => (video.onloadedmetadata = res));
    await video.play();
    state.video = video;
    el.startScreen.classList.add("hidden");
    el.badge.classList.remove("hidden");
    el.repsPill.classList.remove("hidden");
    state.running = true;
    setStatus("الكاميرا تعمل", "online");
    requestAnimationFrame(loop);
  } catch (e) {
    stream?.getTracks().forEach((track) => track.stop());
    el.startBtn.disabled = false;
    el.startBtn.textContent = "حاول تاني";
    const cameraErrors = {
      NotAllowedError: "تم رفض الإذن. فعّل الكاميرا من إعدادات الموقع بجوار عنوان الصفحة ثم حاول تاني.",
      NotFoundError: "مش لاقي كاميرا متصلة بالجهاز.",
      NotReadableError: "الكاميرا مشغولة في تطبيق تاني. اقفل التطبيق التاني وحاول تاني.",
    };
    setStatus("مشكلة في الكاميرا: " + (cameraErrors[e.name] || e.message), "error");
  }
}

/* ================= Main loop ================= */
function loop() {
  if (!state.running) return;
  const v = state.video;
  // the screen refreshes faster than the camera: only process new camera frames
  if (v.readyState < 2 || v.currentTime === state.lastVideoTime) { requestAnimationFrame(loop); return; }
  state.lastVideoTime = v.currentTime;

  const now = performance.now();
  // fps
  if (state.lastT) {
    state.fpsAcc += now - state.lastT; state.fpsN++;
    if (state.fpsN >= 15) {
      state.fps = 1000 / (state.fpsAcc / state.fpsN);
      state.fpsAcc = 0; state.fpsN = 0;
      el.fpsVal.textContent = state.fps.toFixed(0);
    }
  }
  state.lastT = now;

  const res = state.landmarker.detectForVideo(v, now);
  const lms2d = res?.landmarks?.[0];       // normalized image coords → drawing + angles/model

  // video frame (mirrored)
  const vw = v.videoWidth || 1280, vh = v.videoHeight || 720;
  if (el.view.width !== vw || el.view.height !== vh) { el.view.width = vw; el.view.height = vh; }
  // the box takes the camera's shape (portrait on phones, changes on rotation)
  const shape = `${vw} / ${vh}`;
  if (el.stage.dataset.shape !== shape) { el.stage.dataset.shape = shape; el.stage.style.aspectRatio = shape; }
  ctx.save();
  ctx.scale(-1, 1); ctx.translate(-vw, 0);
  ctx.drawImage(v, 0, 0, vw, vh);
  ctx.restore();

  if (!lms2d) {
    onNoPose(now);
    requestAnimationFrame(loop);
    return;
  }

  const q = poseQuality(lms2d);
  updateQualityEl(q);
  drawSkeleton(lms2d, state.angles?.bentSide ?? "L");

  if (state.judge.visibilityProblem(lms2d)) {
    if (state.judge.miss(now)) showMissed("lost", now);
    logFrame(now, null, "legs");
    state.verdict = null; state.prob = null; state.hint = "legs";
    updateStatusUI(now);
    requestAnimationFrame(loop);
    return;
  }

  const r = state.judge.update(lms2d, vw / vh, now);
  r.angles.bentSide = r.angles.kneeL <= r.angles.kneeR ? "L" : "R";
  state.angles = r.angles;
  state.verdict = r.verdict;
  state.prob = r.prob;
  state.frontal = r.frontal;
  state.hint = r.hint ?? (!r.ready ? "wait" : !r.active && !r.frontal ? "face" : null);
  updateAngleUI(r.angles, r.frontal, r.active);
  if (r.rep) showRep(r.rep, now);
  else if (r.missed) showMissed(r.missed, now);
  logFrame(now, r, r.rep ? "rep:" + r.rep.result : r.missed ? "missed:" + r.missed : null);
  updateDebugUI(r, now);

  updateStatusUI(now);
  requestAnimationFrame(loop);
}

function onNoPose(now) {
  if (state.judge.miss(now)) showMissed("lost", now);
  logFrame(now, null, "no_pose");
  state.verdict = null; state.prob = null; state.hint = "none";
  el.bodyState.textContent = "مش شايفينك";
  updateStatusUI(now);
}

const REP_ERRORS = {
  valgus: "الركبة بتدخل لجوه، افتح ركبك",
  shallow: "النزول ناقص، انزل أكتر",
};

// why a movement was not counted: the page always says it, so nothing feels random
const MISSED = {
  shallow: "ما اتعدتش: انزل أكتر",
  no_drop: "ما اتعدتش: وسطك ما نزلش",
  feet: "ما اتعدتش: رجلك اترفعت من الأرض",
  no_stand: "ما اتعدتش: اقف على آخرك بعد كل عدّة",
  lost: "ما اتعدتش: رجلك خرجت من الصورة",
};

function showMissed(why, now) {
  state.lastRepResult = "missed";
  state.lastRepHideT = now + 3000;
  el.lastRep.classList.remove("hidden", "good", "bad");
  el.lastRepText.textContent = MISSED[why] ?? "ما اتعدتش";
  el.dbgLast.textContent = MISSED[why] ?? why;
}

/* ================= diagnostics ================= */
const PHASES = { wait: "مستني تقف معتدل", up: "واقف، جاهز", down: "في عدّة" };

function logFrame(now, r, event) {
  const g = r?.legs;
  const f = (x) => (x == null ? null : Math.round(x * 100) / 100);
  state.log.push([Math.round(now), r ? r.phase : null, f(g?.foldL), f(g?.foldR), f(g?.rise),
    g ? +g.upright : null, f(g?.stand), f(g?.start), f(g?.attempt), event]);
  while (state.log.length && now - state.log[0][0] > 40000) state.log.shift();
}

function updateDebugUI(r, now) {
  if (now - state.dbgT < 120) return;   // ~8 times a second is plenty to read
  state.dbgT = now;
  const g = r.legs, n = (x) => x.toFixed(2);
  el.dbgPhase.textContent = PHASES[r.phase] ?? r.phase;
  el.dbgFold.textContent = `${n(g.foldL)} / ${n(g.foldR)}`;
  el.dbgLines.textContent = `${n(g.stand)} / ${n(g.start)}`;
  el.dbgRise.textContent = g.rise > state.judge.r.footRise ? "أيوه" : "لأ";
}

async function copyLog() {
  const text = JSON.stringify({
    v: 1, fps: Math.round(state.fps || 0), reps: state.judge?.reps ?? 0, ua: navigator.userAgent,
    cols: ["t", "phase", "foldL", "foldR", "rise", "upright", "stand", "start", "attempt", "event"],
    rows: state.log,
  });
  let ok = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch { ok = false; } finally { ta.remove(); }
  }
  el.logNote.textContent = ok
    ? `اتنسخ (${state.log.length} فريم). ابعته في الشات`
    : "النسخ ما اشتغلش على المتصفح ده";
}
el.copyLog.addEventListener("click", copyLog);

function showRep(rep, now) {
  el.repCount.textContent = state.judge.reps;
  el.bufCount.textContent = `${state.judge.good} / ${state.judge.reps}`;
  const text = {
    good: "صح ✓",
    bad: "غلط ✗ — " + rep.errors.map((e) => REP_ERRORS[e]).join(" + "),
    unsure: "العمق كويس، بس لف وواجه الكاميرا عشان أحكم على الركبة",
  }[rep.result];
  state.lastRepResult = rep.result;
  state.lastRepHideT = now + 3500;
  el.lastRep.classList.remove("hidden", "good", "bad");
  if (rep.result !== "unsure") el.lastRep.classList.add(rep.result);
  el.lastRepText.textContent = `عدة ${rep.n}: ${text}`;
  el.dbgLast.textContent = `اتعدت (${rep.result === "good" ? "صح" : rep.result === "bad" ? "غلط" : "مش متأكد"})`;
}

/* ================= Drawing ================= */
function poseQuality(lms) {
  const need = [LM.LSH, LM.RSH, LM.LHIP, LM.RHIP, LM.LK, LM.RK, LM.LA, LM.RA];
  let s = 0;
  for (const i of need) s += lms[i]?.visibility ?? 0;
  return s / need.length;
}

function drawSkeleton(lms, activeSide) {
  const vw = el.view.width, vh = el.view.height;
  const P = (i) => ({ x: (1 - lms[i].x) * vw, y: lms[i].y * vh, vis: lms[i].visibility ?? 1 });
  ctx.lineWidth = Math.max(3, vw / 320);
  ctx.lineCap = "round";
  for (const [a, b] of SKELETON) {
    const pa = P(a), pb = P(b);
    if (pa.vis < CFG.minVis || pb.vis < CFG.minVis) continue;
    ctx.strokeStyle = "rgba(255,255,255,.78)";
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  for (let i = 0; i < 33; i++) {
    const p = P(i);
    if (p.vis < CFG.minVis) continue;
    const isKnee = i === LM.LK || i === LM.RK;
    const isHip = i === LM.LHIP || i === LM.RHIP;
    ctx.fillStyle = isKnee
      ? (activeSide === (i === LM.LK ? "L" : "R") ? "#22c55e" : "#ffffff")
      : isHip ? "#a855f7" : "#ffffff";
    ctx.beginPath(); ctx.arc(p.x, p.y, isKnee || isHip ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

/* ================= UI updates ================= */
function setStatus(text, kind) {
  el.statusText.textContent = text;
  el.statusPill.classList.toggle("online", kind === "online");
  el.statusPill.classList.toggle("error", kind === "error");
}

function updateQualityEl(q) {
  if (q >= 0.8) el.poseQuality.textContent = "ممتاز";
  else if (q >= 0.6) el.poseQuality.textContent = "مقبول";
  else if (q > 0.05) el.poseQuality.textContent = "ضعيف — ظهر قدام الكاميرا بالكامل";
  else el.poseQuality.textContent = "—";
  el.bodyState.textContent = q > CFG.minVis ? "موجود في الكادر" : "مش شايفينك";
}

function pct(v, lo, hi) { return Math.round(Math.min(100, Math.max(0, (v - lo) / (hi - lo) * 100))); }

function updateAngleUI(a, frontal, active) {
  const fmt = (x) => (x == null || !isFinite(x)) ? "—" : Math.round(x) + "°";
  el.kneeAngleVal.textContent = fmt(a.knee);
  el.hipAngleVal.textContent = fmt(a.hip);
  el.torsoAngleVal.textContent = fmt(a.torso);
  el.valgusVal.textContent = frontal && isFinite(a.ratio) ? a.ratio.toFixed(2) : "—";

  el.kneeMeter.style.width = pct(a.knee, 60, 180) + "%";
  el.hipMeter.style.width = pct(a.hip, 60, 180) + "%";
  el.torsoMeter.style.width = pct(a.torso, 0, 70) + "%";
  el.valgusMeter.style.width = pct(a.ratio, 0.4, 1.6) + "%";

  // color the valgus meter red when below threshold
  const badValgus = active && frontal && a.ratio < RULES.valgus;
  el.valgusMeter.classList.toggle("bad-fill", badValgus);

  const depthOk = a.knee <= RULES.kneeDepth;
  el.kneeAngleVal.style.color = depthOk ? "#4ade80" : "#f1f5f9";
  el.valgusVal.style.color = badValgus ? "#f87171" : "#4ade80";
}

const HINTS = {
  wait: "اقف معتدل وثابت عشان نبدأ العد",
  none: "مش شايفك، قف قدام الكاميرا",
  legs: "ارجع لورا لحد ما رجلك كلها تبان",
  face: "لف وواجه الكاميرا",
  valgus: "افتح ركبك لبره",
  deeper: "انزل أكتر",
};

function updateStatusUI(now) {
  const v = state.verdict, hint = HINTS[state.hint];
  el.badge.className = "badge " + (v ?? "idle");
  el.badgeIcon.textContent = v === "good" ? "✓" : v === "bad" ? "✗" : "•";
  el.badgeText.textContent = hint ?? (v === "good" ? "أداء صح" : "جاهز، ابدأ السكوات");
  el.stage.className = "stage " + (v ?? "");
  el.verdictLabel.className = "verdict-label " + (v ?? "");
  el.verdictLabel.textContent = v === "good" ? "صح" : v === "bad" ? "غلط" : "—";
  el.verdictSub.textContent = hint ?? (v === "good" ? "كمل كده" : "في انتظار بداية التمرين");

  const p = state.prob == null ? null : Math.round(state.prob * 100);
  el.confNum.textContent = p == null ? "—" : p + "%";
  el.confFill.style.width = (p ?? 0) + "%";
  el.confFill.style.background = p >= 50
    ? "linear-gradient(90deg,#16a34a,#4ade80)"
    : "linear-gradient(90deg,#b91c1c,#f87171)";

  if (state.lastRepResult && now > state.lastRepHideT) {
    el.lastRep.classList.add("hidden");
    state.lastRepResult = null;
  }
}

/* ================= boot ================= */
// before the model is ready the button is a retry: a stall must never dead-end
el.startBtn.addEventListener("click", () => (state.judge ? startCamera() : location.reload()));
loadAssets().catch((e) => {
  console.error(e);
  setStatus("التحميل ما كملش، اتأكد من النت وحاول تاني", "error");
  el.startBtn.disabled = false;
  el.startBtn.textContent = "حاول تاني";
});
