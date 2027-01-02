/** Sleep, water, the recovery score and pain reports. */
import { S, painNow, recoveryOn, saveInjury, setRecovery, uid } from "../store.js";
import { WATER_GOAL, addDays, fromIso, iso } from "../logic.js";
import { count, date, dayName, num, t } from "../i18n.js";
import { ask, bars, btn, chips, empty, esc, field, ic, ring, row, toast, top } from "../ui.js";
import { go, redraw } from "../nav.js";
import { play } from "../sound.js";
import { JOINTS, jointName } from "./setup.js";
import { waterCard } from "./home.js";

let day = "";
const scoreText = (r) => (r.sleep == null ? "Log your sleep to get the full score" : r.score >= 80 ? "You are ready for a hard workout" : r.score >= 55 ? "Train as planned and watch how you feel" : "Keep today light and sleep early");
const painRow = (x) => `<div class="row"><span class="slot red">${ic("alert")}</span><span class="grow"><b>${jointName(x.joint)}</b><small>${t({ mild: "Mild", moderate: "Moderate", severe: "Severe" }[x.severity])} · ${date(fromIso(x.day), { day: "numeric", month: "short" })}</small>${x.note ? `<small dir="auto">${esc(x.note)}</small>` : ""}</span><button class="btn small alt" data-act="pain-gone" data-v="${x.id}">${t("It's gone")}</button></div>`;
const recovery = {
  tab: "home", keep: true, cls: "wide",
  html() {
    day = iso();
    const r = recoveryOn(day), week = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6)), pain = painNow();
    return top(t("Recovery")) + `<div class="cols stack"><div class="stack"><section class="card score on" id="score"></section>
      <section class="card"><div class="between"><h2>${t("Sleep last night")}</h2><b class="lime" id="hours"></b></div><input type="range" id="sleep" min="0" max="14" step="0.5" value="${r.sleep ?? 7}" aria-label="${t("Hours of sleep")}" dir="ltr" /><div class="between" dir="ltr"><small>0</small><small>14</small></div></section>
      ${waterCard()}<div class="chips fill">${[["-250", "&lrm;−250"], ["500", "&lrm;+500"], ["1000", "&lrm;+1000"]].map(([v, l]) => `<button class="chip" data-act="drink" data-v="${v}"><bdi>${l}</bdi> ${t("ml")}</button>`).join("")}</div></div>
      <div class="stack"><section class="card"><h2>${t("Last 7 days")}</h2><div class="seg" id="which"><button class="chip on" data-k="score" aria-pressed="true">${t("Score")}</button><button class="chip" data-k="sleep" aria-pressed="false">${t("Sleep")}</button><button class="chip" data-k="water" aria-pressed="false">${t("Water")}</button></div><div id="week"></div><small>${count("day", r.streak)} ${t("in a row logged")}</small></section>
      <div class="between"><h2>${t("Pain")}</h2><button class="link" data-go="#pain">${t("Something hurts")}</button></div>${pain.map(painRow).join("") || `<p class="muted">${t("No pain reported. If a joint hurts, say so and your plan can leave it alone.")}</p>`}
      <details class="card fold"><summary><span class="grow"><b>${t("How the score works")}</b></span>${ic("down", 18)}</summary><p class="muted">${t("Out of 100: sleep gives up to 50 (8 hours is full), water up to 30 ({n} L is full), and logging 7 days in a row up to 20.", { n: num(WATER_GOAL / 1000, 1) })}</p></details></div></div>` + `<i hidden id="days" data-v="${week.join()}"></i>`;
  },
  mount(el) {
    const $ = (q) => el.querySelector(q), sleep = $("#sleep"), week = $("#days").dataset.v.split(","); let which = "score";
    const show = () => {
      const r = recoveryOn(day);
      $("#score").innerHTML = `${ring(r.score / 100, r.score)}<div><h2>${t("Your recovery today")}</h2><p class="muted">${t(scoreText(r))}</p></div>`;
      $("#hours").textContent = r.sleep == null ? t("Not logged yet") : count("hour", r.sleep);
      $("#week").innerHTML = bars(week.map((d) => { const x = S.recovery[d]; return { v: which === "water" ? Math.round((x?.water ?? 0) / 100) / 10 : x?.[which] ?? 0, label: dayName(fromIso(d)), on: d === day }; }));
    };
    sleep.addEventListener("input", () => { $("#hours").textContent = count("hour", +sleep.value); });
    sleep.addEventListener("change", () => { setRecovery(day, { sleep: +sleep.value }); play("saved"); show(); });
    $("#which").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; which = b.dataset.k; for (const c of $("#which").children) { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); } show(); });
    document.addEventListener("recovery", show); show();
    return () => document.removeEventListener("recovery", show);
  },
};

let report = null;
const pain = {
  keep: true,
  html() {
    report ??= { joint: "", severity: "mild", note: "" };
    return top(t("Something hurts")) + `<section class="card bad" style="flex-direction:row"><span class="red">${ic("alert")}</span><small>${t("Stop the exercise that hurts. See a doctor soon if the pain is sudden, strong, comes with swelling or numbness, or stays for days. This app does not replace a doctor.")}</small></section>
      <h2>${t("Where?")}</h2>${chips(JOINTS.map(([v, l]) => [v, t(l)]), report.joint, "pain-joint")}<h2>${t("How strong?")}</h2>${chips([["mild", t("Mild")], ["moderate", t("Moderate")], ["severe", t("Severe")]], report.severity, "pain-level", "fill")}
      ${field(t("Note (optional)"), `<textarea id="note" maxlength="500" rows="3" placeholder="${t("For example: it hurts when I go down")}">${esc(report.note)}</textarea>`)}<span class="push"></span>${btn(t("Save"), "pain-save").replace("<button", report.joint ? "<button" : "<button disabled")}
      ${S.injuries.some((x) => x.resolved) ? row("clock", t("Old pain reports"), num(S.injuries.filter((x) => x.resolved).length), "#pain-history") : ""}`;
  },
  mount(el) { el.querySelector("#note").addEventListener("input", (e) => { report.note = e.target.value; }); return () => { if (!location.hash.startsWith("#pain")) report = null; }; },
};
const painHistory = { html: () => { const list = S.injuries.filter((x) => x.resolved).reverse(), d = (x) => date(fromIso(x), { day: "numeric", month: "short", year: "numeric" }); return top(t("Old pain reports")) + (list.map((x) => row("check", jointName(x.joint), `${d(x.day)} – ${d(x.resolved)}${x.note ? " · " + esc(x.note) : ""}`)).join("") || empty("check", t("Nothing here"), "")); } };
export const screens = { recovery, pain, "pain-history": painHistory };

export const actions = {
  "pain-joint": (v) => { report.joint = v; redraw(); }, "pain-level": (v) => { report.severity = v; redraw(); },
  "pain-save": async () => {
    const old = painNow().find((x) => x.joint === report.joint), x = { id: old?.id ?? uid(), joint: report.joint, severity: report.severity, note: report.note.trim() || null, day: old?.day ?? iso(), resolved: null };
    saveInjury(x); report = null; play("saved");
    const open = location.hash;
    if (S.split && (await ask(t("Build a plan without it?"), t("A new plan leaves out every exercise that loads your {joint}. You see it before it replaces the old one.", { joint: jointName(x.joint) }), t("Build a new plan")))) return go("#new-plan", true);
    toast(t("Saved")); if (location.hash === open) go("#recovery", true);
  },
  "pain-gone": (v) => { const x = S.injuries.find((y) => y.id === v); saveInjury({ ...x, resolved: iso() }); toast(t("Good news. New plans can use it again"), "saved"); redraw(); },
};
