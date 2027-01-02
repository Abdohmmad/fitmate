/**
 * The squat camera check, as a component any screen can start and stop.
 *
 * It runs the same model and the same rep judge as the original demo page
 * (model.js, judge.js). Only the drawing and the messages are different.
 */
import { FilesetResolver, PoseLandmarker } from "./vendor/vision_bundle.mjs";
import { bigFile, SIZES } from "./assets.js";
import { SqModel, LM } from "./model.js";
import { RepJudge } from "./judge.js";
import { t } from "./i18n.js";
import { paint } from "./fx.js";

const at = (path) => new URL("./" + path, import.meta.url).href;
const POSE_MODEL = "models/pose_landmarker_full.task";
const BONES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32],
];
const JOINTS = [LM.LSH, LM.RSH, LM.LHIP, LM.RHIP, LM.LK, LM.RK, LM.LA, LM.RA];
const RED = "#ff6b6b"; // wrong is red and correct is --good in every theme

const HINTS = {
  wait: t("Stand tall and still to start"),
  none: t("I can't see you. Step in front of the camera"),
  legs: t("Step back until your feet are in the picture"),
  face: t("Turn to face the camera"),
  valgus: t("Push your knees out"),
  deeper: t("Go lower"),
};
const MISSED = {
  shallow: t("Not counted: go lower"),
  no_drop: t("Not counted: your hips did not drop"),
  feet: t("Not counted: a foot left the floor"),
  no_stand: t("Not counted: stand up fully after each rep"),
  lost: t("Not counted: your legs left the picture"),
};
const ERRORS = { valgus: t("push your knees out"), shallow: t("go lower") };

/* ---------- loading (once, shared by every session) ---------- */
let loading = null;
export function loadModel(onProgress = () => {}) {
  progress = onProgress;
  loading ??= load().catch((e) => { loading = null; throw e; });
  return loading;
}
let progress = () => {};

async function load() {
  const fileset = await FilesetResolver.forVisionTasks(at("vendor/wasm").replace(/\/$/, ""));
  const wasmFile = "vendor/wasm/" + fileset.wasmBinaryPath.split("/").pop();
  const got = [0, 0], total = (SIZES[wasmFile] ?? 0) + SIZES[POSE_MODEL];
  const part = (i) => (bytes) => { got[i] = bytes; progress(Math.floor(((got[0] + got[1]) / total) * 100)); };
  const [wasm, pose] = await Promise.all([
    SIZES[wasmFile] ? bigFile(wasmFile, part(0)) : null,
    bigFile(POSE_MODEL, part(1)),
  ]);
  if (wasm) fileset.wasmBinaryPath = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
  const create = (delegate) => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: pose.slice(), delegate },
    runningMode: "VIDEO", numPoses: 1, outputSegmentationMasks: false,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  let landmarker;
  try { landmarker = await create("GPU"); }
  catch (e) { console.warn("GPU delegate unavailable, using CPU", e); landmarker = await create("CPU"); }
  const model = new SqModel();
  await model.load(at("models/squat-model/model.json"));
  return { landmarker, model };
}

/* ---------- one camera session ---------- */
export class FormCheck {
  /** onUpdate({ reps, good, seconds, message, tone, rep, missed, hint, ready, active }) runs for every camera frame. */
  constructor(canvas, onUpdate) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onUpdate = onUpdate;
    this.good = paint("good");
    this.facing = "user";
    this.reps = []; this.missed = [];
    this.running = false; this.stopped = false;
    this.centerX = 0.5;
  }

  async start(onProgress) {
    const { landmarker, model } = await loadModel(onProgress);
    if (this.stopped) return;
    this.landmarker = landmarker;
    this.judge = new RepJudge(model);
    await this.openCamera();
    if (this.stopped) return;
    this.t0 = performance.now();
    this.running = true;
    this.loop();
  }

  async openCamera() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("insecure");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: this.facing }, audio: false,
    });
    if (this.stopped) { stream.getTracks().forEach((t) => t.stop()); return; } // left while the permission box was open
    const video = document.createElement("video");
    video.srcObject = stream; video.muted = true; video.playsInline = true;
    this.stream = stream;
    await new Promise((ok) => (video.onloadedmetadata = ok));
    await video.play();
    this.video = video; this.lastVideoTime = -1;
  }

  /** Front <-> back camera. Counted reps are kept; the judge waits for a new standing pose. */
  async flip() {
    if (!this.running || this.flipping) return;
    this.flipping = true;
    const before = this.facing;
    this.closeCamera();
    this.facing = before === "user" ? "environment" : "user";
    try {
      await this.openCamera();
    } catch (e) {
      this.facing = before;
      await this.openCamera();
      throw e;
    } finally {
      this.judge.reset(); this.flipping = false;
    }
  }

  closeCamera() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.video = null;
  }

  /** Ends the session and returns what happened in it. */
  stop() {
    this.stopped = true; this.running = false;
    cancelAnimationFrame(this.raf);
    this.closeCamera();
    return summarize(this.reps, this.missed);
  }

  loop = () => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const v = this.video;
    if (!v || v.readyState < 2 || v.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = v.currentTime;
    const now = performance.now();
    const lms = this.landmarker.detectForVideo(v, now)?.landmarks?.[0] ?? null;
    this.handle(lms, v.videoWidth, v.videoHeight, now);
    this.draw(v, lms);
  };

  /** Everything after pose detection: judge one frame and tell the screen. */
  handle(lms, vw, vh, now) {
    const j = this.judge;
    let hint = null, verdict = null, ready = false, active = false, rep = null, missed = null;
    if (!lms || j.visibilityProblem(lms)) {
      if (j.miss(now)) this.miss((missed = "lost"), now);
      hint = lms ? "legs" : "none";
      this.repFrames = [];
    } else {
      const r = j.update(lms, vw / vh, now);
      ready = r.ready; active = r.active; rep = r.rep; missed = r.missed; verdict = r.verdict;
      hint = r.hint ?? (!r.ready ? "wait" : !r.active && !r.frontal ? "face" : null);
      // keep the skeleton of each rep, so the result screen can play it back
      if (r.active || r.rep) (this.repFrames ??= []).push({ t: now, p: lms.map((p) => [p.x * vw / vh, p.y]) });
      else this.repFrames = [];
      if (r.rep) {
        this.reps.push({ ...r.rep, frames: this.repFrames, mirror: this.facing === "user" });
        this.repFrames = [];
        const why = r.rep.errors.map((e) => ERRORS[e]).join(t(" and "));
        this.say(r.rep.result === "good" ? t(r.rep.tips.length ? "Rep {n}: correct. Lift your chest more" : "Rep {n}: correct", r.rep)
          : r.rep.result === "bad" ? t("Rep {n} counted, but not correct: {why}", { n: r.rep.n, why })
          : t("Rep {n}: good depth. Face the camera to check your knees", r.rep),
        r.rep.result === "unsure" ? "" : r.rep.result, now, r.rep.result === "bad" ? 4000 : 2600);
      } else if (r.missed) this.miss(r.missed, now);
    }
    this.verdict = verdict;
    const flash = this.flash && now < this.flash.until ? this.flash : null;
    // a live correction is more urgent than the result of the previous rep
    const live = verdict === "bad" || hint === "deeper";
    this.onUpdate({
      reps: j.reps, good: j.good, seconds: Math.floor((now - this.t0) / 1000),
      message: (!live && flash?.text) || HINTS[hint] || (verdict === "good" ? t("Good form. Keep going") : ready ? t("Ready. Start your squats") : HINTS.wait),
      tone: (!live && flash?.tone) || (verdict ?? (hint ? "warn" : "")),
      rep, missed, hint, ready, active,
    });
  }

  say(text, tone, now, ms = 2600) { this.flash = { text, tone, until: now + ms }; }
  miss(why, now) { this.missed.push(why); this.say(MISSED[why] ?? t("Not counted"), "warn", now); }

  draw(v, lms) {
    const c = this.canvas, dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
    if (!W || !H) return;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const vw = v.videoWidth, vh = v.videoHeight, ctx = this.ctx;
    // A wide webcam picture in a tall phone frame: cut the sides, and follow the person so
    // they never leave the view. A picture taller than the frame is shown whole.
    const wide = vw / vh > W / H;
    const scale = wide ? H / vh : Math.min(W / vw, H / vh);
    if (lms) this.centerX += ((lms[LM.LHIP].x + lms[LM.RHIP].x) / 2 - this.centerX) * 0.08;
    const half = W / scale / 2;
    const cx = wide ? Math.min(vw - half, Math.max(half, this.centerX * vw)) : vw / 2;
    const mirror = this.facing === "user";
    const X = (x) => { const px = W / 2 + (x * vw - cx) * scale; return mirror ? W - px : px; };
    const top = (H - vh * scale) / 2, Y = (y) => top + y * vh * scale;

    ctx.fillStyle = "#0d0f0c"; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, W / 2 - cx * scale, top, vw * scale, vh * scale);
    ctx.restore();
    if (lms) {
      drawSkeleton(ctx, (i) => [X(lms[i].x), Y(lms[i].y)], this.verdict === "bad" ? RED : this.good,
        Math.max(3, W / 130), (i) => (lms[i].visibility ?? 1) >= 0.35);
    }
  }
}

export function drawSkeleton(ctx, point, color, width, visible = () => true) {
  ctx.lineCap = "round"; ctx.lineWidth = width; ctx.strokeStyle = color;
  for (const [a, b] of BONES) {
    if (!visible(a) || !visible(b)) continue;
    ctx.beginPath(); ctx.moveTo(...point(a)); ctx.lineTo(...point(b)); ctx.stroke();
  }
  for (const i of JOINTS) {
    if (!visible(i)) continue;
    ctx.beginPath(); ctx.arc(...point(i), width * 1.5, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.lineWidth = width * 0.7; ctx.stroke();
  }
}

/** Score = share of the judged reps that were correct. Side-on reps are counted, not judged. */
export function summarize(reps, missed) {
  const judged = reps.filter((r) => r.result !== "unsure");
  const good = judged.filter((r) => r.result === "good").length;
  const count = (e) => reps.filter((r) => r.errors.includes(e)).length;
  return {
    reps, missed, total: reps.length, judged: judged.length, good,
    score: judged.length ? Math.round((good / judged.length) * 100) : null,
    valgus: count("valgus"), shallow: count("shallow"),
    lean: reps.filter((r) => r.tips.includes("lean")).length,
    kneesSeen: reps.filter((r) => r.frontal).length,
  };
}

/** Plays the recorded skeleton of one rep on a canvas. Returns a function that stops it. */
export function playRep(canvas, rep) {
  const f = rep.frames, ctx = canvas.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!f.length) return () => {};
  const W = (canvas.width = canvas.clientWidth * dpr), H = (canvas.height = canvas.clientHeight * dpr);
  const pts = f.flatMap((x) => x.p.filter((_, i) => i === 0 || i >= 11));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((W * 0.8) / (x1 - x0 || 1), (H * 0.82) / (y1 - y0 || 1));
  const color = rep.result === "bad" ? RED : paint("good"), head = paint("fig");
  const length = f.at(-1).t - f[0].t + 500; // a short pause before it repeats
  const t0 = performance.now();
  let raf;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const deepest = f.reduce((b, x, i) => (x.p[23][1] + x.p[24][1] > f[b].p[23][1] + f[b].p[24][1] ? i : b), 0);
  const frame = (now) => {
    const t = f[0].t + ((now - t0) % length);
    const cur = still ? f[deepest] : f.findLast((x) => x.t <= t) ?? f[0];
    const P = (i) => {
      const dx = (cur.p[i][0] - (x0 + x1) / 2) * k;
      return [W / 2 + (rep.mirror ? -dx : dx), H / 2 + (cur.p[i][1] - (y0 + y1) / 2) * k];
    };
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(...P(0), k * 0.035, 0, 7); ctx.fillStyle = head; ctx.fill();
    drawSkeleton(ctx, P, color, Math.max(3, W / 150));
    if (!still) raf = requestAnimationFrame(frame);
  };
  frame(t0);
  return () => cancelAnimationFrame(raf);
}
