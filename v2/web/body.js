/** The body drawing (front and back), the muscle map screen and the small "muscles worked" bodies.
 *  Drawing: react-native-body-highlighter, MIT License, Copyright (c) 2022 ELABBASSI Hicham (see CREDITS.md). */
import { S } from "./store.js";
import { EX, visible } from "./exercises.js";
import { muscleSets } from "./week.js";
import { t } from "./i18n.js";
import { top, btn, photo, ic } from "./ui.js";
import { buzz, calm } from "./fx.js";

/** Muscle -> the shapes that draw it, the side where it is seen best, and what it does. */
export const MUSCLES = {
  Chest: [["chest"], "front", "Pushes your arms forward and together."],
  Shoulders: [["deltoids"], "front", "Lifts your arms to the front, side and back."],
  Biceps: [["biceps"], "front", "Bends your elbows when you pull."],
  Forearms: [["forearm"], "front", "Holds the bar. This is your grip."],
  Core: [["abs", "obliques"], "front", "Keeps your trunk stiff under load."],
  Quads: [["quadriceps"], "front", "Straightens your knees when you stand up."],
  "Inner thighs": [["adductors"], "front", "Pulls your legs together and steadies your knees."],
  Back: [["upper-back"], "back", "Pulls your arms down and back."],
  Traps: [["trapezius"], "back", "Lifts and steadies your shoulder blades."],
  Triceps: [["triceps"], "back", "Straightens your elbows when you push."],
  "Lower back": [["lower-back"], "back", "Keeps your back flat when you lift."],
  Glutes: [["gluteal"], "back", "Drives your hips forward."],
  Hamstrings: [["hamstring"], "back", "Bends your knees and helps your hips."],
  Calves: [["calves", "tibialis"], "back", "Pushes you up onto your toes."],
};
const OWNER = Object.fromEntries(Object.entries(MUSCLES).flatMap(([m, [slugs]]) => slugs.map((s) => [s, m])));

const cache = {};
const drawing = () => { const k = S.profile.gender === "Woman" ? "woman" : "man"; return (cache[k] ??= fetch(`body-${k}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { delete cache[k]; throw e; })); };
const side = (d, name, cls) => `<svg viewBox="${d[name].box}" aria-hidden="true">${d[name].parts.map(([s, p]) => { const m = OWNER[s]; return `<path d="${p}" ${m ? `class="m ${cls(m)}" data-m="${m}"` : `class="skin ${s}"`}/>`; }).join("")}</svg>`;

/** Fills every [data-body] box: "plain", or an exercise id whose muscles light up. */
export function fillBodies(el) {
  const boxes = [...el.querySelectorAll("[data-body]")];
  if (boxes.length) drawing().then((d) => boxes.forEach((b) => { const w = EX[b.dataset.body]?.work; b.innerHTML = ["front", "back"].slice(0, w ? 2 : 1).map((s) => side(d, s, (m) => (w?.main.includes(m) ? "main" : w?.help.includes(m) ? "help" : ""))).join(""); })).catch(() => boxes.forEach((b) => b.remove()));
}
/** Front and back side by side, to choose a muscle. Returns the function that marks the chosen one and draws the body the first time. */
export function bodyPicker(el, onPick) {
  const box = el.querySelector(".picker"), names = el.querySelector("#names"); let now = "", asked = false;
  const mark = () => {
    for (const x of el.querySelectorAll("[data-m]")) { const on = x.dataset.m === now; x.classList.toggle("on", on); if (x.tagName === "BUTTON") { x.setAttribute("aria-pressed", on); if (on) names.scrollTo({ left: x.offsetLeft - (names.clientWidth - x.offsetWidth) / 2, behavior: calm() ? "auto" : "smooth" }); } }
  };
  el.addEventListener("click", (e) => { const m = e.target.closest("[data-m]")?.dataset.m; if (m) onPick(m); });
  return (m) => {
    now = m; mark();
    if (!asked) { asked = true; drawing().then((d) => { box.innerHTML = side(d, "front", () => "") + side(d, "back", () => ""); mark(); }).catch(() => { asked = false; box.textContent = t("The body did not load. Use the names below"); }); }
  };
}
/** The "Muscles worked" card of an exercise. */
export const worked = (id) => { const w = EX[id].work; if (!w?.main.length) return ""; return `<section class="card worked"><div class="bodies" data-body="${id}"></div><div class="grow"><h2>${t("Muscles worked")}</h2>${[[t("Main"), w.main, "main"], [t("Helping"), w.help, "help"]].filter((x) => x[1].length).map(([name, l, c]) => `<small><i class="${c}"></i>${name}</small><div class="chips">${l.map((m) => `<button class="chip" data-go="#muscle-map/${encodeURIComponent(m)}">${t(m)}</button>`).join("")}</div>`).join("")}</div></section>`; };

/* ---------- the map ---------- */
let picked = "Quads", mode = "plan";
const LEVEL = { good: [t("Well trained"), "var(--lime)"], some: [t("Average"), "var(--amber)"], low: [t("Needs work"), "var(--red)"], none: [t("None yet"), "var(--body)"] };
const level = (n) => (n >= 10 ? "good" : n >= 5 ? "some" : n > 0 ? "low" : "none");
const n1 = (n) => +n.toFixed(1);
const ADVICE = { good: t("Enough sets for this week. Keep it here."), some: t("A good start. A few more sets would help it grow."), low: t("This muscle gets little work. Add an exercise for it."), none: t("Nothing here yet this week.") };

export const muscleMap = {
  tab: "progress", cls: "glow",
  html(m) {
    m = m && decodeURIComponent(m); if (MUSCLES[m]) picked = m;
    return top(t("Muscle map")) + `<div class="seg" id="map-mode">${[["plan", t("Your plan")], ["done", t("Done this week")]].map(([k, name]) => `<button class="chip ${k === mode ? "on" : ""}" data-k="${k}" aria-pressed="${k === mode}">${name}</button>`).join("")}</div>
      <section class="anatomy"><div class="turn"><div class="face"></div><div class="face behind"></div></div><i class="lead" hidden></i><span class="callout" hidden></span><small class="hint">${t("Tap a muscle · swipe to turn")}</small>
        <button class="chip flip-body" id="flip"></button></section>
      <div class="legend">${Object.values(LEVEL).map(([name, c]) => `<span><i style="background:${c}"></i>${name}</span>`).join("")}</div>
      <div class="chips scroll" id="names">${Object.keys(MUSCLES).map((k) => `<button class="chip" data-m="${k}">${t(k)}</button>`).join("")}</div>
      <section class="card" id="muscle" aria-live="polite"></section>${btn(t("Edit my plan"), "#edit-plan", "alt", "edit")}`;
  },
  mount(el) {
    const $ = (q) => el.querySelector(q), box = $(".anatomy"), turn = $(".turn"), faces = [...el.querySelectorAll(".face")], call = $(".callout"), lead = $(".lead"), flip = $("#flip"), names = $("#names");
    let angle = 0, gone = false, timer, sets = muscleSets();
    const isBack = () => Math.abs(Math.round(angle / 180)) % 2 === 1;
    const rotate = (a, soft) => { angle = a; turn.classList.toggle("soft", !!soft); turn.style.setProperty("--a", a + "deg"); };
    const hideCall = () => { call.hidden = lead.hidden = true; };
    const place = () => { // a line from the chosen muscle to its name, on the right side of the picture
      if (gone) return;
      const parts = [...faces[+isBack()].querySelectorAll(`.m[data-m="${picked}"]`)]; if (!parts.length) return hideCall();
      const B = box.getBoundingClientRect(), r = parts[0].getBoundingClientRect(), y = r.top + r.height / 2 - B.top, x = r.left + r.width * (r.width > 70 ? 0.72 : 0.85) - B.left;
      call.textContent = t(picked); call.hidden = lead.hidden = false;
      call.style.top = lead.style.top = y + "px"; lead.style.left = x + "px"; lead.style.width = Math.max(0, call.offsetLeft - x) + "px";
      for (const e of [call, lead]) { e.classList.remove("in"); void e.offsetWidth; e.classList.add("in"); }
    };
    const settle = (a) => { hideCall(); rotate(a, true); flip.textContent = t(isBack() ? "See front" : "See back"); clearTimeout(timer); timer = setTimeout(place, calm() ? 30 : 560); };
    const paint = () => {
      for (const p of el.querySelectorAll(".face .m")) { p.style.setProperty("--c", LEVEL[level(sets[p.dataset.m]?.[mode] ?? 0)][1]); p.classList.toggle("on", p.dataset.m === picked); }
      for (const c of el.querySelectorAll("#names .chip")) { const on = c.dataset.m === picked; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); if (on) names.scrollTo({ left: c.offsetLeft - (names.clientWidth - c.offsetWidth) / 2, behavior: calm() ? "auto" : "smooth" }); }
      const s = sets[picked] ?? { plan: 0, done: 0 }, lv = level(s[mode]), all = visible(), list = all.filter(([, e]) => e.work.main.includes(picked)).concat(all.filter(([, e]) => !e.lib && e.work.help.includes(picked))).slice(0, 10);
      $("#muscle").innerHTML = `<div class="between"><h2>${t(picked)}</h2><span class="tag" style="background:none;border:1px solid ${LEVEL[lv][1]};color:${lv === "none" ? "var(--muted)" : lv === "good" ? "var(--ink-lime)" : LEVEL[lv][1]}">${LEVEL[lv][0]}</span></div><p class="muted">${t(MUSCLES[picked][2])}</p>
        <div class="between"><small>${t("{a} of {b} planned sets done this week", { a: n1(s.done), b: n1(s.plan) })}</small></div><div class="bar"><i style="width:${s.plan ? Math.min(100, (s.done / s.plan) * 100) : 0}%"></i></div><p>${ADVICE[lv]}</p>
        <div class="reel">${list.map(([id, e]) => `<button data-go="#exercise/${id}">${photo(e.pic)}<b>${e.name}</b><small>${t(e.work.main.includes(picked) ? "Main muscle" : "Helps")}</small></button>`).join("")}</div>
        <button class="btn alt" data-go="#library/muscle/${encodeURIComponent(picked)}">${ic("search", 18)}${t("All exercises for this muscle")}</button>`;
    };
    const pick = (m, jump) => {
      picked = m; buzz(8); paint();
      history.replaceState(history.state, "", "#muscle-map/" + encodeURIComponent(m));
      const here = faces[+isBack()].querySelector(`.m[data-m="${m}"]`);
      if (jump && (!here || (MUSCLES[m][1] === "back") !== isBack())) settle(Math.round(angle / 180) * 180 + 180); else place();
    };

    // drag to turn; a short press on a muscle picks it
    let x0 = null, a0 = 0, moved = false;
    box.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; x0 = e.clientX; a0 = Math.round(angle / 180) * 180; moved = false; });
    box.addEventListener("pointermove", (e) => { if (x0 === null) return; const d = e.clientX - x0; if (!moved && Math.abs(d) < 8) return; if (!moved) { moved = true; hideCall(); box.setPointerCapture(e.pointerId); } rotate(a0 + d * 0.75); });
    const end = (e) => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (moved) settle(a0 + (Math.abs(d) > 45 ? Math.sign(d) * 180 : 0)); };
    box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
    box.addEventListener("click", (e) => { const m = e.target.closest?.(".m")?.dataset.m; if (m && !moved) pick(m); });
    flip.addEventListener("click", () => settle(Math.round(angle / 180) * 180 + 180));
    $("#names").addEventListener("click", (e) => { const m = e.target.closest("[data-m]")?.dataset.m; if (m) pick(m, true); });
    $("#map-mode").addEventListener("click", (e) => { const k = e.target.closest("[data-k]")?.dataset.k; if (!k) return; mode = k; for (const b of e.currentTarget.children) { b.classList.toggle("on", b.dataset.k === k); b.setAttribute("aria-pressed", b.dataset.k === k); } paint(); });

    paint();
    drawing().then((d) => {
      if (gone) return;
      faces[0].innerHTML = side(d, "front", () => ""); faces[1].innerHTML = side(d, "back", () => "");
      [...box.querySelectorAll(".m")].forEach((p, i) => p.style.setProperty("--i", i % 16));
      box.classList.add("ready"); paint(); settle(MUSCLES[picked][1] === "back" ? 180 : 0);
    }).catch(() => { $(".hint").textContent = t("The body did not load. Check your internet"); });
    addEventListener("resize", place);
    return () => { gone = true; clearTimeout(timer); removeEventListener("resize", place); };
  },
};
