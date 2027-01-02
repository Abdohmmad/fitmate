/** Finds every text of the interface: what is inside t(...), and the lists whose texts are translated later. */
import { readFileSync, readdirSync } from "node:fs";

const web = new URL("../web/", import.meta.url), read = (f) => readFileSync(new URL(f, web), "utf8");
export const files = [...readdirSync(web).filter((f) => f.endsWith(".js") && !["library.js", "extra.js", "ar.js", "model.js", "judge.js", "sw.js", "boot.js", "voice.js"].includes(f)), ...readdirSync(new URL("screens/", web)).map((f) => "screens/" + f)];
const STRING = /"((?:[^"\\\n]|\\.)*)"/g, un = (s) => JSON.parse(`"${s}"`);

/** The text between the bracket at i and the one that closes it. Quotes are skipped. */
function inside(s, i) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '"') { k++; while (s[k] !== '"') k += s[k] === "\\" ? 2 : 1; continue; }
    if ("([{".includes(s[k])) depth++; else if (")]}".includes(s[k]) && !--depth) return s.slice(i + 1, k);
  }
  return "";
}
/** Only the first argument of t(): the second one holds values. */
function first(s) {
  let depth = 0;
  for (let k = 0; k < s.length; k++) {
    if (s[k] === '"') { k++; while (s[k] !== '"') k += s[k] === "\\" ? 2 : 1; continue; }
    if ("([{".includes(s[k])) depth++; else if (")]}".includes(s[k])) depth--; else if (s[k] === "," && !depth) return s.slice(0, k);
  }
  return s;
}
/** Strings that are compared or used as an index are not shown. */
const shown = (s) => [...s.replace(/[=!]==? ?"[^"]*"/g, "").replace(/\["[^"]*"\]/g, "").replace(/count\("\w+"/g, "").replace(/([{,] *)"[^"]*":/g, "$1").matchAll(STRING)].map((m) => un(m[1]));

/** Lists that are translated where they are shown: [file, a pattern that holds the list] */
const LISTS = [
  ["screens/start.js", /const ERRORS = \{[\s\S]*?\n\};/], ["screens/start.js", /const FIELDS = .*/], ["screens/start.js", /const ON = \[[\s\S]*?\n\];/],
  ["screens/setup.js", /export const (?:GOALS|LEVELS|EQUIPMENT|JOINTS) = .*/g], ["screens/setup.js", /const WHEEL = .*/], ["screens/setup.js", /review: \(d\) => .*?\]\]/],
  ["screens/camera.js", /const ERR = .*/], ["screens/camera.js", /const WHY = .*/], ["screens/library.js", /const (?:GROUPS|GEAR|LEVELS) = .*/g], ["screens/library.js", /tabs = e\.lib.*/],
  ["screens/admin.js", /const GROUPS = .*/], ["screens/food.js", /const SLOTS = .*/], ["screens/food.js", /\[\["camera", "Photo".*?\]\]/], ["screens/food.js", /\[\["kcal", "Calories[^\n]*?\]\]/g], ["screens/food.js", /const (?:mealCamera|label) = .*/g], ["screens/food.js", /\$\{n\("g", "Grams".*/],
  ["screens/coach.js", /const LINKS = .*/], ["screens/train.js", /\[\["bodyweight", "No equipment"\].*?\]\]/], ["screens/profile.js", /const COLORS = .*/], ["screens/profile.js", /const TRY = .*/], ["screens/profile.js", /const INFO = \{[\s\S]*?\n\};/], ["screens/profile.js", /\[\["help", "Help"\].*?\]\]/], ["screens/profile.js", /(?:n\("age"|pass\("current").*/g],
  ["screens/admin.js", /\$\{area\(.*/], ["screens/recovery.js", /const scoreText = .*/], ["screens/profile.js", /pass\("password", "Your password"/], ["nav.js", /const TABS = .*/], ["body.js", /export const MUSCLES = \{[\s\S]*?\n\};/], ["motion.js", /export const CLIPS = \{[\s\S]*?\n\};/], ["exercises.js", /(?:tips|avoid): \[.*/g], ["screens/log.js", /chips\(\["Easy".*?\]/], ["screens/setup.js", /\["Man", "Woman"\]/], ["screens/library.js", /\[\["Start position".*?\]\]/],
];
/** Words in those lists that are codes, names of people or videos, and never translated. */
const CODE = /^(?:kv boxed|btn alt|[a-z0-9_:/#.-]+|#.*|[A-Z][\w-]*Error|.*\d:\d\d|[\w-]{11})$/;
export function keys() {
  const out = new Map(), put = (k, f) => { if (/[a-z0-9,×]/i.test(k) && !out.has(k)) out.set(k, f); };
  for (const f of files) {
    const s = read(f).replace(/\/\*\*[\s\S]*?\*\//g, "");
    for (const m of s.matchAll(/(?<![\w.$])(?:t|say)\(/g)) { const a = inside(s, m.index + m[0].length - 1); for (const k of shown(first(a))) put(k, f); }
  }
  for (const [f, re] of LISTS) {
    const found = re.global ? [...read(f).matchAll(re)].map((m) => m[0]) : [read(f).match(re)?.[0]];
    if (!found.length || !found[0]) throw new Error(`Not found in ${f}: ${re}`);
    for (const part of found) for (const [, k] of part.matchAll(STRING)) if (!CODE.test(k)) put(un(k), f);
  }
  for (const k of ["reps", "seconds", "minutes", "sec", "min", "kg", "lb", "kcal", "protein", "carbs", "fat", "g", "cm", "years", "Chest", "Shoulders", "Biceps", "Forearms", "Core", "Quads", "Inner thighs", "Back", "Traps", "Triceps", "Lower back", "Glutes", "Hamstrings", "Calves"]) put(k, "units");
  return [...out].map(([k, f]) => ({ k, f }));
}
