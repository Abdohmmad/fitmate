/** The squat check with the camera, and its result. */
import { S, saveCheck, setProfile, uid } from "../store.js";
import { AI_CHECK, EX } from "../exercises.js";
import { count, num, t } from "../i18n.js";
import { btn, esc, ic, iconBtn, ring, row, squatArt, toast, top } from "../ui.js";
import { FormCheck, playRep } from "../form-check.js";
import { Coach, hush, sayOn, sayStart } from "../voice.js";
import { playMotion, motionData, depthChart, deeperThan } from "../motion.js";
import { confetti, pop, buzz, calm, paint } from "../fx.js";
import { play } from "../sound.js";
import { go, redraw } from "../nav.js";
import { rowsOf, setDone, stayAwake } from "./log.js";

let result = null, active = null; // the last check, kept in memory for the result screen
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const formCheck = {
  cls: "cam-on", keep: true,
  html: (ex) => top(AI_CHECK.has(ex) ? EX[ex].name : t("Squat check"), { left: iconBtn("close", "back", t("Close")), right: iconBtn("flip", "cam-flip", t("Switch camera")) })
    + `<div class="cam" dir="ltr"><canvas aria-label="${t("Live camera picture")}"></canvas><span class="flash"></span><i class="corner"></i><i class="corner"></i><i class="corner"></i><i class="corner"></i>
      <span class="pill live-t" hidden><span id="time">00:00</span></span><span class="pill count" hidden><b id="reps">0</b><small>${t("Reps")}</small></span><button class="pill mute" data-act="speak" aria-pressed="${S.profile.voice !== false}" aria-label="${t("Spoken feedback")}" hidden>${ic(S.profile.voice !== false ? "sound" : "mute", 20)}</button>
      <div class="cam-start" dir="auto"><canvas class="cam-figure" data-clip="squat" aria-hidden="true"></canvas><h2 id="cam-title">${t("Check your squat")}</h2><p id="cam-text">${t("Put the phone 2 to 3 metres away and face the camera. Your whole body should be in the picture.")}</p><button class="btn" id="cam-go">${t("Open the camera")}</button></div></div>
    <div class="say" role="status" aria-live="polite" hidden></div><small class="center" style="padding:0 18px">${t("The video stays on this device. Nothing is recorded or uploaded.")}</small>
    <button class="stop" hidden><i></i>${t("Stop and see the result")}</button>`,
  mount(el, ex, sid) {
    const $ = (q) => el.querySelector(q), cam = $(".cam"), figure = playMotion($(".cam-figure"), "squat", { small: true }), flash = $(".flash"), say = $(".say"), start = $(".cam-start"), goBtn = $("#cam-go");
    let last = "", check = null, finished = false, reps = 0, sleep = null;
    const coach = new Coach();
    const update = (u) => {
      coach.update(u); // out loud: the phone is 2 to 3 metres away
      if (u.reps > reps) {
        reps = u.reps; buzz(40); pop($("#reps")); if (S.profile.voice !== false) play(u.tone === "bad" ? "miss" : "rep"); // the button in the picture makes the whole check quiet
        if (!calm()) flash.animate([0.5, 0].map((opacity) => ({ opacity, background: u.tone === "bad" ? "#ff6b6b" : paint("good") })), { duration: 520, easing: "ease-out" });
      }
      $("#reps").textContent = u.reps; $("#time").textContent = clock(u.seconds);
      cam.className = "cam " + (u.tone || "");
      if (u.message + u.tone !== last) { // only when it changes, so a screen reader is not flooded
        last = u.message + u.tone;
        say.className = "say " + (u.tone || "");
        say.innerHTML = ic(u.tone === "bad" ? "alert" : u.tone === "warn" ? "info" : "check") + `<span>${esc(u.message)}</span>`;
      }
    };
    const ERR = { NotAllowedError: "The camera is blocked. Allow it from the icon next to the page address, then try again.", NotFoundError: "No camera was found on this device.", NotReadableError: "Another app is using the camera. Close it, then try again.", insecure: "Phones allow the camera only on a secure (https) address. Start the server with the phone option and open the https link." };
    goBtn.addEventListener("click", async () => {
      sayStart(); // inside the tap: phones only let a page speak after one
      goBtn.disabled = true; goBtn.textContent = t("Loading…");
      check = active = new FormCheck($("canvas"), update);
      try {
        await check.start((p) => { goBtn.textContent = p < 100 ? `${t("Loading…")} ${p}%` : t("Starting…"); });
        if (check.stopped) return;
        start.hidden = true; figure.stop(); sleep = stayAwake();
        for (const q of [".live-t", ".count", ".mute", ".say", ".stop"]) $(q).hidden = false;
      } catch (e) {
        console.error(e); check.stop();
        $("#cam-title").textContent = t("The camera did not start");
        $("#cam-text").textContent = t(ERR[e.name] ?? ERR[e.message] ?? "The model did not finish loading. Check your internet, then try again.");
        goBtn.disabled = false; goBtn.textContent = t("Try again");
      }
    });
    $(".stop").addEventListener("click", () => { finished = true; hush(); shown = 0; result = { ...check.stop(), ex: AI_CHECK.has(ex) ? ex : "squat", sid }; go("#form-result", true); });
    return () => { if (!finished) check?.stop(); sleep?.(); figure.stop(); hush(); active = null; };
  },
};

let shown = 0;
const WHY = { shallow: "You did not go low enough for a rep to count.", feet: "A foot left the floor.", lost: "Your legs left the picture.", no_drop: "Your hips did not drop.", no_stand: "You did not stand up fully between reps." };
const formResult = {
  cls: "glow", keep: true,
  html() {
    const s = result;
    if (!s) return top(t("Result")) + `<div class="stage">${squatArt()}</div><h2 class="center">${t("No squat to show yet")}</h2><p class="center muted">${t("Do a few squats in front of the camera and your score shows here.")}</p>${btn(t("Open the camera"), "#form-check", "", "camera")}`;
    const again = `#form-check/${s.ex}${s.sid ? "/" + s.sid : ""}`, why = (x) => t(WHY[x] ?? "I did not see a full squat.");
    if (!s.total) return top(t("Result")) + `<div class="stage">${squatArt()}</div><section class="card bad"><h2 class="red">${t("No reps counted")}</h2><p>${why(s.missed.at(-1))}</p></section>${row("camera", t("Face the camera"), t("2 to 3 metres away, with your feet in the picture"))}${row("gym", t("One full squat at a time"), t("Stand tall, go down until your thighs are parallel, stand up"))}<span class="push"></span>${btn(t("Try again"), again, "", "camera")}${btn(t("Watch the correct way"), "#exercise/squat", "alt")}`;
    shown = Math.min(shown, s.total - 1);
    const rep = s.reps[shown], ok = s.score != null && s.score >= 80, none = s.score == null, of = (k, n) => t("{a} of {b} reps", { a: k, b: n }), heavy = s.ex !== "bodyweight-squat";
    return top(t("Result")) + `<div class="duo"><div class="stage"><canvas id="you" role="img" aria-label="${t("Your rep {n}", { n: shown + 1 })}"></canvas><span class="tag ${rep.result === "bad" ? "bad" : rep.result === "good" ? "" : "off"}">${t("Rep {a} of {b}", { a: shown + 1, b: s.total })}</span></div><div class="stage"><canvas id="ref" role="img" aria-label="${t("A correct squat")}"></canvas><span class="tag off">${t("A correct squat")}</span></div></div>
      ${s.total > 1 ? `<div class="rep-chips">${s.reps.map((r, k) => `<button class="${r.result} ${k === shown ? "on" : ""}" data-act="show-rep" data-v="${k}" aria-label="${t("Rep {n}", { n: k + 1 })}: ${t(r.result === "good" ? "correct" : r.result === "bad" ? "needs fixing" : "not scored")}">${k + 1}</button>`).join("")}</div>` : ""}
      <section class="card score ${none ? "" : ok ? "on" : "bad"}">${ring((s.score ?? 0) / 100, s.score ?? "–", ok ? "" : "bad")}<div><h2 class="${none ? "" : ok ? "lime" : "red"}">${t(none ? "Not scored" : ok ? "Excellent squat!" : s.score >= 50 ? "Almost there" : "Needs fixing")}</h2><p class="muted">${none ? t("You stood sideways, so your knees could not be judged.") : t("{a} of {b} reps were correct.", { a: s.good, b: s.judged })}</p></div></section>
      ${s.shallow ? row("alert", t("Not deep enough"), `${of(s.shallow, s.total)}. ${t("Lower your hips a little more")}`, null, { tone: "amber" }) : row("check", t("Depth"), t("Low enough on every rep"))}
      <section class="card" id="depth-card" hidden><h2>${t("Your depth against real squats")}</h2><div id="depth"></div><small id="depth-text"></small></section>
      ${s.valgus ? row("alert", t("Knees caving in"), `${of(s.valgus, s.kneesSeen)}. ${t("Push your knees out over your toes")}`, null, { tone: "red" }) : s.kneesSeen ? row("check", t("Knees"), s.kneesSeen < s.total ? t("Good on the {n} reps that faced the camera", { n: s.kneesSeen }) : t("Tracked over your toes")) : row("info", t("Knees"), t("Face the camera to check them"), null, { tone: "muted" })}
      ${s.missed.length ? row("info", t("{n} tries not counted", { n: s.missed.length }), why(s.missed.at(-1)), null, { tone: "muted" }) : ""}
      ${s.lean ? row("info", t("Leaning far forward"), `${of(s.lean, s.total)}. ${t("Lift your chest. This does not change your score")}`, null, { tone: "amber" }) : row("info", t("Back"), t("Not scored. The check covers depth and knees"), null, { tone: "muted" })}
      ${none ? "" : `<div class="card tipbox"><span class="lime">${ic("bulb")}</span><div><b>${t(!heavy ? (ok ? "Ready to add a dumbbell" : "Slow down and repeat") : ok ? "Your form is ready for more weight" : "Keep the weight light")}</b><br><small>${t(ok ? "Reach the top of your rep range first." : "Until every rep looks right.")}</small></div></div>`}
      ${btn(s.sid ? t("Save {reps} to my workout", { reps: count("rep", s.total) }) : t("Save the result"), "save-check")}${btn(t(ok ? "Do another set" : "Try again"), again, "alt", "camera")}`;
  },
  mount(el) {
    const c = el.querySelector("#you"); if (!c) return null;
    const rep = result.reps[shown], you = playRep(c, rep), ref = playMotion(el.querySelector("#ref"), "squat", { interactive: true });
    if (result.score >= 80 && el.className) { confetti(); play("record"); }
    motionData().then(({ dataset: d }) => {
      const all = d.Squat.depths, card = el.querySelector("#depth-card");
      if (!Number.isFinite(rep.minFold)) return;
      card.hidden = false; card.querySelector("#depth").innerHTML = depthChart(all, [rep.minFold]);
      card.querySelector("#depth-text").textContent = t("Rep {a} went deeper than {b}% of {c} correct squats in the dataset.", { a: shown + 1, b: num(deeperThan(all, rep.minFold)), c: all.length });
    }).catch(() => {});
    return () => { you(); ref.stop(); };
  },
};
export const screens = { "form-check": formCheck, "form-result": formResult };

export const actions = {
  "speak": (_, b) => { const on = S.profile.voice === false; setProfile({ voice: on }); b.setAttribute("aria-pressed", on); b.innerHTML = ic(on ? "sound" : "mute", 20); if (on) sayOn(); else hush(); },
  "cam-flip": () => active?.flip().catch(() => toast(t("There is no second camera"))),
  "show-rep": (v) => { shown = +v; redraw(); },
  "save-check": () => {
    const s = result; result = null;
    saveCheck({ id: uid(), ex: s.ex, at: Date.now(), reps: s.total, judged: s.judged, good: s.good, valgus: s.valgus, shallow: s.shallow, lean: s.lean, score: s.score });
    const open = s.sid && S.sessions.find((x) => x.id === s.sid && x.status === "in_progress"), x = open?.exs.find((y) => y.ex === s.ex), r = x && rowsOf(open, x).find((y) => !y.done);
    if (!r) { toast(t("Result saved"), "saved"); return go("#progress", true); }
    const heavy = !["bodyweight-squat"].includes(s.ex) && !r.kg;
    if (heavy) { r.reps = s.total; r.score = s.score; toast(t("Write the weight, then log the set"), "saved"); return go(`#log/${open.id}/${open.exs.indexOf(x)}`, true); }
    toast(t("Set saved: {reps}", { reps: count("rep", s.total) }));
    return go(setDone(open, x, r, { reps: s.total, score: s.score }), true);
  },
};
