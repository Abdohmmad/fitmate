/**
 * The short sounds of the app. They are made in the browser from a few notes, so there is nothing to
 * download and they work without internet. Only things that start, end, get saved or go wrong have one:
 * moving between screens stays quiet.
 *
 * A note is [pitch in Hz, when it starts, how long it lasts, how loud, the pitch it slides to]. Times are in seconds.
 * Nothing is lower than 300 Hz, because a phone speaker cannot play it.
 */
export const SOUNDS = {
  // the workout
  start: [[392, 0, 0.14, 0.3], [523, 0.11, 0.14, 0.3], [659, 0.22, 0.14, 0.32], [784, 0.33, 0.4, 0.36]],
  set: [[659, 0, 0.12, 0.34], [988, 0.08, 0.28, 0.36]],
  off: [[587, 0, 0.1, 0.24], [440, 0.07, 0.18, 0.24]],
  rest: [[784, 0, 0.16, 0.28], [587, 0.14, 0.18, 0.28], [392, 0.28, 0.42, 0.34]],
  tick: [[784, 0, 0.1, 0.34]],
  over: [[1047, 0, 0.16, 0.55], [1319, 0.13, 0.16, 0.55], [1568, 0.26, 0.5, 0.6], [1047, 0.62, 0.16, 0.55], [1319, 0.75, 0.16, 0.55], [1568, 0.88, 0.7, 0.6]],
  record: [[523, 0, 0.14, 0.3], [659, 0.09, 0.14, 0.3], [784, 0.18, 0.14, 0.32], [1047, 0.27, 0.5, 0.36], [1319, 0.38, 0.55, 0.26]],
  finish: [[392, 0, 0.16, 0.32], [523, 0.13, 0.16, 0.32], [659, 0.26, 0.16, 0.32], [784, 0.39, 0.3, 0.36], [659, 0.6, 0.14, 0.3], [1047, 0.74, 0.9, 0.34], [784, 0.74, 0.9, 0.2], [659, 0.74, 0.9, 0.16]],
  rep: [[1175, 0, 0.12, 0.34]],
  miss: [[392, 0, 0.2, 0.42, 311]],
  // food and water
  photo: [[2600, 0, 0.04, 0.3, 700], [1900, 0.08, 0.05, 0.3, 500]],
  found: [[880, 0, 0.12, 0.28], [1109, 0.08, 0.12, 0.28], [1319, 0.16, 0.34, 0.32]],
  meal: [[698, 0, 0.14, 0.34], [880, 0.1, 0.14, 0.34], [1397, 0.2, 0.32, 0.3]],
  water: [[420, 0, 0.1, 0.36, 1250], [520, 0.13, 0.13, 0.36, 1600]],
  // the rest of the app
  sent: [[520, 0, 0.12, 0.22, 940]],
  reply: [[880, 0, 0.1, 0.22], [1175, 0.08, 0.24, 0.24]],
  saved: [[784, 0, 0.1, 0.26], [1047, 0.07, 0.26, 0.28]],
  tap: [[988, 0, 0.05, 0.18]],
  gone: [[620, 0, 0.2, 0.28, 310]],
  wrong: [[370, 0, 0.16, 0.4], [311, 0.14, 0.28, 0.42]],
};
export const lengthOf = (name) => Math.max(...SOUNDS[name].map(([, at, long]) => at + long));

/** Puts the notes of one sound on an audio context, starting at a time of its clock. */
export function sing(c, name, from) {
  for (const [pitch, at, long, loud, to = pitch] of SOUNDS[name]) {
    // the octave above dies out faster, like a struck bar of wood
    for (const [type, times, part, keep] of [["triangle", 1, 1, 1], ["sine", 2, 0.3, 0.5]]) {
      const o = c.createOscillator(), g = c.createGain(), t = from + at, end = t + long * keep;
      o.type = type; o.frequency.setValueAtTime(pitch * times, t); if (to !== pitch) o.frequency.exponentialRampToValueAtTime(to * times, end);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud * part, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, end);
      o.connect(g).connect(c.destination); o.start(t); o.stop(end);
    }
  }
}

/* ---------- on or off: kept on this device, because a phone in the gym and a laptop at work are not the same ---------- */
const KEY = "fitmate-sound";
let on = true;
try { on = localStorage.getItem(KEY) !== "off"; } catch { /* blocked: the sounds stay on */ }
export const soundOn = () => on;
export function setSound(yes) { on = yes; try { localStorage.setItem(KEY, yes ? "on" : "off"); } catch { /* private mode */ } }

let ctx = null;
/** Phones only let a page make a sound after a tap. Called inside one, it makes the sound ready for later. */
export function wake() {
  if (!on || navigator.userActivation?.hasBeenActive === false) return Promise.reject(new Error("quiet"));
  try { ctx ??= new AudioContext(); } catch (e) { return Promise.reject(e); }
  return ctx.state === "running" ? null : ctx.resume();
}
/** play("set", "rest") plays one after the other. A sound that cannot start now is dropped, never played late. */
export function play(...names) {
  const asked = performance.now(), now = () => { let t = ctx.currentTime + 0.01; for (const n of names) { sing(ctx, n, t); t += lengthOf(n); } };
  const waiting = wake();
  if (!waiting) now(); else waiting.then(() => { if (on && performance.now() - asked < 600) now(); }, () => { /* this device has no sound now */ });
}
