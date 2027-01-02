/** tools/steps-ar.txt -> web/steps-ar.json. Run: node tools/build_steps.mjs */
import { readFileSync, writeFileSync } from "node:fs";
const at = (f) => new URL(f, import.meta.url), known = JSON.parse(readFileSync(at("../web/steps.json"), "utf8")), out = {};
for (const line of readFileSync(at("steps-ar.txt"), "utf8").split("\n")) {
  if (!line.trim() || line[0] === "#") continue;
  const [id, about, ...steps] = line.split("|").map((x) => x.trim());
  if (!known[id]) throw new Error("Unknown exercise: " + id);
  if (steps.length < 2) throw new Error("Too few steps: " + id);
  out[id] = [about, steps];
}
writeFileSync(at("../web/steps-ar.json"), JSON.stringify(out));
console.log(Object.keys(out).length, "exercises");
