/**
 * The person's data. It is kept on the device, so the app opens and works without internet, and every
 * change is queued and sent to the server as soon as there is a connection.
 */
import { addDays, iso, markRecords, recoveryScore, streak, sum } from "./logic.js";

/** The copy on GitHub Pages runs its server inside the page (browser/page.js). null when there is a real server. */
export const local = globalThis.fitmateServer ?? null;

const KEY = "fitmate-v2";
const EMPTY = { user: null, profile: {}, split: null, sessions: [], meals: [], recovery: {}, injuries: [], checks: [], weights: {}, shopping: [], chat: [], memories: [], queue: [], rest: null, seen: {} };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
export const S = { ...structuredClone(EMPTY), ...read() };
for (const x of S.queue) delete x.sending;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage is full or blocked: the server still has the data */ } };
export const uid = () => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));

/** Small events for the router: "change" (new data), "refused" (the server said no), "sign-in" (the session ended). */
export const events = new EventTarget();
const tell = (name) => events.dispatchEvent(new Event(name));

/* ---------- network ---------- */
export class ApiError extends Error { constructor(code, status, data = {}) { super(code); Object.assign(this, { code, status, data }); } }
export async function api(method, path, body) {
  let res;
  try {
    res = await (local?.fetch ?? fetch)("api/" + path, { method, headers: { "X-FitMate": "1", ...(body !== undefined && { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(45000) });
  } catch { throw new ApiError("offline", 0); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(out.error ?? "server", res.status, out);
  return out;
}

/** Queues a change. A newer change to the same thing takes the place of the one that waits. */
function send(method, path, body) {
  const waiting = S.queue.find((x) => x.path === path && !x.sending);
  if (waiting) Object.assign(waiting, { method, body: path === "profile" ? { ...waiting.body, ...body } : body });
  else S.queue.push({ method, path, body });
  save(); flush();
}
let busy = null, again = 0;
export const flush = () => (busy ??= work().finally(() => { busy = null; }));
async function work() {
  clearTimeout(again);
  let refused = false;
  while (S.user && S.queue.length) {
    const x = S.queue[0];
    x.sending = true;
    try { await api(x.method, x.path, x.body); } catch (e) {
      delete x.sending;
      if (e.status === 401) { tell("sign-in"); return; }
      if ((!e.status || e.status === 429 || e.status >= 500) && (x.tries = (x.tries ?? 0) + (e.status >= 500)) < 6) { again = setTimeout(flush, 20000); save(); tell("queue"); return; }
      console.warn("The server did not accept", x.path, e.code, e.data); refused = true;
    }
    S.queue.splice(S.queue.indexOf(x), 1); save();
  }
  tell("queue");
  if (refused) { tell("refused"); await pull().catch(() => {}); }
}
addEventListener("online", () => flush());
addEventListener("storage", (e) => { if (e.key === KEY) { Object.assign(S, structuredClone(EMPTY), read()); tell("change"); } }); // the app is open in another tab

/** Reads everything from the server. Waits for queued changes first, so they are never lost. */
export async function pull() {
  if (S.queue.length) { await flush(); if (S.queue.length) return; }
  const { ok, ...data } = await api("GET", "state");
  if (S.queue.length) return; // something changed while the answer was on its way
  const before = JSON.stringify({ ...S, seen: 0 });
  const open = S.sessions.find((s) => s.status === "in_progress");
  if (S.user && S.user.id !== data.user.id) Object.assign(S, structuredClone(EMPTY));
  Object.assign(S, data);
  const same = open && S.sessions.find((s) => s.id === open.id && s.status === "in_progress");
  if (same) same.rows = open.rows; // the sets that are not done yet live only on the device
  save();
  if (before !== JSON.stringify({ ...S, seen: 0 })) tell("change");
}
export async function signedIn(user) {
  if (S.user?.id !== user.id) Object.assign(S, structuredClone(EMPTY));
  S.user = user; save();
  await pull();
}
export function forget() { Object.assign(S, structuredClone(EMPTY)); save(); }

/* ---------- changes ---------- */
export function setProfile(change) {
  const { name, ...rest } = change;
  if (name) S.user.name = name;
  Object.assign(S.profile, rest); send("PUT", "profile", change);
}
export function setSplit(split) { S.split = split; send("PUT", "split", split); }

/** Saves a workout. `rows` are the sets on the screen, done or not; only the done ones are sent. */
export function saveSession(s) {
  if (s.rows) s.done = s.exs.flatMap(({ ex }) => (s.rows[ex] ?? []).filter((x) => x.done).map((x, i) => ({ id: x.id, ex, n: i + 1, kg: x.kg, reps: x.reps, score: x.score ?? null, at: x.at })));
  if (!S.sessions.includes(s)) { S.sessions = S.sessions.filter((x) => x.id !== s.id); S.sessions.push(s); S.sessions.sort((a, b) => a.started - b.started); }
  markRecords(s, S.sessions);
  const { rows, ...body } = s;
  send("PUT", "sessions/" + s.id, body);
  return s;
}
export function removeSession(id) { S.sessions = S.sessions.filter((s) => s.id !== id); send("DELETE", "sessions/" + id); }
export function discardSession(s) { S.sessions = S.sessions.filter((x) => x !== s); const { rows, ...body } = s; send("PUT", "sessions/" + s.id, { ...body, status: "discarded", finished: Date.now() }); }

export function saveMeal(m) { const i = S.meals.findIndex((x) => x.id === m.id); if (i < 0) S.meals.push(m); else S.meals[i] = m; send("PUT", "meals/" + m.id, m); }
export function removeMeal(id) { S.meals = S.meals.filter((m) => m.id !== id); send("DELETE", "meals/" + id); }
export const eatenOn = (day) => sum(S.meals.filter((m) => m.day === day).flatMap((m) => m.items));

export const recoveryOn = (day) => S.recovery[day] ?? { sleep: null, water: 0, streak: 0, score: 0 };
export function setRecovery(day, change) {
  const r = { ...recoveryOn(day), ...change };
  S.recovery[day] = r; r.streak = streak((d) => !!S.recovery[d], day); r.score = recoveryScore(r.sleep, r.water, r.streak);
  send("PUT", "recovery/" + day, { sleep: r.sleep, water: r.water });
  return r;
}
export function setWeight(day, kg) { S.weights[day] = kg; if (day >= Object.keys(S.weights).sort().at(-1)) S.profile.weight = kg; send("PUT", "weights/" + day, { kg }); }
export function removeWeight(day) { delete S.weights[day]; send("DELETE", "weights/" + day); }
export function saveInjury(x) { const i = S.injuries.findIndex((y) => y.id === x.id); if (i < 0) S.injuries.push(x); else S.injuries[i] = x; send("PUT", "injuries/" + x.id, x); }
export const painNow = () => S.injuries.filter((x) => !x.resolved);
export function saveCheck(c) { S.checks.push(c); send("PUT", "checks/" + c.id, c); }
export function setShopping(items) { S.shopping = items; send("PUT", "shopping", { items }); }

/** Days in a row with something logged. Today does not break it while the day is not over. */
export function activeStreak(today = iso()) {
  const has = (d) => !!S.recovery[d] || S.meals.some((m) => m.day === d) || S.sessions.some((s) => s.day === d && s.status === "completed");
  return has(today) ? streak(has, today) : streak(has, addDays(today, -1));
}
export const openSession = () => S.sessions.findLast((s) => s.status === "in_progress") ?? null;
