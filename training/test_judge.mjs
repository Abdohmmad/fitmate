// Runs the page's real rep/verdict logic on generated reps and on the dataset.
// Run: node training/test_judge.mjs   (needs models_src/judge_cases.json, see make_judge_cases.py)
import fs from "node:fs";
import { SqModel } from "../demo/model.js";
import { RepJudge } from "../demo/judge.js";
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const model = new SqModel();
model.model = read("../demo/models/squat-model/model.json"); model.ready = true;
const cases = read("../models_src/judge_cases.json");
let fail = 0; const tally = {};
for (const c of cases) {
  const j = new RepJudge(model), out = []; let t = 0;
  for (const f of c.frames) {
    // store image-space coords for this camera shape, as MediaPipe would report them
    const lms = f.map(([x, y, z]) => ({ x: x / c.aspect, y, z: z / c.aspect, visibility: 1 }));
    const r = j.update(lms, c.aspect, (t += 1000 / c.fps)).rep;
    if (r) out.push(r.result === "bad" ? r.errors.join("+") : r.result);
  }
  const ok = JSON.stringify(out) === JSON.stringify(c.expect);
  const g = (tally[c.group] ??= [0, 0]); g[1]++; if (ok) g[0]++; else { fail++; if (fail < 12) console.log("MISS", c.group, c.info, "got", out, "want", c.expect); }
}
for (const [k, [a, b]] of Object.entries(tally)) console.log(`${k}: ${a}/${b}`);
process.exit(fail / cases.length > 0.03 ? 1 : 0);
