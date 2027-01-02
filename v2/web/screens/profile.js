/** Profile, answers, preferences, the account, and the pages to read. */
import { S, activeStreak, api, flush, forget, local, painNow, setProfile, setWeight } from "../store.js";
import { dailyTarget, iso } from "../logic.js";
import { count, lang, num, setLook, t, gap } from "../i18n.js";
import { ask, btn, chips, esc, field, ic, row, select, stats, toast, top } from "../ui.js";
import { calm } from "../fx.js";
import { play, setSound, soundOn } from "../sound.js";
import { done } from "../week.js";
import { W } from "../units.js";
import { go, redraw } from "../nav.js";
import { hasVoice, onVoices, saySample, spoken, wanted } from "../voice.js";
import { EQUIPMENT, GOALS, LEVELS, equipmentName, jointName, smallPhoto } from "./setup.js";
import { error, submit } from "./start.js";

const year = new Date().getFullYear();
const profile = { tab: "profile", keep: true, html() {
  const p = S.profile;
  return top(t("Profile")) + `<section class="me-card"><label class="photo-pick small"><img src="${p.photo || "img/avatar.webp"}" alt=""><input type="file" accept="image/*" hidden><span class="link">${t("Change photo")}</span></label><h2>${esc(S.user.name)}</h2>${local ? "" : `<small dir="ltr">${esc(S.user.email)}</small>`}</section>
    ${stats([[num(done().length), t("workouts")], [activeStreak(), t("days in a row")], [p.weight ? W(p.weight) : "–", t("weight"), "text"]])}
    ${row("edit", t("My information"), [p.goal && t(p.goal), p.level && t(p.level), p.days && count("day", p.days)].filter(Boolean).join(" · "), "#answers")}${row("food", t("Daily target"), p.target ? `${num(p.target.kcal)} ${t("kcal")} · ${num(p.target.p)}${gap}${t("g")} ${t("protein")}` : "", "#target")}${row("alert", t("Pain"), painNow().map((x) => jointName(x.joint)).join(t(", ")) || t("Nothing hurts"), "#recovery")}
    ${row("palette", t("Look"), `${t(mode() === "light" ? "Light" : "Dark")} · ${t(COLORS.find(([id]) => id === color())?.[1] ?? "Green")}`, "#look")}${row("sliders", t("Preferences"), t("Language, units, sounds and coach"), "#preferences")}${local ? row("bolt", t("Coach AI"), t(!local.key ? "Off. Add a free Gemini key" : local.refused ? "Google did not accept the key" : "On"), "#coach-ai") + row("lock", t("Your data"), t("Download or delete everything"), "#account") : row("lock", t("Account"), t("Password, your data, delete account"), "#account")}${S.user.role === "admin" ? row("shield", t("Admin"), t("Exercises, totals and reset codes"), "#admin") : ""}${row("info", t("Help and about"), t("How it works, privacy and terms"), "#info/help")}${local ? "" : btn(t("Sign out"), "logout", "ghost", "out")}`;
}, mount(el) { el.querySelector("input[type=file]").addEventListener("change", async (e) => { const p = e.target.files[0] && (await smallPhoto(e.target.files[0])); if (p) { setProfile({ photo: p }); redraw(); } }); } };

const answers = { tab: "profile", keep: true, html() {
  const p = S.profile, n = (name, label, v, min, max) => field(t(label), `<input name="${name}" type="number" inputmode="numeric" required min="${min}" max="${max}" step="any" value="${v ?? ""}" />`);
  return top(t("My information")) + `<form class="stack" data-submit="answers">${field(t("Name"), `<input name="name" required maxlength="100" value="${esc(S.user.name)}" />`)}<div class="two">${field(t("Gender"), select("gender", ["Man", "Woman"], p.gender))}${n("age", "Age", p.birth && year - p.birth, 13, 100)}${n("height", "Height (cm)", p.height, 100, 250)}${n("weight", "Weight (kg)", p.weight, 25, 350)}</div>
    ${field(t("Goal"), select("goal", GOALS.map(([v]) => v), p.goal))}<div class="two">${field(t("Level"), select("level", LEVELS.map(([v]) => v), p.level))}${field(t("Days a week"), select("days", [1, 2, 3, 4, 5, 6, 7].map((d) => [d, d]), p.days))}</div>${field(t("Equipment"), select("equipment", EQUIPMENT.map(([v]) => [v, equipmentName(v)]), p.equipment))}${error}${btn(t("Save"))}</form>
    <small class="center">${t("Your daily calories are worked out again when you save. Your plan stays until you build a new one.")}</small>`;
} };

/** The themes of app.css. Each picture is a small app in its own colours: the attributes on it are the ones the page has. */
const COLORS = [["lime", "Green"], ["ocean", "Blue"], ["violet", "Purple"], ["orange", "Orange"], ["rose", "Pink"], ["mono", "Black and white"]];
const mode = () => document.documentElement.dataset.theme, color = () => document.documentElement.dataset.color;
const MINI = `<span class="mini-app" aria-hidden="true"><i class="m-top"></i><span class="m-card"><i></i><i></i><i class="m-btn"></i></span><span class="m-duo"><i class="m-bar"></i><i class="m-bar"></i></span><span class="m-tabs"><i></i><i></i><i></i><i></i></span></span>`;
const swatch = (kind, v, name, on, look) => `<button class="swatch ${on ? "on" : ""}" data-act="look-${kind}" data-v="${v}" aria-pressed="${on}"><span class="swatch-pic" data-theme="${look.theme}" data-color="${look.color}">${MINI}</span><b>${on ? ic("check", 18) : ""}${t(name)}</b></button>`;
const look = { tab: "profile", keep: true, html: () => top(t("Look")) + `<section class="card"><h2>${t("Dark or light")}</h2><div class="swatches two">${[["dark", "Dark"], ["light", "Light"]].map(([v, n]) => swatch("mode", v, n, v === mode(), { theme: v, color: color() })).join("")}</div></section>
  <section class="card"><h2>${t("Theme")}</h2><div class="swatches">${COLORS.map(([v, n]) => swatch("color", v, n, v === color(), { theme: mode(), color: v })).join("")}</div></section>
  <small class="center">${t("The theme changes every screen. In the squat check, red always means wrong.")}</small>` };
/** Changes the whole page at once, with a short fade where the browser can do it. */
const wear = (change) => { const now = () => { setProfile(change); setLook(change); redraw(); }; if (calm() || !document.startViewTransition) now(); else document.startViewTransition(now); };

const pref = (title, html, note = "") => `<section class="card"><b>${title}</b>${html}${note ? `<small>${note}</small>` : ""}</section>`;
const TRY = [["rest", "Rest starts"], ["over", "Rest ends"], ["set", "Set done"], ["record", "New record"], ["finish", "Workout done"], ["meal", "Meal added"], ["photo", "Photo taken"], ["water", "Water"]];
const preferences = {
  tab: "profile", keep: true,
  html() {
    const p = S.profile;
    return top(t("Preferences")) + pref(t("Language"), chips([["ar", "العربية"], ["en", "English"]], lang, "pref-lang", "fill")) + pref(t("Weights"), chips([["kg", t("Kilograms")], ["lb", t("Pounds")]], p.unit, "pref-unit", "fill"))
      + pref(t("Coach style"), chips([["friendly", t("Friendly")], ["strict", t("Strict")], ["scientific", t("Scientific")]], p.coach, "pref-coach", "fill"), t({ strict: "Short and direct, with no excuses.", scientific: "Explains the reason behind each answer." }[p.coach] ?? "Warm and encouraging."))
      + pref(t("Sounds"), chips([["on", t("On")], ["off", t("Off")]], soundOn() ? "on" : "off", "pref-sound", "fill") + (soundOn() ? `<small>${t("Tap one to hear it")}</small>${chips(TRY.map(([v, n]) => [v, t(n)]), "", "sound-try")}` : ""), t("For this device only."))
      + (hasVoice() ? pref(t("Voice in the squat check"), chips([["off", t("Off")], ["ar", "العربية"], ["en", "English"]], p.voice === false ? "off" : wanted(), "pref-voice", "fill"), `<span id="voice-note"></span>`) : "");
  },
  mount(el) {
    const note = el.querySelector("#voice-note"); if (!note) return null;
    const show = () => { note.textContent = S.profile.voice === false ? t("The app stays quiet. Messages still show on the screen.") : spoken() !== wanted() ? t("This device has no Arabic voice, so it speaks English. You can add one from the device's speech settings.") : t("It uses the voices on your device."); };
    show(); return onVoices(show);
  },
};

const a = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const pass = (name, label, auto, min = 1) => field(t(label), `<input name="${name}" type="password" required minlength="${min}" maxlength="128" autocomplete="${auto}" dir="ltr" />`);
/** The key for the coach, in the copy that runs in the browser. On a real server the key is in its settings. */
const coachAi = { tab: "profile", keep: true, html() {
  if (!local) return go("#profile", true) ?? null;
  return top(t("Coach AI")) + `<section class="card ${local.key && !local.refused ? "on" : ""}"><b>${t(!local.key ? "The coach answers with the app's own rules" : local.refused ? "Google did not accept the key" : "The coach answers with Gemini")}</b><p class="muted">${t(local.key && !local.refused ? "It also reads photos of meals and nutrition labels." : "With a free Gemini key it understands any question, and reads photos of meals and nutrition labels.")}</p>${local.key ? btn(t("Remove the key"), "key-remove", "ghost") : ""}</section>
    <form class="card" data-submit="key-save"><h2>${t(local.key ? "Use another key" : "Add your key")}</h2><ol class="muted"><li>${a("https://aistudio.google.com/apikey", t("Open Google AI Studio"))}</li><li>${t("Make a key and copy it")}</li><li>${t("Paste it here. Once is enough")}</li></ol>${field(t("The key"), `<input name="key" type="password" required minlength="20" maxlength="200" autocomplete="off" dir="ltr" />`)}${error}${btn(t("Turn on the AI"))}<small>${t("The key stays in this browser and goes only to Google. It is not in the code of the app.")}</small></form>`;
} };
const mine = { tab: "profile", keep: true, html: () => top(t("Your data")) + `<section class="card"><b>${t("It is only in this browser")}</b><p class="muted">${t("Clearing the browser's data deletes it, and another phone or browser does not see it. Download a copy to keep it.")}</p>${btn(t("Download my data"), "export", "alt", "file")}</section>
  <form class="card bad" data-submit="delete-mine"><h2 class="red">${t("Delete everything")}</h2><p class="muted">${t("Your workouts, food, chat and everything else are deleted from this browser now. There is no way back.")}</p>${error}<button class="btn danger">${t("Delete my data")}</button></form>` };
const account = local ? mine : { tab: "profile", keep: true, html: () => top(t("Account")) + `<form class="card" data-submit="password"><h2>${t("Change password")}</h2><input type="email" autocomplete="username" value="${esc(S.user.email)}" hidden />${pass("current", "Current password", "current-password")}${pass("password", "New password, 8 characters or more", "new-password", 8)}${error}${btn(t("Change password"))}<small>${t("Other devices are signed out.")}</small></form>
  <section class="card"><h2>${t("Your data")}</h2><p class="muted">${t("Download everything the app saved about you, in one file.")}</p><a class="btn alt" href="api/export" download>${ic("file", 18)}${t("Download my data")}</a></section>
  <form class="card bad" data-submit="delete-account"><h2 class="red">${t("Delete account")}</h2><p class="muted">${t("Your workouts, food, chat and everything else are deleted from the server now. There is no way back.")}</p>${pass("password", "Your password", "current-password")}${error}<button class="btn danger">${t("Delete my account")}</button></form>` };

const INFO = {
  help: ["Help", [["How do I change my plan?", "Open Workout, then the pencil. You can move days, change sets and add exercises. To start over, build a new plan."], ["How do I log a set?", "Start the workout, set the weight and reps, then tap Log set. The rest timer starts by itself."], ["How does the next weight work?", "If you reach the top of the range in every set, add 2.5 kg. If a set falls under the range, go down 5%. Otherwise stay and try for more reps."], ["How does the squat check work?", "Put the phone 2 to 3 metres away and face it. It counts your reps, checks depth and knees, and tells you what to fix. It does not judge your back."], ["A meal photo looks wrong", "Change the grams before you save, or add the meal by hand."], ["Does it work without internet?", local ? "Yes, after the first visit. Only the AI answers and photos need internet." : "Yes: workouts, food, water and sleep are saved on the phone and sent later. The coach, photos and new plans need internet."], ["Can I put it on my home screen?", "Yes. Open the browser menu and choose Add to Home screen. This needs an https address."]]],
  privacy: ["Privacy", [["What is saved", local ? "Your answers, plan, workouts, food, sleep, water, weight, pain reports and chat are saved in this browser, on your device. There is no FitMate server that gets them." : "Your account, answers, plan, workouts, food, sleep, water, weight, pain reports and chat are saved in the FitMate database of the server you use."], ["Camera", "The squat video is read on your phone. It is never recorded or uploaded. Only the score and the counts are saved."], ["The AI coach", "When the AI is on, your question and a summary of your training, food, sleep and pain are sent to Google's Gemini service. Your name and email are not sent. Google may use what it gets through a free key to improve its products, so leave private details out."], ["Meal and label photos", "They are sent to the same service to be read. FitMate does not keep them."], ["Talking to the app", "Your browser turns speech into text, and may use its own online service for it. FitMate gets only the text."], ["Your rights", local ? "You can download all your data or delete it from the Your data page, at any time." : "You can download all your data or delete your account from the Account page, at any time."]]],
  terms: ["Terms", [["Who it is for", "People of 13 years or more. Under 18, train with someone who knows how."], ["Not medical advice", "FitMate helps with training and food. It does not diagnose or treat. Ask a doctor before you start if you have an illness, an injury or you are pregnant."], ["Your safety", "Stop when something hurts. Use a weight you control, and a spotter for heavy lifts."], ["Estimates", "Calories, portions, AI answers and squat scores can be wrong. Check them with your own judgement."], ["Your account", "Keep your password to yourself. Do not use the app to harm others or to break its server."]]],
};
const info = { guest: true, setup: true, html(k) {
  const id = INFO[k] || k === "about" ? k : "help";
  const tabs = `<div class="seg">${[["help", "Help"], ["privacy", "Privacy"], ["terms", "Terms"], ["about", "About"]].map(([x, l]) => `<button class="chip ${x === id ? "on" : ""}" data-act="info" data-v="${x}" aria-pressed="${x === id}">${t(l)}</button>`).join("")}</div>`;
  if (id === "about") return top(t("About")) + tabs + `<section class="card"><b>FitMate v2</b><p class="muted">${t("A graduation project: workouts, food, recovery and a coach in one app, with a squat check that runs on your phone.")}</p></section>
    <section class="card"><b>${t("The squat check")}</b><p class="muted">${t("It uses MediaPipe Pose to read the body, then a small model trained on the squat recordings of AttentiveSkel-3D, together with rules for depth and knees.")}</p></section>
    <section class="card"><b>${t("Thanks to")}</b><p class="muted" dir="ltr">${a("https://repdb.co", "Exercise data by RepDB (repdb.co)")}<br><bdi>${t("Videos")}: Goulart, ${a("https://wger.de", "wger.de")}, ${a("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}</bdi><br>Body drawing: react-native-body-highlighter, MIT, © 2022 ELABBASSI Hicham<br>Cairo and Inter fonts, SIL Open Font License 1.1</p></section>`;
  const [title, list] = INFO[id];
  return top(t(title)) + tabs + list.map(([q, x]) => `<section class="card" style="gap:4px"><b>${t(q)}</b><p class="muted">${t(x)}</p></section>`).join("") + (id === "help" && S.user ? btn(t("Ask the coach"), "#coach", "", "chat") : "");
} };
export const screens = { profile, answers, look, preferences, account, info, "coach-ai": coachAi };

const mark = (v, b) => { for (const c of b.parentElement.children) { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); } };
const leave = () => { forget(); go("#login", true); };
export const actions = {
  "answers": (_, f) => submit(f, async (d) => {
    const old = S.profile, p = { gender: d.gender, birth: year - Math.round(+d.age), height: +d.height, weight: +d.weight, goal: d.goal, level: d.level, days: +d.days, equipment: d.equipment };
    const plan = ["goal", "level", "days", "equipment"].some((k) => p[k] !== old[k]), body = ["gender", "birth", "height", "weight", "goal", "days"].some((k) => p[k] !== old[k]), weight = p.weight !== old.weight;
    setProfile({ ...p, name: d.name.trim(), ...(body && { target: dailyTarget(p) }) });
    if (weight) setWeight(iso(), p.weight);
    toast(t("Saved"), "saved"); go("#profile", true);
    if (plan && (await ask(t("Build a new plan?"), t("Your answers changed. You see the new plan before it replaces the old one."), t("Build my plan")))) go("#new-plan");
  }),
  "pref-lang": async (v) => { if (v === lang) return; setProfile({ lang: v }); await flush(); setLook({ lang: v }); },
  "look-mode": (v) => wear({ theme: v }),
  "look-color": (v) => wear({ color: v }),
  "pref-unit": (v, b) => { setProfile({ unit: v }); mark(v, b); },
  "pref-coach": (v) => { setProfile({ coach: v }); redraw(); },
  "pref-sound": (v) => { setSound(v === "on"); play("saved"); redraw(); },
  "sound-try": (v) => play(v),
  "pref-voice": (v) => { setProfile(v === "off" ? { voice: false } : { voice: true, voiceLang: v }); redraw(); if (v !== "off") saySample(); },
  "info": (v) => go("#info/" + v, true),
  "password": (_, f) => submit(f, async (d) => { await api("POST", "auth/password", { current: d.current, password: d.password }); f.reset(); toast(t("Your password was changed"), "saved"); }),
  "delete-account": (_, f) => submit(f, async (d) => { if (!(await ask(t("Delete your account?"), t("Everything is deleted and cannot come back."), t("Delete my account"), { danger: true }))) return; await api("POST", "auth/delete", { password: d.password }); forget(); toast(t("Your account was deleted")); go("#welcome/1", true); }),
  "key-save": (_, f) => submit(f, async (d) => { local.key = (await api("POST", "ai-key", { key: d.key })).key; toast(t("The coach's AI is on"), "saved"); go("#coach"); }),
  "key-remove": () => { local.key = ""; toast(t("Deleted")); redraw(); },
  "export": async () => {
    await flush();
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([JSON.stringify(await api("GET", "export"), null, 2)], { type: "application/json" })); link.download = "fitmate.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  },
  "delete-mine": (_, f) => submit(f, async () => { if (!(await ask(t("Delete everything?"), t("Everything is deleted and cannot come back."), t("Delete my data"), { danger: true }))) return; await api("POST", "wipe", {}); forget(); local.key = ""; toast(t("Your data was deleted")); go("#welcome/1", true); }),
  "logout": async () => {
    await flush();
    if (S.queue.length && !(await ask(t("Sign out now?"), t("{n} are not sent yet and will be lost. Connect to the internet first to keep them.", { n: count("change", S.queue.length) }), t("Sign out"), { danger: true }))) return;
    try { await api("POST", "auth/logout"); } catch (e) { if (e.code === "offline") return toast(t("Signing out needs internet")); }
    leave();
  },
};
