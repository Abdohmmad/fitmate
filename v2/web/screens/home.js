/** Home and the list of things to do today. */
import { S, activeStreak, eatenOn, openSession, recoveryOn, setRecovery } from "../store.js";
import { WATER_GOAL, fromIso, iso } from "../logic.js";
import { count, dayName, num, t, gap } from "../i18n.js";
import { avatar, bar, btn, esc, ic, iconBtn, photo, row, stats, toast, top } from "../ui.js";
import { challenges, done, focus, greeting, minutes, nextUp, reminders } from "../week.js";
import { exRow } from "./train.js";
import { confetti, pop } from "../fx.js";
import { play } from "../sound.js";

const litres = (ml) => num(ml / 1000, 2);
const waterText = (ml) => (ml >= WATER_GOAL ? t("{a} L. Goal reached", { a: litres(ml) }) : t("{a} of {b} L today", { a: litres(ml), b: litres(WATER_GOAL) }));
export const waterCard = () => { const ml = recoveryOn(iso()).water; return `<section class="card slate water" style="--fill:${Math.min(1, ml / WATER_GOAL)}"><span class="glass-cup"><i></i></span><div class="grow"><h2>${t("Water")}</h2><small id="water-text">${waterText(ml)}</small></div><button class="btn small" data-act="drink" data-v="250">&lrm;+250 ${t("ml")}</button></section>`; };
export const recoveryRow = () => { const r = S.recovery[iso()]; return row("moon", r ? t("Recovery {n} of 100", { n: r.score }) : t("Recovery"), r?.sleep != null ? t("You slept {h}", { h: count("hour", r.sleep) }) : t("Log your sleep to get your score"), "#recovery"); };

/** The card of the next workout, or the one that is still open. */
const workoutCard = () => {
  const open = openSession(), next = nextUp(), wide = matchMedia("(min-width:1000px)").matches;
  if (open) return `<section class="card on"><div class="between"><div><span class="tag on">${t("In progress")}</span><h2 style="margin-top:8px">${esc(open.name)}</h2><small>${count("set", open.done.length)}</small></div><button class="btn small" data-go="#log/${open.id}/0">${t("Continue")}</button></div></section>`;
  if (!next) return `<section class="card slate"><h2>${t("You have no plan yet")}</h2><p class="muted">${t("Build one from your goal and days, or train freely and log what you do.")}</p>${btn(t("Build my plan"), "#new-plan")}${btn(t("Start a free workout"), "start-free", "alt")}</section>`;
  const { plan, inDays, day } = next;
  return `<section class="card slate"><div class="between"><div><small class="lime">${inDays === 0 ? t("Today") : inDays === 1 ? t("Tomorrow") : dayName(fromIso(day), true)}</small><h2>${esc(plan.name)}</h2><small>${count("exercise", plan.list.length)} · ${count("minute", minutes(plan.list))} · ${focus(plan.list)}</small></div><button class="btn small" data-act="start-day" data-v="${plan.id}">${t("Start")}</button></div>${plan.list.slice(0, wide ? 6 : 3).map(exRow).join("")}</section>`;
};

const home = {
  tab: "home", cls: "wide",
  html() {
    const e = eatenOn(iso()), g = S.profile.target ?? { kcal: 2000, p: 120, c: 220, f: 60 }, left = (k) => num(Math.max(0, g[k] - e[k])), streak = activeStreak(), todo = reminders(), last = S.chat.findLast((m) => m.from_ === "coach");
    const week = challenges()[0];
    return `<header class="head"><div class="grow"><small>${greeting()}</small><h1>${esc(S.user.name.split(" ")[0])}</h1></div>${streak ? `<button class="tag" data-go="#badges">${count("day", streak)} ${ic("flame", 13)}</button>` : ""}
      <button class="ibtn soft" data-go="#today" aria-label="${t("To do today")}">${ic("bell")}${todo.length ? `<i class="dot">${todo.length}</i>` : ""}</button><button data-go="#profile" aria-label="${t("Profile")}" class="me">${avatar(S.profile.photo)}</button></header>
    <div class="cols stack"><div class="stack">${workoutCard()}
      <section class="card slate"><div class="between"><h2>${t("Food today")}</h2><button class="link" data-go="#add-food">${t("Add food")}</button></div>${bar(e.kcal / g.kcal)}${stats([[left("kcal"), t("kcal left")], [left("p") + gap + t("g"), t("protein left"), "text"], [left("c") + gap + t("g"), t("carbs left"), "text"]])}</section>
      ${waterCard()}${recoveryRow()}</div>
      <aside class="stack"><section class="card live"><div class="between"><h2>${t("Your coach")}</h2><button class="link" data-go="#coach">${t("Open the chat")}</button></div><p>${last ? esc(last.text.length > 150 ? last.text.slice(0, 150) + "…" : last.text) : t("Ask me about your training, food, sleep or anything that hurts.")}</p>
        <form class="reply" data-submit="coach-send"><input name="t" maxlength="1000" aria-label="${t("Write to your coach")}" placeholder="${t("Write to your coach")}" autocomplete="off" /><button class="ibtn sq pri" aria-label="${t("Send")}">${ic("send")}</button></form></section>
        ${row("camera", t("Squat check"), t("The camera counts and corrects every rep"), "#form-check")}
        <button class="weekly" data-go="#badges"><span>${t("This week")}<small>${t("{a} of {b} workouts", { a: Math.min(week[2], 99), b: week[3] })}</small></span><span class="glyph float">${photo("bolt")}</span></button>
        ${done().length ? row("clock", t("Workout history"), count("workout", done().length), "#history") : row("search", t("Exercise library"), t("How to do each exercise, with pictures and videos"), "#library")}</aside></div>`;
  },
};
const today = { html: () => { const list = reminders(); return top(t("To do today")) + (list.length ? list.map((x) => row(x.icon, x.title, esc(x.text), x.go)).join("") : `<div class="done-mark">${ic("check", 44)}</div><h2 class="center">${t("All done for today")}</h2>`) + `<small class="center">${t("These come from your plan and what you logged. They show inside the app only.")}</small>`; } };
export const screens = { home, today };

export const actions = {
  "drink": (v) => {
    const before = recoveryOn(iso()).water, ml = setRecovery(iso(), { water: Math.min(15000, Math.max(0, before + +v)) }).water, card = document.querySelector(".water");
    if (card) { card.style.setProperty("--fill", Math.min(1, ml / WATER_GOAL)); card.querySelector("#water-text").textContent = waterText(ml); pop(card.querySelector(".glass-cup")); }
    document.dispatchEvent(new Event("recovery"));
    const goal = before < WATER_GOAL && ml >= WATER_GOAL; play(goal ? "record" : ml > before ? "water" : "off");
    if (goal) { toast(t("Water goal reached")); confetti(); }
  },
};
