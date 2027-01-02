/**
 * The spoken coach of the camera check. The phone is 2 to 3 metres away, so the person hears
 * whether the rep was right, what was wrong with it and how to fix it.
 *
 * It uses the voices already on the device (Web Speech API): nothing to download, and it speaks
 * Egyptian Arabic or English. A device with no Arabic voice falls back to English.
 */
import { S } from "./store.js";

/* The fix comes before the reason, so it is heard even if a quick next rep cuts the sentence.
   full = the first time a mistake is made; short = the same mistake again, it must fit between two reps */
const LINES = {
  ar: {
    code: "ar-EG",
    start: "ارجع خطوتين لورا، وخلي وشك للكاميرا.",
    sample: "العدة اتحسبت، بس مش صح. انزل تحت أكتر.",
    on: "الصوت شغال.",
    ready: "جاهز. ابدأ.",
    good: (n) => `${n}`,
    fixed: (n) => `${n}. كده صح.`,
    bad: (n, why) => `العدة ${n} اتحسبت، بس مش صح. ${why}`,
    again: (n, fix) => `${n}. مش صح. ${fix}`,
    missed: (why) => `العدة دي متحسبتش. ${why}`,
    and: " و",
    faults: {
      valgus: ["افتح رجلك، ركبك دخلت لجوه.", "افتح ركبك لبره"],
      shallow: ["انزل تحت أكتر، منزلتش كفاية.", "انزل تحت أكتر"],
      lean: ["انصب نفسك، ضهرك مايل لقدام أوي.", "انصب نفسك"],
    },
    why: {
      shallow: "انزل تحت أكتر.",
      no_drop: "وسطك منزلش. انزل بوسطك لتحت.",
      feet: "رجلك اترفعت من على الأرض. ثبت رجليك.",
      no_stand: "اقف مفرود للآخر بعد كل عدة.",
      lost: "رجلك خرجت من الصورة. ارجع لورا شوية.",
    },
    live: { valgus: "افتح ركبك." },
    hints: {
      wait: "اقف مفرود وثابت عشان نبدأ.",
      none: "مش شايفك. اقف قدام الكاميرا.",
      legs: "ارجع لورا لحد ما رجلك تبان.",
      face: "لف وخلي وشك للكاميرا.",
    },
  },
  en: {
    code: "en-US",
    start: "Take two steps back and face the camera.",
    sample: "Counted, but not correct. Go lower.",
    on: "Voice is on.",
    ready: "Ready. Start.",
    good: (n) => `${n}`,
    fixed: (n) => `${n}. That's right.`,
    bad: (n, why) => `Rep ${n} counted, but it was not correct. ${why}`,
    again: (n, fix) => `${n}. Not correct. ${fix}`,
    missed: (why) => `That one was not counted. ${why}`,
    and: " and ",
    faults: {
      valgus: ["Push your knees out, they caved in.", "push your knees out"],
      shallow: ["Go lower, that was not deep enough.", "go lower"],
      lean: ["Lift your chest, you leaned too far forward.", "lift your chest"],
    },
    why: {
      shallow: "Go lower.",
      no_drop: "Your hips did not drop. Sit down into it.",
      feet: "A foot left the floor. Keep both feet down.",
      no_stand: "Stand up fully after each rep.",
      lost: "Your legs left the picture. Step back a little.",
    },
    live: { valgus: "Knees out." },
    hints: {
      wait: "Stand tall and still to start.",
      none: "I can't see you. Step in front of the camera.",
      legs: "Step back until your feet are in the picture.",
      face: "Turn to face the camera.",
    },
  },
};

const synth = window.speechSynthesis;
let arabicFailed = false;
const voicesOf = (lang) => (synth?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith(lang));

export const wanted = () => (S.profile.voiceLang === "en" ? "en" : "ar");
/** The language that will really be heard. The voice list can still be empty: then trust the device. */
export const spoken = () => (wanted() === "ar" && (arabicFailed || (synth?.getVoices().length && !voicesOf("ar").length)) ? "en" : wanted());
export const hasVoice = () => !!synth;
export const onVoices = (fn) => { synth?.addEventListener?.("voiceschanged", fn); return () => synth?.removeEventListener?.("voiceschanged", fn); };

let current = null, timer = 0;      // `current` also keeps the utterance alive (Chrome drops it otherwise)
export function hush() { clearTimeout(timer); current = null; synth?.cancel(); }

/** build(lines) returns the text, so the same sentence can be repeated in English if Arabic fails. */
export function speak(build, priority = 1) {
  if (!synth || S.profile.voice === false) return;
  const lang = spoken(), L = LINES[lang], u = new SpeechSynthesisUtterance(build(L));
  const list = voicesOf(lang);
  u.voice = list.find((v) => v.lang.replace("_", "-") === L.code) ?? list.find((v) => v.default) ?? list[0] ?? null;
  u.lang = u.voice?.lang ?? L.code; u.rate = 1.15;
  const me = (current = { u, priority });
  const done = () => { if (current === me) current = null; };
  u.onend = done;
  u.onerror = (e) => {
    const retry = current === me && lang === "ar" && /language-unavailable|voice-unavailable|synthesis-failed/.test(e.error);
    done();
    if (retry) { arabicFailed = true; speak(build, priority); }
  };
  clearTimeout(timer);
  // Chrome can lose a sentence that is queued in the same moment as cancel()
  if (synth.speaking || synth.pending) { synth.cancel(); timer = setTimeout(() => synth.speak(u), 60); } else synth.speak(u);
}

export const sayStart = () => speak((l) => l.start, 0);
export const saySample = () => speak((l) => l.sample);
export const sayOn = () => speak((l) => l.on);

/** Decides what is worth saying, and when. One per camera session. */
export class Coach {
  constructor() { this.told = new Set(); this.wrong = false; this.hint = null; this.lastHint = {}; this.begun = false; this.liveSaid = false; }

  /** u is what FormCheck sends for every frame. */
  update({ rep, missed, hint, ready, active }, now = performance.now()) {
    if (rep) return this.rep(rep);
    if (missed) { this.liveSaid = false; this.wrong = true; return speak((l) => l.missed(l.why[missed] ?? ""), 2); }
    if (!active) this.liveSaid = false;
    // knees caving in: said once, while there is still time to fix it
    if (hint === "valgus" && !this.liveSaid) { this.liveSaid = true; if (current?.priority === 2) return; return speak((l) => l.live.valgus, 1); }
    if (ready && !this.begun && !hint) { this.begun = true; return speak((l) => l.ready, 1); }
    this.position(hint, now);
  }

  rep({ n, errors, tips = [] }) {
    this.liveSaid = false; this.begun = true;
    const faults = [...errors, ...(errors.length ? [] : tips)];
    if (!faults.length) {
      if (current?.priority === 2) return;            // never cut a correction to say a number
      const fixed = this.wrong; this.wrong = false;
      return speak((l) => (fixed ? l.fixed(n) : l.good(n)), 1);
    }
    const fresh = faults.filter((f) => !this.told.has(f));
    faults.forEach((f) => this.told.add(f));
    if (!errors.length) return speak((l) => `${n}. ${l.faults[faults[0]][fresh.length ? 0 : 1]}`, 2); // a tip: the rep itself was fine
    this.wrong = true;
    speak((l) => (fresh.length ? l.bad(n, faults.map((f) => l.faults[f][0]).join(" ")) : l.again(n, faults.map((f) => l.faults[f][1]).join(l.and))), 2);
  }

  /** Where to stand. Only when the problem lasts, and not again and again. */
  position(hint, now) {
    if (hint !== this.hint) { this.hint = hint; this.since = now; }
    if (!["wait", "none", "legs", "face"].includes(hint) || current) return;
    if (now - this.since < (hint === "wait" ? 2500 : 1200) || now - (this.lastHint[hint] ?? -Infinity) < 8000) return;
    this.lastHint[hint] = now;
    speak((l) => l.hints[hint], 0);
  }
}
