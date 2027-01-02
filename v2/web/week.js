/** Reads the plan and the history together: this week, sets for each muscle, badges and challenges. */
import { S, eatenOn, activeStreak } from "./store.js";
import { EX, unitOf } from "./exercises.js";
import { WATER_GOAL, addDays, bests, iso, minutesOf, nextWeight, nextWorkout, plannedOn, volume, weekDays, weekStart } from "./logic.js";
import { ar, t } from "./i18n.js";

export const done = () => S.sessions.filter((s) => s.status === "completed");
/** The 7 days of the week: { iso, plan, done, today } */
export const thisWeek = (day = iso()) => weekDays(day).map((d) => ({ iso: d, plan: plannedOn(S.split, d), done: done().filter((s) => s.day === d), today: d === iso() }));
export const nextUp = () => nextWorkout(S.split, S.sessions);
export const minutes = (list) => minutesOf(list, unitOf);
export const focus = (list) => [...new Set(list.flatMap((x) => EX[x.ex]?.work.main ?? []))].slice(0, 3).map((m) => t(m)).join(" · ");
export const volumeOf = (s) => volume(s.done, unitOf);
export const weightFor = (ex) => nextWeight(S.sessions, ex);
export const records = () => bests(S.sessions);

/** Sets for each muscle this week: planned, and done. A helping muscle counts half. */
export function muscleSets() {
  const out = {}, add = (ex, k, n) => { const w = EX[ex]?.work; if (w) for (const m of [...w.main, ...w.help]) (out[m] ??= { plan: 0, done: 0 })[k] += w.main.includes(m) ? n : n / 2; };
  const from = weekStart();
  for (const d of S.split?.days ?? []) for (const x of d.list) add(x.ex, "plan", x.sets);
  for (const s of S.sessions) if (s.day >= from) for (const x of s.done) add(x.ex, "done", 1);
  return out;
}

const week = (has) => weekDays().filter((d) => d <= iso() && has(d)).length;
/** Three goals that start again every Saturday: [icon, title, done, goal] */
export const challenges = () => [
  ["gym", t("Finish every workout in your plan"), done().filter((s) => s.day >= weekStart()).length, S.split?.days.length ?? 3, "#split"],
  ["drop", t("Reach your water goal on 5 days"), week((d) => (S.recovery[d]?.water ?? 0) >= WATER_GOAL), 5, "#recovery"],
  ["food", t("Log your food on 5 days"), week((d) => S.meals.some((m) => m.day === d)), 5, "#diary"],
];
/** [icon, title, done, goal]. Earned when done reaches goal. */
export function badges() {
  const all = done(), tons = all.reduce((a, s) => a + volumeOf(s), 0) / 1000, best = Math.max(0, ...S.checks.filter((c) => c.judged >= 5).map((c) => c.score ?? 0));
  return [
    ["gym", t("First workout"), all.length, 1], ["gym", t("10 workouts"), all.length, 10], ["gym", t("50 workouts"), all.length, 50],
    ["trophy", t("First record"), all.reduce((a, s) => a + s.done.filter((x) => x.pr).length, 0), 1], ["chart", t("10 tons lifted"), Math.floor(tons), 10],
    ["flame", t("7 days in a row"), activeStreak(), 7], ["flame", t("30 days in a row"), activeStreak(), 30],
    ["drop", t("Water goal"), Object.values(S.recovery).filter((r) => r.water >= WATER_GOAL).length, 1], ["moon", t("5 nights of 8 hours"), Object.values(S.recovery).filter((r) => (r.sleep ?? 0) >= 8).length, 5],
    ["apple", t("Food logged on 10 days"), new Set(S.meals.map((m) => m.day)).size, 10], ["camera", t("First squat check"), S.checks.length, 1], ["star", t("90 or more in a squat check"), best, 90],
  ];
}

/** What is worth saying today: { icon, title, text, go }. Nothing is invented: every line comes from the person's data. */
export function reminders() {
  const today = iso(), out = [], next = nextUp(), r = S.recovery[today], e = eatenOn(today), target = S.profile.target, hour = new Date().getHours();
  if (!S.split) out.push({ icon: "gym", title: t("You have no plan yet"), text: t("Build one from your goal and days"), go: "#new-plan" });
  else if (next?.inDays === 0) out.push({ icon: "gym", title: t("Time to train"), text: next.plan.name, go: "#split" });
  if (!r || r.water < WATER_GOAL) out.push({ icon: "drop", title: t("Drink water"), text: t("{n} L left to reach your goal", { n: ((WATER_GOAL - (r?.water ?? 0)) / 1000).toFixed(2).replace(/0$/, "") }), go: "#recovery" });
  if (r?.sleep == null) out.push({ icon: "moon", title: t("How did you sleep?"), text: t("Log your hours to get your recovery score"), go: "#recovery" });
  if (target && !e.kcal && hour >= 11) out.push({ icon: "food", title: t("No food logged today"), text: t("Add what you ate so far"), go: "#diary" });
  if (target && hour >= 18 && e.kcal && e.p < target.p * 0.7) out.push({ icon: "apple", title: t("Protein is low today"), text: t("{n} g left. See ideas that fit", { n: Math.round(target.p - e.p) }), go: "#meals" });
  const weighed = Object.keys(S.weights).sort().at(-1);
  if (!weighed || weighed < addDays(today, -6)) out.push({ icon: "scale", title: t("Weigh yourself"), text: t("Once a week is enough"), go: "#weight" });
  return out;
}
export const greeting = () => { const h = new Date().getHours(); return ar ? (h < 12 ? "صباح الخير" : "مساء الخير") : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
