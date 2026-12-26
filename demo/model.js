/**
 * Browser inference for the FitMate squat form model.
 *
 * Mirrors training/features.py EXACTLY (feature extraction) and traverses the
 * exported random forest from models/squat-model/model.json.
 * training/test_parity.mjs checks that Python and JS produce identical numbers.
 */

export const LM = {
  LSH: 11, RSH: 12,
  LHIP: 23, RHIP: 24,
  LK: 25, RK: 26,
  LA: 27, RA: 28,
};

export const SERIES_NAMES = ["kneeL", "kneeR", "hipL", "hipR", "torso", "ratio", "hipHeight", "kneeFwd"];
export const EXTRA_NAMES = ["ratioDeep", "ratioWinMean", "ratioWinMin", "ratioSquatMean", "ratioSquatMin",
  "kneeMin", "hipMin", "torsoMax", "deepFrac", "ratioMedian"];
export const N_SAMPLES = 8;
export const N_STATS = 6;
export const KNEE_SQUAT_MAX = 145.0;
export const FEATURE_DIM = SERIES_NAMES.length * (N_SAMPLES + N_STATS) + EXTRA_NAMES.length; // 122

const DEG = 180 / Math.PI;

/**
 * Angle at b in degrees using only x and y.
 *
 * MediaPipe's z from a single camera is an estimate, and it drifts whenever the
 * upper body moves. Feeding it into a joint angle makes the knee swing by tens of
 * degrees while the leg is completely still, which counted arm waving as reps.
 * The counting path uses this; the trained model keeps angleDeg3, because its
 * features were learned with z and must not change.
 */
export function angleDeg2(a, b, c) {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
  const cos = Math.min(1, Math.max(-1, dot / Math.max(n1 * n2, 1e-8)));
  return Math.acos(cos) * DEG;
}

/** Angle at b in degrees for 3D points a, b, c. */
export function angleDeg3(a, b, c) {
  const v1x = a.x - b.x, v1y = a.y - b.y, v1z = a.z - b.z;
  const v2x = c.x - b.x, v2y = c.y - b.y, v2z = c.z - b.z;
  const dot = v1x * v2x + v1y * v2y + v1z * v2z;
  const n1 = Math.sqrt(v1x * v1x + v1y * v1y + v1z * v1z);
  const n2 = Math.sqrt(v2x * v2x + v2y * v2y + v2z * v2z);
  const cos = Math.min(1, Math.max(-1, dot / Math.max(n1 * n2, 1e-8)));
  return Math.acos(cos) * DEG;
}

/**
 * Normalize one frame of pose landmarks the way the dataset was: hip-centered,
 * divided by torso length (3D distance shoulder-mid -> hip-mid).
 * input: 33 {x,y,z} — pass MEDIAPIPE NORMALIZED landmarks (pose_landmarks),
 * not worldLandmarks: verified closest-match against the dataset tensors.
 * Returns Float32Array(99).
 */
export function normalizePoseFrame(lms) {
  const lh = lms[LM.LHIP], rh = lms[LM.RHIP];
  const ls = lms[LM.LSH], rs = lms[LM.RSH];
  const hx = (lh.x + rh.x) / 2, hy = (lh.y + rh.y) / 2, hz = (lh.z + rh.z) / 2;
  const sx = (ls.x + rs.x) / 2, sy = (ls.y + rs.y) / 2, sz = (ls.z + rs.z) / 2;
  const scale = Math.hypot(sx - hx, sy - hy, sz - hz) || 1;
  const out = new Float32Array(99);
  for (let i = 0; i < 33; i++) {
    out[i * 3] = (lms[i].x - hx) / scale;
    out[i * 3 + 1] = (lms[i].y - hy) / scale;
    out[i * 3 + 2] = (lms[i].z - hz) / scale;
  }
  return out;
}

const get = (frame, i) => ({ x: frame[i * 3], y: frame[i * 3 + 1], z: frame[i * 3 + 2] });

/**
 * Per-frame biomechanical series for a window of normalized frames.
 * frames: array of Float32Array(99) (hip-centered, torso-length = 1).
 * Returns { kneeL: Float64Array, ... }.
 */
export function perFrameSeries(frames) {
  const T = frames.length;
  const s = {};
  for (const n of SERIES_NAMES) s[n] = new Float64Array(T);

  for (let t = 0; t < T; t++) {
    const f = frames[t];
    const lsh = get(f, LM.LSH), rsh = get(f, LM.RSH);
    const lhip = get(f, LM.LHIP), rhip = get(f, LM.RHIP);
    const lk = get(f, LM.LK), rk = get(f, LM.RK);
    const la = get(f, LM.LA), ra = get(f, LM.RA);

    s.kneeL[t] = angleDeg3(lhip, lk, la);
    s.kneeR[t] = angleDeg3(rhip, rk, ra);
    s.hipL[t] = angleDeg3(lsh, lhip, lk);
    s.hipR[t] = angleDeg3(rsh, rhip, rk);

    // torso lean from vertical-up (0,-1,0) in 3D
    const tvx = (lsh.x + rsh.x) / 2 - (lhip.x + rhip.x) / 2;
    const tvy = (lsh.y + rsh.y) / 2 - (lhip.y + rhip.y) / 2;
    const tvz = (lsh.z + rsh.z) / 2 - (lhip.z + rhip.z) / 2;
    const tn = Math.max(Math.hypot(tvx, tvy, tvz), 1e-8);
    const cosT = Math.min(1, Math.max(-1, -tvy / tn));
    s.torso[t] = Math.acos(cosT) * DEG;

    // knee width / ankle width (x axis) — dataset valgus proxy
    const kneeW = Math.abs(lk.x - rk.x);
    const ankleW = Math.abs(la.x - ra.x);
    s.ratio[t] = kneeW / Math.max(ankleW, 1e-3);

    // hip height above ankles (y grows downward)
    s.hipHeight[t] = (la.y + ra.y) / 2 - (lhip.y + rhip.y) / 2;

    // sagittal knee forward-ness: avg knee z relative to ankle z
    s.kneeFwd[t] = ((lk.z - la.z) + (rk.z - ra.z)) / 2;
  }
  return s;
}

/** Resample a series to n evenly spaced positions with linear interpolation. */
function resample(s, n) {
  const T = s.length;
  const out = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const pos = (T - 1) * k / (n - 1);
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, T - 1);
    const frac = pos - i0;
    out[k] = s[i0] * (1 - frac) + s[i1] * frac;
  }
  return out;
}

function argminFirst(s) {
  let best = 0;
  for (let i = 1; i < s.length; i++) if (s[i] < s[best]) best = i;
  return best;
}
function argmaxFirst(s) {
  let best = 0;
  for (let i = 1; i < s.length; i++) if (s[i] > s[best]) best = i;
  return best;
}

/** Depth-aligned ratio features (robust to where the live window starts/ends). */
function extraFeatures(series) {
  const ratio = series.ratio;
  const T = ratio.length;
  const kneeAvg = new Float64Array(T), hipAvg = new Float64Array(T);
  for (let t = 0; t < T; t++) {
    kneeAvg[t] = (series.kneeL[t] + series.kneeR[t]) / 2;
    hipAvg[t] = (series.hipL[t] + series.hipR[t]) / 2;
  }
  const deep = argminFirst(kneeAvg);
  const half = Math.max(1, Math.floor(T * 0.08));
  const lo = Math.max(0, deep - half), hi = Math.min(T, deep + half + 1);
  let winSum = 0, winMin = Infinity;
  for (let t = lo; t < hi; t++) { winSum += ratio[t]; if (ratio[t] < winMin) winMin = ratio[t]; }

  let sqSum = 0, sqMin = Infinity, sqN = 0;
  let ratioSum = 0, ratioMin = Infinity, hipMin = Infinity, torsoMax = -Infinity;
  for (let t = 0; t < T; t++) {
    ratioSum += ratio[t];
    if (ratio[t] < ratioMin) ratioMin = ratio[t];
    if (hipAvg[t] < hipMin) hipMin = hipAvg[t];
    if (series.torso[t] > torsoMax) torsoMax = series.torso[t];
    if (kneeAvg[t] < KNEE_SQUAT_MAX) { sqSum += ratio[t]; sqN++; if (ratio[t] < sqMin) sqMin = ratio[t]; }
  }
  const rMean = ratioSum / T;
  const squatMean = sqN > 0 ? sqSum / sqN : rMean;
  const squatMin = sqN > 0 ? sqMin : ratioMin;
  const sorted = Array.from(ratio).sort((a, b) => a - b);
  const mid = T >> 1;
  const median = (T % 2 === 1) ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  return [
    ratio[deep], winSum / (hi - lo), winMin,
    squatMean, squatMin, kneeAvg[deep], hipMin,
    torsoMax, deep / Math.max(T - 1, 1), median,
  ];
}

/** Full 122-dim feature vector for a window of T >= 2 normalized frames. */
export function featureVector(frames) {
  const T = frames.length;
  const series = perFrameSeries(frames);
  const feats = new Float64Array(FEATURE_DIM);
  let p = 0;
  for (const name of SERIES_NAMES) {
    const s = series[name];
    const samp = resample(s, N_SAMPLES);
    for (let k = 0; k < N_SAMPLES; k++) feats[p++] = samp[k];
    const imin = argminFirst(s), imax = argmaxFirst(s);
    let sum = 0;
    for (let i = 0; i < T; i++) sum += s[i];
    const mean = sum / T;
    let varAcc = 0;
    for (let i = 0; i < T; i++) { const d = s[i] - mean; varAcc += d * d; }
    const std = Math.sqrt(varAcc / T);
    feats[p++] = s[imin];
    feats[p++] = s[imax];
    feats[p++] = mean;
    feats[p++] = std;
    feats[p++] = imin / Math.max(T - 1, 1);
    feats[p++] = imax / Math.max(T - 1, 1);
  }
  const extra = extraFeatures(series);
  for (let k = 0; k < extra.length; k++) feats[p++] = extra[k];
  return feats;
}

/**
 * Lightweight live angles from a single normalized frame, used for rep counting.
 * The knee and hip angles ignore z (see angleDeg2): with z they drift tens of
 * degrees on a motionless leg. Everything else is unchanged.
 */
export function analyzeFrame(frame) {
  const s = perFrameSeries([frame]);
  const kneeL = angleDeg2(get(frame, LM.LHIP), get(frame, LM.LK), get(frame, LM.LA));
  const kneeR = angleDeg2(get(frame, LM.RHIP), get(frame, LM.RK), get(frame, LM.RA));
  const hipL = angleDeg2(get(frame, LM.LSH), get(frame, LM.LHIP), get(frame, LM.LK));
  const hipR = angleDeg2(get(frame, LM.RSH), get(frame, LM.RHIP), get(frame, LM.RK));
  return {
    kneeL, kneeR, hipL, hipR,
    knee: (kneeL + kneeR) / 2,
    hip: (hipL + hipR) / 2,
    torso: s.torso[0],
    ratio: s.ratio[0],
    hipHeight: s.hipHeight[0],
  };
}

export class SqModel {
  constructor() {
    this.model = null;
    this.ready = false;
  }

  async load(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`model load failed: HTTP ${res.status}`);
    this.model = await res.json();
    if (this.model.format !== "fitmate-squat-rf-v1") throw new Error("unexpected model format");
    this.ready = true;
    return this.model;
  }

  /** Probability that the window is an INCORRECT squat (0..1). */
  forestProbability(feats) {
    const trees = this.model.trees;
    let sum = 0;
    for (let ti = 0; ti < trees.length; ti++) {
      const t = trees[ti];
      let node = 0;
      while (t.left[node] !== -1) {
        node = feats[t.feature[node]] <= t.threshold[node] ? t.left[node] : t.right[node];
      }
      sum += t.prob[node];
    }
    return sum / trees.length;
  }

  /**
   * Predict "is this a CORRECT squat" probability from a window of normalized
   * frames (array of Float32Array(99)).
   */
  predictWindow(frames) {
    if (!this.ready) return 0.5;
    if (frames.length < 2) return 0.5;
    const feats = featureVector(frames);
    const pBad = this.forestProbability(feats);
    return 1 - pBad;
  }
}

// backwards-compatible alias used by the parity test
export const normalizeWorldFrame = normalizePoseFrame;
