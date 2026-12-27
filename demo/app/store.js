/** Demo data and the user's state. State stays on the device (localStorage). */
const KEY = "fitmate-app-v1";

export const EX = {
  squat: { name: "Barbell Back Squat", short: "Back Squat", muscles: ["Quads", "Glutes", "Core"], group: "Legs", level: "Intermediate", kg: 90, reps: 5, sets: 4, ai: true,
    tips: ["Keep your chest up and back neutral.", "Push your knees out over your toes.", "Go down until thighs are parallel."] },
  bench: { name: "Bench Press", muscles: ["Chest", "Triceps"], group: "Chest", level: "Intermediate", kg: 85, reps: 8, sets: 4, soon: true,
    tips: ["Squeeze your shoulder blades together.", "Lower the bar to mid chest.", "Keep both feet flat on the floor."] },
  deadlift: { name: "Deadlift", muscles: ["Back", "Hamstrings"], group: "Back", level: "Advanced", kg: 110, reps: 5, sets: 3, soon: true,
    tips: ["Keep the bar close to your legs.", "Brace your core before you pull.", "Push the floor away with your feet."] },
  ohp: { name: "Overhead Press", muscles: ["Shoulders", "Triceps"], group: "Shoulders", level: "Intermediate", kg: 40, reps: 10, sets: 3, soon: true,
    tips: ["Squeeze your glutes to protect your back.", "Move your head back, then through.", "Finish with the bar over mid foot."] },
  row: { name: "Barbell Row", muscles: ["Back", "Biceps"], group: "Back", level: "Intermediate", kg: 60, reps: 8, sets: 4,
    tips: ["Hinge at the hips with a flat back.", "Pull the bar to your lower ribs.", "Control the way down."] },
  pulldown: { name: "Lat Pulldown", muscles: ["Back", "Biceps"], group: "Back", level: "Beginner", kg: 55, reps: 12, sets: 3,
    tips: ["Pull with your elbows, not your hands.", "Bring the bar to your upper chest.", "Do not swing your body."] },
  lateral: { name: "Lateral Raise", muscles: ["Shoulders"], group: "Shoulders", level: "Beginner", kg: 10, reps: 15, sets: 3,
    tips: ["Lead with your elbows.", "Stop at shoulder height.", "Lower slowly."] },
  legpress: { name: "Leg Press", muscles: ["Quads", "Glutes"], group: "Legs", level: "Beginner", kg: 160, reps: 10, sets: 3,
    tips: ["Keep your lower back on the pad.", "Do not lock your knees.", "Push through your whole foot."] },
  legcurl: { name: "Leg Curl", muscles: ["Hamstrings"], group: "Legs", level: "Beginner", kg: 40, reps: 12, sets: 3,
    tips: ["Keep your hips down.", "Curl all the way.", "Lower slowly."] },
  calf: { name: "Calf Raise", muscles: ["Calves"], group: "Legs", level: "Beginner", kg: 60, reps: 15, sets: 4,
    tips: ["Pause at the top.", "Stretch at the bottom.", "Keep your knees straight."] },
  pushdown: { name: "Triceps Pushdown", muscles: ["Triceps"], group: "Arms", level: "Beginner", kg: 25, reps: 12, sets: 3,
    tips: ["Keep your elbows by your sides.", "Straighten your arms fully.", "Control the way up."] },
  plank: { name: "Plank", muscles: ["Core"], group: "Core", level: "Beginner", kg: 0, reps: 45, sets: 3,
    tips: ["Keep a straight line from head to heels.", "Squeeze your glutes.", "Breathe normally."] },
};

export const WORKOUTS = {
  upperA: { name: "Upper Body A", focus: "Chest · Back · Shoulders", min: 55, list: ["bench", "row", "ohp", "pulldown", "lateral"] },
  lowerA: { name: "Lower Body A", focus: "Quads · Glutes · Calves", min: 50, list: ["squat", "legpress", "legcurl", "calf", "plank"] },
  upperB: { name: "Upper Body B", focus: "Back · Shoulders · Arms", min: 55, list: ["row", "ohp", "bench", "pulldown", "pushdown"] },
  lowerB: { name: "Lower Body B", focus: "Hamstrings · Glutes · Core", min: 50, list: ["deadlift", "squat", "legcurl", "calf", "plank"] },
};
const WEEK = { 6: "upperA", 0: "lowerA", 2: "upperB", 3: "lowerB" }; // Date.getDay() -> workout

export const dayName = (d, long) => d.toLocaleDateString("en", { weekday: long ? "long" : "short" });
/** The training week starts on Saturday. */
export function week(today = new Date()) {
  const start = new Date(today); start.setDate(today.getDate() - ((today.getDay() + 1) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    return { date: d, id: WEEK[d.getDay()] ?? null, today: d.toDateString() === today.toDateString() };
  });
}
/** Today's workout, or the next one when today is a rest day. */
export function currentWorkout() {
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    const id = WEEK[d.getDay()];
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
  basket: [], plan: "Pro",
};

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* private mode or damaged data: start fresh */ }
export const S = { ...structuredClone(START), ...saved };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage is full or blocked */ } };
export const signOut = () => { Object.assign(S, structuredClone(START)); save(); };

export const eaten = () => S.meals.reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { kcal: 0, p: 0, c: 0, f: 0 });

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
