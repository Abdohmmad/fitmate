/**
 * Rep counting + form verdict. No DOM and no camera, so training/test_judge.mjs can
 * run exactly the same logic the page runs.
 */
import { LM, normalizePoseFrame, analyzeFrame } from "./model.js";

export const RULES = {
  kneeStart: 145,     // bending below this starts a rep
  kneeUp: 153,        // back above this ends it
  kneeAttempt: 132,   // shallower than this is just fidgeting, not an attempt
  kneeDepth: 105,     // must go below this for enough depth (aspect-corrected angle)
  hipDepth: 137,      // dataset depth rule
  valgus: 0.85,       // dataset rule: knee width / ankle width
  minRepMs: 500,
  minRepFrames: 6,
  maxRepMs: 15000,
  standMs: 600,       // upright (above kneeStart) this long also ends a rep: some phones never read kneeUp
  nearTry: 142,       // bent this far but not to kneeAttempt: tell the user why it was not counted
  lostMs: 700,        // tracking gap that cancels a rep
  minVis: 0.5,        // every hip / knee / ankle must be at least this visible
  frontShoulder: 0.38, // shoulder width / torso; narrower means standing sideways
  minAnkle: 0.12,     // ankle width / torso; closer than this the ratio is meaningless
  threshold: 0.5,
  holdMs: 220,
};

const median = (a) => {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** MediaPipe x/z are fractions of image WIDTH, y of HEIGHT: put them on one scale. */
export function correctAspect(lms, aspect) {
  return lms.map((p) => ({ x: p.x * aspect, y: p.y, z: p.z * aspect, visibility: p.visibility }));
}

export class RepJudge {
  constructor(model, rules = {}) {
    this.model = model;
    this.r = { ...RULES, ...rules };
    this.reps = 0; this.good = 0;
    this.reset();
  }

  reset() {
    this.knee = null; this.lastT = null; this.active = false; this.frames = [];
    this.verdict = null; this.pending = null; this.pendingT = 0; this.prob = null;
  }

  /** Returns null when usable, else "legs" (hips/knees/ankles not all visible). */
  visibilityProblem(lms) {
    const ids = [LM.LHIP, LM.RHIP, LM.LK, LM.RK, LM.LA, LM.RA];
    return ids.some((i) => (lms[i]?.visibility ?? 1) < this.r.minVis) ? "legs" : null;
  }

  /** No usable pose this frame. */
  miss(now) {
    if (this.lastT == null || now - this.lastT <= this.r.lostMs) return null;
    const lost = this.active && this.deepest() < this.r.kneeAttempt;
    this.reset();
    return lost ? "lost" : null;
  }

  deepest() { return Math.min(...this.frames.map((f) => f.knee)); }

  /** @returns {{angles, frontal, active, verdict, prob, hint, rep}} */
  update(lms, aspect, now) {
    const r = this.r;
    if (this.lastT != null && now - this.lastT > r.lostMs) this.reset();
    const frame = normalizePoseFrame(correctAspect(lms, aspect));
    const a = analyzeFrame(frame);
    a.shoulder = Math.abs(frame[LM.LSH * 3] - frame[LM.RSH * 3]);
    a.ankle = Math.abs(frame[LM.LA * 3] - frame[LM.RA * 3]);

    // time-based smoothing: same behaviour at 10 fps and 60 fps
    const dt = this.lastT == null ? 0 : now - this.lastT;
    this.knee = this.knee == null ? a.knee : this.knee + (a.knee - this.knee) * (1 - Math.exp(-dt / 50));
    this.lastT = now;

    let rep = null, hint = null, missed = null;
    if (!this.active && this.knee < r.kneeStart) {
      this.active = true; this.t0 = now; this.frames = []; this.upSince = null;
    }
    if (this.active) {
      this.frames.push({ frame, a, knee: this.knee });
      this.upSince = this.knee > r.kneeStart ? this.upSince ?? now : null;
      const stood = this.upSince != null && now - this.upSince >= r.standMs;
      if (this.knee > r.kneeUp || stood) {
        const low = this.deepest();
        rep = this.finish(now);
        if (!rep && low >= r.kneeAttempt && low < r.nearTry) missed = "shallow";
        this.active = false; this.frames = [];
        this.verdict = null; this.pending = null; this.prob = null;
      } else if (now - this.t0 > r.maxRepMs) {
        if (this.deepest() < r.kneeAttempt) missed = "no_stand";
        this.active = false; this.frames = []; this.verdict = null; this.pending = null;
      } else {
        hint = this.live(now);
      }
    }
    return { angles: a, frontal: this.isFrontal([a]), active: this.active,
      verdict: this.verdict, prob: this.prob, hint, rep, missed };
  }

  isFrontal(list) {
    return median(list.map((a) => a.shoulder)) >= this.r.frontShoulder
      && median(list.map((a) => a.ankle)) >= this.r.minAnkle;
  }

  /** Shared by the live badge and the final verdict. */
  assess() {
    const fs = this.frames, A = fs.map((f) => f.a);
    const minKnee = Math.min(...fs.map((f) => f.knee));
    const minHip = Math.min(...A.map((a) => a.hip));
    const frontal = this.isFrontal(A);
    const deep = fs.filter((f) => f.knee <= minKnee + 12);
    const ratio = median(deep.map((f) => f.a.ratio));
    let prob = null;
    if (frontal && this.model?.ready && fs.length >= this.r.minRepFrames) {
      prob = this.model.predictWindow(fs.map((f) => f.frame));
    }
    const valgus = frontal && minKnee < this.r.kneeAttempt
      && (ratio < this.r.valgus || (prob != null && prob < this.r.threshold));
    return { minKnee, minHip, ratio, frontal, prob, valgus };
  }

  live(now) {
    const s = this.assess();
    this.prob = s.prob;
    if (s.minKnee >= this.r.kneeAttempt) return null; // too early to say anything
    const v = !s.frontal ? null : s.valgus ? "bad" : "good";
    if (v !== this.pending) { this.pending = v; this.pendingT = now; }
    if (this.pending !== this.verdict && now - this.pendingT >= this.r.holdMs) this.verdict = this.pending;
    if (this.verdict === "bad") return "valgus";
    return s.minKnee >= this.r.kneeDepth ? "deeper" : null;
  }

  finish(now) {
    if (now - this.t0 < this.r.minRepMs || this.frames.length < this.r.minRepFrames) return null;
    const s = this.assess();
    if (s.minKnee >= this.r.kneeAttempt) return null;
    const shallow = s.minKnee >= this.r.kneeDepth || s.minHip > this.r.hipDepth;
    const errors = [];
    if (s.valgus) errors.push("valgus");
    if (shallow) errors.push("shallow");
    // sideways we can only judge depth: never claim a full "correct"
    const result = errors.length ? "bad" : s.frontal ? "good" : "unsure";
    this.reps++;
    if (result === "good") this.good++;
    return { ...s, errors, result, n: this.reps };
  }
}
