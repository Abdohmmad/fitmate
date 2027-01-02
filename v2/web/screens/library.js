/** The exercise library, the page of one exercise and the recordings behind the figures. Open to guests. */
import { S, openSession } from "../store.js";
import { EX, howTo, plain, visible } from "../exercises.js";
import { VIDEO_BY } from "../library.js";
import { ar, count, num, t } from "../i18n.js";
import { btn, chips, esc, ic, iconBtn, lineChart, photo, pick, row, toast, top } from "../ui.js";
import { W, shown } from "../units.js";
import { records } from "../week.js";
import { history as lifts } from "../logic.js";
import { go, redraw } from "../nav.js";
import { CLIPS, playMotion, motionData, depthChart } from "../motion.js";
import { buzz, calm, pop } from "../fx.js";
import { play } from "../sound.js";
import { MUSCLES, worked, fillBodies, bodyPicker } from "../body.js";
import { addToDay, addToPlan } from "./train.js";
import { addToSession } from "./log.js";

/** Starts the small moving figures on a screen. Returns the function that stops them. */
const thumbs = (el) => { const all = [...el.querySelectorAll("canvas[data-clip]")].map((c) => playMotion(c, c.dataset.clip, { small: true })); return () => all.forEach((m) => m.stop()); };
const thumb = (id) => (EX[id].motion ? `<canvas class="slot" data-clip="${EX[id].motion}" aria-hidden="true"></canvas>` : photo(EX[id].pic, "", "slot"));

const GROUPS = ["All", "Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Full body", "Cardio", "Stretching"];
const GEAR = ["Any equipment", "Bodyweight", "Dumbbell", "Barbell", "Machine", "Cable", "Kettlebell", "Band", "Bars and rings"];
const LEVELS = ["Any level", "Beginner", "Intermediate", "Advanced"];
const PAGE = 30;
const lib = { muscle: "", map: false, group: GROUPS[0], gear: GEAR[0], level: LEVELS[0], q: "", y: 0, shown: PAGE }; // kept, so "back" returns to the same place
const libRow = (mode, arg) => ([id, e]) => `<div class="row lib"><button class="grow" data-go="#exercise/${id}">${thumb(id)}<span><b>${e.name}</b><small>${[...[...e.work.main].sort((a, b) => (b === lib.muscle) - (a === lib.muscle)).slice(0, 2), e.gear].map((x) => t(x)).join(" · ")}</small><small class="lime">${t(e.level)}</small></span></button>
      <span class="end">${e.ai ? `<span class="tag">${ic("camera", 13)}</span>` : e.video ? `<span class="tag off">${t("Video")}</span>` : "<i></i>"}<button class="add" data-act="lib-add" data-v="${[id, mode ?? "", arg ?? ""].join(":")}" aria-label="${t("Add {name}", { name: e.name })}">${ic("plus", 16)}</button></span></div>`;
const library = {
  tab: "workout", cls: "glow wide", guest: true, keep: true,
  html(mode, m) {
    if (mode === "muscle") { // from the muscle map: start with this muscle, then it is the normal library
      Object.assign(lib, { muscle: MUSCLES[m] ? m : "", map: true, group: GROUPS[0], gear: GEAR[0], level: LEVELS[0], q: "", y: 0, shown: PAGE });
      history.replaceState(history.state, "", "#library");
    }
    return top(t(mode ? "Add an exercise" : "Exercise library"), S.user ? {} : { right: `<button class="link" data-go="#signup">${t("Join")}</button>` }) + `<div class="find"><input type="search" id="q" value="${esc(lib.q)}" placeholder="${t("Search {n} exercises", { n: visible().length })}" aria-label="${t("Search the exercises")}" /><button class="chip" id="map-open" aria-controls="pick">${ic("body", 20)}${t("Body")}</button></div>
      <section class="pick" id="pick" hidden><small>${t("Tap a muscle to see its exercises")}</small><div class="bodies solo picker"></div><div class="chips scroll" id="names">${Object.keys(MUSCLES).map((k) => `<button class="chip" data-m="${k}">${t(k)}</button>`).join("")}</div></section>
      <div id="groups">${chips(GROUPS, lib.group, "lib-group", "scroll")}</div>` + chips(GEAR, lib.gear, "lib-gear", "scroll") + chips(LEVELS, lib.level, "lib-level", "scroll")
      + `<div class="between found"><small id="count" role="status"></small><button class="chip on" id="unpick" hidden></button></div><div class="stack" id="lib"></div><p class="center muted" id="none" hidden>${t("Nothing matches. Try another word or remove a filter.")}</p><i id="more"></i>`;
  },
  mount(el, mode, arg) {
    const $ = (q) => el.querySelector(q), box = $("#lib"), f = lib, all = visible();
    let list = [], drawn = 0, stops = [];
    const draw = (to) => {
      const at = box.children.length; box.insertAdjacentHTML("beforeend", list.slice(drawn, to).map(libRow(mode, arg)).join("")); drawn = Math.min(to, list.length); f.shown = Math.max(PAGE, drawn);
      for (const r of [...box.children].slice(at)) stops.push(thumbs(r));
    };
    const fill = (n = PAGE) => {
      const words = plain(f.q).split(/[\s-]+/).filter(Boolean);
      list = all.filter(([, e]) => (f.group === "All" || e.group === f.group) && (f.gear === GEAR[0] || e.gear === f.gear) && (f.level === LEVELS[0] || e.level === f.level) && (!f.muscle || e.work.main.includes(f.muscle))
        && (!words.length || ((text) => words.every((w) => text.includes(w)))(`${e.find} ${plain([...e.work.main, e.gear, e.group].flatMap((x) => [x, t(x)]).join(" "))}`)));
      stops.forEach((s) => s()); stops = []; box.replaceChildren(); drawn = 0; draw(n);
      $("#count").textContent = count("exercise", list.length); $("#none").hidden = list.length > 0;
    };
    $("#q").addEventListener("input", (e) => { f.q = e.target.value; fill(); });
    library.pick = (k, v) => { f[k] = v; for (const b of el.querySelectorAll(`[data-act=lib-${k}]`)) { const on = b.dataset.v === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); } fill(); };
    // the body: a tap keeps only the exercises whose main muscle it is, a second tap clears it
    const body = bodyPicker($("#pick"), (m) => { f.muscle = f.muscle === m ? "" : m; if (f.muscle) f.group = GROUPS[0]; buzz(8); showBody(); fill(); });
    const showBody = () => {
      $("#pick").hidden = !f.map; $("#groups").hidden = f.map; $("#map-open").classList.toggle("on", f.map); $("#map-open").setAttribute("aria-expanded", f.map);
      $("#unpick").hidden = !f.muscle; $("#unpick").innerHTML = `${t(f.muscle)} ${ic("close", 14)}`; $("#unpick").setAttribute("aria-label", t("Remove this filter"));
      for (const b of el.querySelectorAll("[data-act=lib-group]")) { const on = b.dataset.v === f.group; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
      if (f.map) body(f.muscle);
    };
    $("#map-open").addEventListener("click", () => { f.map = !f.map; if (!f.map) f.muscle = ""; showBody(); fill(); });
    $("#unpick").addEventListener("click", () => { f.muscle = ""; showBody(); fill(); });
    showBody();
    const y = f.y; f.y = 0; fill(y ? f.shown : PAGE);
    if (y) setTimeout(() => scrollTo(0, y));
    box.addEventListener("click", (e) => { if (e.target.closest("[data-go]")) f.y = scrollY; });
    const see = new IntersectionObserver((x) => { if (x[0].isIntersecting && drawn < list.length) { draw(drawn + PAGE); see.unobserve($("#more")); see.observe($("#more")); } }, { rootMargin: "600px" });
    see.observe($("#more"));
    return () => { see.disconnect(); stops.forEach((s) => s()); };
  },
};

/* ---------- one exercise ---------- */
let exTab = "Video";
const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const credit = (id) => (VIDEO_BY[id] ? `${t("Video")}: ${VIDEO_BY[id]}` : `${link("https://wger.de", `${t("Video")}: Goulart, wger.de`)} · ${link("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}`);
const REPDB = link("https://repdb.co", "Exercise data by RepDB (repdb.co)");
/** Two pictures that fade into each other: the start and the end of one rep. */
const poses = (e) => (!e.poses.length ? "" : `<div class="stage poses ${e.poses.length > 1 ? "two" : ""} ${calm() ? "still" : ""}">${e.poses.map((p, i) => photo(p, `${e.name}${e.poses.length > 1 ? `, ${t(i ? "End position" : "Start position")}` : ""}`)).join("")}
    ${e.poses.length > 1 ? `<span class="tag">${t("Start position")}</span><span class="tag">${t("End position")}</span><div class="play">${iconBtn(calm() ? "play" : "pause", "poses-play", t(calm() ? "Play" : "Pause"))}</div>` : ""}</div><small class="credit" dir="ltr">${REPDB}</small>`);
/** The correct way to do the exercise. A plank does not move, so it is a picture with the line to hold. */
const clip = (id, e) => (id === "plank"
  ? `<div class="stage clip"><svg class="hold" viewBox="0 0 800 450" role="img" aria-label="${t("One straight line")}"><image href="img/ex/plank.webp" width="800" height="534" y="-84"/><path d="M523 241L334 269L127 302" pathLength="1"/><circle cx="523" cy="241" r="8"/><circle cx="334" cy="269" r="8"/><circle cx="127" cy="302" r="8"/></svg><span class="tag">${t("One straight line")}</span></div>`
  : `<div class="stage clip"><video id="clip" src="video/${id}.mp4" poster="img/${e.pic}.webp" muted loop playsinline ${calm() ? "" : "autoplay"} preload="auto" aria-label="${e.name}"></video><span class="tag">${t("Correct form")}</span>
    <div class="play">${iconBtn(calm() ? "play" : "pause", "clip-play", t(calm() ? "Play" : "Pause"))}<button class="chip" data-act="clip-speed" aria-pressed="false">${t("Slow")}</button></div><i class="clip-bar"></i></div><small class="credit" dir="auto">${credit(id)}</small>`);
/** YouTube loads only after a tap, so the page stays light and nothing is sent before that. */
const lesson = (id, [, title, by, time]) => `<div class="stage clip"><button class="lesson" data-act="lesson" data-v="${id}">${photo("ex/" + id)}<i>${ic("play", 30)}</i><span dir="ltr"><b>${title}</b><small>${by} · ${time} · YouTube</small></span></button></div>`;

const exercise = {
  cls: "glow", guest: true, keep: true,
  html(id) {
    const e = EX[id]; if (!e) return go("#library", true) ?? null;
    const m = e.motion, tabs = e.lib ? [...(e.video ? ["Video"] : []), ...(e.poses.length ? ["Pictures"] : [])] : [id === "plank" ? "Picture" : "Video", "Mistakes", ...(m ? ["Start / Peak", "3D"] : [])], tab = tabs.includes(exTab) ? exTab : tabs[0], bad = tab === "Mistakes";
    const stage = !tab ? "" : tab === "Pictures" ? poses(e) : tab === tabs[0] ? clip(id, e) : bad ? lesson(id, e.mistakes)
      : tab === "Start / Peak" ? `<div class="duo">${[["Start position", 0], ["End position", 1]].map(([name, f]) => `<div class="stage"><canvas data-still="${f}" role="img" aria-label="${t(name)}"></canvas><span class="tag off">${t(name)}</span></div>`).join("")}</div>`
      : `<section class="motion"><div class="stage tall"><canvas id="figure" tabindex="0" role="img" aria-label="${t("Moving 3D figure. Drag or use the arrow keys to turn it")}"></canvas><span class="tag" id="angle" hidden></span><small class="hint">${t("Drag to turn")}</small>
        <div class="play">${iconBtn(calm() ? "play" : "pause", "motion-play", t(calm() ? "Play" : "Pause"))}<button class="chip" data-act="motion-speed" aria-pressed="false">${t("Slow")}</button></div></div>
        <div class="chips fill">${Object.keys(CLIPS[m].modes).map((k, i) => `<button class="chip ${i ? "" : "on"}" data-act="motion-mode" data-v="${k}" data-clip="${m}" aria-pressed="${!i}">${t(k)}</button>`).join("")}</div><p class="motion-text" id="motion-text" role="status">${t(CLIPS[m].modes.Correct.text)}</p></section>`;
    const past = S.user ? lifts(S.sessions, id) : [], best = S.user && records()[id];
    return top(e.name, { sub: ar ? `<bdi dir="ltr">${e.en}</bdi>` : "" }) + (tabs.length < 2 ? "" : `<div class="seg">${tabs.map((x) => `<button class="chip ${x === tab ? "on" : ""}" data-act="ex-tab" data-v="${x}" aria-pressed="${x === tab}">${t(x)}</button>`).join("")}</div>`) + stage
      + `<div class="chips facts">${[e.level, e.gear, e.group].map((x) => `<span class="tag off">${t(x)}</span>`).join("")}</div>`
      + (bad ? `<section class="card"><h2 style="display:flex;gap:8px"><span class="red">${ic("alert")}</span>${t("What to avoid")}</h2><ol class="tips bad">${e.avoid.map((x) => `<li>${x}</li>`).join("")}</ol></section>${m ? `<button class="row" data-act="ex-tab" data-v="3D"><span class="slot">${ic("flip")}</span><span class="grow"><b>${t("See a mistake in 3D")}</b><small>${t("Choose it under the moving figure")}</small></span>${ic("next", 18)}</button>` : ""}`
        : `<section class="card" id="steps"><h2>${t("How to do it")}</h2><p class="muted">${t("Loading…")}</p></section>` + (e.tips ? `<section class="card"><h2 style="display:flex;gap:8px"><span class="lime">${ic("bulb")}</span>${t("Golden tips")}</h2><ol class="tips">${e.tips.map((x) => `<li>${x}</li>`).join("")}</ol></section>` : ""))
      + (best ? `<section class="card"><div class="between"><h2>${t("Your best")}</h2><b class="lime">${W(best.kg)} × ${best.reps}</b></div>${past.length > 1 ? lineChart(past.slice(-12).map((p) => ({ v: shown(p.kg), label: p.day.slice(8) + "/" + p.day.slice(5, 7), text: W(p.kg) }))) : ""}</section>` : "")
      + worked(id) + (m && !bad && tab !== tabs[0] ? row("chart", t("Recorded from a real lifter"), t("See the data behind this move"), "#dataset") : "")
      + `<span class="push"></span>${btn(t("Add to my plan"), "ex-add:" + id, "alt", "plus")}${e.ai ? btn(t("Check my form with the camera"), "#form-check/" + id, "", "camera") : ""}`;
  },
  mount(el, id) {
    const e = EX[id]; if (!e) return null;
    const m = e.motion, main = el.querySelector("#figure"), tag = el.querySelector("#angle"), video = el.querySelector("#clip"), all = [];
    fillBodies(el);
    const box = el.querySelector("#steps"), list = (l, dir) => (l.length ? `<ol class="tips" ${dir}>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : "");
    if (box) howTo(id).then(({ about, steps, tips, english }) => { const dir = english ? 'dir="ltr" lang="en"' : ""; box.innerHTML = `<h2>${t("How to do it")}</h2>${english ? `<small>${t("The steps of this exercise are in English for now.")}</small>` : ""}${about ? `<p class="muted" ${dir}>${esc(about)}</p>` : ""}${list(steps, dir)}${tips.length ? `<h2>${t("Tips")}</h2>${list(tips, dir)}` : ""}`; if (!about && !steps.length) box.remove(); })
      .catch(() => { box.querySelector("p").textContent = t("The steps did not load. Check your internet"); });
    if (video) {
      video.muted = true; // the attribute alone is ignored when the page is built from text
      const line = el.querySelector(".clip-bar"); let f;
      const tick = () => { line.style.scale = `${video.duration ? video.currentTime / video.duration : 0} 1`; f = requestAnimationFrame(tick); }; tick();
      const mark = () => { const b = el.querySelector("[data-act=clip-play]"); b.setAttribute("aria-label", t(video.paused ? "Play" : "Pause")); b.innerHTML = ic(video.paused ? "play" : "pause"); };
      video.addEventListener("play", mark); video.addEventListener("pause", mark);
      video.addEventListener("click", () => (video.paused ? video.play().catch(() => {}) : video.pause()));
      video.addEventListener("error", () => { const c = el.querySelector(".credit"); if (c) c.textContent = t("The video did not load. Check your internet"); });
      if (!calm()) video.play().catch(() => {}); // blocked in battery saving mode: the play button still works
      all.push({ stop() { cancelAnimationFrame(f); video.pause(); video.removeAttribute("src"); video.load(); } });
    }
    if (main) all.push((exercise.motion = playMotion(main, m, { interactive: true, onAngle: (x) => { tag.hidden = false; tag.textContent = x; } })));
    for (const c of el.querySelectorAll("[data-still]")) all.push(playMotion(c, m, { interactive: true, frame: +c.dataset.still }));
    el.addEventListener("motionfail", () => { const h = el.querySelector(".hint"); if (h) h.textContent = t("The figure did not load. Check your internet"); });
    return () => { all.forEach((x) => x.stop()); exercise.motion = null; };
  },
};

/** Where the figures and the squat model come from. The numbers are read from motion.json. */
const dataset = {
  cls: "glow", guest: true,
  html: () => top(t("Exercise data")) + `<p class="muted">${t("The moving figures and the squat check are built on AttentiveSkel-3D, an open dataset of real lifters.")}</p>
    <div class="stack" id="data">${["squat", "bench", "deadlift"].map((id) => `<button class="row lib data" data-go="#exercise/${id}" data-ex="${EX[id].data}"><canvas class="slot" data-clip="${EX[id].motion}" aria-hidden="true"></canvas><span class="grow"><b>${EX[id].name}</b><small class="n">${t("Loading…")}</small><span class="split"><i></i></span></span></button>`).join("")}</div>
    <div class="legend"><span><i style="background:var(--lime)"></i>${t("Labelled correct")}</span><span><i style="background:var(--red)"></i>${t("Labelled wrong")}</span></div>
    <section class="card"><h2>${t("How deep correct squats go")}</h2><div id="depth"></div><small id="depth-text"></small></section>
    ${row("camera", t("Squat check"), t("Trained on the squat recordings"), "#form-check")}
    <small>${t("The app keeps only the skeleton. No video of the lifters is used here.")}</small>`,
  mount(el) {
    const stop = thumbs(el);
    motionData().then(({ dataset: d }) => {
      for (const r of el.querySelectorAll(".data")) { const x = d[r.dataset.ex]; r.querySelector(".n").textContent = t("{a} recordings, {b} correct", { a: num(x.total), b: num(x.correct) }); r.querySelector(".split").style.setProperty("--ok", x.correct / x.total); }
      el.querySelector("#depth").innerHTML = depthChart(d.Squat.depths);
      el.querySelector("#depth-text").textContent = t("{n} different correct squats. After a camera check you see your own reps on this chart.", { n: d.Squat.depths.length });
    }).catch(() => { for (const n of el.querySelectorAll(".n")) n.textContent = t("It did not load. Check your internet"); });
    return stop;
  },
};
export const screens = { library, exercise, dataset };

const press = (b) => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.classList.toggle("on", on); return on; };
/** Asks where to put an exercise: a day of the plan, or the workout that is open. */
async function place(id) {
  if (!S.user) { toast(t("Create an account to save a plan")); return go("#signup"); }
  const open = openSession(), days = S.split?.days ?? [];
  if (!open && !days.length) { toast(t("Make a plan first"), "wrong"); return go("#split"); }
  const to = await pick(t("Where do you want it?"), [...(open ? [["now", t("The workout that is open now"), esc(open.name)]] : []), ...days.map((d) => [String(d.day), esc(d.name), count("exercise", d.list.length)])]);
  if (!to) return;
  const ok = to === "now" ? addToSession(open.id, id) !== false : addToPlan(+to, id);
  toast(t(ok ? "{name} was added" : "{name} is already there", { name: EX[id].name }), ok ? "saved" : "wrong");
}
export const actions = {
  "clip-play": () => { const v = document.getElementById("clip"); if (v) v.paused ? v.play().catch(() => {}) : v.pause(); },
  "clip-speed": (_, b) => { const slow = press(b), v = document.getElementById("clip"); if (v) v.playbackRate = slow ? 0.5 : 1; },
  "lesson": (id, b) => {
    const [yt, title] = EX[id].mistakes, f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&playsinline=1&rel=0`; f.title = title; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    b.replaceWith(f); f.focus();
  },
  "motion-play": (_, b) => { const m = exercise.motion; if (!m) return; m.playing = !m.playing; b.setAttribute("aria-label", t(m.playing ? "Pause" : "Play")); b.innerHTML = ic(m.playing ? "pause" : "play", 18); },
  "motion-speed": (_, b) => { const slow = press(b); if (exercise.motion) exercise.motion.speed = slow ? 0.4 : 1; },
  "motion-mode": (v, b) => {
    if (exercise.motion) exercise.motion.mode = v;
    for (const c of b.parentElement.children) { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); }
    const text = document.getElementById("motion-text"), wrong = v !== "Correct"; text.textContent = t(CLIPS[b.dataset.clip].modes[v].text); text.className = "motion-text " + (wrong ? "bad" : ""); pop(text, "pop-in");
    b.closest(".motion").querySelector(".tag").classList.toggle("bad", wrong);
  },
  "lib-group": (v) => library.pick("group", v),
  "lib-gear": (v) => library.pick("gear", v),
  "lib-level": (v) => library.pick("level", v),
  "poses-play": (_, b) => { const on = b.closest(".poses").classList.toggle("still"); b.setAttribute("aria-label", t(on ? "Play" : "Pause")); b.innerHTML = ic(on ? "play" : "pause"); },
  "lib-add": (v) => {
    const [id, mode, arg] = v.split(":"), name = EX[id].name;
    if (mode === "plan") { const ok = addToDay(arg, id); toast(t(ok ? "{name} was added" : "{name} is already there", { name }), ok ? "saved" : "wrong"); return; }
    if (mode === "session") { const i = addToSession(arg, id); if (i === false) return toast(t("{name} is already there", { name }), "wrong"); play("saved"); return go(`#log/${arg}/${i}`, true); }
    return place(id);
  },
  "ex-add": (v) => place(v),
  "ex-tab": (v) => { exTab = v; redraw(); },
};
