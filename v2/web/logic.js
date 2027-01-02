/** The rules of the app, with no screen and no network, so they can be tested alone (tests/test_logic.mjs). */

/* ---------- days ---------- */
const two = (n) => String(n).padStart(2, "0");
/** The person's own calendar day: "2027-01-02" */
export const iso = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const fromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((fromIso(b) - fromIso(a)) / 864e5); // rounding covers the hour that summer time moves
/** The training week starts on Saturday. */
export const weekStart = (day = iso()) => addDays(day, -((fromIso(day).getDay() + 1) % 7));
export const weekDays = (day = iso()) => { const a = weekStart(day); return Array.from({ length: 7 }, (_, i) => addDays(a, i)); };
/** Saturday first: the order of the day buttons */
export const WEEK = [6, 0, 1, 2, 3, 4, 5];

/* ---------- plan ---------- */
export const plannedOn = (split, day) => split?.days.find((d) => d.day === fromIso(day).getDay()) ?? null;
/** Today's workout, or the next one when today is a rest day or already done. */
export function nextWorkout(split, sessions, today = iso()) {
  if (!split) return null;
  for (let i = 0; i < 8; i++) {
    const day = addDays(today, i), plan = plannedOn(split, day);
    if (plan?.list.length && !(i === 0 && sessions.some((s) => s.day === day && s.status === "completed" && s.split_day === plan.id))) return { day, inDays: i, plan };
  }
  return null;
}
/** About 40 seconds a set plus the rest, and 5 minutes to warm up. */
export const minutesOf = (list, unitOf) => Math.round(5 + list.reduce((a, x) => a + x.sets * ((unitOf(x.ex) === "minutes" ? x.max * 60 : unitOf(x.ex) === "seconds" ? x.max : 40) + x.rest) / 60, 0));

/* ---------- weights and records ---------- */
const r25 = (kg) => Math.round(kg / 2.5) * 2.5;
/** BR-1: the weight for next time, from the last completed session with this exercise. null = never done. */
export function nextWeight(sessions, ex) {
  const last = sessions.findLast((s) => s.status === "completed" && s.done.some((x) => x.ex === ex));
  if (!last) return null;
  const sets = last.done.filter((x) => x.ex === ex), plan = last.exs.find((x) => x.ex === ex), kg = Math.max(...sets.map((x) => x.kg));
  if (!kg || !plan) return { kg, change: 0 };
  const next = sets.every((x) => x.reps >= plan.max) ? kg + 2.5 : sets.some((x) => x.reps < plan.min) ? Math.max(Math.min(kg, 2.5), r25(kg * 0.95)) : kg;
  return { kg: next, change: next - kg };
}
/** BR-2: marks the sets that are heavier than everything before them. The first set ever is not a record. */
export function markRecords(session, sessions) {
  const best = {};
  for (const s of sessions) if (s.id !== session.id && s.status !== "discarded" && s.started < session.started) for (const x of s.done) best[x.ex] = Math.max(best[x.ex] ?? 0, x.kg);
  for (const x of [...session.done].sort((a, b) => a.at - b.at)) { x.pr = best[x.ex] !== undefined && x.kg > best[x.ex]; best[x.ex] = Math.max(best[x.ex] ?? 0, x.kg); }
  return session;
}
/** Exercise -> its heaviest set ever: { kg, reps, day } */
export function bests(sessions) {
  const out = {};
  for (const s of sessions) if (s.status !== "discarded") for (const x of s.done) if (x.kg && (!out[x.ex] || x.kg > out[x.ex].kg)) out[x.ex] = { kg: x.kg, reps: x.reps, day: s.day };
  return out;
}
/** Heaviest weight of one exercise in each session, oldest first. */
export const history = (sessions, ex) => sessions.filter((s) => s.status === "completed").flatMap((s) => { const sets = s.done.filter((x) => x.ex === ex); return sets.length ? [{ day: s.day, kg: Math.max(...sets.map((x) => x.kg)), reps: Math.max(...sets.map((x) => x.reps)) }] : []; });
export const volume = (done, unitOf) => done.reduce((a, x) => a + (unitOf(x.ex) === "reps" ? x.kg * x.reps : 0), 0);

/* ---------- recovery ---------- */
export const WATER_GOAL = 2500;
/** BR-3 */
export const recoveryScore = (sleep, water, streak) => Math.floor(50 * Math.min((sleep ?? 0) / 8, 1) + 30 * Math.min(water / WATER_GOAL, 1) + 20 * Math.min(streak / 7, 1) + 0.5);
/** Days in a row, ending on `day`, for which has(day) is true. */
export function streak(has, day) { let n = 0; while (has(day) && n < 2000) { n++; day = addDays(day, -1); } return n; }

/* ---------- food ---------- */
export const ZERO = { kcal: 0, p: 0, c: 0, f: 0 };
export const sum = (items) => items.reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p, c: a.c + x.c, f: a.f + x.f }), ZERO);
/** Daily target: Mifflin-St Jeor, activity from the training days, then a small change for the goal. */
export function dailyTarget({ gender, birth, height, weight, goal, days }, year = new Date().getFullYear()) {
  const age = year - birth, woman = gender === "Woman", rest = 10 * weight + 6.25 * height - 5 * age + (woman ? -161 : 5);
  const active = rest * (days >= 6 ? 1.65 : days >= 4 ? 1.55 : days >= 2 ? 1.45 : 1.375);
  const change = { "Build muscle": 250, "Get stronger": 150, "Lose fat": age < 18 ? 0 : -400 }[goal] ?? 0; // no cut for someone who is still growing
  const kcal = Math.round(Math.max(active + change, woman ? 1300 : 1600) / 10) * 10;
  // protein follows a healthy weight for the height, so it stays sensible for a heavy person
  const p = Math.round(Math.min(weight, 27 * (height / 100) ** 2) * (goal === "Stay fit" ? 1.6 : 2)), f = Math.round((kcal * 0.27) / 9);
  return { kcal, p, c: Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)), f };
}

/* ---------- things said out loud ---------- */
const ARABIC = "٠١٢٣٤٥٦٧٨٩";
const N = "(\\d+(?:[.,]\\d+)?)";
/** "85 kilos 8 reps" -> { set }, "500 ml of water" -> { water }, "نمت 7 ساعات" -> { sleep }. null = something else. */
export function understand(text) {
  const s = text.toLowerCase().replace(/[٠-٩]/g, (d) => ARABIC.indexOf(d)).replace(/٫/g, "."), get = (re) => { const m = s.match(re); return m ? Number((m[1] ?? m[2]).replace(",", ".")) : null; };
  const kg = get(new RegExp(`${N}\\s*(?:kg|kilo|كيلو|كجم|ك\\b)`)), lb = get(new RegExp(`${N}\\s*(?:lb|pound|رطل|باوند)`)), reps = get(new RegExp(`${N}\\s*(?:rep|times|عد|مر[اةه]|تكرار)`));
  if (reps) return { set: { kg: kg ?? (lb ? lb / 2.2046 : null), reps: Math.round(reps) } };
  if (/water|drank|drink|مي[اة]?ه|ميه|مية|شربت/.test(s)) {
    const ml = get(new RegExp(`${N}\\s*(?:ml|mil|مل)`)), l = get(new RegExp(`${N}\\s*(?:l\\b|lit|لتر)`)), cups = get(new RegExp(`${N}\\s*(?:cup|glass|كوب)`)) ?? (/كوبايتين/.test(s) ? 2 : /cup|glass|كوب/.test(s) ? 1 : null);
    const all = ml ?? (l ? l * 1000 : /لتر|liter|litre/.test(s) ? 1000 : cups ? cups * 250 : null);
    if (all) return { water: Math.min(3000, Math.round(all)) };
  }
  const sleep = /sle(?:ep|pt)|نمت|نوم/.test(s) ? get(new RegExp(`${N}\\s*(?:hour|hr|h\\b|ساع)`)) : null;
  return sleep ? { sleep: Math.min(24, sleep) } : null;
}
