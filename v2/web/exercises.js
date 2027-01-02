/** Every exercise the app knows: the 12 main ones with their own tips, the library, and what an admin changed. */
import { LIB, VIDEOS } from "./library.js";
import { EXTRA } from "./extra.js";
import { api } from "./store.js";
import { ar, t } from "./i18n.js";

export const EX = {
  squat: { name: "Barbell Back Squat", work: { main: ["Quads", "Glutes"], help: ["Core", "Hamstrings", "Lower back"] }, motion: "squat", data: "Squat", short: "Back Squat", group: "Legs", level: "Intermediate",
    tips: ["Keep your chest up and back neutral.", "Push your knees out over your toes.", "Go down until thighs are parallel."],
    avoid: ["Knees falling inward on the way up.", "Heels lifting off the floor.", "Stopping before your thighs are parallel."],
    mistakes: ["QKKXd6celO0", "5 squat mistakes", "Squat University", "5:26"] },
  bench: { name: "Bench Press", work: { main: ["Chest"], help: ["Triceps", "Shoulders"] }, motion: "bench", data: "BenchPress", group: "Chest", level: "Intermediate",
    tips: ["Squeeze your shoulder blades together.", "Lower the bar to mid chest.", "Keep both feet flat on the floor."],
    avoid: ["Lifting your hips off the bench.", "Bouncing the bar off your chest.", "Elbows flared straight out to the sides."],
    mistakes: ["U4BS9EXvfyg", "5 bench press mistakes", "Buff Dudes", "4:56"] },
  deadlift: { name: "Deadlift", work: { main: ["Hamstrings", "Glutes", "Lower back"], help: ["Back", "Traps", "Forearms"] }, motion: "deadlift", data: "Deadlift", group: "Back", level: "Advanced",
    tips: ["Keep the bar close to your legs.", "Brace your core before you pull.", "Push the floor away with your feet."],
    avoid: ["Rounding your lower back.", "Letting the bar drift away from your legs.", "Leaning back too far at the top."],
    mistakes: ["TM1mpvglJq4", "3 deadlift mistakes", "eugene teo", "2:54"] },
  ohp: { name: "Overhead Press", work: { main: ["Shoulders"], help: ["Triceps", "Core"] }, group: "Shoulders", level: "Intermediate",
    tips: ["Squeeze your glutes to protect your back.", "Move your head back, then through.", "Finish with the bar over mid foot."],
    avoid: ["Arching your lower back.", "Pushing the bar forward, not straight up.", "Bending your wrists back."],
    mistakes: ["5a6bRnvjlgg", "5 overhead press mistakes", "Buff Dudes", "5:11"] },
  row: { name: "Barbell Row", work: { main: ["Back"], help: ["Biceps", "Lower back", "Forearms"] }, group: "Back", level: "Intermediate",
    tips: ["Hinge at the hips with a flat back.", "Pull the bar to your lower ribs.", "Control the way down."],
    avoid: ["Rounding your back.", "Standing up more with every rep.", "Swinging the weight up."],
    mistakes: ["ML1L5ytxLMY", "Barbell row form and mistakes", "BarBend", "5:39"] },
  pulldown: { name: "Lat Pulldown", work: { main: ["Back"], help: ["Biceps"] }, group: "Back", level: "Beginner",
    tips: ["Pull with your elbows, not your hands.", "Bring the bar to your upper chest.", "Do not swing your body."],
    avoid: ["Leaning far back to move the weight.", "Pulling the bar behind your neck.", "Letting the weight snap your arms up."],
    mistakes: ["trZQjegcRx0", "Lat pulldown and a common mistake", "Muscle & Motion", "0:36"] },
  lateral: { name: "Lateral Raise", work: { main: ["Shoulders"], help: ["Traps"] }, group: "Shoulders", level: "Beginner",
    tips: ["Lead with your elbows.", "Stop at shoulder height.", "Lower slowly."],
    avoid: ["Swinging your body to start the lift.", "Shrugging your shoulders to your ears.", "Going too heavy."],
    mistakes: ["K5hFLVJnnsw", "8 lateral raise mistakes", "Sean Nalewanyj", "5:51"] },
  legpress: { name: "Leg Press", work: { main: ["Quads", "Glutes"], help: ["Hamstrings"] }, group: "Legs", level: "Beginner",
    tips: ["Keep your lower back on the pad.", "Do not lock your knees.", "Push through your whole foot."],
    avoid: ["Lower back rolling off the pad.", "Locking your knees at the top.", "Pushing with your toes only."],
    mistakes: ["NgsghfPG8h4", "6 leg press mistakes", "LIVESTRONG", "3:47"] },
  legcurl: { name: "Leg Curl", work: { main: ["Hamstrings"], help: ["Calves"] }, group: "Legs", level: "Beginner",
    tips: ["Keep your hips down.", "Curl all the way.", "Lower slowly."],
    avoid: ["Hips lifting off the pad.", "Doing only half of the movement.", "Dropping the weight quickly."],
    mistakes: ["vl5nUdE9mWM", "Lying leg curl set up and mistakes", "Physique Development", "2:43"] },
  calf: { name: "Calf Raise", work: { main: ["Calves"], help: [] }, group: "Legs", level: "Beginner",
    tips: ["Pause at the top.", "Stretch at the bottom.", "Keep your knees straight."],
    avoid: ["Bouncing at the bottom.", "Skipping the stretch.", "Bending your knees to help."],
    mistakes: ["SVtg-1loH4c", "Standing calf raise mistakes", "Colossus Fitness", "2:01"] },
  pushdown: { name: "Triceps Pushdown", work: { main: ["Triceps"], help: [] }, group: "Arms", level: "Beginner",
    tips: ["Keep your elbows by your sides.", "Straighten your arms fully.", "Control the way up."],
    avoid: ["Elbows moving forward and back.", "Leaning your whole body on the bar.", "Not straightening your arms."],
    mistakes: ["yftl1tBWmKk", "10 triceps pushdown mistakes", "Renaissance Periodization", "13:19"] },
  plank: { name: "Plank", work: { main: ["Core"], help: ["Shoulders"] }, group: "Core", level: "Beginner",
    tips: ["Keep a straight line from head to heels.", "Squeeze your glutes.", "Breathe normally."],
    avoid: ["Hips sagging toward the floor.", "Hips pushed up too high.", "Holding your breath."],
    mistakes: ["6LqqeBtFn9M", "Plank technique and mistakes", "Get Exercise Confident", "2:44"] },
};

/** The camera check judges depth and knees from the front, so it works for squats that are done that way. */
export const AI_CHECK = new Set(["squat", "front-squat", "bodyweight-squat", "db-goblet-squat"]);
const MINUTES = new Set(["running", "walking", "cycling", "treadmill-running", "incline-treadmill-walk"]);

for (const [id, rep, name, group, gear, level, main, help, only, timed] of LIB) {
  const own = EX[id], unit = group === "Cardio" ? (gear === "Cardio machine" || MINUTES.has(id) ? "minutes" : "seconds") : timed ? "seconds" : "reps";
  const poses = (only || ["start", "peak"]).map((p) => `lib/${rep || id}-${p}`), [arabic, joints] = EXTRA[id];
  const e = (EX[id] = { work: { main, help }, ...own, group, gear, level, unit, poses, video: VIDEOS.has(id), lib: !own, pic: own ? "ex/" + id : poses.at(-1), ai: AI_CHECK.has(id), joints: joints ? joints.split(",") : [] });
  rename(id, own?.name ?? name, arabic);
  if (own) { e.tips = own.tips.map((x) => t(x)); e.avoid = own.avoid.map((x) => t(x)); }
}
function rename(id, en, arabic) { const e = EX[id]; e.en = en; e.ar = arabic; e.name = ar ? arabic : en; e.find = plain(`${en} ${en.replaceAll(/[\s-]/g, "")} ${arabic}`); }
/** Text to search in: no Arabic marks, and the letters people mix up are the same letter. */
export function plain(s) { return s.toLowerCase().replace(/[\u064b-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي"); }

export const unitOf = (id) => EX[id]?.unit ?? "reps";
/** Exercises where a set has a weight. */
export const loaded = (id) => ["Barbell", "Dumbbell", "Machine", "Cable", "Kettlebell"].includes(EX[id]?.gear);
export const visible = () => Object.entries(EX).filter(([, e]) => !e.off);

/* ---------- what an admin changed ---------- */
const KEY = "fitmate-exercises";
let applied = "";
function apply(list) {
  for (const x of list) {
    const e = (EX[x.id] ??= { poses: [], pic: null, lib: true, custom: true, video: false, ai: false });
    e.off = !x.active;

    if (x.custom || x.edited) Object.assign(e, { group: x.group, gear: x.gear, level: x.level, unit: x.unit, work: { main: x.main, help: x.help }, joints: x.joints,
      own: { about: (ar ? x.about_ar || x.about_en : x.about_en || x.about_ar) ?? "", steps: ((ar ? x.steps_ar || x.steps_en : x.steps_en || x.steps_ar) ?? "").split("\n").map((l) => l.trim()).filter(Boolean) } });
    rename(x.id, x.en, x.ar);
  }
}
try { const old = localStorage.getItem(KEY); if (old) { apply(JSON.parse(old)); applied = old; } } catch { /* damaged copy: the server sends it again */ }
/** Returns true when something is different from the copy on the device. */
export async function loadChanges() {
  const { exercises } = await api("GET", "exercises"), text = JSON.stringify(exercises);
  if (text === applied) return false;
  for (const e of Object.values(EX)) e.off = false;
  apply(exercises); applied = text;
  try { localStorage.setItem(KEY, text); } catch { /* storage is full: it is loaded again next time */ }
  return true;
}

/* ---------- how to do it ---------- */
const json = (file) => fetch(file).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
let steps, arabic;
/** { about, steps, tips, english }: english is true when the Arabic text is not written yet. */
export async function howTo(id) {
  const own = EX[id].own;
  if (own?.steps.length || EX[id].custom) return { about: own.about, steps: own.steps, tips: [] };
  if (ar) {
    arabic ??= json("steps-ar.json").catch((e) => { arabic = null; throw e; });
    const x = (await arabic)[id];
    if (x) return { about: own?.about || x[0], steps: x[1], tips: [] };
  }
  steps ??= json("steps.json").catch((e) => { steps = null; throw e; });
  const [about, list, tips] = (await steps)[id];
  return { about: own?.about || about, steps: list, tips: EX[id].lib ? tips : [], english: ar };
}
