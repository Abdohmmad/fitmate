/** The admin page: totals, the exercise library and reset codes. The server checks the role again on every call. */
import { S, api } from "../store.js";
import { EX, loadChanges, plain } from "../exercises.js";
import { MUSCLES } from "../body.js";
import { num, t } from "../i18n.js";
import { btn, chips, esc, field, iconBtn, row, select, stats, toast, top } from "../ui.js";
import { go, redraw } from "../nav.js";
import { JOINTS } from "./setup.js";
import { error, submit, why } from "./start.js";

const GROUPS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Full body", "Cardio", "Stretching"], GEAR = ["Bodyweight", "Dumbbell", "Barbell", "Machine", "Cable", "Kettlebell", "Band", "Bars and rings", "Cardio machine", "Other"], LEVELS = ["Beginner", "Intermediate", "Advanced"], UNITS = ["reps", "seconds", "minutes"];
const only = (html) => (...x) => (S.user?.role === "admin" ? html(...x) : go("#home", true) ?? null);
let changes = null; // the changed exercises as the server holds them, with both languages
const load = async () => { changes = Object.fromEntries((await api("GET", "exercises")).exercises.map((e) => [e.id, e])); return changes; };

const admin = {
  tab: "profile", keep: true, setup: true,
  html: only(() => top(t("Admin"), S.profile.onboarded ? {} : { left: "<span></span>" }) + `<div id="totals">${stats([["…", t("people")], ["…", t("workouts")], ["…", t("squat checks")]])}</div>${row("gym", t("Exercises"), t("Add, edit or hide"), "#admin-exercises")}
    <form class="card" data-submit="reset-code"><h2>${t("Reset code")}</h2><p class="muted">${t("For someone who forgot the password and did not get the email. Make sure it is really them, then read them the code.")}</p>${field(t("Their email"), `<input name="email" type="email" required dir="ltr" maxlength="255" />`)}${error}<output class="code lime" id="code"></output>${btn(t("Make a code"))}</form>${S.profile.onboarded ? "" : btn(t("Build my own plan"), "#setup/gender", "alt") + btn(t("Sign out"), "logout", "ghost", "out")}`),
  mount(el) { api("GET", "admin/stats").then((s) => { const box = el.querySelector("#totals"); if (box) box.innerHTML = stats([[num(s.users), t("people")], [num(s.workouts), t("workouts")], [num(s.checks), t("squat checks")]]) + stats([[num(s.meals), t("meals")], [num(s.messages), t("questions")], [num(s.exercises), t("exercises")]]); }).catch((e) => toast(why(e))); },
};
let q = "";
const list = {
  tab: "profile", keep: true, setup: true,
  html: only(() => top(t("Exercises"), { right: iconBtn("plus", "#admin-edit/new", t("Add an exercise"), "pri") }) + `<input type="search" id="q" value="${esc(q)}" placeholder="${t("Search exercises")}" aria-label="${t("Search exercises")}" /><div class="stack" id="all"></div>`),
  mount(el) {
    const box = el.querySelector("#all"), input = el.querySelector("#q");
    const show = () => { const w = plain(q).split(/\s+/).filter(Boolean), all = Object.entries(EX).filter(([, e]) => w.every((x) => e.find.includes(x))).sort((a, b) => !!b[1].custom - !!a[1].custom || !!b[1].off - !!a[1].off); box.innerHTML = all.slice(0, 40).map(([id, e]) => `<div class="row ${e.off ? "off" : ""}"><button class="grow" data-go="#admin-edit/${id}"><b>${e.name}</b><small>${t(e.group)} · ${t(e.gear)}${e.custom ? " · " + t("Added here") : ""}${e.off ? " · " + t("Hidden") : ""}</small></button>${iconBtn(e.off ? "eye" : "close", `ex-active:${id}`, t(e.off ? "Show" : "Hide"), "plain")}</div>`).join("") + (all.length > 40 ? `<small class="center">${t("{n} more. Search to find them", { n: num(all.length - 40) })}</small>` : ""); };
    input.addEventListener("input", () => { q = input.value; show(); }); show();
  },
};
let sheet = null;
const edit = {
  tab: "profile", keep: true, setup: true,
  html: only((id) => {
    if (!sheet || sheet.id !== id) { const e = EX[id]; if (!e && id !== "new") return go("#admin-exercises", true) ?? null; sheet = { id, group: "Chest", gear: "Bodyweight", level: "Beginner", unit: "reps", en: "", ar: "", main: [], help: [], joints: [], ...(e && { en: e.en, ar: e.ar, group: e.group, gear: e.gear, level: e.level, unit: e.unit, main: [...e.work.main], help: [...e.work.help], joints: [...e.joints] }) }; }
    const s = sheet, area = (k, l) => field(t(l), `<textarea name="${k}" rows="4" maxlength="${k.startsWith("about") ? 1000 : 4000}" dir="auto">${esc(s[k] ?? "")}</textarea>`);
    return top(t(id === "new" ? "New exercise" : "Edit exercise")) + `<form class="stack" data-submit="exercise-save" data-v="${id}">${field(t("Name in Arabic"), `<input name="ar" required maxlength="100" value="${esc(s.ar)}" dir="rtl" />`)}${field(t("Name in English"), `<input name="en" required maxlength="100" value="${esc(s.en)}" dir="ltr" />`)}
      <div class="two">${field(t("Group"), select("group", GROUPS, s.group))}${field(t("Equipment"), select("gear", GEAR, s.gear))}${field(t("Level"), select("level", LEVELS, s.level))}${field(t("Counted in"), select("unit", UNITS, s.unit))}</div>
      <b>${t("Main muscles")}</b>${chips(Object.keys(MUSCLES), s.main, "sheet-main")}<b>${t("Helping muscles")}</b>${chips(Object.keys(MUSCLES), s.help, "sheet-help")}<b>${t("Joints it loads")}</b>${chips(JOINTS.map(([v, l]) => [v, t(l)]), s.joints, "sheet-joints")}
      ${area("about_ar", "About, in Arabic")}${area("steps_ar", "Steps in Arabic, one on each line")}${area("about_en", "About, in English")}${area("steps_en", "Steps in English, one on each line")}${error}${btn(t("Save"))}</form>`;
  }),
  mount(el, id) {
    el.querySelector("form").addEventListener("input", (e) => { if (e.target.name) sheet[e.target.name] = e.target.value; });
    // the texts are not in the library that the app carries, so they come from the server
    if (id !== "new" && !sheet.texts) load().then((all) => { sheet.texts = true; const x = all[id]; if (x) { for (const k of ["about_en", "about_ar", "steps_en", "steps_ar"]) sheet[k] ??= x[k] ?? ""; if (location.hash === "#admin-edit/" + id) redraw(); } }).catch((e) => toast(why(e)));
  },
};
export const screens = { admin, "admin-exercises": list, "admin-edit": edit };

const flip = (k) => (v) => { const l = sheet[k], i = l.indexOf(v); if (i < 0) l.push(v); else l.splice(i, 1); redraw(); };
export const actions = {
  "reset-code": (_, f) => submit(f, async (d) => { f.querySelector("#code").textContent = ""; try { f.querySelector("#code").textContent = (await api("POST", "admin/reset-code", d)).code; } catch (e) { if (e.code === "not_found") { f.querySelector(".form-error").textContent = t("No account has this email"); return; } throw e; } }),
  "ex-active": async (id) => { try { await api("PUT", "admin/exercises/" + id, { active: !!EX[id].off }); await loadChanges(); toast(t(EX[id].off ? "Hidden from the library" : "It shows in the library")); } catch (e) { toast(why(e)); } redraw(); },
  "sheet-main": flip("main"), "sheet-help": flip("help"), "sheet-joints": flip("joints"),
  "exercise-save": (id, f) => submit(f, async () => {
    if (!sheet.main.length) { f.querySelector(".form-error").textContent = t("Choose at least one main muscle"); return; }
    const { id: _, texts, ...body } = sheet;
    await api(id === "new" ? "POST" : "PUT", "admin/exercises" + (id === "new" ? "" : "/" + id), { ...body, active: !EX[id]?.off });
    await loadChanges(); sheet = null; toast(t("Saved")); go("#admin-exercises", true);
  }),
};
