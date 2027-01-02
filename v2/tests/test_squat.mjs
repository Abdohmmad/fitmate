/** The knee model in the browser gives the same numbers as python, and the judge gives the right answer on made-up squats. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SqModel, featureVector, normalizeWorldFrame } from "../web/model.js";
import { RepJudge } from "../web/judge.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), json = read("../web/models/squat-model/model.json");
const model = new SqModel(); model.model = json; model.ready = true;
const forest = (x) => json.trees.reduce((a, t) => { let n = 0; while (t.left[n] !== -1) n = x[t.feature[n]] <= t.threshold[n] ? t.left[n] : t.right[n]; return a + t.prob[n]; }, 0) / json.trees.length;

test("the browser and python agree", () => {
  for (const f of read("../ml/data/fixtures.json")) {
    const frames = f.seq.map((p) => Float32Array.from(p.flat())), x = featureVector(frames);
    x.forEach((v, i) => assert.ok(Math.abs(v - f.features[i]) < 1e-3, `${f.name}, number ${i}: ${v} and ${f.features[i]}`));
    assert.ok(Math.abs(forest(x) - f.prob) < 1e-3, f.name);
    for (const n of [16, 33]) assert.ok(featureVector(frames.slice(0, n)).every(Number.isFinite));
  }
});

test("a live frame is centred on the hips and scaled to the torso", () => {
  const raw = Array.from({ length: 33 }, (_, i) => ({ x: 0.5 + i * 0.01, y: 0.2 + i * 0.02, z: i * 0.005 }));
  for (const [i, x, y] of [[11, 0.45, 0.6], [12, 0.55, 0.6], [23, 0.47, 0.85], [24, 0.53, 0.85]]) raw[i] = { x, y, z: 0 };
  const f = normalizeWorldFrame(raw), mid = (a, b, k) => (f[a * 3 + k] + f[b * 3 + k]) / 2;
  assert.ok(Math.abs(mid(23, 24, 0)) < 1e-6 && Math.abs(mid(23, 24, 1)) < 1e-6);
  assert.ok(Math.abs(Math.hypot(mid(11, 12, 0), mid(11, 12, 1)) - 1) < 1e-5);
});

test("made-up squats get the right answer", (t) => {
  const python = process.env.PYTHON ?? (process.platform === "win32" ? "python" : "python3"), made = spawnSync(python, [fileURLToPath(new URL("../ml/make_judge_cases.py", import.meta.url))], { maxBuffer: 2 ** 28 });
  if (made.status !== 0) return t.skip("needs python with numpy: pip install -r ml/requirements.txt");
  const count = {};
  for (const c of JSON.parse(made.stdout)) {
    const judge = new RepJudge(model), out = []; let at = 0;
    for (const f of c.frames) { const r = judge.update(f.map(([x, y, z]) => ({ x: x / c.aspect, y, z: z / c.aspect, visibility: 1 })), c.aspect, (at += 1000 / c.fps)).rep; if (r) out.push(r.result === "bad" ? r.errors.join("+") : r.result); }
    // a shallow squat is called shallow or is not counted. It is never called good
    const ok = c.group === "shallow" ? out.every((x) => x.includes("shallow")) : JSON.stringify(out) === JSON.stringify(c.want), g = (count[c.group] ??= [0, 0]);
    g[1]++; if (ok) g[0]++; else t.diagnostic(`${c.group} ${c.info}: got ${out}, want ${c.want}`);
  }
  for (const [k, [a, b]] of Object.entries(count)) { t.diagnostic(`${k}: ${a}/${b}`); assert.ok(a / b >= 0.97, `${k}: ${a}/${b}`); }
});
