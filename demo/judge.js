/**
 * Rep counting + form verdict. No DOM and no camera, so the tests in training/ run
 * exactly the same logic the page runs.
 *
 * How a rep is detected (measured on the 171 real recordings, see training/test_reps.mjs):
 *
 *   fold = (knee.y - hip.y) / (|hip-knee| + |knee-ankle|)      for EACH leg, in 2D
 *
 * Standing, the thigh hangs straight down and fold is about 0.5 (real data: 0.49-0.62).
 * At the bottom of a squat the hip reaches knee height and fold is near 0 (real median
 * 0.09). It uses only the hip, knee and ankle, never the shoulders or arms, and never
 * MediaPipe's z (a single camera only guesses z, and the guess drifts when the upper
 * body moves). It is a ratio, so walking closer or further does not change it.
 *
 * A rep counts only when ALL of these hold:
 *   - the person was seen standing upright first (the camera may open mid-movement)
 *   - BOTH legs fold: lifting one leg folds only that one
 *   - neither foot leaves the floor: one ankle does not rise relative to the other, compared
 *     with how they stood (any stance is fine, and a moving or hand-held camera moves both
 *     ankles together, so it does not look like a lifted foot)
 *   - the hips really drop toward the ankles
 *   - it takes a believable time and the person stands up again at the end
 */
import { LM, normalizePoseFrame, analyzeFrame } from "./model.js";

export const RULES = {
  // Thresholds follow each person's own standing posture ("level": the fold they keep
  // when upright, over the last few seconds), because people stand differently:
  // real standing levels run from about 0.41 to 0.62.
  levelMs: 4000,      // window for the standing level
  standGap: 0.05,     // standing = both legs within this of the level ...
  standMax: 0.44,     // ... but this is always enough (real standing: 0.47-0.62)
  standMin: 0.30,     // ... and below this is never standing
  startGap: 0.04,     // a rep starts this far below the standing line
  attemptGap: 0.12,   // and must reach this far below the level to count at all. A quarter squat
                      // (0.08-0.12) is not counted but told "go deeper"; looser than this,
                      // lifting one leg starts to count (measured in training/test_reps.mjs)
  attemptMax: 0.40,   // ... never shallower than this (real bottoms: 98% under 0.35)
  depthFold: 0.25,    // above this at the bottom the rep counts but is "shallow"
  standMs: 300,       // stand this long before the first rep, and after losing track
  minDrop: 0.10,      // hips must drop at least this share of the standing hip-to-ankle height
  footRise: 0.30,     // one ankle rising this share of leg length relative to the other = foot off the floor
                      // (real squats: up to ~0.15 from landmark drift; a lifted foot: 0.5 and more)
  feetMs: 250,        // a foot off the floor this long cancels the rep (a tracking glitch is 1-2 frames,
                      // lifting a leg takes half a second or more)
  minRepMs: 200,      // time spent folded below the start line; quick real reps spend 0.25-0.5 s there
  minRepFrames: 3,
  maxRepMs: 10000,
  lostMs: 700,        // tracking gap that cancels a rep
  minVis: 0.5,        // every hip / knee / ankle must be at least this visible
  edge: 0.02,         // ...and inside the picture (MediaPipe guesses limbs outside it)
  smoothMs: 60,
  // form
  valgus: 0.85,       // dataset rule: knee width / ankle width
  frontShoulder: 0.38, // shoulder width / torso; narrower means standing sideways
  minAnkle: 0.12,     // ankle width / torso; closer than this the ratio is meaningless
  threshold: 0.5,
  leanShare: 0.35,    // torso height at the bottom / standing. Below this the chest is close to the thighs.
                      // Only a spoken tip, never a wrong rep: correct recordings lean a lot too
                      // (a tenth of them are under 0.5), so the data gives no fair pass/fail line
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

const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Leg measurements from aspect-corrected landmarks. Uses hips, knees and ankles only. */
export function legSignals(p) {
  const leg = (h, k, a) => {
    const len = dist2(p[h], p[k]) + dist2(p[k], p[a]);
    return { fold: (p[k].y - p[h].y) / Math.max(len, 1e-6), len };
  };
  const L = leg(LM.LHIP, LM.LK, LM.LA), R = leg(LM.RHIP, LM.RK, LM.RA);
  const legLen = Math.max((L.len + R.len) / 2, 1e-6);
  const ankleY = (p[LM.LA].y + p[LM.RA].y) / 2, hipY = (p[LM.LHIP].y + p[LM.RHIP].y) / 2;
  const shY = (p[LM.LSH].y + p[LM.RSH].y) / 2;
  return {
    foldL: L.fold, foldR: R.fold, legLen,
    ankleL: p[LM.LA].y, ankleR: p[LM.RA].y,             // compared with where each foot stood
    torso: hipY - shY,                                  // shoulders above the hips
    span: ankleY - hipY,                                // hips above the ankles
    upright: shY < hipY && hipY < p[LM.LA].y && hipY < p[LM.RA].y,
  };
}

export class RepJudge {
  constructor(model, rules = {}) {
    this.model = model;
    this.r = { ...RULES, ...rules };
    this.reps = 0; this.good = 0;
    this.reset();
  }

  /** Back to "waiting for the person to stand", forgetting any rep in progress. */
  reset() {
    this.phase = "wait";      // wait -> up (standing, ready) -> down (in a rep) -> up ...
    this.lastT = null; this.sm = null; this.raw = [];
    this.standSince = null; this.standSpans = []; this.standFeet = []; this.hist = [];
    this.frames = []; this.feetSince = null; this.base = null;
    this.verdict = null; this.pending = null; this.pendingT = 0; this.prob = null;
  }

  /** Returns null when usable, else "legs" (hips/knees/ankles hidden or outside the picture). */
  visibilityProblem(lms) {
    const ids = [LM.LHIP, LM.RHIP, LM.LK, LM.RK, LM.LA, LM.RA];
    const e = this.r.edge;
    return ids.some((i) => {
      const p = lms[i];
      return !p || (p.visibility ?? 1) < this.r.minVis
        || p.x < -e || p.x > 1 + e || p.y < -e || p.y > 1 + e;
    }) ? "legs" : null;
  }

  /** No usable pose this frame. Returns "lost" when that cancelled a real attempt. */
  miss(now) {
    if (this.lastT == null || now - this.lastT <= this.r.lostMs) return null;
    const lost = this.phase === "down" && this.deepest() < this.lines().attempt;
    this.reset();
    return lost ? "lost" : null;
  }

  /** Thresholds for this person, from their standing level. */
  lines() {
    const r = this.r;
    const v = this.hist.map((h) => h.fold).sort((a, b) => a - b);
    const level = v.length ? v[Math.floor(v.length * 0.85)] : r.standMax;  // robust to glitches
    const stand = Math.min(r.standMax, Math.max(r.standMin, level - r.standGap));
    return { level, stand, start: stand - r.startGap, attempt: Math.min(r.attemptMax, level - r.attemptGap) };
  }

  /** Deepest point of the rep so far: the larger fold of the two legs, at its lowest. */
  deepest() {
    return this.frames.length ? Math.min(...this.frames.map((f) => f.fold)) : Infinity;
  }

  /** @returns {{angles, frontal, active, ready, phase, legs, verdict, prob, hint, rep, missed}} */
  update(lms, aspect, now) {
    const r = this.r;
    if (this.lastT != null && now - this.lastT > r.lostMs) this.reset();
    const pts = correctAspect(lms, aspect);
    const frame = normalizePoseFrame(pts);
    const a = analyzeFrame(frame);
    a.shoulder = Math.abs(frame[LM.LSH * 3] - frame[LM.RSH * 3]);
    a.ankle = Math.abs(frame[LM.LA * 3] - frame[LM.RA * 3]);
    const s = legSignals(pts);

    // median of the last 3 readings kills one-frame spikes, then time-based smoothing
    // (the same behaviour at 10 fps and 60 fps)
    this.raw.push([s.foldL, s.foldR]);
    if (this.raw.length > 3) this.raw.shift();
    const mL = median(this.raw.map((v) => v[0])), mR = median(this.raw.map((v) => v[1]));
    const dt = this.lastT == null ? 0 : now - this.lastT;
    const k = this.sm == null ? 1 : 1 - Math.exp(-dt / r.smoothMs);
    this.sm = this.sm == null ? [mL, mR] : [this.sm[0] + (mL - this.sm[0]) * k, this.sm[1] + (mR - this.sm[1]) * k];
    this.lastT = now;
    const [fL, fR] = this.sm;
    const fold = Math.max(fL, fR);             // both legs must fold, so the straighter one decides
    // how much one ankle rose relative to the other since standing, in leg lengths
    // (0 while both feet are planted, whatever the stance or camera movement)
    const rise = this.base
      ? Math.abs((s.ankleL - s.ankleR) - (this.base.ankleL - this.base.ankleR)) / this.base.legLen
      : 0;
    const feetOk = rise <= r.footRise && s.upright;

    // the standing level comes only from upright frames outside a rep
    if (s.upright && this.phase !== "down") this.hist.push({ t: now, fold: Math.min(fL, fR) });
    while (this.hist.length && now - this.hist[0].t > r.levelMs) this.hist.shift();
    const ln = this.lines();
    this.ln = ln;

    let rep = null, hint = null, missed = null;

    if (this.phase === "wait" || this.phase === "up") {
      const standing = fL > ln.stand && fR > ln.stand && s.upright;
      if (standing) {
        this.standSince ??= now;
        this.standSpans.push(s.span);
        this.standFeet.push(s);
        if (this.standSpans.length > 15) { this.standSpans.shift(); this.standFeet.shift(); }
        if (now - this.standSince >= r.standMs) this.phase = "up";
      } else if (this.phase === "wait") {
        this.standSince = null; this.standSpans = []; this.standFeet = [];
      }
      if (this.phase === "up" && fold < ln.start && s.upright && this.standFeet.length) {
        // where the feet stood just before this rep: each ankle is compared with it
        const F = this.standFeet;
        this.base = { ankleL: median(F.map((v) => v.ankleL)), ankleR: median(F.map((v) => v.ankleR)), legLen: median(F.map((v) => v.legLen)) };
        this.phase = "down"; this.t0 = now; this.frames = []; this.feetSince = null;
        this.baseSpan = median(this.standSpans); this.baseTorso = median(F.map((v) => v.torso));
        this.verdict = null; this.pending = null; this.prob = null;
      }
    }

    if (this.phase === "down") {
      this.frames.push({ frame, a, fold, span: s.span, torso: s.torso });
      this.feetSince = feetOk ? null : this.feetSince ?? now;
      if (this.feetSince != null && now - this.feetSince >= r.feetMs) {
        // a foot left the floor or the body is not upright: not a squat
        if (this.deepest() < ln.start) missed = "feet";
        this.endRep(true);
      } else if (fL > ln.stand && fR > ln.stand) {
        const res = this.finish(now);
        if (res.rep) rep = res.rep; else missed = res.why;
        this.endRep(false);
      } else if (now - this.t0 > r.maxRepMs) {
        if (this.deepest() < ln.attempt) missed = "no_stand";
        this.endRep(true);
      } else {
        hint = this.live(now);
      }
    }

    return {
      angles: a, frontal: this.isFrontal([a]), active: this.phase === "down",
      ready: this.phase !== "wait", phase: this.phase,
      legs: { foldL: fL, foldR: fR, fold, rise, upright: s.upright, ...ln },
      verdict: this.verdict, prob: this.prob, hint, rep, missed,
    };
  }

  /** Leave a rep. After a cancelled one the person must stand again before the next. */
  endRep(cancelled) {
    this.frames = []; this.feetSince = null; this.base = null;
    this.verdict = null; this.pending = null; this.prob = null;
    // cancelled: stand again first; finished: already standing, keep the standing history
    if (cancelled) { this.phase = "wait"; this.standSince = null; this.standSpans = []; this.standFeet = []; }
    else this.phase = "up";
  }

  isFrontal(list) {
    return median(list.map((a) => a.shoulder)) >= this.r.frontShoulder
      && median(list.map((a) => a.ankle)) >= this.r.minAnkle;
  }

  /** Shared by the live badge and the final verdict. */
  assess() {
    const fs = this.frames, A = fs.map((f) => f.a);
    const minFold = this.deepest();
    const minKnee = Math.min(...A.map((a) => a.knee));
    const minHip = Math.min(...A.map((a) => a.hip));
    const drop = this.baseSpan > 0 ? 1 - Math.min(...fs.map((f) => f.span)) / this.baseSpan : 0;
    const frontal = this.isFrontal(A);
    const deepFold = fs.filter((f) => f.fold <= minFold + 0.05);
    const ratio = median(deepFold.map((f) => f.a.ratio));
    const torso = this.baseTorso > 0 ? median(deepFold.map((f) => f.torso)) / this.baseTorso : 1;
    let prob = null;
    if (frontal && this.model?.ready && fs.length >= this.r.minRepFrames) {
      prob = this.model.predictWindow(fs.map((f) => f.frame));
    }
    const valgus = frontal && minFold < this.ln.attempt
      && (ratio < this.r.valgus || (prob != null && prob < this.r.threshold));
    return { minFold, minKnee, minHip, drop, ratio, frontal, prob, valgus, torso };
  }

  live(now) {
    const s = this.assess();
    this.prob = s.prob;
    if (s.minFold >= this.ln.attempt) return null; // too early to say anything
    const v = !s.frontal ? null : s.valgus ? "bad" : "good";
    if (v !== this.pending) { this.pending = v; this.pendingT = now; }
    if (this.pending !== this.verdict && now - this.pendingT >= this.r.holdMs) this.verdict = this.pending;
    if (this.verdict === "bad") return "valgus";
    return s.minFold >= this.r.depthFold ? "deeper" : null;
  }

  /** @returns {{rep}|{why}} why is null for movement too small to mention */
  finish(now) {
    const r = this.r;
    if (now - this.t0 < r.minRepMs || this.frames.length < r.minRepFrames) return { why: null };
    const s = this.assess();
    if (s.minFold >= this.ln.attempt) return { why: "shallow" };
    if (s.drop < r.minDrop) return { why: "no_drop" };
    const errors = [];
    if (s.valgus) errors.push("valgus");
    if (s.minFold >= r.depthFold) errors.push("shallow");
    // sideways we can only judge depth: never claim a full "correct"
    const result = errors.length ? "bad" : s.frontal ? "good" : "unsure";
    this.reps++;
    if (result === "good") this.good++;
    const tips = s.torso < r.leanShare ? ["lean"] : [];   // advice, not part of the verdict
    return { rep: { ...s, errors, tips, result, n: this.reps } };
  }
}
