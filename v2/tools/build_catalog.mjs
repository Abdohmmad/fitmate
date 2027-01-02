/**
 * Builds two files from the exercise library and the Arabic names:
 *   server/catalog.json  what the server needs: plans, injuries and foreign keys
 *   web/extra.js         Arabic names and the joints each exercise loads
 * Run from v2/:  node tools/build_catalog.mjs
 */
import fs from "node:fs";
import { LIB } from "../web/library.js";

const here = (p) => new URL(p, import.meta.url);
const AR = new Map(fs.readFileSync(here("names-ar.txt"), "utf8").trim().split("\n").map((l) => l.split("|")));
// names of the 12 main exercises as the app shows them
const MAIN = { squat: "Barbell Back Squat", bench: "Bench Press", deadlift: "Deadlift", ohp: "Overhead Press", row: "Barbell Row", pulldown: "Lat Pulldown", lateral: "Lateral Raise", legpress: "Leg Press", legcurl: "Leg Curl", calf: "Calf Raise", pushdown: "Triceps Pushdown", plank: "Plank" };
const MINUTES = new Set(["running", "walking", "cycling", "treadmill-running", "incline-treadmill-walk"]);

/** The joints an exercise loads, from its kind of movement. Used to leave out exercises when a joint hurts. */
export function joints(id, group, gear, main) {
  const J = new Set(), has = (re) => re.test(id), add = (...x) => x.forEach((j) => J.add(j));
  if (group === "Stretching") return [];
  if (group === "Legs") {
    if (has(/squat|lunge|leg-?press|step-up|split|pistol|wall-sit|chair-pose|box-jump|sissy|leg-extension|single-leg-extension|terminal-knee|nordic|warrior|crescent|extended-side|eagle|dancer/)) add("knee", "hip");
    if (has(/deadlift|rdl|good-morning|pull-through|swing|hinge|warrior-three/)) add("hip", "lower_back");
    if (has(/thrust|bridge|glute-drive|kickback|hydrant|clamshell|abduction|adduction|lateral-walk|sumo-walk|side-kick|tabletop/)) add("hip");
    if (has(/calf|tibialis|stance|stand$|tree|heel-to-toe/)) add("ankle");
    if (has(/leg-curl|legcurl|hamstring-curl|standing-curl|nordic/)) add("knee");
    if (has(/jump|plyo/)) add("knee", "ankle");
    if (gear === "Barbell" && has(/squat|lunge|deadlift|good-morning/)) add("lower_back");
    if (has(/overhead/)) add("shoulder", "wrist");
  } else if (group === "Chest") {
    add("shoulder");
    if (!has(/fly|pec-deck|pullover/)) add("elbow");
    if (has(/push-up|planche|dips|ring/)) add("wrist");
  } else if (group === "Shoulders") {
    add("shoulder");
    if (has(/press|ohp|thruster|jerk|clean|handstand|pike|hold|carry/)) add("elbow");
    if (has(/^ohp|paused-ohp|push-press|thruster|jerk|clean|landmine|carry/) || (gear === "Barbell" && has(/press/) && !has(/seated/))) add("lower_back");
    if (has(/thruster|jerk|clean|push-press|high-pull/)) add("knee");
    if (has(/shrug|neck|halo/)) { add("neck"); if (has(/neck-side/)) J.delete("shoulder"); }
    if (has(/upright|handstand|pike|dog|dolphin|bottoms-up/)) add("wrist");
  } else if (group === "Back") {
    if (has(/deadlift|rack-pull|jefferson|good-morning/)) add("lower_back", "hip");
    else if (has(/back-extension|superman|locust|bow-pose|hyperextension/)) add("lower_back");
    else if (has(/shrug/)) add("neck");
    else add("shoulder", "elbow");
    if (has(/row|bench-pull/) && !has(/supported|seated|kneeling|inverted|ring|trx|bench-pull|single-arm-db/)) add("lower_back");
    if (has(/renegade|muscle-up|hang|climb/)) add("wrist");
  } else if (group === "Arms") {
    if (!has(/wrist|pinch/)) add("elbow");
    if (has(/wrist|pinch|curl|crow|dips/)) add("wrist");
    if (has(/dip|overhead|bench-press|incline-bench|crow/)) add("shoulder");
  } else if (group === "Core") {
    if (has(/plank|rollout|bear|dog|side-bend$|pilates-leg|push/)) add("shoulder");
    if (has(/high-plank|bear|downward|l-sit|half-moon|pilates-leg|reverse-plank|tabletop|single-arm-plank|copenhagen/)) add("wrist");
    if (has(/hang|toes-to-bar|captain|flag|ring|human/)) add("shoulder");
    if (has(/crunch|sit-up|leg-raise|v-sit|v-ups|flutter|scissor|hollow|twist|side-bend|dragon|rollout|windshield|boat|slam|throw|carry|zercher|jackknife|six-inch|cocoons|pike/)) add("lower_back");
    if (has(/crunch|sit-up|roll-over|shoulderstand/)) add("neck");
    if (has(/knee-drive|copenhagen|crescent|revolved/)) add("knee");
  } else if (group === "Cardio") {
    if (has(/running|jump|jacks|high-knees|burpees|heel-flicks|climbers|stair/)) add("knee", "ankle");
    if (has(/rowing|ski|battle|burpees/)) add("lower_back", "shoulder");
    if (has(/incline/)) add("ankle");
  } else { // full body
    add("lower_back", "shoulder");
    if (!has(/lever|l-sit|chin-tuck|walk|carry|windmill/)) add("knee", "hip");
    if (has(/snatch|clean|jerk|l-sit|crawl|inchworm|walk|carry/)) add("wrist");
    if (has(/chin-tuck/)) { J.clear(); add("neck"); }
    if (has(/windmill/)) add("hip");
  }
  return [...J];
}

const all = LIB.map(([id, , name, group, gear, level, main, help, , timed]) => ({
  id, en: MAIN[id] ?? name, ar: AR.get(id), group, gear, level,
  unit: group === "Cardio" ? (gear === "Cardio machine" || MINUTES.has(id) ? "minutes" : "seconds") : timed ? "seconds" : "reps",
  main, help, joints: joints(id, group, gear, main),
}));
const missing = all.filter((e) => !e.ar).map((e) => e.id);
if (missing.length) throw new Error("No Arabic name for: " + missing.join(", "));
fs.writeFileSync(here("../server/catalog.json"), "[\n" + all.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n");
fs.writeFileSync(here("../web/extra.js"), "// Made by tools/build_catalog.mjs: exercise id -> [Arabic name, joints it loads]\nexport const EXTRA = {\n"
  + all.map((e) => `${JSON.stringify(e.id)}:${JSON.stringify([e.ar, e.joints.join(",")])}`).join(",\n") + "\n};\n");
console.log(`${all.length} exercises written`);
