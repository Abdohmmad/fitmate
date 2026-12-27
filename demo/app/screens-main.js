/** Home, coach, workouts and the camera check. */
import { S, EX, WORKOUTS, save, week, dayName, currentWorkout, eaten, setsOf, startLog, startedAt, totals, water, drink, WATER_GOAL, howTo, useSplit } from "./store.js";
import { ic, esc, num, btn, iconBtn, top, row, stats, chips, field, ring, photo, squatArt, toast } from "./ui.js";
import { go, back, redraw } from "./app.js";
import { FormCheck, playRep } from "./form-check.js";
import { CLIPS, playMotion, motionData, depthChart, deeperThan } from "./motion.js";
import { confetti, pop, buzz, calm } from "./fx.js";
import { MUSCLES, worked, fillBodies, bodyPicker } from "./body.js";
import { VIDEO_BY } from "./library.js";

/** Starts the small moving figures on a screen. Returns the function that stops them. */
const thumbs = (el) => { const all = [...el.querySelectorAll("canvas[data-clip]")].map((c) => playMotion(c, c.dataset.clip, { small: true })); return () => all.forEach((m) => m.stop()); };
const thumb = (id) => (EX[id].motion ? `<canvas class="slot" data-clip="${EX[id].motion}" aria-hidden="true"></canvas>` : photo(EX[id].pic, "", "slot"));

const plusBtn = iconBtn("plus", "#create-split", "New split", "pri");
const setText = (e) => `Target: ${e.reps} ${e.unit}${e.kg ? ` · ${e.kg} kg` : ""}`;
const lower = (s) => s.toLowerCase().replaceAll(" ", "");

/* ---------- home ---------- */
const checkIn = () => `<section class="card live"><div class="between"><span class="tag">AI COACH CHECK-IN</span><small>Just now</small></div>
  <p>"Morning! Ready to push your progressive overload target today?"</p>
  <form class="reply" data-submit="coach-reply"><input name="t" aria-label="Reply to AI Coach" placeholder="Reply to AI Coach…" autocomplete="off" /><button class="btn small">Send</button></form></section>`;
const exRows = (w, n) => w.list.slice(0, n).map((id) => `<button class="row ex-row" data-go="#exercise/${id}"><span class="grow"><b>${EX[id].name}</b><small class="lime">${setText(EX[id])}</small></span>${EX[id].ai ? `<span class="tag">AI CHECK</span>` : ""}<small>${EX[id].sets} sets</small></button>`).join("");

const waterCard = () => { const ml = water(); return `<section class="card slate water" style="--fill:${Math.min(1, ml / WATER_GOAL)}"><span class="glass-cup"><i></i></span><div class="grow"><h2>Water</h2><small id="water-text">${waterText(ml)}</small></div><button class="btn small" data-act="drink">+250 ml</button></section>`; };
const waterText = (ml) => (ml >= WATER_GOAL ? `${ml / 1000} L. Goal reached` : `${ml / 1000} of ${WATER_GOAL / 1000} L today`);

export const home = {
  tab: "home", cls: "wide",
  html() {
    const w = currentWorkout(), e = eaten(), t = S.target, left = (k) => Math.max(0, t[k] - e[k]);
    const title = w.inDays === 0 ? "Today's Training Split" : `Next: ${dayName(w.date, true)}`;
    const last = S.checks.at(-1);
    return `<header class="head"><div class="grow"><small>TODAY'S OVERVIEW</small><h1>Hey, ${esc(S.user.name)}</h1></div>
      <button class="tag" data-go="#badges">14 day streak</button>${iconBtn("bell", "#notifications", "Notifications", "soft")}${iconBtn("user", "#profile", "Profile", "soft")}</header>
    <div class="web-only stats">${[[num(left("kcal")), "kcal left"], [num(left("p")) + "g", "protein left"], ["14", "day streak"], [last?.score ?? "–", "last form score"]].map(([v, l]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join("")}</div>
    <div class="cols stack"><div class="stack">
      <div class="phone-only">${checkIn()}</div>
      <section class="card slate phone-only"><div class="between"><h2>Daily Nutrition</h2><button class="link" data-go="#meal-camera">+ Snap Meal</button></div>
        ${stats([[num(left("kcal")), "KCAL LEFT"], [num(left("p")) + "g", "PROTEIN", "text"], [num(left("c")) + "g", "CARBS", "text"]])}</section>
      ${waterCard()}
      <section class="card slate"><div class="between"><div><h2>${title}</h2><small>${w.name} · ${w.list.length} exercises</small></div><button class="btn small" data-act="start-workout" data-v="${w.id}">Start</button></div>
        ${exRows(w, matchMedia("(min-width:1000px)").matches ? 5 : 2)}
        <button class="weekly" data-go="#badges">Weekly<br>Challenge ${photo("bolt", "", "float")}</button></section></div>
      <aside class="stack web-only"><div class="web-only stack">${checkIn()}${row("camera", "Squat form check", "Your camera counts and corrects every rep", "#form-check")}${row("food", "Food diary", `${num(e.kcal)} of ${num(t.kcal)} kcal`, "#diary")}</div></aside></div>`;
  },
};

export const notifications = { html: () => top("Notifications") + `<h2 class="muted">Today</h2>`
  + row("gym", "Time to train", `${currentWorkout().name} at 7:00 PM`, "#split") + row("drop", "Drink water", water() >= WATER_GOAL ? "You reached your goal today" : `You are ${(WATER_GOAL - water()) / 1000} L short of your goal`, "drink") + row("trophy", "New record", "Squat 120 kg", "#progress-details", { tone: "amber" })
  + `<h2 class="muted">Earlier</h2>` + row("chart", "Weekly report ready", "See how you did", "#report") + row("book", "Research for you", "Protein timing, a short summary", "#tips") };

/* ---------- coach (scripted answers: no language model is connected yet) ---------- */
const ANSWERS = [
  [/form|squat|camera|check/, "Stand facing the camera with your whole body in the picture. I count each rep and tell you when your knees cave in or you need to go lower.", ["Open the camera", "#form-check"]],
  [/knee|pain|hurt|injur|back/, "Stop the exercise that hurts and keep the weight light. If the pain stays, see a physiotherapist."],
  [/meal|eat|food|dinner|protein|hungry/, "Aim for lean protein with slow carbs, like chicken with rice or salmon with quinoa.", ["See meal ideas", "#meals"]],
  [/plan|split|week/, "You can change your days and muscles any time.", ["Edit my split", "#create-split"]],
  [/water|drink/, "Your goal is 3 L a day. Have a glass now and one before training."],
  [/yes|ready|sure|let'?s go/, "Great. Warm up first, then start with your first exercise.", ["Start workout", "#split"]],
];
let typing = 0; // the coach "types" for a moment before the answer appears
const bubble = (m, cls = "") => `<div class="msg ${m.from} ${cls}">${esc(m.text)}${m.link ? `<br><button class="link" data-go="${m.link[1]}">${m.link[0]}</button>` : ""}</div>`;
const DOTS = `<div class="msg typing pop-in" aria-label="The coach is typing"><i></i><i></i><i></i></div>`;
export function coachSay(text) {
  clearTimeout(typing);
  typing = setTimeout(() => { typing = 0; const t = document.querySelector(".msg.typing"); if (t) { t.outerHTML = bubble(S.chat.at(-1), "pop-in"); scrollTo({ top: document.body.scrollHeight, behavior: calm() ? "auto" : "smooth" }); } }, 1000);
  const hit = ANSWERS.find(([re]) => re.test(text.toLowerCase()));
  S.chat.push({ from: "me", text }, { from: "coach", text: hit?.[1] ?? "Got it. I can help with your form, meals, pain or weekly plan. Which one?", link: hit?.[2] });
  S.chat = S.chat.slice(-40); save();
}
export const coach = {
  tab: "coach",
  html: () => `<header class="head"><div class="grow"><h1>AI Coach</h1><small>Online</small></div>${iconBtn("sliders", "#preferences", "Preferences", "sq")}</header>
    <div class="msgs" aria-live="polite">${S.chat.slice(0, typing ? -1 : undefined).map((m, i) => bubble(m, typing && i === S.chat.length - 2 ? "pop-in" : "")).join("")}${typing ? DOTS : ""}
    ${chips(["Update my plan", "Check my form", "Meal idea"], [], "ask-coach")}</div>
    <form class="ask" data-submit="coach-reply">${iconBtn("camera", "#meal-camera", "Take a meal photo", "sq")}${iconBtn("mic", "#voice", "Voice chat", "sq")}<input name="t" aria-label="Message your coach" placeholder="Message your coach…" autocomplete="off" /><button class="ibtn sq pri" aria-label="Send">${ic("send")}</button></form>`,
  mount: () => { if (S.chat.length > 3) scrollTo(0, document.body.scrollHeight); },
};
export const voice = { cls: "center", html: () => top("Voice chat") + `<div class="voice">${ic("mic", 64)}</div><h2 class="lime">Listening</h2><p>"Log 85 kilos, 8 reps"</p><small>Design preview. Voice is not connected in this demo.</small>` };
export const nutritionCoach = { cls: "dark", html: () => top("AI Nutrition Coach", { sub: "Personal Advisor" })
  + `<div class="card between" style="flex-direction:row">Daily budget left <b class="lime">${num(Math.max(0, S.target.kcal - eaten().kcal))} kcal · ${num(Math.max(0, S.target.p - eaten().p))}g P</b></div>
  <div class="msgs"><div class="msg">Welcome back! Tell me what you ate or how you're feeling today, and I'll help balance your macros.</div><div class="msg me">I trained legs today and feel exhausted. What should I eat for dinner?</div><div class="msg">Great work! After leg day, focus on lean protein and slow carbs to support recovery. Here's a quick option that fits your remaining budget:</div>
  <div class="card on"><h2>Baked Salmon & Quinoa</h2><b class="lime">420 kcal</b><small>High protein with healthy omega-3s to reduce soreness and keep you full tonight.</small><div class="chips"><span class="tag off">Protein: 38g</span><span class="tag off">Carbs: 34g</span><span class="tag off">Fats: 14g</span></div>${btn("+ Log to Meal Log", "log-salmon")}</div></div>` + btn("Scan my meal", "#meal-camera", "alt") };
export const tips = { html: (_, q) => { const on = q ?? "For you";
  const all = [["Muscle", "3 min", "Weekly sets and muscle growth", "More weekly sets tend to help, up to the point you can recover."], ["Nutrition", "2 min", "Protein through the day", "Daily protein total matters more than timing."], ["Sleep", "2 min", "Sleep and strength", "Short sleep can lower performance in the gym."]];
  return top("Research for you") + chips(["For you", "Muscle", "Nutrition", "Sleep"], on, "tips-tab") + all.filter((a) => on === "For you" || a[0] === on).map(([k, m, t, d]) => `<article class="card"><small class="lime">${k} · ${m}</small><h2>${t}</h2><p class="muted">${d}</p></article>`).join(""); } };

/* ---------- split ---------- */
export const split = {
  tab: "workout", cls: "glow",
  html(day) {
    const days = week(), i = day == null ? days.findIndex((d) => d.today) : +day, d = days[i], w = d.id && WORKOUTS[d.id];
    const next = days.slice(i + 1).concat(days.slice(0, i)).slice(0, 3);
    const label = d.today ? "TODAY" : dayName(d.date, true).toUpperCase();
    return `<header class="head"><div class="grow"><h1>My Split</h1><small>${esc(S.split?.name ?? "Upper / Lower")} · ${S.split?.days.length ?? 4} days a week</small></div>${plusBtn}</header>
    <div class="days">${days.map((x, n) => `<button class="${x.id ? "train" : ""} ${n === i ? "on" : ""}" data-go="#split/${n}" aria-label="${dayName(x.date, true)}"><small>${dayName(x.date)}</small><b>${x.date.getDate()}</b></button>`).join("")}</div>
    <section class="card on today"><span class="tag on" style="align-self:start">${label}</span>
      ${w ? `<h2>${w.name}</h2><small>${w.focus}</small><div class="meta"><span>${ic("gym", 16)}${w.list.length} exercises</span><span>${ic("clock", 16)}${w.min} min</span></div>${squatArt()}${btn("Start workout", "start-workout").replace("<button", `<button data-v="${d.id}"`)}`
        : `<h2>Rest day</h2><small>Walk, stretch and drink water</small>`}</section>
    <div class="between"><h2>Coming up</h2><button class="link" data-go="#create-split">Edit split</button></div>
    ${next.map((x) => { const n = days.indexOf(x), y = x.id && WORKOUTS[x.id]; return y ? row("gym", y.name, `${y.list.length} exercises · ${y.min} min`, "#split/" + n, { over: dayName(x.date, true).toUpperCase() }) : row("moon", "Rest day", "Walk, stretch and drink water", null, { over: dayName(x.date, true).toUpperCase() }); }).join("")}
    ${btn("Exercise library", "#library", "alt", "search")}${btn("Explore workouts", "#explore", "alt", "search")}`;
  },
};

const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
let draft = null;
export const resetDraft = () => { draft = null; };
export const addToDraft = (id) => { draft ??= newDraft(); if (!draft.list.includes(id)) draft.list.push(id); };
export const getDraft = () => (draft ??= newDraft());
const newDraft = () => structuredClone(S.split ?? { name: "Push / Pull / Legs", days: ["Sat", "Mon", "Wed"], muscles: ["Chest", "Shoulders"], list: ["bench", "ohp", "pushdown"] });
export const createSplit = {
  cls: "glow",
  html() {
    const d = getDraft();
    return top("New Split") + field("Split name", `<input id="split-name" value="${esc(d.name)}" />`)
      + `<div class="field"><span>Training days</span><div class="nums">${DAYS.map((x) => `<button class="chip round ${d.days.includes(x) ? "on" : ""}" data-act="split-day" data-v="${x}" aria-pressed="${d.days.includes(x)}">${x}</button>`).join("")}</div></div>
      <div class="field"><span>Target muscles</span>${chips(["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Glutes"], d.muscles, "split-muscle")}</div>
      <div class="between"><h2>Exercises</h2><small>${d.list.length} exercises</small></div>
      ${d.list.map((id, i) => `<div class="row">${photo(EX[id].pic, "", "slot shot")}<span class="grow"><b>${EX[id].name}</b><small>${EX[id].sets} sets × ${EX[id].reps} ${EX[id].unit}${EX[id].kg ? ` · ${EX[id].kg} kg` : ""}</small></span><button class="ibtn" style="border:0" data-act="split-remove" data-v="${id}" aria-label="Remove ${EX[id].name}">${ic("trash", 18)}</button></div>`).join("")}
      ${btn("Add exercise", "#library/add", "line", "plus")}<span class="push"></span>${btn("Save split", "split-save")}`;
  },
  mount: (el) => el.querySelector("#split-name").addEventListener("input", (e) => { getDraft().name = e.target.value; }),
};

const GROUPS = ["All", "Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Full body", "Cardio", "Stretching"];
const GEAR = ["Any equipment", "Bodyweight", "Dumbbell", "Barbell", "Machine", "Cable", "Kettlebell", "Band", "Bars and rings"];
const PAGE = 30;
const lib = { muscle: "", map: false, group: GROUPS[0], gear: GEAR[0], q: "", y: 0, shown: PAGE }; // kept, so "back" returns to the same place
const libRow = (mode) => ([id, e]) => `<div class="row lib"><button class="grow" data-go="#exercise/${id}">${thumb(id)}<span><b>${e.name}</b><small>${[...[...e.work.main].sort((a, b) => (b === lib.muscle) - (a === lib.muscle)).slice(0, 2), e.gear].join(" · ")}</small><small class="lime">${e.level}</small></span></button>
      <span class="end">${e.ai ? `<span class="tag">AI CHECK</span>` : e.video ? `<span class="tag off">VIDEO</span>` : "<i></i>"}<button class="add" data-act="lib-add" data-v="${id}" data-mode="${mode ?? ""}" aria-label="Add ${e.name} to my split">${ic("plus", 16)}</button></span></div>`;
export const library = {
  tab: "workout", cls: "glow",
  html(mode, m) {
    if (mode === "muscle") { // from the muscle map: start with this muscle, then it is the normal library
      Object.assign(lib, { muscle: MUSCLES[m] ? m : "", map: true, group: GROUPS[0], gear: GEAR[0], q: "", y: 0, shown: PAGE });
      history.replaceState(history.state, "", "#library");
    }
    return top("Exercise Library") + `<div class="find"><input type="search" id="q" value="${esc(lib.q)}" placeholder="Search ${Object.keys(EX).length} exercises" aria-label="Search exercises" /><button class="chip" id="map-open" aria-controls="pick">${ic("body", 20)}Body</button></div>
      <section class="pick" id="pick" hidden><small>Tap a muscle to see its main exercises</small><div class="bodies solo picker"></div><div class="chips scroll" id="names">${Object.keys(MUSCLES).map((k) => `<button class="chip" data-m="${k}">${k}</button>`).join("")}</div></section>
      <div id="groups">${chips(GROUPS, lib.group, "lib-group", "scroll")}</div>` + chips(GEAR, lib.gear, "lib-gear", "scroll")
      + `<div class="between found"><small id="count" role="status"></small><button class="chip on" id="unpick" hidden></button></div><div class="stack" id="lib"></div><p class="center muted" id="none" hidden>No exercise matches. Try another word or remove a filter.</p><i id="more"></i>`;
  },
  mount(el, mode) {
    const $ = (q) => el.querySelector(q), box = $("#lib"), f = lib, all = Object.entries(EX);
    let list = [], drawn = 0, stops = [];
    const draw = (to) => {
      const at = box.children.length; box.insertAdjacentHTML("beforeend", list.slice(drawn, to).map(libRow(mode)).join("")); drawn = Math.min(to, list.length); f.shown = Math.max(PAGE, drawn);
      for (const r of [...box.children].slice(at)) stops.push(thumbs(r));
    };
    const fill = (n = PAGE) => {
      const words = f.q.toLowerCase().split(/[\s-]+/).filter(Boolean);
      list = all.filter(([, e]) => (f.group === "All" || e.group === f.group) && (f.gear === GEAR[0] || e.gear === f.gear) && (!f.muscle || e.work.main.includes(f.muscle))
        && (!words.length || ((t) => words.every((w) => t.includes(w)))(`${e.name} ${lower(e.name)} ${e.muscles.join(" ")} ${e.gear} ${e.group}`.toLowerCase())));
      stops.forEach((s) => s()); stops = []; box.replaceChildren(); drawn = 0; draw(n);
      $("#count").textContent = `${list.length} ${list.length === 1 ? "exercise" : "exercises"}`; $("#none").hidden = list.length > 0;
    };
    $("#q").addEventListener("input", (e) => { f.q = e.target.value; fill(); });
    library.pick = (k, v) => { f[k] = v; for (const b of el.querySelectorAll(`[data-act=lib-${k}]`)) { const on = b.dataset.v === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); } fill(); };
    // the body: a tap keeps only the exercises whose main muscle it is, a second tap clears it
    const body = bodyPicker($("#pick"), (m) => { f.muscle = f.muscle === m ? "" : m; if (f.muscle) f.group = GROUPS[0]; buzz(8); showBody(); fill(); });
    const showBody = () => {
      $("#pick").hidden = !f.map; $("#groups").hidden = f.map; $("#map-open").classList.toggle("on", f.map); $("#map-open").setAttribute("aria-expanded", f.map);
      $("#unpick").hidden = !f.muscle; $("#unpick").innerHTML = `${f.muscle} ${ic("close", 14)}`; $("#unpick").setAttribute("aria-label", `Remove ${f.muscle} filter`);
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

let exTab = "Video";
export const setExTab = (t) => { exTab = t; };
const link = (url, t) => `<a href="${url}" target="_blank" rel="noopener">${t}</a>`;
const credit = (id) => (VIDEO_BY[id] ? `Video: ${VIDEO_BY[id]}` : `${link("https://wger.de", "Video: Goulart, wger.de")} · ${link("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}`);
const REPDB = link("https://repdb.co", "Exercise data by RepDB (repdb.co)");
/** Two pictures that fade into each other: the start and the end of one rep. */
const poses = (e) => `<div class="stage poses ${e.poses.length > 1 ? "two" : ""} ${calm() ? "still" : ""}">${e.poses.map((p, i) => photo(p, `${e.name}${e.poses.length > 1 ? (i ? ", end position" : ", start position") : ""}`)).join("")}
    ${e.poses.length > 1 ? `<span class="tag">Start</span><span class="tag">End</span><div class="play">${iconBtn(calm() ? "play" : "pause", "poses-play", calm() ? "Play" : "Pause")}</div>` : ""}</div><small class="credit">${REPDB}</small>`;
/** The correct way to do the exercise. A plank does not move, so it is a picture with the line to hold. */
const clip = (id, e) => (id === "plank"
  ? `<div class="stage clip"><svg class="hold" viewBox="0 0 800 450" role="img" aria-label="Plank with a straight line from shoulders to heels"><image href="img/ex/plank.webp" width="800" height="534" y="-84"/><path d="M523 241L334 269L127 302" pathLength="1"/><circle cx="523" cy="241" r="8"/><circle cx="334" cy="269" r="8"/><circle cx="127" cy="302" r="8"/></svg><span class="tag">One straight line</span></div>`
  : `<div class="stage clip"><video id="clip" src="video/${id}.mp4" poster="img/${e.pic}.webp" muted loop playsinline ${calm() ? "" : "autoplay"} preload="auto" aria-label="${e.name}, done correctly"></video><span class="tag">Correct form</span>
    <div class="play">${iconBtn(calm() ? "play" : "pause", "clip-play", calm() ? "Play" : "Pause")}<button class="chip" data-act="clip-speed" aria-pressed="false">Slow</button></div><i class="clip-bar"></i></div><small class="credit">${credit(id)}</small>`);
/** YouTube loads only after a tap, so the page stays light and nothing is sent before that. */
const lesson = (id, [, title, by, time]) => `<div class="stage clip"><button class="lesson" data-act="lesson" data-v="${id}">${photo("ex/" + id)}<i>${ic("play", 30)}</i><span><b>${title}</b><small>${by} · ${time} · plays from YouTube</small></span></button></div>`;

export const exercise = {
  cls: "glow",
  html(id) {
    if (!EX[id]) id = "squat";
    const e = EX[id], m = e.motion, tabs = e.lib ? [...(e.video ? ["Video"] : []), "Pictures"] : [id === "plank" ? "Picture" : "Video", "Mistakes", ...(m ? ["Start / Peak", "3D"] : [])], tab = tabs.includes(exTab) ? exTab : tabs[0], bad = tab === "Mistakes";
    const stage = tab === "Pictures" ? poses(e) : tab === tabs[0] ? clip(id, e) : bad ? lesson(id, e.mistakes)
      : tab === "Start / Peak" ? `<div class="duo">${[["Start", 0], ["Peak", 1]].map(([t, f]) => `<div class="stage"><canvas data-still="${f}" role="img" aria-label="${t} position"></canvas><span class="tag off">${t}</span></div>`).join("")}</div>`
      : `<section class="motion"><div class="stage tall"><canvas id="figure" tabindex="0" role="img" aria-label="${e.name}, moving 3D figure. Drag or use the arrow keys to turn it"></canvas><span class="tag" id="angle" hidden></span><small class="hint">Drag to turn</small>
        <div class="play">${iconBtn(calm() ? "play" : "pause", "motion-play", calm() ? "Play" : "Pause")}<button class="chip" data-act="motion-speed" aria-pressed="false">Slow</button></div></div>
        <div class="chips fill">${Object.keys(CLIPS[m].modes).map((k, i) => `<button class="chip ${i ? "" : "on"}" data-act="motion-mode" data-v="${k}" data-clip="${m}" aria-pressed="${!i}">${k}</button>`).join("")}</div><p class="motion-text" id="motion-text" role="status">${CLIPS[m].modes.Correct.text}</p></section>`;
    return top(e.short ?? e.name) + (tabs.length < 2 ? "" : `<div class="seg">${tabs.map((t) => `<button class="chip ${t === tab ? "on" : ""}" data-act="ex-tab" data-v="${t}" aria-pressed="${t === tab}">${t}</button>`).join("")}</div>`) + stage
        + (e.lib ? `<div class="chips facts">${[e.level, e.gear, `${e.sets} × ${e.reps} ${e.unit}`].map((t) => `<span class="tag off">${t}</span>`).join("")}</div>` : "")
      + (bad ? `<section class="card"><h2 style="display:flex;gap:8px"><span class="red">${ic("alert")}</span>What to avoid</h2><ol class="tips bad">${e.avoid.map((t) => `<li>${t}</li>`).join("")}</ol></section>${m ? `<button class="row" data-act="ex-tab" data-v="3D"><span class="slot">${ic("flip")}</span><span class="grow"><b>See a mistake in 3D</b><small>Pick it under the moving figure</small></span>${ic("next", 18)}</button>` : ""}`
        : `<section class="card" id="steps"><h2>How to do it</h2><p class="muted">Loading…</p></section>` + (e.lib ? "" : `<section class="card"><h2 style="display:flex;gap:8px"><span class="lime">${ic("bulb")}</span>Golden tips</h2><ol class="tips">${e.tips.map((t) => `<li>${t}</li>`).join("")}</ol></section>`))
      + worked(id) + (m && !bad && tab !== tabs[0] ? row("chart", "Recorded from a real lifter", "See the data behind this move", "#dataset") : "")
      + `<span class="push"></span>${btn("Add to my split", "ex-add", "alt").replace("<button", `<button data-v="${id}"`)}${e.lib ? "" : e.ai ? btn("Check my form with AI", "#form-check", "", "camera") : `<button class="btn" disabled>${e.soon ? "AI form check: squat only for now" : "No AI form check for this exercise"}</button>`}`;
  },
  mount(el, id) {
    const m = (EX[id] ?? EX.squat).motion, main = el.querySelector("#figure"), tag = el.querySelector("#angle"), video = el.querySelector("#clip"), all = [];
    fillBodies(el);
    const box = el.querySelector("#steps"), list = (l) => `<ol class="tips">${l.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`;
    if (box) howTo().then((all) => { const e = EX[id] ? id : "squat", [what, steps, tips] = all[e]; box.innerHTML = `<h2>How to do it</h2><p class="muted">${esc(what)}</p>${list(steps)}${EX[e].lib && tips.length ? `<h2>Tips</h2>${list(tips)}` : ""}`; })
      .catch(() => { box.querySelector("p").textContent = "The steps did not load. Check your internet"; });
    if (video) {
      video.muted = true; // the attribute alone is ignored when the page is built from text
      const bar = el.querySelector(".clip-bar"); let f;
      const tick = () => { bar.style.scale = `${video.duration ? video.currentTime / video.duration : 0} 1`; f = requestAnimationFrame(tick); }; tick();
      const mark = () => { const b = el.querySelector("[data-act=clip-play]"); b.setAttribute("aria-label", video.paused ? "Play" : "Pause"); b.innerHTML = ic(video.paused ? "play" : "pause"); };
      video.addEventListener("play", mark); video.addEventListener("pause", mark);
      video.addEventListener("click", () => (video.paused ? video.play().catch(() => {}) : video.pause()));
      video.addEventListener("error", () => { el.querySelector(".credit").textContent = "The video did not load. Check your internet"; });
      if (!calm()) video.play().catch(() => {}); // blocked in battery saving mode: the play button still works
      all.push({ stop() { cancelAnimationFrame(f); video.pause(); video.removeAttribute("src"); video.load(); } });
    }
    if (main) all.push((exercise.motion = playMotion(main, m, { interactive: true, onAngle: (t) => { tag.hidden = false; tag.textContent = t; } })));
    for (const c of el.querySelectorAll("[data-still]")) all.push(playMotion(c, m, { interactive: true, frame: +c.dataset.still }));
    el.addEventListener("motionfail", () => { const h = el.querySelector(".hint"); if (h) h.textContent = "The figure did not load. Check your internet"; });
    return () => { all.forEach((x) => x.stop()); exercise.motion = null; };
  },
};

/** Where the figures and the squat model come from. The numbers are read from motion.json. */
export const dataset = {
  tab: "workout", cls: "glow",
  html: () => top("Exercise data") + `<p class="muted">The moving figures and the squat check are built on AttentiveSkel-3D, an open dataset of real lifters.</p>
    <div class="stack" id="data">${["squat", "bench", "deadlift"].map((id) => `<button class="row lib data" data-go="#exercise/${id}" data-ex="${EX[id].data}"><canvas class="slot" data-clip="${EX[id].motion}" aria-hidden="true"></canvas><span class="grow"><b>${EX[id].short ?? EX[id].name}</b><small class="n">Loading…</small><span class="split"><i></i></span></span></button>`).join("")}</div>
    <div class="legend"><span><i style="background:var(--lime)"></i>Labelled correct</span><span><i style="background:var(--red)"></i>Labelled wrong</span></div>
    <section class="card"><h2>How deep correct squats go</h2><div id="depth"></div><small id="depth-text"></small></section>
    ${row("camera", "Camera check", "Trained on the squat recordings", "#form-check")}
    <small>The app keeps only the skeleton. No video of the lifters is used here.</small>`,
  mount(el) {
    const stop = thumbs(el);
    motionData().then(({ dataset: d }) => {
      for (const r of el.querySelectorAll(".data")) { const x = d[r.dataset.ex]; r.querySelector(".n").textContent = `${x.total} recordings · ${x.correct} correct`; r.querySelector(".split").style.setProperty("--ok", x.correct / x.total); }
      el.querySelector("#depth").innerHTML = depthChart(d.Squat.depths);
      el.querySelector("#depth-text").textContent = `${d.Squat.depths.length} different correct squats. After a camera check you see your own reps on this chart.`;
    }).catch(() => { for (const n of el.querySelectorAll(".n")) n.textContent = "Could not load. Check your internet"; });
    return stop;
  },
};

/* ---------- logging a workout ---------- */
let justDone = -1; // the set that was ticked a moment ago, for its animation
export const log = {
  cls: "glow wide",
  html(w, n) {
    const W = WORKOUTS[w] ?? WORKOUTS.upperA, i = Math.min(+n || 0, W.list.length - 1), id = W.list[i], e = EX[id], sets = setsOf(w, id), now = sets.findIndex((s) => !s.done);
    const mins = Math.floor((Date.now() - startedAt(w)) / 60000), next = W.list[i + 1];
    const main = now >= 0 ? btn(`Log set ${now + 1}`, "log-set", "", "check") : next ? btn(`Next: ${EX[next].name}`, `#log/${w}/${i + 1}`) : btn("Finish workout", `#summary/${w}`);
    return top(W.name, { sub: `Exercise ${i + 1} of ${W.list.length} · ${mins} min`, left: iconBtn("back", i ? `#log/${w}/${i - 1}` : "#split", i ? "Previous exercise" : "Back") })
      + `<div class="steps">${W.list.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div><div class="cols stack"><div class="stack" id="log" data-w="${w}" data-i="${i}">
      <div class="between"><div><h1 style="font-size:23px">${e.name}</h1><small>${e.muscles.join(" · ")}</small></div>${iconBtn("play", `#exercise/${id}`, "How to do it", "soft")}</div>
      <div class="row"><span class="slot">${ic("chart")}</span><span class="grow"><small>AI target for today</small><b>${e.kg ? e.kg + " kg × " : ""}${e.reps} ${e.unit}</b></span>${e.kg ? `<span class="tag">+2.5 kg</span>` : ""}</div>
      ${e.ai && now >= 0 ? btn("Count this set with the camera", `#form-check/${w}/${i}`, "line", "camera") : ""}
      <div class="set head"><span>SET</span><span>KG</span><span>${{ seconds: "SEC", minutes: "MIN" }[e.unit] ?? "REPS"}</span><span>DONE</span></div>
      ${sets.map((s, k) => `<div class="set ${s.done ? "done" : k === now ? "now" : ""} ${k === justDone ? "just" : ""}"><b>${k + 1}</b><input type="number" inputmode="decimal" min="0" value="${s.kg}" data-set="${k}" data-f="kg" aria-label="Set ${k + 1} weight in kg" /><input type="number" inputmode="numeric" min="0" value="${s.reps}" data-set="${k}" data-f="reps" aria-label="Set ${k + 1} reps" /><button class="tick" data-act="toggle-set" data-v="${k}" aria-pressed="${s.done}" aria-label="Set ${k + 1} done">${ic("check", 16)}</button></div>${k === now ? `<div class="chips fill bump">${[...(e.kg ? [["kg", -2.5], ["kg", 2.5]] : []), ["reps", -1], ["reps", 1]].map(([f, d]) => `<button class="chip" data-act="bump" data-v="${f}:${d}">${d > 0 ? "+" : "−"}${Math.abs(d)} ${f === "kg" ? "kg" : id === "plank" ? "sec" : Math.abs(d) === 1 ? "rep" : "reps"}</button>`).join("")}</div>` : ""}`).join("")}
      ${btn("Add set", "add-set", "alt", "plus")}${main}${btn("Finish workout", `#summary/${w}`, "ghost")}</div>
      <aside class="card web-only" style="flex-direction:column"><h2>Up next</h2>${W.list.slice(i + 1).map((x) => `<button class="row ex-row" data-go="#log/${w}/${W.list.indexOf(x)}"><b>${EX[x].name}</b></button>`).join("") || "<small>This is the last exercise.</small>"}</aside></div>`;
  },
  mount(el, w, n) {
    const id = WORKOUTS[w].list[+n || 0]; justDone = -1;
    el.addEventListener("change", (e) => {
      const k = e.target.dataset.set;
      if (k == null) return;
      const v = Math.max(0, Number(e.target.value) || 0);
      e.target.value = v; setsOf(w, id)[k][e.target.dataset.f] = v; save();
    });
  },
};

export const rest = {
  html: (w, i, k) => top(WORKOUTS[w].name) + `<section class="card center"><small>Rest timer</small><div class="timer">${ring(1, "01:30")}</div><small class="lime">Set ${k} done</small><div class="chips fill"><button class="chip" data-t="-15">-15s</button><button class="chip" data-t="15">+15s</button><button class="chip on" data-go="#log/${w}/${i}">Skip</button></div></section>
    <div class="card"><small>NEXT</small><b>${EX[WORKOUTS[w].list[i]].name} · set ${+k + 1}</b></div>${btn("In pain? Ask your coach", "in-pain", "danger")}<span class="push"></span>${btn("Finish workout", `#summary/${w}`)}`,
  mount(el, w, i) {
    let end = Date.now() + 90000, total = 90;
    const text = el.querySelector(".ring b"), arc = el.querySelector(".ring .v"), L = 2 * Math.PI * 34;
    arc.style.transition = "none";
    const tick = () => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      text.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
      arc.style.strokeDashoffset = L * (1 - Math.min(1, s / total));
      if (s <= 5 && s > 0 && text.dataset.s !== String(s)) { text.dataset.s = s; pop(text); buzz(20); }
      if (!s) { navigator.vibrate?.(300); toast("Rest is over. Next set"); go(`#log/${w}/${i}`, true); }
    };
    el.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { end += b.dataset.t * 1000; total = Math.max(total, (end - Date.now()) / 1000); tick(); }));
    const timer = setInterval(tick, 250); tick();
    return () => clearInterval(timer);
  },
};

let feel = "Just right";
export const setFeel = (f) => { feel = f; };
export const summary = {
  cls: "glow",
  html(w) {
    const t = totals(w), done = t.sets > 0;
    const heavy = WORKOUTS[w].list.map((id) => ({ id, s: setsOf(w, id).filter((x) => x.done && x.kg).sort((a, b) => b.kg - a.kg)[0] })).filter((x) => x.s).sort((a, b) => b.s.kg - a.s.kg)[0];
    return `<div class="party"><div>${ic(done ? "trophy" : "gym", 38)}</div></div><div class="center"><h1 style="font-size:25px">${done ? "Workout complete!" : "No sets logged"}</h1><small>${WORKOUTS[w].name} · ${new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short" })}</small></div>
      ${stats([[num(t.volume), "kg volume"], [t.minutes, "minutes"], [t.sets, "sets"]])}
      ${heavy ? row("trophy", `${EX[heavy.id].name} · ${heavy.s.kg} kg × ${heavy.s.reps}`, "", null, { tone: "fill", over: "HEAVIEST SET" }) + row("chart", `Try ${heavy.s.kg + 2.5} kg for ${heavy.s.reps} reps`, "", null, { over: "Suggestion for next time" }) : ""}
      <h2>How was it?</h2>${chips(["Easy", "Just right", "Hard"], feel, "feel", "fill")}<span class="push"></span>${btn("Done", "#home")}${done ? btn("View progress", "#progress", "alt") : btn("Back to the workout", `#log/${w}/0`, "alt")}`;
  },
  mount(el, w) { if (totals(w).sets && el.className) { const b = el.querySelector(".party div").getBoundingClientRect(); confetti(b.x + b.width / 2, b.y + b.height / 2); } },
};

/* ---------- camera form check ---------- */
let session = null;     // result of the last camera session, kept in memory for the result screen
export const lastSession = () => session;

export const formCheck = {
  cls: "cam-on",
  html: () => top("Squat Form Check", { left: iconBtn("close", "back", "Close"), right: iconBtn("flip", "cam-flip", "Switch camera") })
    + `<div class="cam"><canvas aria-label="Live camera picture"></canvas><span class="flash"></span><i class="corner"></i><i class="corner"></i><i class="corner"></i><i class="corner"></i>
      <span class="pill live-t" hidden>LIVE <span id="time">00:00</span></span><span class="pill count" hidden><b id="reps">0</b><small>REPS</small></span><button class="pill mute" data-act="speak" aria-pressed="${S.prefs.speak !== false}" aria-label="Voice feedback" hidden>${ic(S.prefs.speak !== false ? "sound" : "mute", 20)}</button>
      <div class="cam-start"><canvas class="cam-figure" data-clip="squat" aria-hidden="true"></canvas><h2 id="cam-title">Check your squat</h2><p id="cam-text">Put your phone or laptop 2 to 3 metres away and <b>face the camera</b>. Your whole body should be in the picture.</p><button class="btn" id="cam-go">Open the camera</button></div></div>
    <div class="say" role="status" aria-live="polite" hidden></div><small class="center" style="padding:0 18px">The video stays on this device. Nothing is recorded or uploaded.</small>
    <button class="stop" hidden><i></i>Stop and analyse</button>`,
  mount(el, w, i) {
    const $ = (q) => el.querySelector(q), cam = $(".cam"), figure = playMotion($(".cam-figure"), "squat", { small: true }), flash = $(".flash"), say = $(".say"), start = $(".cam-start"), goBtn = $("#cam-go");
    let last = "", check = null, finished = false, count = 0, quiet = 0;
    /** Reads the rep number or the correction out loud: the phone is 2 to 3 metres away. */
    const speak = (text, wait = 0) => {
      const v = window.speechSynthesis, now = performance.now();
      if (!v || S.prefs.speak === false || now < quiet) return;
      quiet = now + wait; v.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 1.1; v.speak(u);
    };
    const update = (u) => {
      if (u.reps > count) {
        count = u.reps; quiet = 0; buzz(40); pop($("#reps"));
        if (!calm()) flash.animate([{ opacity: 0.5, background: u.tone === "bad" ? "#ff6b6b" : "#bbf246" }, { opacity: 0, background: u.tone === "bad" ? "#ff6b6b" : "#bbf246" }], { duration: 520, easing: "ease-out" });
        speak(u.tone === "bad" ? u.message.replace("Rep ", "").replace(":", ",") : String(u.reps), 1200);
      } else if (u.message + u.tone !== last && (u.tone === "bad" || u.tone === "warn") && u.message !== "Go lower") speak(u.message, 3000); // "Go lower" shows on the way down of every rep, so it is only said when the rep ends too high
      $("#reps").textContent = u.reps;
      $("#time").textContent = `${String(Math.floor(u.seconds / 60)).padStart(2, "0")}:${String(u.seconds % 60).padStart(2, "0")}`;
      cam.className = "cam " + (u.tone || "");
      if (u.message + u.tone !== last) { // only when it changes, so a screen reader is not flooded
        last = u.message + u.tone;
        say.className = "say " + (u.tone || "");
        say.innerHTML = ic(u.tone === "bad" ? "alert" : u.tone === "warn" ? "info" : "check") + `<span>${esc(u.message)}</span>`;
      }
    };
    const ERR = { NotAllowedError: "Camera access is blocked. Allow it from the icon next to the page address, then try again.", NotFoundError: "No camera was found on this device.", NotReadableError: "Another app is using the camera. Close it, then try again." };
    const open = async () => {
      goBtn.disabled = true; goBtn.textContent = "Loading the model…";
      check = new FormCheck($("canvas"), update);
      formCheck.active = check;
      try {
        await check.start((p) => { goBtn.textContent = p < 100 ? `Loading the model ${p}%` : "Starting…"; });
        if (check.stopped) return;
        start.hidden = true;
        figure.stop();
        for (const q of [".live-t", ".count", ".mute", ".say", ".stop"]) $(q).hidden = false;
      } catch (e) {
        console.error(e); check.stop();
        $("#cam-title").textContent = "The camera did not start";
        $("#cam-text").textContent = ERR[e.name] ?? (e.message?.startsWith("The camera") ? e.message : "The model did not finish loading. Check your internet, then try again.");
        goBtn.disabled = false; goBtn.textContent = "Try again";
      }
    };
    goBtn.addEventListener("click", open);
    $(".stop").addEventListener("click", () => {
      finished = true;
      session = { ...check.stop(), from: w ? { w, i: +i } : null };
      go("#form-result", true);
    });
    return () => { if (!finished) check?.stop(); figure.stop(); window.speechSynthesis?.cancel(); formCheck.active = null; };
  },
};

let shown = 0;
const WHY = { shallow: "You did not go low enough for a rep to count.", feet: "A foot left the floor.", lost: "Your legs left the picture.", no_drop: "Your hips did not drop.", no_stand: "You did not stand up fully between reps." };
export const formResult = {
  cls: "glow",
  html() {
    const s = session;
    if (!s) return top("Form Result") + `<div class="stage">${squatArt()}</div><h2 class="center">No squat to show yet</h2><p class="center muted">Do a few squats in front of the camera and your score will appear here.</p>${btn("Open the camera", "#form-check", "", "camera")}`;
    const again = `#form-check${s.from ? `/${s.from.w}/${s.from.i}` : ""}`;
    if (!s.total) {
      const why = WHY[s.missed.at(-1)] ?? "I did not see a full squat.";
      return top("Form Result") + `<div class="stage">${squatArt()}</div><section class="card bad"><h2 class="red">No reps counted</h2><p>${why}</p></section>${row("camera", "Face the camera", "Stand 2 to 3 metres away with your feet in the picture")}${row("gym", "One full squat at a time", "Stand tall, go down until your thighs are parallel, stand up")}<span class="push"></span>${btn("Try again", again, "", "camera")}${btn("Watch the correct technique", "#exercise/squat", "alt")}`;
    }
    shown = Math.min(shown, s.total - 1);
    const rep = s.reps[shown], ok = s.score != null && s.score >= 80, none = s.score == null;
    const title = none ? "Not scored" : ok ? "Excellent squat!" : s.score >= 50 ? "Almost there" : "Needs fixing";
    const line = none ? "You stood sideways, so your knees could not be judged." : `${s.good} of ${s.judged} reps were correct.`;
    const n = (k, of) => `${k} of ${of} reps`;
    return top("Form Result") + `<div class="duo"><div class="stage"><canvas id="you" role="img" aria-label="Skeleton replay of rep ${shown + 1}"></canvas><span class="tag ${rep.result === "bad" ? "bad" : rep.result === "good" ? "" : "off"}">Rep ${shown + 1} of ${s.total}</span></div><div class="stage"><canvas id="ref" role="img" aria-label="A correct squat to compare with"></canvas><span class="tag off">Correct squat</span></div></div>
      ${s.total > 1 ? `<div class="rep-chips">${s.reps.map((r, k) => `<button class="${r.result} ${k === shown ? "on" : ""}" data-act="show-rep" data-v="${k}" aria-label="Rep ${k + 1}: ${r.result === "good" ? "correct" : r.result === "bad" ? "needs fixing" : "not scored"}">${k + 1}</button>`).join("")}</div>` : ""}
      <section class="card score ${none ? "" : ok ? "on" : "bad"}">${ring((s.score ?? 0) / 100, s.score ?? "–", ok ? "" : "bad")}<div><h2 class="${none ? "" : ok ? "lime" : "red"}">${title}</h2><p class="muted">${line}</p>${none ? "" : "<b style='font-size:12px'>Form score out of 100</b>"}</div></section>
      ${s.shallow ? row("alert", "Depth too shallow", `${n(s.shallow, s.total)}. Lower your hips a little more`, null, { tone: "amber" }) : row("check", "Depth", "Low enough on every rep")}
      <section class="card" id="depth-card" hidden><h2>Your depth against real squats</h2><div id="depth"></div><small id="depth-text"></small></section>
      ${s.valgus ? row("alert", "Knees caving in", `${n(s.valgus, s.kneesSeen)}. Push your knees out over your toes`, null, { tone: "red" }) : s.kneesSeen ? row("check", "Knees", s.kneesSeen < s.total ? `Good on the ${s.kneesSeen} reps facing the camera` : "Tracked over your toes") : row("info", "Knees", "Face the camera to check them", null, { tone: "muted" })}
      ${s.missed.length ? row("info", `${s.missed.length} ${s.missed.length === 1 ? "try" : "tries"} not counted`, WHY[s.missed.at(-1)] ?? "Not a full squat", null, { tone: "muted" }) : ""}
      ${row("info", "Back", "Not scored. This model checks depth and knees", null, { tone: "muted" })}
      ${none ? "" : `<div class="card tipbox"><span class="lime">${ic("bulb")}</span><div><b>${ok ? "Ready for more: try +2.5 kg" : "Keep the weight light"}</b><br><small>${ok ? "on your next squat session." : "until every rep looks right."}</small></div></div>`}
      ${btn(s.from ? `Save ${s.total} ${s.total === 1 ? "rep" : "reps"} to my workout` : "Save result", "save-check")}${btn(ok ? "Record another set" : "Try again", again, "alt", "camera")}`;
  },
  mount(el) {
    const c = el.querySelector("#you"); if (!c) return;
    const rep = session.reps[shown], you = playRep(c, rep), ref = playMotion(el.querySelector("#ref"), "squat", { interactive: true });
    if (session.score >= 80 && el.className) confetti();
    motionData().then(({ dataset: d }) => {
      const all = d.Squat.depths, card = el.querySelector("#depth-card");
      if (!Number.isFinite(rep.minFold)) return;
      card.hidden = false; card.querySelector("#depth").innerHTML = depthChart(all, [rep.minFold]);
      card.querySelector("#depth-text").textContent = `Rep ${shown + 1} went deeper than ${deeperThan(all, rep.minFold)}% of ${all.length} correct squats in the dataset.`;
    }).catch(() => {});
    return () => { you(); ref.stop(); };
  },
};

/* ---------- actions ---------- */
const current = () => { const d = document.getElementById("log").dataset, w = d.w, i = +d.i; return { w, i, sets: setsOf(w, WORKOUTS[w].list[i]) }; };
const flip = (list, v) => { const k = list.indexOf(v); if (k < 0) list.push(v); else list.splice(k, 1); };
export const actions = {
  "coach-reply": (_, form) => { const t = form.elements.t.value.trim(); if (!t) return; coachSay(t); go("#coach"); redraw(); document.querySelector(".ask input")?.focus({ preventScroll: true }); },
  "ask-coach": (v) => { coachSay(v); redraw(); },
  "in-pain": () => { coachSay("I have pain in this exercise"); go("#coach"); },
  "drink": () => {
    const before = water(), ml = drink(), card = document.querySelector(".water");
    if (card) { card.style.setProperty("--fill", Math.min(1, ml / WATER_GOAL)); card.querySelector("#water-text").textContent = waterText(ml); pop(card.querySelector(".glass-cup")); } else toast("250 ml added");
    if (before < WATER_GOAL && ml >= WATER_GOAL) { toast("Water goal reached"); confetti(); }
  },
  "clip-play": () => { const v = document.getElementById("clip"); if (v) v.paused ? v.play().catch(() => {}) : v.pause(); },
  "clip-speed": (_, b) => { const slow = b.getAttribute("aria-pressed") !== "true", v = document.getElementById("clip"); b.setAttribute("aria-pressed", slow); b.classList.toggle("on", slow); if (v) v.playbackRate = slow ? 0.5 : 1; },
  "lesson": (id, b) => {
    const [yt, title] = EX[id].mistakes, f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&playsinline=1&rel=0`; f.title = title; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    b.replaceWith(f); f.focus();
  },
  "motion-play": (_, b) => { const m = exercise.motion; if (!m) return; m.playing = !m.playing; b.setAttribute("aria-label", m.playing ? "Pause" : "Play"); b.innerHTML = ic(m.playing ? "pause" : "play", 18); },
  "motion-speed": (_, b) => { const slow = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", slow); b.classList.toggle("on", slow); if (exercise.motion) exercise.motion.speed = slow ? 0.4 : 1; },
  "motion-mode": (v, b) => {
    if (exercise.motion) exercise.motion.mode = v;
    for (const c of b.parentElement.children) { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); }
    const t = document.getElementById("motion-text"), wrong = v !== "Correct"; t.textContent = CLIPS[b.dataset.clip].modes[v].text; t.className = "motion-text " + (wrong ? "bad" : ""); pop(t, "pop-in");
    b.closest(".motion").querySelector(".tag").classList.toggle("bad", wrong);
  },
  "speak": (_, b) => { S.prefs.speak = S.prefs.speak === false; save(); b.setAttribute("aria-pressed", S.prefs.speak); b.innerHTML = ic(S.prefs.speak ? "sound" : "mute", 20); if (!S.prefs.speak) window.speechSynthesis?.cancel(); },
  "tips-tab": (v) => go("#tips//" + encodeURIComponent(v), true),
  "start-workout": (v) => { startLog(v); go(`#log/${v}/0`); },
  "split-day": (v) => { flip(getDraft().days, v); redraw(); },
  "split-muscle": (v) => { flip(getDraft().muscles, v); redraw(); },
  "split-remove": (v) => { flip(getDraft().list, v); redraw(); },
  "split-save": () => { const d = getDraft(); if (!d.name.trim() || !d.days.length || !d.list.length) return toast("Add a name, a day and an exercise first"); S.split = d; useSplit(); save(); resetDraft(); toast("Split saved"); go("#split"); },
  "lib-group": (v) => library.pick("group", v),
  "lib-gear": (v) => library.pick("gear", v),
  "poses-play": (_, b) => { const on = b.closest(".poses").classList.toggle("still"); b.setAttribute("aria-label", on ? "Play" : "Pause"); b.innerHTML = ic(on ? "play" : "pause"); },
  "lib-add": (v, b) => { addToDraft(v); toast(`${EX[v].name} added to your new split`); if (b.dataset.mode === "add") back(); },
  "ex-add": (v) => { addToDraft(v); go("#create-split"); },
  "ex-tab": (v) => { setExTab(v); redraw(); },
  "log-set": () => { const { w, i, sets } = current(), k = sets.findIndex((s) => !s.done); sets[k].done = true; justDone = k; save(); buzz(25); if (k < sets.length - 1) go(`#rest/${w}/${i}/${k + 1}`); else redraw(); },
  "toggle-set": (v) => { const s = current().sets[v]; s.done = !s.done; if (s.done) justDone = +v; save(); redraw(); },
  "bump": (v) => { const [f, d] = v.split(":"), { sets } = current(), k = sets.findIndex((s) => !s.done), box = document.querySelector(`[data-set="${k}"][data-f="${f}"]`); sets[k][f] = Math.max(f === "reps" ? 1 : 0, sets[k][f] + +d); save(); box.value = sets[k][f]; pop(box); },
  "add-set": () => { const { sets } = current(), l = sets.at(-1); sets.push({ kg: l.kg, reps: l.reps, done: false }); save(); redraw(); },
  "feel": (v) => { setFeel(v); redraw(); },
  "cam-flip": () => formCheck.active?.flip().catch(() => toast("There is no second camera")),
  "show-rep": (v) => { shown = +v; redraw(); },
  "save-check": () => {
    const s = session;
    S.checks.push({ at: Date.now(), reps: s.total, good: s.good, judged: s.judged, score: s.score, valgus: s.valgus, shallow: s.shallow });
    if (s.from) {
      const { w, i } = s.from, sets = setsOf(w, WORKOUTS[w].list[i]), k = sets.findIndex((x) => !x.done);
      if (k >= 0) Object.assign(sets[k], { reps: s.total, done: true, score: s.score });
      save(); session = null; shown = 0; toast(`Set ${k + 1} saved: ${s.total} ${s.total === 1 ? "rep" : "reps"}`); go(`#log/${w}/${i}`, true);
    } else { save(); session = null; shown = 0; toast("Result saved"); go("#progress", true); }
  },
};
