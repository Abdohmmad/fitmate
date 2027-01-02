/** The coach chat, talking instead of typing, and what the coach remembers. */
import { S, api, flush, local, openSession, recoveryOn, save, saveSession, setRecovery, uid } from "../store.js";
import { EX } from "../exercises.js";
import { iso, understand } from "../logic.js";
import { count, lang, t } from "../i18n.js";
import { ask, btn, chips, empty, esc, ic, iconBtn, toast, top } from "../ui.js";
import { W } from "../units.js";
import { go, redraw } from "../nav.js";
import { calm } from "../fx.js";
import { play } from "../sound.js";
import { canListen, listen } from "../listen.js";
import { why } from "./start.js";
import { nextSet } from "./log.js";

const LINKS = { start_workout: ["Open today's workout", "#split"], my_plan: ["Open my plan", "#split"], new_plan: ["Build a new plan", "#new-plan"], camera: ["Open the camera", "#form-check"], log_meal: ["Add food", "#add-food"], meal_ideas: ["Meals that fit today", "#meals"], recovery: ["Sleep and water", "#recovery"], report_pain: ["Say where it hurts", "#pain"], progress: ["My progress", "#progress"] };
let waiting = ""; // the question that is being answered
const bubble = (m, cls = "") => `<div class="msg ${m.from_} ${cls}" dir="auto">${esc(m.text).replaceAll("\n", "<br>")}${m.pain && m.from_ === "coach" ? `<small class="note">${t("This is not medical advice. See a doctor if the pain is strong or does not go away.")}</small>` : ""}${LINKS[m.action] ? `<button class="btn small" data-go="${LINKS[m.action][1]}">${t(LINKS[m.action][0])}</button>` : ""}</div>`;
const down = () => scrollTo({ top: document.body.scrollHeight, behavior: calm() ? "auto" : "smooth" });

async function tell(text) {
  text = text.trim();
  if (!text || waiting) return;
  waiting = text; play("sent");
  if (!location.hash.startsWith("#coach")) go("#coach"); else redraw();
  down();
  try {
    await flush(); // the coach reads the newest workouts and meals
    const { messages, memories } = await api("POST", "chat", { text, day: iso(), lang });
    S.chat.push(...messages); S.chat = S.chat.slice(-60); S.memories = memories; save(); play("reply");
  } catch (e) { if (!e.code) console.error(e); toast(why(e), "wrong"); lost = text; }
  waiting = "";
  if (location.hash.startsWith("#coach")) { redraw(); down(); const box = document.querySelector(".ask input"); if (box) { box.value = lost; lost = ""; if (matchMedia("(pointer:fine)").matches) box.focus({ preventScroll: true }); } }
}
let lost = ""; // text that could not be sent goes back into the box

const coach = {
  tab: "coach", keep: true,
  html: () => `<header class="head"><div class="grow"><h1>${t("Your coach")}</h1><small>${t(S.chat.findLast((m) => m.from_ === "coach")?.ai === false ? "Answering with the app's own rules" : "Training, food, sleep and recovery")}</small></div>${iconBtn("book", "#memories", t("What the coach remembers"), "sq")}${iconBtn("sliders", "#preferences", t("Preferences"), "sq")}</header>
    ${local && (!local.key || local.refused) ? `<button class="row" data-go="#coach-ai">${ic("bolt")}<span class="grow"><b>${t(local.refused ? "Google did not accept the key" : "Turn on the AI")}</b><small>${t(local.refused ? "Add a new one to get AI answers again" : "Add a free Gemini key once, and the coach understands any question")}</small></span>${ic("next", 18)}</button>` : ""}<div class="msgs" aria-live="polite">${S.chat.length || waiting ? "" : `<div class="msg">${t("Hi {name}. I can see your plan, workouts, food and sleep. What do you need today?", { name: esc(S.user.name.split(" ")[0]) })}</div>`}${S.chat.map((m) => bubble(m)).join("")}${waiting ? `<div class="msg me pop-in" dir="auto">${esc(waiting)}</div><div class="msg typing pop-in" aria-label="${t("The coach is writing")}"><i></i><i></i><i></i></div>` : chips([t("What should I train today?"), t("What can I eat now?"), t("Something hurts")], [], "coach-ask")}</div>
    <form class="ask" data-submit="coach-send">${canListen() ? iconBtn("mic", "#voice", t("Talk"), "sq") : ""}<input name="t" maxlength="1000" aria-label="${t("Write to your coach")}" placeholder="${t("Write to your coach")}" autocomplete="off" /><button class="ibtn sq pri" aria-label="${t("Send")}" ${waiting ? "disabled" : ""}>${ic("send")}</button></form>`,
  mount: () => { if (S.chat.length > 2) scrollTo(0, document.body.scrollHeight); },
};

const voice = {
  keep: true, cls: "center",
  html: () => top(t("Talk")) + `<button class="voice" id="mic" aria-label="${t("Listen again")}">${ic("mic", 64)}</button><h2 class="lime" id="state" role="status">${t("Listening…")}</h2><p class="heard" id="heard" dir="auto"></p><span class="push"></span>
    <section class="card start"><b>${t("You can say")}</b><small>${openSession() ? t("“85 kilos 8 reps” logs your next set") : t("Start a workout, then “85 kilos 8 reps” logs a set")}</small><small>${t("“I drank 500 ml of water” or “I slept 7 hours”")}</small><small>${t("Anything else goes to your coach")}</small></section><small>${t("Your browser turns speech into text, and may use its own online service for that.")}</small>`,
  mount(el) {
    const $ = (q) => el.querySelector(q); let stop = null;
    const begin = () => {
      stop?.(); $("#heard").textContent = ""; $("#state").textContent = t("Listening…"); $("#mic").classList.add("live");
      try {
        stop = listen({
          onText(text, final) { $("#heard").textContent = text; if (final) { stop = null; act(text, $); } },
          onEnd(error) { $("#mic").classList.remove("live"); if (!$("#heard").textContent || error) $("#state").textContent = t({ "not-allowed": "The microphone is blocked. Allow it from the browser settings", network: "Speech needs internet", "audio-capture": "No microphone was found" }[error] ?? "I did not hear anything. Tap to try again"); },
        });
      } catch { $("#state").textContent = t("Speech does not work in this browser"); }
    };
    if (!canListen()) $("#state").textContent = t("Speech does not work in this browser"); else begin();
    $("#mic").addEventListener("click", begin);
    return () => stop?.();
  },
};
function act(text, $) {
  const x = understand(text), say = (s) => { $("#state").textContent = s; };
  if (x?.water) { setRecovery(iso(), { water: Math.min(15000, recoveryOn(iso()).water + x.water) }); play("water"); return say(t("{n} ml of water logged", { n: x.water })); }
  if (x?.sleep) { setRecovery(iso(), { sleep: x.sleep }); play("saved"); return say(t("Sleep logged: {h}", { h: count("hour", x.sleep) })); }
  if (x?.set) {
    const s = openSession(), to = s && nextSet(s);
    if (!to) return say(t(s ? "Every set is done. Add a set first" : "Start a workout first, then say your set"));
    if (x.set.kg != null) to.row.kg = Math.round(x.set.kg * 100) / 100;
    Object.assign(to.row, { reps: Math.min(2000, Math.max(1, x.set.reps)), done: true, at: Date.now(), id: to.row.id ?? uid() });
    saveSession(s); play("set");
    return say(t("Logged: {name}, {set}", { name: EX[to.ex].name, set: `${to.row.kg ? W(to.row.kg) + " × " : ""}${count("rep", to.row.reps)}` }));
  }
  return tell(text);
}

const memories = { keep: true, html: () => top(t("What the coach remembers")) + `<p class="muted">${t("Lasting things you told the coach. They are used in every answer. Delete anything you like.")}</p>`
  + (S.memories.map((m) => `<div class="row"><span class="grow" dir="auto">${esc(m.fact)}</span>${iconBtn("trash", "memory-remove:" + m.id, t("Delete"), "plain")}</div>`).join("") || empty("book", t("Nothing yet"), t("For example: “I train in the morning” or “I don't eat fish”.")))
  + `<form class="reply" data-submit="memory-add"><input name="fact" required maxlength="300" aria-label="${t("Add a fact")}" placeholder="${t("Add a fact")}" autocomplete="off" /><button class="btn small">${t("Add")}</button></form>${S.chat.length ? btn(t("Delete the whole chat"), "chat-clear", "danger") : ""}` };
export const screens = { coach, voice, memories };

const online = async (work) => { try { await work(); } catch (e) { toast(why(e), "wrong"); } redraw(); };
export const actions = {
  "coach-send": (_, form) => { const v = form.elements.t.value; form.reset(); tell(v); },
  "coach-ask": (v) => tell(v),
  "memory-add": (_, f) => online(async () => { S.memories = (await api("POST", "memories", { fact: f.elements.fact.value })).memories; save(); play("saved"); }),
  "memory-remove": (v) => online(async () => { S.memories = (await api("DELETE", "memories/" + v)).memories; save(); }),
  "chat-clear": async () => { if (await ask(t("Delete the whole chat?"), t("What the coach remembers stays until you delete it."), t("Delete"), { danger: true })) online(async () => { await api("DELETE", "chat"); S.chat = []; save(); }); },
};
