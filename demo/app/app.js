/** Router: "#name/a/b" shows screens[name] and passes it a and b. */
import { ic } from "./ui.js";
import { countUp, buzz } from "./fx.js";
import { S, WORKOUTS } from "./store.js";
import * as main from "./screens-main.js";
import * as more from "./screens-more.js";

const screens = {
  splash: more.splash, welcome: more.welcome, signup: more.signup, login: more.login, forgot: more.forgot, otp: more.otp, newpass: more.newpass, updated: more.updated,
  gender: more.gender, setup: more.setup, photo: more.photoStep, goals: more.goals, building: more.building, plan: more.plan,
  home: main.home, notifications: main.notifications, coach: main.coach, voice: main.voice, "nutrition-coach": main.nutritionCoach, tips: main.tips,
  split: main.split, "create-split": main.createSplit, library: main.library, exercise: main.exercise, dataset: main.dataset, log: main.log, rest: main.rest, summary: main.summary,
  "form-check": main.formCheck, "form-result": main.formResult, explore: more.explore, popular: more.popular, training: more.training,
  meals: more.meals, "meal-ideas": more.mealIdeas, diary: more.diary, "meal-camera": more.mealCamera, detected: more.detected, unclear: more.unclear, manual: more.manual, label: more.label, shopping: more.shopping,
  progress: more.progressScreen, "progress-details": more.progressDetails, "muscle-map": more.muscleMap, "progress-photos": more.progressPhotos, report: more.report, weekly: more.weekly, badges: more.badges,
  profile: more.profile, settings: more.settings, preferences: more.preferences, devices: more.devices, info: more.info, plans: more.plans, checkout: more.checkout, paid: more.paid,
};
const actions = { ...main.actions, ...more.actions };
const BEFORE_LOGIN = new Set(["splash", "welcome", "signup", "login", "forgot", "otp", "newpass", "updated", "gender", "setup", "photo", "goals", "building", "plan"]);
const TABS = [["home", "home", "Home", "#home"], ["workout", "gym", "Workout", "#split"], ["coach", "chat", "Coach", "#coach"], ["food", "food", "Food", "#diary"], ["progress", "chart", "Progress", "#progress"]];

const el = document.getElementById("screen"), tabs = document.getElementById("tabs"), side = document.getElementById("side");
let cleanup = null, depth = 0, trail = [], lastTab = "";
const nav = TABS.map(([id, icon, label, h]) => `<button data-tab="${id}" data-go="${h}" aria-label="${label}">${ic(icon, 21)}<span>${label}</span></button>`).join("");
tabs.innerHTML = `<i class="blob"></i>` + nav; side.innerHTML = `<strong>FitMate</strong>` + nav;
/** Marks the open tab. The green shape slides to it from the previous one. */
function markTab(tab) {
  for (const b of document.querySelectorAll("[data-tab]")) { const on = b.dataset.tab === tab; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  const on = tabs.querySelector(".on"), blob = tabs.querySelector(".blob");
  blob.hidden = !on;
  if (on) { blob.style.width = on.offsetWidth + "px"; blob.style.translate = on.offsetLeft + "px 0"; }
}
const sizes = new ResizeObserver(() => markTab(lastTab)); for (const b of [tabs, ...tabs.querySelectorAll("button")]) sizes.observe(b);

export function go(hash, replace = false) {
  if (hash === location.hash) return;
  if (replace) { history.replaceState(history.state, "", hash); render(); } else { depth++; location.hash = hash; }
}
export function back() { if (depth > 0) { depth--; history.back(); } else go(S.signedIn ? "#home" : "#welcome/1", true); }
export const redraw = () => render(true);

function render(same = false) {
  const [name = "", ...args] = location.hash.slice(1).split("/").map(decodeURIComponent);
  if (!name) return go("#splash", true);
  if (!S.signedIn && !BEFORE_LOGIN.has(name)) return go("#login", true);
  if (["log", "rest", "summary"].includes(name) && !WORKOUTS[args[0]]) return go("#split", true);
  const s = screens[name] ?? more.missing, y = scrollY;
  cleanup?.(); cleanup = null;
  const tab = s.tab ?? "";
  document.body.className = [s.cls ?? "", S.signedIn && !BEFORE_LOGIN.has(name) ? "app" : "", tab ? "has-tabs" : ""].join(" ");
  // a fresh node, so listeners added by the previous screen are gone
  const node = document.createElement("div");
  node.style.display = "contents";
  node.innerHTML = s.html(...args);
  if (same !== true) { // which way the new screen comes in: back, between tabs, or forward
    const here = location.hash, isBack = trail.at(-2) === here;
    if (isBack) trail.pop(); else if (trail.at(-1) !== here) trail = [...trail.slice(-20), here];
    node.className = "enter " + (isBack ? "from-left" : tab && lastTab && tab !== lastTab ? "from-below" : "from-right");
  }
  el.replaceChildren(node);
  markTab(tab); lastTab = tab;
  if (same !== true) countUp(node);
  cleanup = s.mount?.(node, ...args) ?? null;
  if (same === true) scrollTo(0, y);
  else if (name !== "coach") { scrollTo(0, 0); el.focus({ preventScroll: true }); }
  document.title = [[...node.querySelectorAll("h1")].map((h) => h.innerText.trim().replace(/\s+/g, " ")).find(Boolean), "FitMate"].filter(Boolean).join(" · ");
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go],[data-back],[data-act]");
  if (!b) return;
  buzz(8);
  if (b.dataset.act) actions[b.dataset.act](b.dataset.v, b);
  else if ("back" in b.dataset) back();
  else go(b.dataset.go);
});
document.addEventListener("submit", (e) => { e.preventDefault(); actions[e.target.dataset.submit]?.(null, e.target); });
addEventListener("hashchange", () => render());
matchMedia("(min-width: 1000px)").addEventListener("change", () => { if (/^#(home|log)/.test(location.hash)) redraw(); });
render();
