/** Logging a workout: sets, rest timer and the summary. */
import { S, discardSession, openSession, save, saveSession, uid } from "../store.js";
import { EX, loaded, unitOf } from "../exercises.js";
import { READY } from "../workouts.js";
import { iso } from "../logic.js";
import { count, num, t } from "../i18n.js";
import { ask, btn, chips, empty, esc, ic, iconBtn, ring, row, stats, toast, top } from "../ui.js";
import { volumeOf, weightFor } from "../week.js";
import { STEP, W, plus, shown, toKg, unit } from "../units.js";
import { go, redraw } from "../nav.js";
import { buzz, confetti, pop } from "../fx.js";
import { play, setSound, soundOn, wake } from "../sound.js";
import { amount, length, newTarget } from "./train.js";

const find = (id) => S.sessions.find((s) => s.id === id);
/** The rows on the screen: sets that are done, then the ones still to do with a good first guess. */
export function rowsOf(s, x) {
  s.rows ??= {};
  if (s.rows[x.ex]) return s.rows[x.ex];
  const old = s.done.filter((d) => d.ex === x.ex).map((d) => ({ ...d, done: true })), next = weightFor(x.ex), last = S.sessions.findLast((y) => y.status === "completed" && y.done.some((d) => d.ex === x.ex))?.done.filter((d) => d.ex === x.ex) ?? [];
  const todo = Array.from({ length: Math.max(0, x.sets - old.length) }, (_, i) => {
    const before = last[old.length + i] ?? last.at(-1); // a new weight starts again at the low end of the range
    return { id: uid(), kg: next?.kg ?? 0, reps: before && !next?.change ? Math.min(x.max, Math.max(x.min, before.reps)) : x.min, done: false };
  });
  return (s.rows[x.ex] = [...old, ...todo]);
}
/** The next set to do, starting from the exercise that is open: { ex, row } */
export function nextSet(s) {
  const n = s.exs.length;
  for (let k = 0; k < n; k++) { const x = s.exs[((s.now ?? 0) + k) % n], r = rowsOf(s, x).find((y) => !y.done); if (r) return { ex: x.ex, row: r }; }
  return null;
}
async function begin(name, exs, split_day = null) {
  const open = openSession();
  if (open) {
    if (open.done.length && !(await ask(t("Finish the open workout first?"), t("{name} is still open, with {sets} done.", { name: esc(open.name), sets: count("set", open.done.length) }), t("Finish it")))) return go(`#log/${open.id}/${open.now ?? 0}`);
    if (open.done.length) end(open); else discardSession(open);
  }
  const s = { id: uid(), day: iso(), name, split_day, status: "in_progress", feel: null, started: Date.now(), finished: null, exs: structuredClone(exs), done: [], rows: {} };
  saveSession(s); play("start");
  go(exs.length ? `#log/${s.id}/0` : `#library/session/${s.id}`);
}
/** A workout that was forgotten open ends at its last set, not now. */
function end(s) { const last = Math.max(s.started, ...s.done.map((x) => x.at)); s.finished = Date.now() - last > 3 * 36e5 ? last : Date.now(); s.status = "completed"; saveSession(s); delete s.rows; S.rest = null; save(); return s; }
export function addToSession(id, ex) { const s = find(id); if (!s || s.exs.some((x) => x.ex === ex)) return false; s.exs.push(newTarget(ex)); saveSession(s); return s.exs.length - 1; }

const label = (ex) => t({ seconds: "Sec", minutes: "Min" }[unitOf(ex)] ?? "Reps");
let justDone = "";
const log = {
  cls: "glow wide", keep: true,
  html(id, n) {
    const s = find(id); if (!s || s.status !== "in_progress") return go(s ? "#session/" + id : "#split", true) ?? null;
    if (!s.exs.length) return top(esc(s.name), { left: iconBtn("back", "#split", t("Go back")) }) + empty("gym", t("An empty workout"), t("Add the first exercise and log your sets."), btn(t("Add an exercise"), `#library/session/${id}`, "", "plus")) + btn(t("Discard the workout"), "discard:" + id, "ghost");
    const i = Math.min(Math.max(0, +n || 0), s.exs.length - 1), x = s.exs[i], e = EX[x.ex], sets = rowsOf(s, x), now = sets.findIndex((r) => !r.done), heavy = loaded(x.ex) || sets.some((r) => r.kg), w = weightFor(x.ex), next = s.exs[i + 1];
    s.now = i;
    const main = now >= 0 ? btn(t("Log set {n}", { n: now + 1 }), "set-log", "", "check") : next ? btn(t("Next: {name}", { name: EX[next.ex].name }), `#log/${id}/${i + 1}`) : btn(t("Finish the workout"), "finish:" + id);
    const goal = `${heavy && w?.kg ? W(w.kg) + " × " : ""}${amount(x)}`, why = !w ? (loaded(x.ex) ? t("First time: choose a weight you can control for {n} reps", { n: x.max }) : "") : w.change > 0 ? t("You reached the top last time, so add weight") : w.change < 0 ? t("Last time was too heavy, so go lighter") : heavy ? t("Same as last time. Try for more reps") : "";
    return top(esc(s.name), { sub: `${t("Exercise {a} of {b}", { a: i + 1, b: s.exs.length })} · ${count("minute", Math.floor((Date.now() - s.started) / 60000))}`, left: iconBtn("back", i ? `#log/${id}/${i - 1}` : "#home", t(i ? "Previous exercise" : "Go back")), right: next ? iconBtn("next", `#log/${id}/${i + 1}`, t("Next exercise")) : "<span></span>" })
      + `<div class="steps">${s.exs.map((y, k) => `<i class="${k === i ? "on" : rowsOf(s, y).every((r) => r.done) ? "did" : ""}"></i>`).join("")}</div><div class="cols stack"><div class="stack" id="log" data-s="${id}" data-i="${i}">
      <div class="between"><div><h1 style="font-size:23px">${e.name}</h1><small>${e.work.main.map((m) => t(m)).join(" · ")}</small></div>${iconBtn("play", `#exercise/${x.ex}`, t("How to do it"), "soft")}</div>
      <div class="row"><span class="slot">${ic("chart")}</span><span class="grow"><small>${t("Your target")}</small><b>${goal}</b>${why ? `<small>${why}</small>` : ""}</span>${w?.change ? `<span class="tag ${w.change < 0 ? "bad" : ""}">${plus(w.change)}</span>` : ""}</div>
      ${e.ai && now >= 0 ? btn(t("Count this set with the camera"), `#form-check/${x.ex}/${id}`, "line", "camera") : ""}
      <div class="set head ${heavy ? "" : "light"}"><span>${t("Set")}</span>${heavy ? `<span>${unit()}</span>` : ""}<span>${label(x.ex)}</span><span>${t("Done")}</span></div>
      ${sets.map((r, k) => `<div class="set ${heavy ? "" : "light"} ${r.done ? "done" : k === now ? "now" : ""} ${r.id === justDone ? "just" : ""}"><b>${r.pr ? ic("trophy", 16) : k + 1}</b>${heavy ? `<input type="number" inputmode="decimal" min="0" step="any" value="${shown(r.kg) || ""}" placeholder="0" data-set="${k}" data-f="kg" aria-label="${t("Weight of set {n}", { n: k + 1 })}" />` : ""}<input type="number" inputmode="numeric" min="1" value="${r.reps}" data-set="${k}" data-f="reps" aria-label="${t("Reps of set {n}", { n: k + 1 })}" /><button class="tick" data-act="set-tick" data-v="${k}" aria-pressed="${r.done}" aria-label="${t("Set {n} done", { n: k + 1 })}">${ic("check", 16)}</button></div>${k === now ? `<div class="chips fill bump">${[...(heavy ? [["kg", -1], ["kg", 1]] : []), ["reps", -1], ["reps", 1]].map(([f, d]) => `<button class="chip" data-act="bump" data-v="${f}:${d}"><bdi>&lrm;${d > 0 ? "+" : "−"}${f === "kg" ? STEP() : unitOf(x.ex) === "seconds" ? 5 : 1}</bdi> ${f === "kg" ? unit() : label(x.ex)}</button>`).join("")}</div>` : ""}`).join("")}
      <div class="two">${btn(t("Add a set"), "set-add", "alt", "plus")}${btn(t("Remove a set"), "set-drop", "alt", "minus").replace("<button", now >= 0 && sets.length > 1 ? "<button" : "<button disabled")}</div>${main}</div>
      <aside class="stack"><section class="card"><h2>${t("This workout")}</h2>${s.exs.map((y, k) => `<button class="row ex-row ${k === i ? "chosen" : ""}" data-go="#log/${id}/${k}"><span class="grow"><b>${EX[y.ex].name}</b><small>${rowsOf(s, y).filter((r) => r.done).length} / ${rowsOf(s, y).length}</small></span>${rowsOf(s, y).every((r) => r.done) ? ic("check", 18) : ""}</button>`).join("")}${btn(t("Add an exercise"), `#library/session/${id}`, "alt", "plus")}${sets.some((r) => r.done) ? "" : btn(t("Skip {name}", { name: e.name }), `ex-skip:${id}:${i}`, "ghost")}</section>
      ${btn(t("Something hurts"), "#pain", "danger")}${btn(t("Finish the workout"), "finish:" + id, "ghost")}</aside></div>`;
  },
  mount(el, id, n) {
    const s = find(id); if (!s?.exs.length) return null;
    const x = s.exs[Math.min(+n || 0, s.exs.length - 1)]; justDone = "";
    el.addEventListener("change", (e) => {
      const k = e.target.dataset.set; if (k == null) return;
      const r = rowsOf(s, x)[k], v = Number(e.target.value) || 0, kg = e.target.dataset.f === "kg";
      if (kg) { r.kg = Math.min(1000, Math.max(0, toKg(v))); for (const y of rowsOf(s, x).slice(+k + 1)) if (!y.done) y.kg = r.kg; } else r.reps = Math.min(2000, Math.max(1, Math.round(v)));
      for (const b of el.querySelectorAll("[data-set]")) { const y = rowsOf(s, x)[b.dataset.set]; b.value = b.dataset.f === "kg" ? shown(y.kg) || "" : y.reps; }
      if (r.done) saveSession(s); else save();
    });
    return null;
  },
};

/* ---------- rest ---------- */
/** Keeps the screen on. Returns the function that lets it sleep again. */
export function stayAwake() { let lock = null, off = false; const get = () => navigator.wakeLock?.request("screen").then((l) => { if (off) l.release(); else lock = l; }).catch(() => {}); const again = () => { if (!document.hidden) get(); }; get(); document.addEventListener("visibilitychange", again); return () => { off = true; lock?.release(); document.removeEventListener("visibilitychange", again); }; }
const backToSets = (s) => { const next = nextSet(s); go(`#log/${s.id}/${next ? s.exs.findIndex((x) => x.ex === next.ex) : s.now ?? 0}`, true); };
const soundBtn = () => iconBtn(soundOn() ? "sound" : "mute", "sound", t("Sounds")).replace("<button", `<button aria-pressed="${soundOn()}"`);

let alarm = 0;
const stopRest = () => { clearTimeout(alarm); S.rest = null; save(); };
/** The rest ends with a sound on every screen, not only on the one with the clock. */
function watchRest() {
  clearTimeout(alarm);
  if (S.rest) alarm = setTimeout(() => {
    const r = S.rest, s = openSession(), here = location.hash.startsWith("#rest"); if (!r) return;
    const late = Date.now() - r.end > 5000; // the phone was asleep or the app was closed
    stopRest(); if (!s) return;
    if (!late) { play("over"); navigator.vibrate?.([200, 100, 200]); }
    if (here || !late) toast(t("Rest is over"));
    if (here) backToSets(s);
  }, Math.max(0, S.rest.end - Date.now()));
}
watchRest(); // the app was opened again in the middle of a rest
addEventListener("click", () => { if (S.rest) wake()?.catch(() => {}); }, true);
const rest = {
  keep: true,
  html(id) {
    const s = find(id), r = S.rest; if (!s || s.status !== "in_progress" || !r) return go(s ? `#log/${id}/${s.now ?? 0}` : "#home", true) ?? null;
    const next = nextSet(s), sets = next && rowsOf(s, s.exs.find((x) => x.ex === next.ex)), hot = r.pr;
    return top(esc(s.name), { right: soundBtn() }) + (hot ? `<section class="card on center"><div class="amber" style="margin:auto">${ic("trophy", 34)}</div><h2>${t("New record!")}</h2><p>${EX[r.ex].name}: ${W(r.pr)}</p></section>` : "") + `<section class="card center"><small>${t("Rest")}</small><div class="timer" dir="ltr">${ring(1, "0:00")}</div><div class="chips fill"><button class="chip" data-t="-15">&lrm;−15 ${t("sec")}</button><button class="chip" data-t="15">&lrm;+15 ${t("sec")}</button><button class="chip on" id="skip">${t("Skip")}</button></div></section>
    ${next ? `<div class="card"><small>${t("Next")}</small><b>${EX[next.ex].name} · ${t("set {n}", { n: sets.indexOf(next.row) + 1 })}</b><small>${next.row.kg ? W(next.row.kg) + " × " : ""}${next.row.reps} ${label(next.ex)}</small></div>` : ""}${btn(t("Something hurts"), "#pain", "danger")}<span class="push"></span>${btn(t("Finish the workout"), "finish:" + id, "alt")}`;
  },
  mount(el, id) {
    const s = find(id), r = S.rest; if (!r) return null;
    const text = el.querySelector(".ring b"), arc = el.querySelector(".ring .v"), L = 2 * Math.PI * 34, sleep = stayAwake();
    if (r.pr && !r.shown) { r.shown = true; confetti(); }
    arc.style.transition = "none"; let timer = 0;
    const tick = () => {
      clearTimeout(timer);
      const left = Math.max(0, r.end - Date.now()), sec = Math.ceil(left / 1000);
      text.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      arc.style.strokeDashoffset = L * (1 - Math.min(1, sec / r.total));
      if (sec <= 5 && sec > 0 && text.dataset.s !== String(sec)) { text.dataset.s = sec; pop(text); buzz(20); if (sec <= 3) play("tick"); }
      if (sec) timer = setTimeout(tick, left - (sec - 1) * 1000 + 5); // when the next second begins, so the ticks are even
    };
    el.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { r.end = Math.max(Date.now() + 1000, r.end + b.dataset.t * 1000); r.total = Math.max(r.total, (r.end - Date.now()) / 1000); delete text.dataset.s; save(); play("tap"); watchRest(); tick(); }));
    el.querySelector("#skip").addEventListener("click", () => { play("tap"); stopRest(); backToSets(s); });
    tick();
    return () => { clearTimeout(timer); sleep(); };
  },
};
/** After a set: save it, then rest when there is another set to do. */
export function setDone(s, x, r, extra = {}) {
  Object.assign(r, { done: true, at: Date.now() }, extra); justDone = r.id;
  saveSession(s); buzz(25);
  r.pr = s.done.find((d) => d.id === r.id)?.pr;
  const last = rowsOf(s, x).every((y) => y.done);
  if (last && s.exs.every((y) => rowsOf(s, y).every((z) => z.done))) { stopRest(); play(r.pr ? "record" : "set"); if (r.pr) { toast(t("New record!")); confetti(); } return `#log/${s.id}/${s.exs.indexOf(x)}`; }
  S.rest = { end: Date.now() + x.rest * 1000, total: x.rest, ex: x.ex, pr: r.pr ? r.kg : 0 }; save(); watchRest();
  play(r.pr ? "record" : "set", "rest");
  return `#rest/${s.id}`;
}

/* ---------- summary ---------- */
const summary = {
  cls: "glow", keep: true,
  html(id) {
    const s = find(id); if (!s) return go("#home", true) ?? null;
    const prs = s.done.filter((x) => x.pr), best = Object.values(Object.fromEntries(prs.map((x) => [x.ex, x]))), ids = [...new Set(s.done.map((x) => x.ex))], next = ids.map((ex) => [ex, weightFor(ex)]).filter(([ex, w]) => loaded(ex) && w?.change);
    return `<div class="party"><div>${ic("trophy", 38)}</div></div><div class="center"><h1 style="font-size:25px">${t("Workout complete!")}</h1><small>${esc(s.name)}</small></div>
      ${stats([[num(shown(volumeOf(s))), `${unit()} ${t("lifted")}`], [length(s), t("minutes")], [s.done.length, t("sets")]])}
      ${best.length ? `<h2>${count("record", best.length)}</h2>${best.map((x) => row("trophy", EX[x.ex].name, `${W(x.kg)} × ${x.reps}`, null, { tone: "fill" })).join("")}` : ""}
      ${next.length ? `<h2>${t("Next time")}</h2>${next.map(([ex, w]) => row("chart", EX[ex].name, `${W(w.kg)} (${plus(w.change)})`)).join("")}` : ""}
      <h2>${t("How was it?")}</h2>${chips(["Easy", "Just right", "Hard"].map((f) => [`${id}:${f}`, t(f)]), `${id}:${s.feel}`, "feel", "fill")}<span class="push"></span>${btn(t("Done"), "#home")}${btn(t("My progress"), "#progress", "alt")}`;
  },
  mount(el) { if (el.className) { const b = el.querySelector(".party div").getBoundingClientRect(); confetti(b.x + b.width / 2, b.y + b.height / 2); } },
};
export const screens = { log, rest, summary };

const current = () => { const d = document.getElementById("log").dataset, s = find(d.s), x = s.exs[d.i]; return { s, x, sets: rowsOf(s, x) }; };
function tickSet(k) {
  const { s, x, sets } = current(), r = sets[k];
  if (r.done) { r.done = false; r.pr = false; stopRest(); saveSession(s); play("off"); return redraw(); }
  if (loaded(x.ex) && !r.kg) { const box = document.querySelector(`[data-set="${k}"][data-f="kg"]`); toast(t("Write the weight first"), "wrong"); pop(box); return box.focus(); }
  const to = setDone(s, x, r);
  if (to === location.hash) redraw(); else go(to);
}
export const actions = {
  "sound": () => { setSound(!soundOn()); play("saved"); redraw(); },
  "start-day": (v) => { const d = S.split?.days.find((x) => x.id === v); if (d) begin(d.name, d.list.filter((x) => EX[x.ex]), d.id); },
  "start-ready": (v) => begin(READY[v].name, READY[v].list),
  "start-free": () => begin(t("Free workout"), []),
  "set-log": () => tickSet(current().sets.findIndex((r) => !r.done)),
  "set-tick": (v) => tickSet(+v),
  "set-add": () => { const { x, sets } = current(), l = sets.at(-1); if (sets.length >= 20) return; sets.push({ id: uid(), kg: l?.kg ?? 0, reps: l?.reps ?? x.min, done: false }); save(); play("tap"); redraw(); },
  "set-drop": () => { const { sets } = current(), k = sets.findLastIndex((r) => !r.done); if (k >= 0 && sets.length > 1) sets.splice(k, 1); save(); play("tap"); redraw(); },
  "bump": (v) => {
    const [f, d] = v.split(":"), { x, sets } = current(), k = sets.findIndex((r) => !r.done), box = document.querySelector(`[data-set="${k}"][data-f="${f}"]`);
    const step = f === "kg" ? STEP() : unitOf(x.ex) === "seconds" ? 5 : 1;
    box.value = Math.max(f === "kg" ? 0 : 1, (+box.value || 0) + d * step); box.dispatchEvent(new Event("change", { bubbles: true })); pop(box); play("tap");
  },
  "ex-skip": (v) => { const [id, i] = v.split(":"), s = find(id), [x] = s.exs.splice(+i, 1); delete s.rows?.[x.ex]; saveSession(s); go(`#log/${id}/${Math.min(+i, Math.max(0, s.exs.length - 1))}`, true); redraw(); },
  "finish": async (id) => {
    const s = find(id);
    if (!s.done.length) return actions.discard(id);
    const left = s.exs.reduce((a, x) => a + rowsOf(s, x).filter((r) => !r.done).length, 0);
    if (left && !(await ask(t("Finish the workout?"), t("{sets} are not done. Only what you did is saved.", { sets: count("set", left) }), t("Finish")))) return;
    end(s); play("finish"); go("#summary/" + id, true);
  },
  "discard": async (id) => { if (!(await ask(t("Discard this workout?"), t("Nothing from it is saved."), t("Discard"), { danger: true }))) return; discardSession(find(id)); S.rest = null; save(); go("#split", true); },
  "feel": (v) => { const [id, f] = v.split(":"), s = find(id); s.feel = s.feel === f ? null : f; saveSession(s); redraw(); },
};
