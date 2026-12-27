/** Demo data and the user's state. State stays on the device (localStorage). */
import { LIB, VIDEOS } from "./library.js";
const KEY = "fitmate-app-v1";

export const EX = {
  squat: { name: "Barbell Back Squat", work: { main: ["Quads", "Glutes"], help: ["Core", "Hamstrings", "Lower back"] }, motion: "squat", data: "Squat", short: "Back Squat", muscles: ["Quads", "Glutes", "Core"], group: "Legs", level: "Intermediate", kg: 90, reps: 5, sets: 4, ai: true,
    tips: ["Keep your chest up and back neutral.", "Push your knees out over your toes.", "Go down until thighs are parallel."],
    avoid: ["Knees falling inward on the way up.", "Heels lifting off the floor.", "Stopping before your thighs are parallel."],
    mistakes: ["QKKXd6celO0", "5 squat mistakes", "Squat University", "5:26"] },
  bench: { name: "Bench Press", work: { main: ["Chest"], help: ["Triceps", "Shoulders"] }, motion: "bench", data: "BenchPress", muscles: ["Chest", "Triceps"], group: "Chest", level: "Intermediate", kg: 85, reps: 8, sets: 4, soon: true,
    tips: ["Squeeze your shoulder blades together.", "Lower the bar to mid chest.", "Keep both feet flat on the floor."],
    avoid: ["Lifting your hips off the bench.", "Bouncing the bar off your chest.", "Elbows flared straight out to the sides."],
    mistakes: ["U4BS9EXvfyg", "5 bench press mistakes", "Buff Dudes", "4:56"] },
  deadlift: { name: "Deadlift", work: { main: ["Hamstrings", "Glutes", "Lower back"], help: ["Back", "Traps", "Forearms"] }, motion: "deadlift", data: "Deadlift", muscles: ["Back", "Hamstrings"], group: "Back", level: "Advanced", kg: 110, reps: 5, sets: 3, soon: true,
    tips: ["Keep the bar close to your legs.", "Brace your core before you pull.", "Push the floor away with your feet."],
    avoid: ["Rounding your lower back.", "Letting the bar drift away from your legs.", "Leaning back too far at the top."],
    mistakes: ["TM1mpvglJq4", "3 deadlift mistakes", "eugene teo", "2:54"] },
  ohp: { name: "Overhead Press", work: { main: ["Shoulders"], help: ["Triceps", "Core"] }, muscles: ["Shoulders", "Triceps"], group: "Shoulders", level: "Intermediate", kg: 40, reps: 10, sets: 3, soon: true,
    tips: ["Squeeze your glutes to protect your back.", "Move your head back, then through.", "Finish with the bar over mid foot."],
    avoid: ["Arching your lower back.", "Pushing the bar forward, not straight up.", "Bending your wrists back."],
    mistakes: ["5a6bRnvjlgg", "5 overhead press mistakes", "Buff Dudes", "5:11"] },
  row: { name: "Barbell Row", work: { main: ["Back"], help: ["Biceps", "Lower back", "Forearms"] }, muscles: ["Back", "Biceps"], group: "Back", level: "Intermediate", kg: 60, reps: 8, sets: 4,
    tips: ["Hinge at the hips with a flat back.", "Pull the bar to your lower ribs.", "Control the way down."],
    avoid: ["Rounding your back.", "Standing up more with every rep.", "Swinging the weight up."],
    mistakes: ["ML1L5ytxLMY", "Barbell row form and mistakes", "BarBend", "5:39"] },
  pulldown: { name: "Lat Pulldown", work: { main: ["Back"], help: ["Biceps"] }, muscles: ["Back", "Biceps"], group: "Back", level: "Beginner", kg: 55, reps: 12, sets: 3,
    tips: ["Pull with your elbows, not your hands.", "Bring the bar to your upper chest.", "Do not swing your body."],
    avoid: ["Leaning far back to move the weight.", "Pulling the bar behind your neck.", "Letting the weight snap your arms up."],
    mistakes: ["trZQjegcRx0", "Lat pulldown and a common mistake", "Muscle & Motion", "0:36"] },
  lateral: { name: "Lateral Raise", work: { main: ["Shoulders"], help: ["Traps"] }, muscles: ["Shoulders"], group: "Shoulders", level: "Beginner", kg: 10, reps: 15, sets: 3,
    tips: ["Lead with your elbows.", "Stop at shoulder height.", "Lower slowly."],
    avoid: ["Swinging your body to start the lift.", "Shrugging your shoulders to your ears.", "Going too heavy."],
    mistakes: ["K5hFLVJnnsw", "8 lateral raise mistakes", "Sean Nalewanyj", "5:51"] },
  legpress: { name: "Leg Press", work: { main: ["Quads", "Glutes"], help: ["Hamstrings"] }, muscles: ["Quads", "Glutes"], group: "Legs", level: "Beginner", kg: 160, reps: 10, sets: 3,
    tips: ["Keep your lower back on the pad.", "Do not lock your knees.", "Push through your whole foot."],
    avoid: ["Lower back rolling off the pad.", "Locking your knees at the top.", "Pushing with your toes only."],
    mistakes: ["NgsghfPG8h4", "6 leg press mistakes", "LIVESTRONG", "3:47"] },
  legcurl: { name: "Leg Curl", work: { main: ["Hamstrings"], help: ["Calves"] }, muscles: ["Hamstrings"], group: "Legs", level: "Beginner", kg: 40, reps: 12, sets: 3,
    tips: ["Keep your hips down.", "Curl all the way.", "Lower slowly."],
    avoid: ["Hips lifting off the pad.", "Doing only half of the movement.", "Dropping the weight quickly."],
    mistakes: ["vl5nUdE9mWM", "Lying leg curl set up and mistakes", "Physique Development", "2:43"] },
  calf: { name: "Calf Raise", work: { main: ["Calves"], help: [] }, muscles: ["Calves"], group: "Legs", level: "Beginner", kg: 60, reps: 15, sets: 4,
    tips: ["Pause at the top.", "Stretch at the bottom.", "Keep your knees straight."],
    avoid: ["Bouncing at the bottom.", "Skipping the stretch.", "Bending your knees to help."],
    mistakes: ["SVtg-1loH4c", "Standing calf raise mistakes", "Colossus Fitness", "2:01"] },
  pushdown: { name: "Triceps Pushdown", work: { main: ["Triceps"], help: [] }, muscles: ["Triceps"], group: "Arms", level: "Beginner", kg: 25, reps: 12, sets: 3,
    tips: ["Keep your elbows by your sides.", "Straighten your arms fully.", "Control the way up."],
    avoid: ["Elbows moving forward and back.", "Leaning your whole body on the bar.", "Not straightening your arms."],
    mistakes: ["yftl1tBWmKk", "10 triceps pushdown mistakes", "Renaissance Periodization", "13:19"] },
  plank: { name: "Plank", work: { main: ["Core"], help: ["Shoulders"] }, muscles: ["Core"], group: "Core", level: "Beginner", kg: 0, reps: 45, sets: 3,
    tips: ["Keep a straight line from head to heels.", "Squeeze your glutes.", "Breathe normally."],
    avoid: ["Hips sagging toward the floor.", "Hips pushed up too high.", "Holding your breath."],
    mistakes: ["6LqqeBtFn9M", "Plank technique and mistakes", "Get Exercise Confident", "2:44"] },
};

// the 12 above come first and keep their own data; the rest of the library is added after them
const MINUTES = ["Cardio machine"], OUTSIDE = ["running", "walking", "cycling", "treadmill-running", "incline-treadmill-walk"];
for (const [id, rep, name, group, gear, level, main, help, only, timed] of LIB) {
  const own = EX[id], unit = group === "Cardio" ? (MINUTES.includes(gear) || OUTSIDE.includes(id) ? "minutes" : "seconds") : timed ? "seconds" : "reps";
  const more = { gear, unit, poses: (only || ["start", "peak"]).map((p) => `lib/${rep || id}-${p}`), video: VIDEOS.has(id) };
  if (own) Object.assign(own, more, { pic: "ex/" + id });
  else EX[id] = { name, group, level, work: { main, help }, muscles: main, kg: 0, sets: unit === "minutes" ? 1 : 3, reps: { minutes: 10, seconds: 30, reps: 12 }[unit], lib: true, pic: more.poses.at(-1), ...more };
}
let steps;
/** Exercise id -> [what it is, steps, tips]. Read once, when the first exercise opens. */
export const howTo = () => (steps ??= fetch("steps.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { steps = null; throw e; }));

export const WORKOUTS = {
  upperA: { name: "Upper Body A", focus: "Chest · Back · Shoulders", min: 55, list: ["bench", "row", "ohp", "pulldown", "lateral"] },
  lowerA: { name: "Lower Body A", focus: "Quads · Glutes · Calves", min: 50, list: ["squat", "legpress", "legcurl", "calf", "plank"] },
  upperB: { name: "Upper Body B", focus: "Back · Shoulders · Arms", min: 55, list: ["row", "ohp", "bench", "pulldown", "pushdown"] },
  lowerB: { name: "Lower Body B", focus: "Hamstrings · Glutes · Core", min: 50, list: ["deadlift", "squat", "legcurl", "calf", "plank"] },
};
const PLAN = { 6: "upperA", 0: "lowerA", 2: "upperB", 3: "lowerB" }; // Date.getDay() -> workout
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** The workout of a day: the user's own split when there is one, else the ready plan. */
const planned = (n) => (WORKOUTS.mine ? (S.split.days.includes(DAY[n]) ? "mine" : null) : PLAN[n] ?? null);

export const dayName = (d, long) => d.toLocaleDateString("en", { weekday: long ? "long" : "short" });
/** The training week starts on Saturday. */
export function week(today = new Date()) {
  const start = new Date(today); start.setDate(today.getDate() - ((today.getDay() + 1) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    return { date: d, id: planned(d.getDay()), today: d.toDateString() === today.toDateString() };
  });
}
/** Today's workout, or the next one when today is a rest day. */
export function currentWorkout() {
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    const id = planned(d.getDay());
    if (id) return { id, date: d, inDays: i, ...WORKOUTS[id] };
  }
}

const START = {
  signedIn: false,
  user: { name: "Ahmed", gender: "Man", age: 22, height: 180, weight: 80, goal: "Build muscle", days: "4 days", injury: "No injuries" },
  target: { kcal: 2650, p: 165, c: 318, f: 80 },
  meals: [
    { slot: "Breakfast", name: "Eggs and oats", kcal: 520, p: 31, c: 58, f: 18 },
    { slot: "Lunch", name: "Chicken and rice", kcal: 710, p: 42, c: 82, f: 23 },
  ],
  log: {},          // "workout date" -> { exercise: [{kg, reps, done}] }
  started: {},      // "workout date" -> when it was opened
  checks: [],       // saved camera checks
  split: null,
  chat: [
    { from: "coach", text: "How did leg day feel yesterday?" },
    { from: "me", text: "My left knee hurt on the last set" },
    { from: "coach", text: "Sorry to hear that. I will swap lunges for leg press this week. If pain stays, see a physiotherapist." },
  ],
  prefs: { workout: true, water: true, offline: true, unit: "kg", health: true, fit: false, spotify: true, voice: false, watch: false },
  basket: [], plan: "Pro", water: { day: "", ml: 0 },
};

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* private mode or damaged data: start fresh */ }
export const S = { ...structuredClone(START), ...saved };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage is full or blocked */ } };
/** Turns the saved split into a workout. Call it after S.split changes. */
export function useSplit() {
  delete WORKOUTS.mine;
  const list = S.split?.list?.filter((id) => EX[id]) ?? [];
  if (!list.length || !S.split.days?.length) return;
  const text = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`);
  WORKOUTS.mine = { name: text(S.split.name), focus: [...new Set(list.flatMap((id) => EX[id].work.main))].slice(0, 3).join(" · "), min: 5 + list.reduce((a, id) => a + EX[id].sets * 3, 0), list };
}
useSplit();
export const signOut = () => { Object.assign(S, structuredClone(START)); useSplit(); save(); };

export const eaten = () => S.meals.reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { kcal: 0, p: 0, c: 0, f: 0 });

export const WATER_GOAL = 3000;
export const water = () => (S.water?.day === new Date().toDateString() ? S.water.ml : 0);
export function drink(ml = 250) { S.water = { day: new Date().toDateString(), ml: water() + ml }; save(); return S.water.ml; }

/** Sets for each muscle in this training week: planned, and ticked in the log. A helping muscle counts half. */
export function muscleSets() {
  const out = {}, add = (ex, k, n) => { const { main, help } = EX[ex].work; for (const m of [...main, ...help]) (out[m] ??= { plan: 0, done: 0 })[k] += main.includes(m) ? n : n / 2; };
  for (const { date, id } of week()) {
    if (id) for (const ex of WORKOUTS[id].list) add(ex, "plan", EX[ex].sets);
    for (const w in WORKOUTS) for (const [ex, sets] of Object.entries(S.log[w + " " + date.toDateString()] ?? {})) if (EX[ex]) add(ex, "done", sets.filter((x) => x.done).length);
  }
  return out;
}

const logKey = (w) => w + " " + new Date().toDateString();
export function startLog(w) { S.started[logKey(w)] ??= Date.now(); save(); }
export const startedAt = (w) => S.started[logKey(w)] ?? Date.now();
export function setsOf(w, ex) {
  const day = (S.log[logKey(w)] ??= {});
  return (day[ex] ??= Array.from({ length: EX[ex].sets }, () => ({ kg: EX[ex].kg, reps: EX[ex].reps, done: false })));
}
export function totals(w) {
  const done = WORKOUTS[w].list.flatMap((ex) => setsOf(w, ex).filter((s) => s.done));
  return { sets: done.length, volume: done.reduce((a, s) => a + s.kg * s.reps, 0), minutes: Math.max(1, Math.round((Date.now() - startedAt(w)) / 60000)) };
}
