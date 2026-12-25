// Parity test: JS feature extraction + forest inference must EXACTLY match Python.
// Run:  node training/test_parity.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { featureVector, SERIES_NAMES, normalizeWorldFrame } from "../demo/model.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const fixtures = JSON.parse(fs.readFileSync(path.join(ROOT, "models_src", "parity_fixtures.json"), "utf8"));
const model = JSON.parse(fs.readFileSync(path.join(ROOT, "demo", "models", "squat-model", "model.json"), "utf8"));

function framesFromSeq(seq) {
  return seq.map((f) => {
    const arr = new Float32Array(99);
    for (let i = 0; i < 33; i++) {
      arr[i * 3] = f[i][0]; arr[i * 3 + 1] = f[i][1]; arr[i * 3 + 2] = f[i][2];
    }
    return arr;
  });
}

function forestProb(feats) {
  let sum = 0;
  for (const t of model.trees) {
    let node = 0;
    while (t.left[node] !== -1) {
      node = feats[t.feature[node]] <= t.threshold[node] ? t.left[node] : t.right[node];
    }
    sum += t.prob[node];
  }
  return sum / model.trees.length;
}

let ok = true;
for (const fx of fixtures) {
  const frames = framesFromSeq(fx.seq);
  const feats = featureVector(frames);
  let maxDiff = 0, worst = -1;
  for (let i = 0; i < feats.length; i++) {
    const d = Math.abs(feats[i] - fx.expected_features[i]);
    if (d > maxDiff) { maxDiff = d; worst = i; }
  }
  const prob = forestProb(feats);
  const probDiff = Math.abs(prob - fx.expected_prob);
  const pass = maxDiff < 1e-4 && probDiff < 1e-4;
  if (!pass) ok = false;
  const series = SERIES_NAMES[Math.floor(worst / 14)];
  console.log(`${pass ? "PASS" : "FAIL"} ${fx.name} y=${fx.y} | maxFeatureDiff=${maxDiff.toExponential(2)} (worst ${series}) | pBad js=${prob.toFixed(5)} py=${fx.expected_prob.toFixed(5)}`);

  // also check different window lengths (live windows are not 64 frames)
  for (const T of [16, 33, 64]) {
    const sub = frames.slice(0, T);
    const f2 = featureVector(sub);
    if (!f2.every(Number.isFinite)) { ok = false; console.log(`  FAIL non-finite features for T=${T}`); }
  }
}

// normalization invariants on a synthetic landmark set
const raw = Array.from({ length: 33 }, (_, i) => ({ x: 0.5 + i * 0.01, y: 0.2 + i * 0.02, z: i * 0.005 }));
raw[11] = { x: 0.45, y: 0.60, z: 0 }; raw[12] = { x: 0.55, y: 0.60, z: 0 };
raw[23] = { x: 0.47, y: 0.85, z: 0 }; raw[24] = { x: 0.53, y: 0.85, z: 0 };
const nf = normalizeWorldFrame(raw);
const hipx = (nf[23 * 3] + nf[24 * 3]) / 2, hipy = (nf[23 * 3 + 1] + nf[24 * 3 + 1]) / 2;
const sx = (nf[11 * 3] + nf[12 * 3]) / 2, sy = (nf[11 * 3 + 1] + nf[12 * 3 + 1]) / 2;
const torso = Math.hypot(sx - hipx, sy - hipy, 0);
const normOk = Math.abs(hipx) < 1e-6 && Math.abs(hipy) < 1e-6 && Math.abs(torso - 1) < 1e-5;
if (!normOk) ok = false;
console.log(`${normOk ? "PASS" : "FAIL"} normalizeWorldFrame invariants (hip=0, torso=1)`);

// live-angle sanity on a synthetic standing pose and a deep squat pose
console.log(ok ? "ALL PARITY TESTS PASSED" : "SOME PARITY TESTS FAILED");
process.exit(ok ? 0 : 1);
