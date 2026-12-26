/**
 * Rep counting + form verdict. No DOM and no camera, so training/test_judge.mjs can
 * run exactly the same logic the page runs.
 */
import { LM, normalizePoseFrame, analyzeFrame } from "./model.js";

export const RULES = {
  // Angles are measured without z (see angleDeg2), so these are calibrated for the
  // 2D reading: standing is about 176-180, a deep squat about 65.
  kneeStart: 172,     // bending below this starts a rep
  kneeUp: 177,        // back above this ends it
  // Depth is judged by how far the hips travel DOWN, in torso lengths, not by an
  // angle. Measured over the dataset this separates cleanly with no overlap:
  // full reps 0.72-1.26, shallow 0.24-0.43, noise/tiny dips 0.05-0.14.
  minTravel: 0.14,    // less than this is not an attempt at a squat at all
  depthTravel: 0.50,  // below this the rep counts but is told to go deeper
  valgus: 0.85,       // dataset rule: knee width / ankle width
  minRepMs: 500,
  minRepFrames: 6,
  maxRepMs: 15000,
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
    if (this.lastT != null && now - this.lastT > this.r.lostMs) this.reset();
  }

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

    let rep = null, hint = null;
    if (!this.active && this.knee < r.kneeStart) {
      this.active = true; this.t0 = now; this.frames = [];
    }
    if (this.active) {
      this.frames.push({ frame, a, knee: this.knee });
      if (this.knee > r.kneeUp) {
        rep = this.finish(now);
        this.active = false; this.frames = [];
        this.verdict = null; this.pending = null; this.prob = null;
      } else if (now - this.t0 > r.maxRepMs) {
        this.active = false; this.frames = []; this.verdict = null; this.pending = null;
      } else {
        hint = this.live(now);
      }
    }
    return { angles: a, frontal: this.isFrontal([a]), active: this.active,
      verdict: this.verdict, prob: this.prob, hint, rep };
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
    // how far the hips dropped from the top of this rep, in torso lengths
    const hh = A.map((a) => a.hipHeight);
    const travel = Math.max(...hh) - Math.min(...hh);
    const frontal = this.isFrontal(A);
    const deep = fs.filter((f) => f.knee <= minKnee + 12);
    const ratio = median(deep.map((f) => f.a.ratio));
    let prob = null;
    if (frontal && this.model?.ready && fs.length >= this.r.minRepFrames) {
      prob = this.model.predictWindow(fs.map((f) => f.frame));
    }
    const valgus = frontal && travel >= this.r.minTravel
      && (ratio < this.r.valgus || (prob != null && prob < this.r.threshold));
    return { minKnee, minHip, ratio, frontal, prob, valgus, travel };
  }

  live(now) {
    const s = this.assess();
    this.prob = s.prob;
    if (s.travel < this.r.minTravel) return null; // not a squat (yet): say nothing
    const v = !s.frontal ? null : s.valgus ? "bad" : "good";
    if (v !== this.pending) { this.pending = v; this.pendingT = now; }
    if (this.pending !== this.verdict && now - this.pendingT >= this.r.holdMs) this.verdict = this.pending;
    if (this.verdict === "bad") return "valgus";
    return s.travel < this.r.depthTravel ? "deeper" : null;
  }

  finish(now) {
    if (now - this.t0 < this.r.minRepMs || this.frames.length < this.r.minRepFrames) return null;
    const s = this.assess();
    if (s.travel < this.r.minTravel) return null; // arm waving, swaying, noise
    const shallow = s.travel < this.r.depthTravel;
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
