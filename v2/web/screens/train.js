/** The weekly plan and its editor, ready workouts, and the workout history. */
import { S, openSession, painNow, removeSession, saveSession, setProfile, setSplit, uid } from "../store.js";
import { EX, loaded, unitOf } from "../exercises.js";
import { READY } from "../workouts.js";
import { WEEK, fromIso } from "../logic.js";
import { count, date, dayName, num, t } from "../i18n.js";
import { ask, btn, empty, esc, field, ic, iconBtn, photo, row, squatArt, stats, toast, top } from "../ui.js";
import { done, focus, minutes, thisWeek, volumeOf, weightFor } from "../week.js";
import { W, range, shown, toKg, unit } from "../units.js";
import { go, redraw } from "../nav.js";
import { equipmentName, jointName } from "./setup.js";

export const amount = (x) => `${range(x)} ${t({ seconds: "sec", minutes: "min" }[unitOf(x.ex)] ?? "reps")}`;
export const exRow = (x) => { const e = EX[x.ex], w = loaded(x.ex) && weightFor(x.ex); return `<button class="row ex-row" data-go="#exercise/${x.ex}"><span class="grow"><b>${e?.name ?? x.ex}</b><small class="lime">${amount(x)}${w?.kg ? ` · ${W(w.kg)}` : ""}</small></span>${e?.ai ? `<span class="tag">${ic("camera", 13)}</span>` : ""}<small>${count("set", x.sets)}</small></button>`; };
/** A plan day for a weekday: 0 is Sunday */
const weekdayName = (n, long = true) => dayName(new Date(2027, 0, 3 + n), long);
const sore = (list) => { const j = painNow().map((x) => x.joint); return [...new Set(list.flatMap((x) => (EX[x.ex]?.joints ?? []).filter((y) => j.includes(y))))]; };

/* ---------- the plan ---------- */
const split = {
  tab: "workout", cls: "glow",
  html(n) {
    if (!S.split) return `<header class="head"><h1 class="grow">${t("My plan")}</h1></header>` + empty("gym", t("You have no plan yet"), t("Answer a few questions and get a plan for your week, or build it yourself."), btn(t("Build my plan"), "#new-plan") + btn(t("Build it myself"), "#edit-plan", "alt", "edit")) + extras();
    const days = thisWeek(), i = n == null ? days.findIndex((d) => d.today) : Math.min(6, +n || 0), d = days[i], p = d.plan, open = openSession(), finished = d.done.at(-1), pain = p ? sore(p.list) : [];
    return `<header class="head"><div class="grow"><h1>${esc(S.split.name)}</h1><small>${count("day", S.split.days.length)} ${t("a week")}</small></div>${iconBtn("edit", "#edit-plan", t("Edit my plan"), "pri")}</header>
    <div class="days">${days.map((x, k) => `<button class="${x.done.length ? "did" : x.plan ? "train" : ""} ${k === i ? "on" : ""}" data-go="#split/${k}" aria-label="${dayName(fromIso(x.iso), true)}" ${x.today ? 'aria-current="date"' : ""}><small>${dayName(fromIso(x.iso))}</small><b>${fromIso(x.iso).getDate()}</b></button>`).join("")}</div>
    <section class="card on today"><span class="tag on" style="align-self:start">${d.today ? t("Today") : dayName(fromIso(d.iso), true)}</span>
      ${p ? `<h2>${esc(p.name)}</h2><small>${focus(p.list)}</small><div class="meta"><span>${ic("gym", 16)}${count("exercise", p.list.length)}</span><span>${ic("clock", 16)}${count("minute", minutes(p.list))}</span></div>${squatArt()}`
          + (finished ? `<div class="between"><span class="lime">${ic("check", 16)} ${t("Done")}</span><button class="link" data-go="#session/${finished.id}">${t("See it")}</button></div>` : "")
          + (pain.length ? `<small class="amber">${t("Some of these load your painful {joints}. Edit the day or build a new plan.", { joints: pain.map(jointName).join(t(", ")) })}</small>` : "")
          + btn(t(open?.split_day === p.id ? "Continue the workout" : finished ? "Do it again" : "Start the workout"), open?.split_day === p.id ? `#log/${open.id}/0` : "start-day:" + p.id, finished ? "alt" : "")
        : `<h2>${t("Rest day")}</h2><small>${t("Walk, stretch and drink water")}</small>${btn(t("Train anyway"), "start-free", "alt")}`}</section>
    ${p ? `<div class="between"><h2>${t("Exercises")}</h2><button class="link" data-go="#edit-day/${p.day}">${t("Edit this day")}</button></div><div class="stack">${p.list.map(exRow).join("")}</div>` : ""}${extras()}`;
  },
};
const extras = () => `<h2>${t("More")}</h2>` + row("search", t("Exercise library"), t("{n} exercises with pictures and videos", { n: Object.keys(EX).length }), "#library") + row("bolt", t("Ready workouts"), t("At home or at the gym, no plan needed"), "#explore") + row("plus", t("Free workout"), t("Choose the exercises as you go"), "start-free") + row("clock", t("Workout history"), count("workout", done().length), "#history") + (S.split ? row("flip", t("Build a new plan"), t("From your goal, days, equipment and pain"), "#new-plan") : "");

/* ---------- the plan editor ---------- */
let draft = null;
const getDraft = () => (draft ??= S.split ? structuredClone(S.split) : { id: uid(), name: t("My plan"), source: "manual", days: [] });
const dayOf = (n) => getDraft().days.find((d) => d.day === +n);
/** Sets and reps that fit the person's goal, for an exercise they add themselves */
export function newTarget(ex) {
  const u = unitOf(ex), g = S.profile.goal;
  const [sets, min, max, rest] = u === "minutes" ? [1, 10, 20, 60] : u === "seconds" ? [3, 20, 45, 60] : !loaded(ex) ? [3, 8, 15, 60] : g === "Get stronger" ? [3, 5, 8, 150] : g === "Build muscle" ? [3, 8, 12, 90] : [3, 12, 15, 60];
  return { ex, sets, min, max, rest };
}
export function addToDay(n, ex) { const d = dayOf(n); if (!d) return false; if (d.list.some((x) => x.ex === ex)) return false; d.list.push(newTarget(ex)); return true; }
/** Adds straight to the saved plan, from an exercise page */
export function addToPlan(n, ex) { draft = null; const ok = addToDay(n, ex); if (ok) setSplit(getDraft()); draft = null; return ok; }

const editPlan = {
  cls: "glow", keep: true,
  html() {
    const d = getDraft();
    return top(t("Edit my plan"), { left: iconBtn("close", "plan-cancel", t("Close")) }) + field(t("Plan name"), `<input id="plan-name" value="${esc(d.name)}" maxlength="100" />`)
      + `<div class="field"><span>${t("Training days")}</span><div class="nums">${WEEK.map((n) => `<button class="chip round ${dayOf(n) ? "on" : ""}" data-act="plan-day" data-v="${n}" aria-pressed="${!!dayOf(n)}" aria-label="${weekdayName(n)}">${weekdayName(n, false)}</button>`).join("")}</div></div>
      <div class="stack">${WEEK.filter(dayOf).map((n) => { const x = dayOf(n); return row("gym", esc(x.name), x.list.length ? `${count("exercise", x.list.length)} · ${focus(x.list)}` : t("Add exercises"), "#edit-day/" + n, { over: weekdayName(n), tone: x.list.length ? "" : "amber" }); }).join("") || `<p class="center muted">${t("Choose your training days first.")}</p>`}</div><span class="push"></span>${btn(t("Save my plan"), "plan-save", "", "check")}`;
  },
  mount: (el) => el.querySelector("#plan-name").addEventListener("input", (e) => { getDraft().name = e.target.value; }),
};
const numbox = (i, k, v, label, min, max, step = 1) => `<label><small>${label}</small><input type="number" inputmode="numeric" data-i="${i}" data-k="${k}" value="${v}" min="${min}" max="${max}" step="${step}" /></label>`;
const editDay = {
  cls: "glow", keep: true,
  html(n) {
    const d = dayOf(n);
    if (!d) return go("#edit-plan", true) ?? null;
    return top(weekdayName(+n), { left: iconBtn("back", "#edit-plan", t("Go back")) }) + field(t("Workout name"), `<input id="day-name" value="${esc(d.name)}" maxlength="50" />`)
      + `<div class="between"><h2>${t("Exercises")}</h2><small>${count("minute", minutes(d.list))}</small></div><div class="stack">${d.list.map((x, i) => `<section class="card edit-ex"><div class="between">${photo(EX[x.ex]?.pic, "", "slot shot")}<button class="grow" data-go="#exercise/${x.ex}"><b>${EX[x.ex]?.name ?? x.ex}</b></button>${iconBtn("up", `ex-move:${n}:${i}`, t("Move up"), "plain").replace("<button", i ? "<button" : "<button disabled")}${iconBtn("trash", `ex-drop:${n}:${i}`, t("Remove"), "plain")}</div>
        <div class="boxes">${numbox(i, "sets", x.sets, t("Sets"), 1, 10)}${numbox(i, "min", x.min, t("From"), 1, 600)}${numbox(i, "max", x.max, t({ seconds: "To (sec)", minutes: "To (min)" }[unitOf(x.ex)] ?? "To (reps)"), 1, 600)}${numbox(i, "rest", x.rest, t("Rest (sec)"), 60, 180, 15)}</div></section>`).join("") || `<p class="center muted">${t("No exercises yet.")}</p>`}</div>
      ${btn(t("Add an exercise"), `#library/plan/${n}`, "line", "plus")}<span class="push"></span>${btn(t("Save my plan"), "plan-save", "", "check")}`;
  },
  mount(el, n) {
    el.querySelector("#day-name").addEventListener("input", (e) => { dayOf(n).name = e.target.value; });
    el.addEventListener("change", (e) => {
      const { i, k } = e.target.dataset; if (i == null) return;
      const x = dayOf(n).list[i]; x[k] = Math.round(Math.min(+e.target.max, Math.max(+e.target.min, +e.target.value || +e.target.min)));
      if (x.min > x.max) { if (k === "min") x.max = x.min; else x.min = x.max; }
      for (const b of el.querySelectorAll(`[data-i="${i}"]`)) b.value = x[b.dataset.k];
    });
  },
};

/* ---------- ready workouts ---------- */
const explore = { tab: "workout", cls: "wide", html: () => top(t("Ready workouts")) + `<button class="banner" data-go="#training/home-full">${photo("home-workout")}<div><h2>${READY["home-full"].name}</h2><span class="lime push">${t("No equipment")}</span></div></button>`
  + [["bodyweight", "No equipment"], ["dumbbells", "Dumbbells only"], ["full_gym", "Full gym"]].map(([g, title]) => `<h2>${t(title)}</h2><div class="grid">${Object.values(READY).filter((w) => w.gear === g && w.id !== "home-full").map((w) => `<button class="mini" data-go="#training/${w.id}">${photo(w.img)}<span><b>${w.name}</b><small>${count("minute", minutes(w.list))} · ${t(w.level)}</small></span></button>`).join("")}</div>`).join("") };
const training = { tab: "workout", html(id) {
  const w = READY[id]; if (!w) return go("#explore", true) ?? null;
  const pain = sore(w.list);
  return top(w.name) + `<div class="hero">${photo(w.img)}</div>` + stats([[minutes(w.list), t("minutes")], [w.list.length, t("exercises")], [num(w.list.reduce((a, x) => a + x.sets, 0)), t("sets")]]) + `<small>${t(w.level)} · ${equipmentName(w.gear)} · ${focus(w.list)}</small>`
    + (pain.length ? `<small class="amber">${t("Some of these load your painful {joints}.", { joints: pain.map(jointName).join(t(", ")) })}</small>` : "") + `<div class="stack">${w.list.map(exRow).join("")}</div><span class="push"></span>${btn(t("Start the workout"), "start-ready:" + id)}`;
} };

/* ---------- history ---------- */
const when = (day) => date(fromIso(day), { weekday: "short", day: "numeric", month: "short" });
export const length = (s) => (s.finished ? Math.max(1, Math.round((s.finished - s.started) / 60000)) : 0);
const history = { tab: "workout", html() {
  const all = done().slice().reverse(), months = Object.groupBy ? Object.groupBy(all, (s) => s.day.slice(0, 7)) : all.reduce((a, s) => ((a[s.day.slice(0, 7)] ??= []).push(s), a), {});
  return top(t("Workout history")) + (all.length ? Object.entries(months).map(([m, list]) => `<h2>${date(fromIso(m + "-01"), { month: "long", year: "numeric" })}</h2><div class="stack">${list.map((s) => row(s.done.some((x) => x.pr) ? "trophy" : "gym", esc(s.name), `${count("set", s.done.length)} · ${count("minute", length(s))}${volumeOf(s) ? ` · ${num(shown(volumeOf(s)))} ${unit()}` : ""}`, "#session/" + s.id, { over: when(s.day), tone: s.done.some((x) => x.pr) ? "amber" : "" })).join("")}</div>`).join("") : empty("clock", t("No workouts yet"), t("Finish your first workout and it shows here."), btn(t("My plan"), "#split")));
} };
const session = {
  keep: true,
  html(id) {
    const s = S.sessions.find((x) => x.id === id); if (!s) return go("#history", true) ?? null;
    if (s.status === "in_progress") return go(`#log/${id}/0`, true) ?? null;
    const ids = [...new Set(s.done.map((x) => x.ex))];
    return top(esc(s.name), { sub: when(s.day) }) + stats([[num(shown(volumeOf(s))), `${unit()} ${t("lifted")}`], [length(s), t("minutes")], [s.done.length, t("sets")]]) + (s.feel ? `<small class="center">${t("It felt: {f}", { f: t(s.feel) })}</small>` : "")
      + `<p class="muted center">${t("Tap a number to correct it.")}</p>` + ids.map((ex) => `<section class="card"><button class="between" data-go="#exercise/${ex}"><h2>${EX[ex]?.name ?? ex}</h2>${ic("next", 18)}</button>${s.done.filter((x) => x.ex === ex).map((x, i) => `<div class="set"><b>${x.pr ? ic("trophy", 16) : i + 1}</b><input type="number" inputmode="decimal" min="0" step="any" value="${shown(x.kg)}" data-set="${x.id}" data-f="kg" aria-label="${t("Weight of set {n}", { n: i + 1 })}" ${loaded(ex) || x.kg ? "" : "disabled"} /><input type="number" inputmode="numeric" min="1" value="${x.reps}" data-set="${x.id}" data-f="reps" aria-label="${t("Reps of set {n}", { n: i + 1 })}" /><button class="tick" data-act="set-remove" data-v="${id}:${x.id}" aria-label="${t("Delete set {n}", { n: i + 1 })}">${ic("trash", 15)}</button></div>`).join("")}</section>`).join("")
      + btn(t("Delete this workout"), "session-remove:" + id, "danger");
  },
  mount(el, id) {
    el.addEventListener("change", (e) => {
      const s = S.sessions.find((x) => x.id === id), x = s?.done.find((y) => y.id === e.target.dataset.set); if (!x) return;
      const v = Number(e.target.value);
      if (e.target.dataset.f === "kg") x.kg = Math.min(1000, Math.max(0, toKg(v || 0))); else x.reps = Math.min(2000, Math.max(1, Math.round(v || 1)));
      saveSession(s); redraw(); toast(t("Saved"), "saved");
    });
  },
};
export const screens = { split, "edit-plan": editPlan, "edit-day": editDay, explore, training, history, session };

export const actions = {
  "plan-day": (v) => { const d = getDraft(), i = d.days.findIndex((x) => x.day === +v); if (i < 0) d.days.push({ id: uid(), day: +v, name: weekdayName(+v), list: [] }); else if (d.days[i].list.length) { const old = d.days[i]; d.days.splice(i, 1); toast(t("{name} was removed. Close without saving to keep it", { name: old.name })); } else d.days.splice(i, 1); d.days.sort((a, b) => WEEK.indexOf(a.day) - WEEK.indexOf(b.day)); redraw(); },
  "plan-save": () => {
    const d = getDraft(); d.name = d.name.trim(); d.days.forEach((x) => { x.name = x.name.trim() || weekdayName(x.day); });
    if (!d.name) return toast(t("Give your plan a name"), "wrong");
    if (!d.days.length) return toast(t("Choose your training days first"), "wrong");
    const gap = d.days.find((x) => !x.list.length); if (gap) { toast(t("{day} has no exercises. Add some or remove the day", { day: weekdayName(gap.day) }), "wrong"); return go("#edit-day/" + gap.day); }
    setSplit(d); if (S.profile.days !== d.days.length) setProfile({ days: d.days.length });
    draft = null; toast(t("Your plan is saved"), "saved"); go("#split");
  },
  "plan-cancel": async () => { if (JSON.stringify(draft) !== JSON.stringify(S.split) && (!draft || draft.days.length) && !(await ask(t("Close without saving?"), t("Your changes will be lost."), t("Close"), { danger: true }))) return; draft = null; go("#split"); },
  "ex-move": (v) => { const [n, i] = v.split(":").map(Number), l = dayOf(n).list; [l[i - 1], l[i]] = [l[i], l[i - 1]]; redraw(); },
  "ex-drop": (v) => { const [n, i] = v.split(":").map(Number); dayOf(n).list.splice(i, 1); redraw(); },
  "set-remove": (v) => { const [id, x] = v.split(":"), s = S.sessions.find((y) => y.id === id); s.done = s.done.filter((y) => y.id !== x); if (!s.done.length) { removeSession(id); return go("#history", true); } saveSession(s); redraw(); },
  "session-remove": async (v) => { if (await ask(t("Delete this workout?"), t("Its sets and records go with it."), t("Delete"), { danger: true })) { removeSession(v); toast(t("Deleted")); go("#history", true); } },
};
