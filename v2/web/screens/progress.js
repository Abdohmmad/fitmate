/** Progress: lifts, body weight, the weekly report, badges and the muscle map. */
import { S, eatenOn, activeStreak, removeWeight, setWeight } from "../store.js";
import { EX, unitOf } from "../exercises.js";
import { addDays, fromIso, history, iso, weekStart } from "../logic.js";
import { count, date, num, t } from "../i18n.js";
import { ask, bars, bar, btn, chips, empty, ic, iconBtn, lineChart, ring, row, stats, toast, top } from "../ui.js";
import { badges, challenges, done, records, volumeOf } from "../week.js";
import { W, pounds, shown, toKg, unit } from "../units.js";
import { muscleMap } from "../body.js";
import { go, redraw } from "../nav.js";

const short = (d) => { const x = fromIso(d); return `${x.getDate()}/${x.getMonth() + 1}`; };
/** Workouts or volume for each of the last 8 weeks. */
const weeks = (n = 8) => Array.from({ length: n }, (_, i) => { const a = addDays(weekStart(), (i - n + 1) * 7), b = addDays(a, 7), list = done().filter((s) => s.day >= a && s.day < b); return { a, list, volume: list.reduce((x, s) => x + volumeOf(s), 0) }; });
const lifted = () => { const n = {}; for (const s of done()) for (const ex of new Set(s.done.map((x) => x.ex))) n[ex] = (n[ex] ?? 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1]); };
let chart = "workouts";

const progress = {
  tab: "progress", cls: "wide",
  html() {
    const all = done(), w = weeks(), best = records(), tops = lifted().filter(([ex]) => best[ex]).slice(0, 6), earned = badges().filter(([, , a, b]) => a >= b).length, weights = Object.keys(S.weights).sort(), check = S.checks.at(-1);
    if (!all.length && weights.length < 2 && !check) return `<header class="head"><h1 class="grow">${t("Progress")}</h1></header>` + empty("chart", t("Your progress starts here"), t("Finish a workout and you see your weights, records and weeks in charts."), btn(t("Start a workout"), "#split")) + links(earned, weights);
    return `<header class="head"><div class="grow"><h1>${t("Progress")}</h1><small>${activeStreak() ? t("{d} in a row", { d: count("day", activeStreak()) }) : t("Log something today to start a streak")}</small></div>${iconBtn("trophy", "#badges", t("Badges"), "sq")}</header>
    <div class="cols stack"><div class="stack">${stats([[num(all.length), t("workouts")], [num(all.reduce((a, s) => a + s.done.length, 0)), t("sets")], [num(all.reduce((a, s) => a + s.done.filter((x) => x.pr).length, 0)), t("records")]])}
      <section class="card"><div class="between"><h2>${t("Last 8 weeks")}</h2></div>${chips([["workouts", t("Workouts")], ["volume", t("Weight lifted")]], chart, "chart-kind", "fill")}${bars(w.map((x, i) => ({ v: chart === "workouts" ? x.list.length : Math.round(shown(x.volume) / 100) / 10, label: short(x.a), on: i === w.length - 1 })))}<small>${chart === "workouts" ? t("Workouts in each week. Weeks start on Saturday.") : t("Thousands of {u} lifted in each week.", { u: unit() })}</small></section>
      ${tops.length ? `<h2>${t("Your lifts")}</h2><div class="stack">${tops.map(([ex]) => row("trophy", EX[ex]?.name ?? ex, `${W(best[ex].kg)} × ${best[ex].reps} · ${date(fromIso(best[ex].day), { day: "numeric", month: "short" })}`, "#lift/" + ex)).join("")}</div>` : ""}</div>
      <aside class="stack">${check ? `<section class="card score ${check.score == null ? "" : check.score >= 80 ? "on" : "bad"}">${ring((check.score ?? 0) / 100, check.score ?? "–", check.score >= 80 || check.score == null ? "" : "bad")}<div><h2>${t("Last squat check")}</h2><p class="muted">${t("{a} of {b} reps were correct.", { a: check.good, b: check.judged })}</p><button class="link" data-go="#checks">${t("All checks")}</button></div></section>` : ""}${links(earned, weights)}</aside></div>`;
  },
};
const links = (earned, weights) => row("scale", t("Body weight"), weights.length ? W(S.weights[weights.at(-1)]) : t("Log your first weight"), "#weight") + row("body", t("Muscle map"), t("Which muscles your plan trains, and which it misses"), "#muscle-map") + row("file", t("Weekly report"), t("Training, food, water and sleep"), "#report") + row("trophy", t("Badges and challenges"), t("{n} earned", { n: earned }), "#badges") + row("clock", t("Workout history"), count("workout", done().length), "#history");

const lift = { tab: "progress", html(ex) {
  const e = EX[ex], list = history(S.sessions, ex), best = records()[ex]; if (!e || !list.length) return go("#progress", true) ?? null;
  const first = list[0], up = best ? best.kg - first.kg : 0, k = best ? "kg" : "reps", last = list.slice(-12);
  return top(e.name) + stats([[best ? shown(best.kg) : Math.max(...list.map((x) => x.reps)), best ? `${t("best")} (${unit()})` : t("most reps")], [num(list.length), t("workouts")], [best ? (up > 0 ? "&lrm;+" : "&lrm;") + num(shown(up), 1) : "–", t("since the start")]])
    + `<section class="card"><h2>${t(best ? "Heaviest weight each time" : "Most reps each time")}</h2>${lineChart(last.map((p) => ({ v: best ? shown(p.kg) : p[k], label: short(p.day), text: best ? W(p.kg) : String(p.reps) })))}</section>
    ${best ? `<section class="card"><h2>${t("Estimated one-rep max")}</h2><b class="lime" style="font-size:22px">${W(best.kg * (1 + Math.min(best.reps, 12) / 30))}</b><small>${t("An estimate from your best set. Do not test it alone.")}</small></section>` : ""}
    <h2>${t("History")}</h2><div class="stack">${list.slice().reverse().slice(0, 20).map((p) => `<div class="kv boxed"><span>${date(fromIso(p.day), { weekday: "short", day: "numeric", month: "short" })}</span><b>${p.kg ? W(p.kg) + " × " : ""}${p.reps}${unitOf(ex) === "seconds" ? " " + t("sec") : ""}</b></div>`).join("")}</div>${btn(t("How to do it"), "#exercise/" + ex, "alt", "play")}`;
} };
const checks = { tab: "progress", html: () => { const list = S.checks.slice().reverse(); return top(t("Squat checks")) + (list.length ? (list.length > 1 ? `<section class="card"><h2>${t("Your score over time")}</h2>${lineChart(list.slice(0, 12).reverse().filter((c) => c.score != null).map((c) => ({ v: c.score, label: short(iso(new Date(c.at))) })))}</section>` : "") + `<div class="stack">${list.map((c) => `<div class="row"><span class="slot ${c.score == null ? "" : c.score >= 80 ? "lime" : "red"}"><b>${c.score ?? "–"}</b></span><span class="grow"><b>${EX[c.ex]?.name ?? c.ex}</b><small>${date(new Date(c.at), { weekday: "short", day: "numeric", month: "short" })} · ${t("{a} of {b} correct", { a: c.good, b: c.judged })}</small></span></div>`).join("")}</div>` : empty("camera", t("No squat checks yet"), t("The camera counts your squats and scores them."))) + btn(t("New check"), "#form-check", "", "camera"); } };

const weight = {
  tab: "progress", keep: true,
  html() {
    const days = Object.keys(S.weights).sort(), last = days.slice(-12), change = days.length > 1 ? S.weights[days.at(-1)] - S.weights[days[0]] : 0, h = S.profile.height, now = days.length ? S.weights[days.at(-1)] : S.profile.weight;
    return top(t("Body weight")) + `<form class="card" data-submit="weight-add"><h2>${t("Today's weight")}</h2><div class="reply"><input name="kg" type="number" inputmode="decimal" step="any" required min="${pounds() ? 55 : 25}" max="${pounds() ? 770 : 350}" value="${now ? shown(now) : ""}" aria-label="${t("Weight")} (${unit()})" /><span class="muted">${unit()}</span><button class="btn small">${t("Save")}</button></div><small>${t("Weigh yourself in the morning, once a week. Your weight moves 1 to 2 kg from day to day, and that is normal.")}</small></form>`
      + (last.length > 1 ? `<section class="card"><div class="between"><h2>${t("Over time")}</h2><b class="${change ? "lime" : ""}">&lrm;${change > 0 ? "+" : ""}${num(shown(change), 1)} ${unit()}</b></div>${lineChart(last.map((d) => ({ v: shown(S.weights[d]), label: short(d), text: W(S.weights[d]) })))}</section>` : "")
      + (h && now ? `<section class="card"><div class="kv"><span>${t("Body mass index (BMI)")}</span><b>${num(now / (h / 100) ** 2, 1)}</b></div><small>${t("18.5 to 25 is the usual healthy range for adults. It does not know muscle from fat.")}</small></section>` : "")
      + `<div class="stack">${days.slice().reverse().map((d) => `<div class="row"><span class="grow"><b>${W(S.weights[d])}</b><small>${date(fromIso(d), { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</small></span>${iconBtn("trash", "weight-remove:" + d, t("Delete"), "plain")}</div>`).join("")}</div>`;
  },
};
const report = { tab: "progress", html(n) {
  const back = Math.min(12, Math.max(0, +n || 0)), a = addDays(weekStart(), -7 * back), days = Array.from({ length: 7 }, (_, i) => addDays(a, i)).filter((d) => d <= iso()), b = addDays(a, 6), list = done().filter((s) => s.day >= a && s.day <= b), food = days.filter((d) => S.meals.some((m) => m.day === d)), avg = (ds, f) => (ds.length ? ds.reduce((x, d) => x + f(d), 0) / ds.length : 0), rec = days.filter((d) => S.recovery[d]), slept = rec.filter((d) => S.recovery[d].sleep != null), g = S.profile.target;
  const kv = (l, v, tone = "") => `<div class="kv"><span>${l}</span><b class="${tone}">${v}</b></div>`, d = (x) => date(fromIso(x), { day: "numeric", month: "short" }), p = avg(food, (x) => eatenOn(x).p), planned = S.split?.days.length, sleep = avg(slept, (x) => S.recovery[x].sleep), water = avg(rec, (x) => S.recovery[x].water);
  const tips = [planned && back && list.length < planned && t("You did {a} of {b} planned workouts. Fewer days that you finish are better than many that you skip.", { a: list.length, b: planned }), slept.length > 2 && sleep < 7 && t("You slept under 7 hours on average. More sleep helps your strength and hunger."), food.length > 2 && g && p < g.p * 0.8 && t("Your protein is low. Add eggs, chicken, tuna or yogurt to one meal a day."), rec.length > 2 && water < 2000 && t("You drank under 2 litres a day. Keep a bottle next to you."), food.length < 3 && days.length > 4 && t("Log your food on more days to see real averages.")].filter(Boolean);
  return top(t("Weekly report")) + `<div class="between day-nav">${back < 12 ? iconBtn("back", `#report/${back + 1}`, t("Previous week")) : "<span class='ibtn ghost'></span>"}<b>${back ? `${d(a)} – ${d(b)}` : t("This week")}</b>${back ? iconBtn("next", `#report/${back - 1}`, t("Next week")) : "<span class='ibtn ghost'></span>"}</div>`
    + (list.length || food.length || rec.length ? `<section class="card"><h2>${t("Training")}</h2>${kv(t("Workouts"), planned ? `${list.length} / ${planned}` : list.length)}${kv(t("Sets"), num(list.reduce((x, s) => x + s.done.length, 0)))}${kv(t("Weight lifted"), W(list.reduce((x, s) => x + volumeOf(s), 0)))}${kv(t("New records"), num(new Set(list.flatMap((s) => s.done.filter((x) => x.pr).map((x) => x.ex))).size))}</section>
    <section class="card"><h2>${t("Food")}</h2>${kv(t("Days logged"), food.length)}${food.length ? kv(t("Average calories"), `${num(avg(food, (x) => eatenOn(x).kcal))}${g ? ` / ${num(g.kcal)}` : ""}`) + kv(t("Average protein"), `${num(p)}${g ? ` / ${num(g.p)}` : ""} ${t("g")}`) : ""}</section>
    <section class="card"><h2>${t("Recovery")}</h2>${kv(t("Average sleep"), slept.length ? count("hour", Math.round(sleep * 10) / 10) : "–")}${kv(t("Average water"), rec.length ? `${num(water / 1000, 1)} ${t("L")}` : "–")}${kv(t("Average score"), rec.length ? `${num(avg(rec, (x) => S.recovery[x].score))} / 100` : "–")}</section>
    ${tips.length ? `<section class="card on"><h2 style="display:flex;gap:8px"><span class="lime">${ic("bulb")}</span>${t("What to do next")}</h2><ol class="tips">${tips.map((x) => `<li>${x}</li>`).join("")}</ol></section>` : ""}` : empty("file", t("Nothing was logged in this week"), t("Workouts, food, water and sleep show here.")));
} };
const badgeScreen = { tab: "progress", html: () => top(t("Badges and challenges")) + `<h2>${t("This week's challenges")}</h2><div class="stack">${challenges().map(([icon, title, a, b, to]) => `<button class="card" data-go="${to}"><div class="between"><span class="between" style="justify-content:start"><span class="${a >= b ? "lime" : ""}">${ic(a >= b ? "check" : icon)}</span><b>${title}</b></span><small>${Math.min(a, b)} / ${b}</small></div>${bar(a / b)}</button>`).join("")}</div>
  <h2>${t("Badges")}</h2><div class="badges">${badges().map(([icon, title, a, b]) => `<div class="badge ${a >= b ? "got" : ""}"><span>${ic(icon, 26)}</span><b>${title}</b><small>${a >= b ? t("Earned") : `${num(a)} / ${num(b)}`}</small></div>`).join("")}</div>` };
export const screens = { progress, lift, checks, weight, report, badges: badgeScreen, "muscle-map": muscleMap };

export const actions = {
  "chart-kind": (v) => { chart = v; redraw(); },
  "weight-add": (_, f) => { setWeight(iso(), Math.round(toKg(+f.elements.kg.value) * 100) / 100); toast(t("Saved"), "saved"); redraw(); },
  "weight-remove": async (v) => { if (await ask(t("Delete this weight?"), "", t("Delete"), { danger: true })) { removeWeight(v); redraw(); } },
};
