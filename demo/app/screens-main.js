/** Home, coach, workouts and the camera check. */
import { S, EX, WORKOUTS, save, week, dayName, currentWorkout, eaten, setsOf, startLog, startedAt, totals } from "./store.js";
import { ic, esc, num, btn, iconBtn, top, row, stats, chips, field, ring, photo, squatArt, toast } from "./ui.js";
import { go, back, redraw } from "./app.js";
import { FormCheck, playRep } from "./form-check.js";

const plusBtn = iconBtn("plus", "#create-split", "New split", "pri");
const setText = (e) => `Target: ${e.reps} ${e === EX.plank ? "seconds" : "reps"}${e.kg ? ` · ${e.kg} kg` : ""}`;
const lower = (s) => s.toLowerCase().replaceAll(" ", "");

/* ---------- home ---------- */
const checkIn = () => `<section class="card live"><div class="between"><span class="tag">AI COACH CHECK-IN</span><small>Just now</small></div>
  <p>"Morning! Ready to push your progressive overload target today?"</p>
  <form class="reply" data-submit="coach-reply"><input name="t" aria-label="Reply to AI Coach" placeholder="Reply to AI Coach…" autocomplete="off" /><button class="btn small">Send</button></form></section>`;
const exRows = (w, n) => w.list.slice(0, n).map((id) => `<button class="row ex-row" data-go="#exercise/${id}"><span class="grow"><b>${EX[id].name}</b><small class="lime">${setText(EX[id])}</small></span>${EX[id].ai ? `<span class="tag">AI CHECK</span>` : ""}<small>${EX[id].sets} sets</small></button>`).join("");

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
      <section class="card slate"><div class="between"><div><h2>${title}</h2><small>${w.name} · ${w.list.length} exercises</small></div><button class="btn small" data-act="start-workout" data-v="${w.id}">Start</button></div>
        ${exRows(w, matchMedia("(min-width:1000px)").matches ? 5 : 2)}
        <button class="weekly" data-go="#badges">Weekly<br>Challenge ${ic("bolt", 40)}</button></section></div>
      <aside class="stack web-only"><div class="web-only stack">${checkIn()}${row("camera", "Squat form check", "Your camera counts and corrects every rep", "#form-check")}${row("food", "Food diary", `${num(e.kcal)} of ${num(t.kcal)} kcal`, "#diary")}</div></aside></div>`;
  },
};

export const notifications = { html: () => top("Notifications") + `<h2 class="muted">Today</h2>`
  + row("gym", "Time to train", `${currentWorkout().name} at 7:00 PM`, "#split") + row("drop", "Drink water", "You are 1.5 L short of your goal", "drink") + row("trophy", "New record", "Squat 120 kg", "#progress-details", { tone: "amber" })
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
export function coachSay(text) {
  const hit = ANSWERS.find(([re]) => re.test(text.toLowerCase()));
  S.chat.push({ from: "me", text }, { from: "coach", text: hit?.[1] ?? "Got it. I can help with your form, meals, pain or weekly plan. Which one?", link: hit?.[2] });
  S.chat = S.chat.slice(-40); save();
}
export const coach = {
  tab: "coach",
  html: () => `<header class="head"><div class="grow"><h1>AI Coach</h1><small>Online</small></div>${iconBtn("sliders", "#preferences", "Preferences", "sq")}</header>
    <div class="msgs" aria-live="polite">${S.chat.map((m) => `<div class="msg ${m.from}">${esc(m.text)}${m.link ? `<br><button class="link" data-go="${m.link[1]}">${m.link[0]}</button>` : ""}</div>`).join("")}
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
      <div class="field"><span>Target muscles for Day 1</span>${chips(["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Glutes"], d.muscles, "split-muscle")}</div>
      <div class="between"><h2>Day 1</h2><small>${d.list.length} exercises</small></div>
      ${d.list.map((id, i) => `<div class="row"><span class="slot">${i + 1}</span><span class="grow"><b>${EX[id].name}</b><small>${EX[id].sets} sets × ${EX[id].reps} reps · ${EX[id].kg} kg</small></span><button class="ibtn" style="border:0" data-act="split-remove" data-v="${id}" aria-label="Remove ${EX[id].name}">${ic("trash", 18)}</button></div>`).join("")}
      ${btn("Add exercise", "#library/add", "line", "plus")}<span class="push"></span>${btn("Save split", "split-save")}`;
  },
  mount: (el) => el.querySelector("#split-name").addEventListener("input", (e) => { getDraft().name = e.target.value; }),
};

let libGroup = "All";
export const setLibGroup = (g) => { libGroup = g; };
export const library = {
  tab: "workout", cls: "glow",
  html: (mode) => top("Exercise Library") + `<input type="search" id="q" placeholder="Search exercises" aria-label="Search exercises" />`
    + chips(["All", "Chest", "Back", "Legs", "Shoulders", "Arms", "Core"], libGroup, "lib-group", "scroll")
    + `<div class="stack" id="lib">${Object.entries(EX).filter(([, e]) => libGroup === "All" || e.group === libGroup).map(([id, e]) => `<div class="row lib" data-name="${lower(e.name + e.muscles.join(""))}">
      <button class="grow" data-go="#exercise/${id}"><span class="slot">${ic("gym")}</span><span><b>${e.name}</b><small>${e.muscles.slice(0, 2).join(" · ")}</small><small class="lime">${e.level}</small></span></button>
      <span class="end">${e.ai ? `<span class="tag">AI CHECK</span>` : e.soon ? `<span class="tag off">AI SOON</span>` : "<i></i>"}<button class="add" data-act="lib-add" data-v="${id}" data-mode="${mode ?? ""}" aria-label="Add ${e.name} to my split">${ic("plus", 16)}</button></span></div>`).join("")}</div><p class="center muted" id="none" hidden>No exercise with this name.</p>`,
  mount(el) {
    el.querySelector("#q").addEventListener("input", (e) => {
      let shown = 0;
      for (const r of el.querySelectorAll(".lib")) { r.hidden = !r.dataset.name.includes(lower(e.target.value)); shown += !r.hidden; }
      el.querySelector("#none").hidden = shown > 0;
    });
  },
};

let exTab = "Start / Peak";
export const setExTab = (t) => { exTab = t; };
export const exercise = {
  cls: "glow",
  html(id) {
    const e = EX[id] ?? EX.squat, squat = id === "squat";
    const art = squat ? (exTab === "Photos" ? photo("home-workout", "Squat with light dumbbells") : squatArt()) : `<div style="height:100%;display:grid;place-items:center" class="lime">${ic("gym", 90)}</div>`;
    return top(e.short ?? e.name) + `<div class="stage ${squat && exTab === "Animation" ? "move" : ""}">${art}${squat && exTab !== "Photos" ? `<span class="tag">Knee 92°</span>` : ""}</div>
      ${squat ? `<div class="seg">${["Photos", "Start / Peak", "Animation"].map((t) => `<button class="chip ${t === exTab ? "on" : ""}" data-act="ex-tab" data-v="${t}">${t}</button>`).join("")}</div>` : ""}
      <div class="chips">${e.muscles.map((m) => `<span class="chip">${m}</span>`).join("")}</div>
      <section class="card"><h2 style="display:flex;gap:8px"><span class="lime">${ic("bulb")}</span>Golden tips</h2><ol class="tips">${e.tips.map((t) => `<li>${t}</li>`).join("")}</ol></section>
      <span class="push"></span>${btn("Add to my split", "ex-add", "alt").replace("<button", `<button data-v="${id}"`)}${e.ai ? btn("Check my form with AI", "#form-check", "", "camera") : `<button class="btn" disabled>${e.soon ? "AI form check: squat only for now" : "No AI form check for this exercise"}</button>`}`;
  },
};

/* ---------- logging a workout ---------- */
export const log = {
  cls: "glow wide",
  html(w, n) {
    const W = WORKOUTS[w] ?? WORKOUTS.upperA, i = Math.min(+n || 0, W.list.length - 1), id = W.list[i], e = EX[id], sets = setsOf(w, id), now = sets.findIndex((s) => !s.done);
    const mins = Math.floor((Date.now() - startedAt(w)) / 60000), next = W.list[i + 1];
    const main = now >= 0 ? btn(`Log set ${now + 1}`, "log-set", "", "check") : next ? btn(`Next: ${EX[next].name}`, `#log/${w}/${i + 1}`) : btn("Finish workout", `#summary/${w}`);
    return top(W.name, { sub: `Exercise ${i + 1} of ${W.list.length} · ${mins} min`, left: iconBtn("back", i ? `#log/${w}/${i - 1}` : "#split", i ? "Previous exercise" : "Back") })
      + `<div class="steps">${W.list.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div><div class="cols stack"><div class="stack" id="log" data-w="${w}" data-i="${i}">
      <div class="between"><div><h1 style="font-size:23px">${e.name}</h1><small>${e.muscles.join(" · ")}</small></div>${iconBtn("play", `#exercise/${id}`, "How to do it", "soft")}</div>
      <div class="row"><span class="slot">${ic("chart")}</span><span class="grow"><small>AI target for today</small><b>${e.kg ? e.kg + " kg × " : ""}${e.reps} ${id === "plank" ? "seconds" : "reps"}</b></span>${e.kg ? `<span class="tag">+2.5 kg</span>` : ""}</div>
      ${e.ai && now >= 0 ? btn("Count this set with the camera", `#form-check/${w}/${i}`, "line", "camera") : ""}
      <div class="set head"><span>SET</span><span>KG</span><span>${id === "plank" ? "SEC" : "REPS"}</span><span>DONE</span></div>
      ${sets.map((s, k) => `<div class="set ${s.done ? "done" : k === now ? "now" : ""}"><b>${k + 1}</b><input type="number" inputmode="decimal" min="0" value="${s.kg}" data-set="${k}" data-f="kg" aria-label="Set ${k + 1} weight in kg" /><input type="number" inputmode="numeric" min="0" value="${s.reps}" data-set="${k}" data-f="reps" aria-label="Set ${k + 1} reps" /><button class="tick" data-act="toggle-set" data-v="${k}" aria-pressed="${s.done}" aria-label="Set ${k + 1} done">${ic("check", 16)}</button></div>`).join("")}
      ${btn("Add set", "add-set", "alt", "plus")}${main}${btn("Finish workout", `#summary/${w}`, "ghost")}</div>
      <aside class="card web-only" style="flex-direction:column"><h2>Up next</h2>${W.list.slice(i + 1).map((x) => `<button class="row ex-row" data-go="#log/${w}/${W.list.indexOf(x)}"><b>${EX[x].name}</b></button>`).join("") || "<small>This is the last exercise.</small>"}</aside></div>`;
  },
  mount(el, w, n) {
    const id = WORKOUTS[w].list[+n || 0];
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
};

/* ---------- camera form check ---------- */
let session = null;     // result of the last camera session, kept in memory for the result screen
export const lastSession = () => session;

export const formCheck = {
  cls: "cam-on",
  html: () => top("Squat Form Check", { left: iconBtn("close", "back", "Close"), right: iconBtn("flip", "cam-flip", "Switch camera") })
    + `<div class="cam"><canvas aria-label="Live camera picture"></canvas><i class="corner"></i><i class="corner"></i><i class="corner"></i><i class="corner"></i>
      <span class="pill live-t" hidden>LIVE <span id="time">00:00</span></span><span class="pill count" hidden><b id="reps">0</b><small>REPS</small></span>
      <div class="cam-start">${squatArt()}<h2 id="cam-title">Check your squat</h2><p id="cam-text">Put your phone or laptop 2 to 3 metres away and <b>face the camera</b>. Your whole body should be in the picture.</p><button class="btn" id="cam-go">Open the camera</button></div></div>
    <div class="say" role="status" aria-live="polite" hidden></div><small class="center" style="padding:0 18px">The video stays on this device. Nothing is recorded or uploaded.</small>
    <button class="stop" hidden><i></i>Stop and analyse</button>`,
  mount(el, w, i) {
    const $ = (q) => el.querySelector(q), cam = $(".cam"), say = $(".say"), start = $(".cam-start"), goBtn = $("#cam-go");
    let last = "", check = null, finished = false;
    const update = (u) => {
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
        for (const q of [".live-t", ".count", ".say", ".stop"]) $(q).hidden = false;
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
    return () => { if (!finished) check?.stop(); formCheck.active = null; };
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
    return top("Form Result") + `<div class="stage"><canvas role="img" aria-label="Skeleton replay of rep ${shown + 1}"></canvas><span class="tag ${rep.result === "bad" ? "bad" : rep.result === "good" ? "" : "off"}">Rep ${shown + 1} of ${s.total}</span></div>
      ${s.total > 1 ? `<div class="rep-chips">${s.reps.map((r, k) => `<button class="${r.result} ${k === shown ? "on" : ""}" data-act="show-rep" data-v="${k}" aria-label="Rep ${k + 1}: ${r.result === "good" ? "correct" : r.result === "bad" ? "needs fixing" : "not scored"}">${k + 1}</button>`).join("")}</div>` : ""}
      <section class="card score ${none ? "" : ok ? "on" : "bad"}">${ring((s.score ?? 0) / 100, s.score ?? "–", ok ? "" : "bad")}<div><h2 class="${none ? "" : ok ? "lime" : "red"}">${title}</h2><p class="muted">${line}</p>${none ? "" : "<b style='font-size:12px'>Form score out of 100</b>"}</div></section>
      ${s.shallow ? row("alert", "Depth too shallow", `${n(s.shallow, s.total)}. Lower your hips a little more`, null, { tone: "amber" }) : row("check", "Depth", "Low enough on every rep")}
      ${s.valgus ? row("alert", "Knees caving in", `${n(s.valgus, s.kneesSeen)}. Push your knees out over your toes`, null, { tone: "red" }) : s.kneesSeen ? row("check", "Knees", s.kneesSeen < s.total ? `Good on the ${s.kneesSeen} reps facing the camera` : "Tracked over your toes") : row("info", "Knees", "Face the camera to check them", null, { tone: "muted" })}
      ${s.missed.length ? row("info", `${s.missed.length} ${s.missed.length === 1 ? "try" : "tries"} not counted`, WHY[s.missed.at(-1)] ?? "Not a full squat", null, { tone: "muted" }) : ""}
      ${row("info", "Back", "Not scored. This model checks depth and knees", null, { tone: "muted" })}
      ${none ? "" : `<div class="card tipbox"><span class="lime">${ic("bulb")}</span><div><b>${ok ? "Ready for more: try +2.5 kg" : "Keep the weight light"}</b><br><small>${ok ? "on your next squat session." : "until every rep looks right."}</small></div></div>`}
      ${btn(s.from ? `Save ${s.total} ${s.total === 1 ? "rep" : "reps"} to my workout` : "Save result", "save-check")}${btn(ok ? "Record another set" : "Try again", again, "alt", "camera")}`;
  },
  mount(el) { const c = el.querySelector("canvas"); return c ? playRep(c, session.reps[shown]) : undefined; },
};

/* ---------- actions ---------- */
const current = () => { const d = document.getElementById("log").dataset, w = d.w, i = +d.i; return { w, i, sets: setsOf(w, WORKOUTS[w].list[i]) }; };
const flip = (list, v) => { const k = list.indexOf(v); if (k < 0) list.push(v); else list.splice(k, 1); };
export const actions = {
  "coach-reply": (_, form) => { const t = form.elements.t.value.trim(); if (!t) return; coachSay(t); go("#coach"); redraw(); },
  "ask-coach": (v) => { coachSay(v); redraw(); },
  "in-pain": () => { coachSay("I have pain in this exercise"); go("#coach"); },
  "drink": () => toast("250 ml added"),
  "tips-tab": (v) => go("#tips//" + encodeURIComponent(v), true),
  "start-workout": (v) => { startLog(v); go(`#log/${v}/0`); },
  "split-day": (v) => { flip(getDraft().days, v); redraw(); },
  "split-muscle": (v) => { flip(getDraft().muscles, v); redraw(); },
  "split-remove": (v) => { flip(getDraft().list, v); redraw(); },
  "split-save": () => { const d = getDraft(); if (!d.name.trim() || !d.days.length || !d.list.length) return toast("Add a name, a day and an exercise first"); S.split = d; save(); resetDraft(); toast("Split saved"); go("#split"); },
  "lib-group": (v) => { setLibGroup(v); redraw(); },
  "lib-add": (v, b) => { addToDraft(v); toast(`${EX[v].name} added to your new split`); if (b.dataset.mode === "add") back(); },
  "ex-add": (v) => { addToDraft(v); go("#create-split"); },
  "ex-tab": (v) => { setExTab(v); redraw(); },
  "log-set": () => { const { w, i, sets } = current(), k = sets.findIndex((s) => !s.done); sets[k].done = true; save(); if (k < sets.length - 1) go(`#rest/${w}/${i}/${k + 1}`); else redraw(); },
  "toggle-set": (v) => { const s = current().sets[v]; s.done = !s.done; save(); redraw(); },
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
