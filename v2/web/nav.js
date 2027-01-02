/** Router: "#name/a/b" shows screens[name] and passes it a and b.
 *  A screen is { html(...args), mount(el, ...args) -> cleanup, tab, cls, guest, setup, keep }.
 *  guest: open without an account. setup: open before the first plan. keep: never redrawn while it is open. */
import { ic } from "./ui.js";
import { countUp, buzz } from "./fx.js";
import { S, local } from "./store.js";
import { t } from "./i18n.js";

const screens = {}, actions = {};
export const add = (...parts) => { for (const p of parts) { Object.assign(screens, p.screens); Object.assign(actions, p.actions); } };
const TABS = [["home", "home", "Home", "#home"], ["workout", "gym", "Workout", "#split"], ["coach", "chat", "Coach", "#coach"], ["food", "food", "Food", "#diary"], ["progress", "chart", "Progress", "#progress"]];

const el = document.getElementById("screen"), tabs = document.getElementById("tabs"), side = document.getElementById("side");
let cleanup = null, depth = 0, trail = [], lastTab = "", now = null, turn = 0;
const nav = TABS.map(([id, icon, label, h]) => `<button data-tab="${id}" data-go="${h}" aria-label="${t(label)}">${ic(icon, 21)}<span>${t(label)}</span></button>`).join("");
tabs.innerHTML = `<i class="blob"></i>` + nav; side.innerHTML = `<strong>FitMate</strong>` + nav + `<span class="push"></span><button data-tab="profile" data-go="#profile">${ic("user", 21)}<span>${t("Profile")}</span></button>`;
tabs.setAttribute("aria-label", t("Main")); side.setAttribute("aria-label", t("Main"));
/** Marks the open tab. The green shape slides to it from the previous one. */
function markTab(tab) {
  for (const b of document.querySelectorAll("[data-tab]")) { const on = b.dataset.tab === tab; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  const on = tabs.querySelector(".on"), blob = tabs.querySelector(".blob");
  blob.hidden = !on;
  if (on) { blob.style.width = on.offsetWidth + "px"; blob.style.translate = on.offsetLeft + "px 0"; }
}
const sizes = new ResizeObserver(() => markTab(lastTab)); for (const b of [tabs, ...tabs.querySelectorAll("button")]) sizes.observe(b);

export function go(hash, replace = false) {
  if (hash === location.hash) return replace ? undefined : render(true);
  if (replace) { history.replaceState(history.state, "", hash); render(); } else { depth++; location.hash = hash; }
}
export function back() { if (depth > 0) { depth--; history.back(); } else go(S.user ? "#home" : "#welcome/1", true); }
export const redraw = () => render(true);
/** New data arrived in the background: show it, unless the person is in the middle of something. */
export const refresh = () => { if (!now?.keep && !el.contains(document.activeElement?.closest("input, textarea, select")) && !document.querySelector("dialog[open]")) render(true); };

/** Where the person may go: a guest sees the library, and a new person answers the questions first. */
function allowed(name) {
  const s = screens[name];
  if (!S.user) return s?.guest || !s ? null : local ? "#welcome/1" : "#login";
  if (s?.guest === "only") return "#home";
  if (!S.profile.onboarded && !s?.setup && !s?.guest) return S.user.role === "admin" ? "#admin" : "#setup/gender"; // an admin may not train at all
  return null;
}

export function render(same = false) {
  const [name = "", ...args] = location.hash.slice(1).split("/").map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  if (!name) return go(S.user ? "#home" : "#welcome/1", true);
  const instead = allowed(name);
  if (instead) return go(instead, true);
  const s = screens[name] ?? screens.missing, y = scrollY;
  cleanup?.(); cleanup = null; turn++;
  // the html first: it may send the person to another screen
  const html = s.html(...args);
  if (html === null) return;
  now = s;
  const tab = S.user ? s.tab ?? "" : "";
  document.body.className = [s.cls ?? "", S.user && S.profile.onboarded && !s.setup ? "app" : "", tab ? "has-tabs" : ""].join(" ");
  const node = document.createElement("div"); // a fresh node, so listeners added by the previous screen are gone
  node.style.display = "contents";
  node.innerHTML = html;
  if (same !== true) { // which way the new screen comes in: back, between tabs, or forward
    const here = location.hash, isBack = trail.at(-2) === here;
    if (isBack) trail.pop(); else if (trail.at(-1) !== here) trail = [...trail.slice(-20), here];
    node.className = "enter " + (isBack ? "from-left" : tab && lastTab && tab !== lastTab ? "from-below" : "from-right");
  }
  el.replaceChildren(node);
  markTab(tab); lastTab = tab;
  if (same !== true) countUp(node);
  const mine = turn;
  const end = s.mount?.(node, ...args) ?? null;
  if (mine === turn) cleanup = end; else return end?.(); // mount moved on to another screen
  if (same === true) scrollTo(0, y);
  else if (name !== "coach") { scrollTo(0, 0); el.focus({ preventScroll: true }); }
  document.title = [[...node.querySelectorAll("h1")].map((h) => h.innerText.trim().replace(/\s+/g, " ")).find(Boolean), "FitMate"].filter(Boolean).join(" · ");
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go],[data-back],[data-act]");
  if (!b || b.disabled) return;
  buzz(8);
  if (b.dataset.act) actions[b.dataset.act](b.dataset.v, b);
  else if ("back" in b.dataset) back();
  else go(b.dataset.go);
});
document.addEventListener("submit", (e) => { if (!e.target.dataset.submit) return; e.preventDefault(); actions[e.target.dataset.submit]?.(e.target.dataset.v, e.target); });
addEventListener("hashchange", () => render());
matchMedia("(min-width: 1000px)").addEventListener("change", () => { if (/^#(home)/.test(location.hash)) redraw(); });
