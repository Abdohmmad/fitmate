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
  settleMs: 400,      // ignore everything until the tracking has been steady this long
  readyKnee: 155,     // must be seen standing this straight before the first rep can start
  // measured over the dataset: full reps drop 0.63+, shallow squats 0.15-0.36, noise 0.05.
  // 0.10 sits in the gap: shallow reps still count (and are told to go deeper), noise does not.
  minDrop: 0.10,      // hips must actually sink, or it is swaying and not a squat
  maxFootMove: 1.6,   // ankles wander up to ~1.2 in real reps; past this it is stepping or walking
  maxSwayRatio: 1.0,  // sideways lean vs the drop: a squat goes down, a dance step goes sideways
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
    this.firstT = null;   // when tracking (re)started: used by the settle gate
    this.stood = false;   // seen standing upright at least once
    this.reset();
  }

  reset() {
    this.knee = null; this.lastT = null; this.active = false; this.frames = [];
    this.verdict = null; this.pending = null; this.pendingT = 0; this.prob = null;
    this.firstT = null; this.stood = false; // must stand still again before the next rep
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

  deepest() { return this.frames.length ? Math.min(...this.frames.map((f) => f.knee)) : Infinity; }

  /** Spread of a value across the rep, in torso lengths. */
  static spread(values) { return Math.max(...values) - Math.min(...values); }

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

    // the first frames after the camera opens are noisy, and the user may already be
    // crouched: wait for steady tracking, then for one clearly standing frame.
    this.firstT ??= now;
    const settled = now - this.firstT >= r.settleMs;
    if (settled && this.knee > r.readyKnee) this.stood = true;

    let rep = null, hint = null, missed = null;
    if (!this.active && this.stood && this.knee < r.kneeStart) {
      this.active = true; this.t0 = now; this.frames = []; this.upSince = null;
    }
    if (this.active) {
      this.frames.push({ frame, a, knee: this.knee });
      this.upSince = this.knee > r.kneeStart ? this.upSince ?? now : null;
      const stood = this.upSince != null && now - this.upSince >= r.standMs;
      if (this.knee > r.kneeUp || stood) {
        const low = this.deepest();
        this.lastReject = null;
        rep = this.finish(now);
        // only nag when the user clearly tried: a stray movement stays silent
        if (!rep && this.lastReject && (low < r.nearTry || this.lastReject !== "shallow")) {
          missed = this.lastReject;
        }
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
      ready: this.stood, verdict: this.verdict, prob: this.prob, hint, rep, missed };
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
    // a squat lowers the hips; swaying, stepping and arm waving do not
    const drop = Math.max(...A.map((a) => a.hipHeight)) - Math.min(...A.map((a) => a.hipHeight));
    const footMove = Math.max(
      RepJudge.spread(fs.map((f) => f.frame[LM.LA * 3])),
      RepJudge.spread(fs.map((f) => f.frame[LM.RA * 3])),
      RepJudge.spread(fs.map((f) => f.frame[LM.LA * 3 + 1])),
      RepJudge.spread(fs.map((f) => f.frame[LM.RA * 3 + 1])),
    );
    // frames are hip-centred, so the hips sit at x=0 by definition: measuring "hip sway"
    // directly is always 0. The body's lean shows as the ankles moving under the hips.
    const sway = RepJudge.spread(fs.map((f) => (f.frame[LM.LA * 3] + f.frame[LM.RA * 3]) / 2));
    const frontal = this.isFrontal(A);
    const deep = fs.filter((f) => f.knee <= minKnee + 12);
    const ratio = median(deep.map((f) => f.a.ratio));
    let prob = null;
    if (frontal && this.model?.ready && fs.length >= this.r.minRepFrames) {
      prob = this.model.predictWindow(fs.map((f) => f.frame));
    }
    const valgus = frontal && minKnee < this.r.kneeAttempt
      && (ratio < this.r.valgus || (prob != null && prob < this.r.threshold));
    return { minKnee, minHip, ratio, frontal, prob, valgus, drop, footMove, sway };
  }

  live(now) {
    const s = this.assess();
    this.prob = s.prob;
    if (this.rejected(s)) return null; // not (yet) a squat: say nothing
    const v = !s.frontal ? null : s.valgus ? "bad" : "good";
    if (v !== this.pending) { this.pending = v; this.pendingT = now; }
    if (this.pending !== this.verdict && now - this.pendingT >= this.r.holdMs) this.verdict = this.pending;
    if (this.verdict === "bad") return "valgus";
    return s.minKnee >= this.r.kneeDepth ? "deeper" : null;
  }

  /** Why this movement is not a squat, or null when it is one. */
  rejected(s) {
    const r = this.r;
    if (s.minKnee >= r.kneeAttempt) return "shallow";
    if (s.drop < r.minDrop) return "no_drop";
    if (s.footMove > r.maxFootMove) return "feet";
    if (s.sway > s.drop * r.maxSwayRatio) return "feet";
    return null;
  }

  finish(now) {
    if (now - this.t0 < this.r.minRepMs || this.frames.length < this.r.minRepFrames) return null;
    const s = this.assess();
    this.lastReject = this.rejected(s);
    if (this.lastReject) return null;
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
