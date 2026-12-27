// Rep counting on the 171 real recordings, and on movements that must NOT count.
// Run: node training/test_reps.mjs
//
// The real recordings (data/tensors/Squat_*.npy) are MediaPipe landmarks from real
// videos, one rep each, hip-centred and scaled to torso length. They are placed in a
// phone-shaped portrait picture, played at a real pace with MediaPipe-like jitter, and
// fed to the same RepJudge the page uses. The movements that must not count (arm
// waving, lifting one leg, ...) are built from the same people's real standing pose.
import fs from "node:fs";
import { RepJudge } from "../demo/judge.js";

const root = new URL("../", import.meta.url);

/** Minimal .npy reader for little-endian float32 arrays of shape (T, 33, 3). */
function readNpy(path) {
  const b = fs.readFileSync(path);
  const hlen = b.readUInt16LE(8);
  const header = b.toString("latin1", 10, 10 + hlen);
  if (!header.includes("<f4")) throw new Error("expected float32: " + header);
  const shape = header.match(/\(([^)]*)\)/)[1].split(",").map((s) => s.trim()).filter(Boolean).map(Number);
  const data = new Float32Array(b.buffer.slice(b.byteOffset + 10 + hlen, b.byteOffset + b.length));
  const T = shape[0], out = [];
  for (let t = 0; t < T; t++) {
    const f = [];
    for (let i = 0; i < 33; i++) {
      const o = (t * 33 + i) * 3;
      f.push([data[o], data[o + 1], data[o + 2]]);
    }
    out.push(f);
  }
  return out;
}

// labels from the dataset manifest (0 = correct, 1 = incorrect)
const label = {};
for (const line of fs.readFileSync(new URL("data/dataset_manifest.csv", root), "utf8").split("\n").slice(1)) {
  const m = line.match(/(Squat_\d+)\.npy,(\d)/);
  if (m) label[m[1]] = +m[2];
}

let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());

const ASPECT = 9 / 16;            // phone held upright
const SCALE = 0.28;               // torso length as a share of the picture height
/** torso-unit frame -> MediaPipe-style picture coordinates, with jitter. */
function toImage(f, noise = 0.004, cx = 0.5, cy = 0.45, scale = SCALE) {
  return f.map(([x, y, z]) => ({
    x: cx + (x * scale) / ASPECT + gauss() * noise / ASPECT * 0.6,
    y: cy + y * scale + gauss() * noise,
    z: z * scale,
    visibility: 0.95,
  }));
}

const clone = (f) => f.map((p) => [...p]);
const lerp = (a, b, t) => a + (b - a) * t;
const foldOf = (f) => {
  const leg = (h, k, a) => (f[k][1] - f[h][1]) / (Math.hypot(f[k][0] - f[h][0], f[k][1] - f[h][1]) + Math.hypot(f[a][0] - f[k][0], f[a][1] - f[k][1]));
  return Math.min(leg(23, 25, 27), leg(24, 26, 28));
};
const upright = (f) => f[11][1] < f[23][1] && f[23][1] < f[27][1] && f[24][1] < f[28][1];

/**
 * The recordings are hip-centred, but a real camera sees the FEET fixed on the floor
 * while the hips move. Re-anchor every frame on the lower ankle (the foot that is
 * surely on the floor; a lifted foot then rises as it would), then pick one scale and
 * offset for the whole sequence so the person stays inside the picture, the way
 * someone standing 2-3 m from the phone would.
 */
function frameToPicture(seq) {
  const anchored = seq.map((f) => {
    const low = f[27][1] >= f[28][1] ? 27 : 28;
    const ax = (f[27][0] + f[28][0]) / 2, ay = f[low][1];
    return f.map(([x, y, z]) => [x - ax, y - ay, z]);
  });
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of anchored) for (const i of [0, 11, 12, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]) {
    x0 = Math.min(x0, f[i][0]); x1 = Math.max(x1, f[i][0]);
    y0 = Math.min(y0, f[i][1]); y1 = Math.max(y1, f[i][1]);
  }
  // fit inside 8%..92% of the picture, never bigger than SCALE
  const scale = Math.min(SCALE, 0.84 / (y1 - y0), (0.84 * ASPECT) / (x1 - x0));
  const cx = 0.5 - ((x0 + x1) / 2) * scale / ASPECT, cy = 0.92 - y1 * scale;
  return { anchored, cx, cy, scale };
}

/** Plays frames (each a torso-unit pose) through a fresh judge. follow: a hand-held camera
 * that keeps the body centred, so the hips stay put and the feet move in the picture. */
function play(seq, { fps = 30, noise = 0.004, map = null, follow = false } = {}) {
  const j = new RepJudge(null);
  const step = 1000 / fps;
  const out = { reps: 0, results: [], missed: [], tips: 0 };
  if (follow) map = (f) => toImage(f, noise, 0.5, 0.40, 0.22);
  const pic = map ? null : frameToPicture(seq);
  seq.forEach((f, i) => {
    const lms = map ? map(f, i) : toImage(pic.anchored[i], noise, pic.cx, pic.cy, pic.scale);
    if (j.visibilityProblem(lms)) { j.miss(i * step); return; }
    const r = j.update(lms, ASPECT, i * step);
    if (r.rep) { out.results.push(r.rep.result); out.tips += r.rep.tips.length; }
    if (r.missed) out.missed.push(r.missed);
  });
  out.reps = j.reps;
  return out;
}

/** Repeats a pose for ms at fps. */
const hold = (f, ms, fps) => Array.from({ length: Math.round((ms / 1000) * fps) }, () => f);
/** Resamples a recording (64 frames) to a rep of ms at fps. */
function pace(rec, ms, fps) {
  const n = Math.max(2, Math.round((ms / 1000) * fps)), out = [];
  for (let i = 0; i < n; i++) {
    const p = (i / (n - 1)) * (rec.length - 1), i0 = Math.floor(p), i1 = Math.min(i0 + 1, rec.length - 1), t = p - i0;
    out.push(rec[i0].map((a, k) => a.map((v, d) => lerp(v, rec[i1][k][d], t))));
  }
  return out;
}

// ---------- load the real recordings ----------
const dir = new URL("data/tensors/", root);
const recs = [];
for (const name of fs.readdirSync(dir).filter((n) => n.startsWith("Squat_")).sort()) {
  const frames = readNpy(new URL(name, dir));
  const id = name.replace(".npy", "");
  const ok = frames.filter(upright).length / frames.length >= 0.9;
  // the most upright frame of the clip is this person's standing pose
  let stand = frames[0], best = -Infinity;
  for (const f of frames) { const v = foldOf(f); if (upright(f) && v > best) { best = v; stand = f; } }
  // Ground truth, from a DIFFERENT signal than the counter uses: the hip height above the
  // ankles, smoothed (it is noisy at the top: 91 92 84 77 80 91 while standing). A rep is:
  // standing (above 85% of the usual standing height), a dip below 62% for 2+ frames, and
  // standing again. The test plays every clip between two standing holds, so the clip is
  // read the same way: standing before its first frame and after its last.
  const raw = frames.map((f) => (f[27][1] + f[28][1]) / 2 - (f[23][1] + f[24][1]) / 2);
  const span = raw.map((_, i) => {
    const w = raw.slice(Math.max(0, i - 1), i + 2).sort((x, y) => x - y);
    return w[w.length >> 1];
  });
  const sorted = [...span].sort((x, y) => y - x);
  const top = sorted[Math.floor(sorted.length / 8)];   // typical standing height, not one spike
  let truth = 0, state = "up", lowRun = 0;
  for (const v of [...span, top]) {
    if (v > 0.85 * top) {
      if (state === "low") truth++;              // completed: stood, dipped, stood again
      state = "up"; lowRun = 0;
    } else if (state === "up" || state === "dip") {
      lowRun = v < 0.62 * top ? lowRun + 1 : 0;
      state = lowRun >= 2 ? "low" : "dip";
    }
  }
  const moving = span.filter((v) => v < 0.95 * top).length / span.length;   // share of the clip in motion
  // broken tracking: one leg reads folded while the other is straight, most of the clip
  // (e.g. Squat_071: a knee above its hip the whole time). Nothing should count on those.
  const legGap = frames.filter((f) => {
    const leg = (h, k, a) => (f[k][1] - f[h][1]) / (Math.hypot(f[k][0] - f[h][0], f[k][1] - f[h][1]) + Math.hypot(f[a][0] - f[k][0], f[a][1] - f[k][1]));
    return Math.abs(leg(23, 25, 27) - leg(24, 26, 28)) > 0.45;
  }).length / frames.length;
  recs.push({ id, frames, ok, stand, standFold: best, label: label[id], truth, moving, broken: legGap > 0.25 });
}
// Clips where the noisy hip signal and the knees disagree, read by hand from both signals
// (print them with the snippet in the commit that added this). Reps per clip:
const CHECKED = {
  Squat_032: 1,  // one rep; the clip ends on a one-frame hip glitch
  Squat_076: 2,  // second rep ends the clip, its hip dip is shallow (61-64%)
  Squat_095: 1,  // the hip dip at frame 24 is noise: both knees stay straight (0.51-0.53)
  Squat_112: 3,  // starts low, one in the middle, ends low
  Squat_128: 2,  // starts low, one in the middle
  Squat_135: 1,  // one rep with a one-frame glitch (hips drawn below the ankles)
  Squat_136: 3,  // starts low, middle, ends low; glitchy frames between
  Squat_152: 2,  // starts low and ends low; the half dip between bends one knee only
};
const AMBIGUOUS = new Set([
  "Squat_098",   // hips drop 80% while both knees stay at 0.37-0.41: contradictory tracking
  "Squat_139",   // five deep dips with no clear standing between some of them
]);
for (const r of recs) {
  if (r.id in CHECKED) r.truth = CHECKED[r.id];
  if (AMBIGUOUS.has(r.id)) r.ok = false;
}
const usable = recs.filter((r) => r.ok && !r.broken);
console.log(`real recordings: ${recs.length}, usable: ${usable.length} `
  + `(left out: ${recs.filter((r) => !r.ok && !AMBIGUOUS.has(r.id)).length} camera not upright, `
  + `${recs.filter((r) => r.ok && r.broken).length} broken leg tracking, ${AMBIGUOUS.size} contradictory)\n`);

// TRACE=Squat_005 node training/test_reps.mjs   prints that recording frame by frame
if (process.env.TRACE) {
  const r = recs.find((x) => x.id === process.env.TRACE);
  const fps = 30, seq = [...hold(r.stand, 1000, fps)];
  for (let k = 0; k < 2; k++) seq.push(...pace(r.frames, 2400, fps), ...hold(r.stand, 700, fps));
  const pic = frameToPicture(seq), j = new RepJudge(null);
  let last = "";
  seq.forEach((f, i) => {
    const lms = toImage(pic.anchored[i], 0.004, pic.cx, pic.cy, pic.scale);
    if (j.visibilityProblem(lms)) { console.log(i, "legs not usable"); return; }
    const o = j.update(lms, ASPECT, (i * 1000) / fps);
    const g = o.legs;
    if (o.phase !== last || o.rep || o.missed || i % 6 === 0) {
      console.log(i, o.phase.padEnd(4), `L ${g.foldL.toFixed(2)} R ${g.foldR.toFixed(2)} foot rise ${g.rise.toFixed(2)} upright ${g.upright}`,
        o.rep ? `REP ${o.rep.result} drop ${o.rep.drop.toFixed(2)}` : "", o.missed ? `MISSED ${o.missed}` : "");
    }
    last = o.phase;
  });
  process.exit(0);
}

let failures = 0;
const check =(name, got, want, detail = "") => {
  const ok = got === want;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(46)} got ${String(got).padEnd(3)} want ${want}  ${detail}`);
  return ok;
};

// ---------- 1. real squats must count, once each ----------
// Each clip is paced so that one squat (down and up) takes `ms`: 1 s is brisk, 1.8 s normal,
// 3.5 s slow. Clips with no clean rep by the hip-height rule are left out (cut recordings).
const counted = usable.filter((r) => r.truth >= 1);
console.log(`clips with a clean rep: ${counted.length} (1 rep: ${counted.filter((r) => r.truth === 1).length}, more: ${counted.filter((r) => r.truth > 1).length})\n`);
for (const [fps, ms] of [[30, 1800], [12, 1800], [30, 1000], [30, 3500], [15, 1000]]) {
  let right = 0, total = 0;
  const wrong = [];
  for (const r of counted) {
    const clipMs = Math.min(20000, (ms * r.truth) / Math.max(r.moving, 0.15));
    const seq = [...hold(r.stand, 1000, fps)];
    for (let k = 0; k < 3; k++) seq.push(...pace(r.frames, clipMs, fps), ...hold(r.stand, 700, fps));
    const res = play(seq, { fps });
    total++;
    if (res.reps === 3 * r.truth) right++;
    else wrong.push(`${r.id}:${res.reps}/${3 * r.truth}${res.missed.length ? "(" + [...new Set(res.missed)].join(",") + ")" : ""}`);
  }
  const share = right / total;
  if (share < 0.95) failures++;
  console.log(`${share >= 0.95 ? "PASS" : "FAIL"}  real squats x3, ${fps} fps, ${ms / 1000}s per squat: ${right}/${total} counted exactly right`
    + (wrong.length ? `\n      off: ${wrong.slice(0, 12).join("  ")}${wrong.length > 12 ? " ..." : ""}` : ""));
}

// a friend holding the phone and following the person: the body stays centred
{
  let right = 0;
  for (const r of counted) {
    const seq = [...hold(r.stand, 1000, 30)];
    for (let k = 0; k < 3; k++) seq.push(...pace(r.frames, Math.min(20000, (1800 * r.truth) / Math.max(r.moving, 0.15)), 30), ...hold(r.stand, 700, 30));
    if (play(seq, { follow: true }).reps === 3 * r.truth) right++;
  }
  const share = right / counted.length;
  if (share < 0.95) failures++;
  console.log(`${share >= 0.95 ? "PASS" : "FAIL"}  real squats x3, hand-held camera following: ${right}/${counted.length} counted exactly right`);
}

// verdicts on the real reps (informational: the form rules are not part of this change)
{
  const tally = { 0: {}, 1: {} };
  for (const r of counted.filter((x) => x.truth === 1)) {
    const res = play([...hold(r.stand, 1000, 30), ...pace(r.frames, 1800 / Math.max(r.moving, 0.15), 30), ...hold(r.stand, 700, 30)]);
    const k = res.results[0] ?? "none";
    tally[r.label][k] = (tally[r.label][k] ?? 0) + 1;
  }
  console.log(`info  verdicts, correct recordings:   ${JSON.stringify(tally[0])}`);
  console.log(`info  verdicts, incorrect recordings: ${JSON.stringify(tally[1])}\n`);
}

// ---------- 1b. the "lift your chest" tip: rare on correct squats, given when the torso is folded ----------
{
  const one = counted.filter((x) => x.truth === 1 && x.label === 0);
  const seqOf = (r, frames) => [...hold(r.stand, 1000, 30), ...pace(frames, 1800 / Math.max(r.moving, 0.15), 30), ...hold(r.stand, 700, 30)];
  const plain = one.filter((r) => play(seqOf(r, r.frames)).tips > 0).length;
  // the same squats with the shoulders brought down close to the hips as the legs fold
  const folded = one.filter((r) => play(seqOf(r, r.frames.map((f) => {
    const g = clone(f), t = Math.min(1, Math.max(0, (r.standFold - foldOf(f)) / (r.standFold - 0.2)));
    const hip = (f[23][1] + f[24][1]) / 2, tall = (r.stand[23][1] + r.stand[24][1] - r.stand[11][1] - r.stand[12][1]) / 2;
    for (const p of [11, 12]) g[p][1] = lerp(f[p][1], hip - 0.15 * tall, t);
    return g;
  }))).tips > 0).length;
  const ok = plain / one.length <= 0.05 && folded / one.length >= 0.95;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  "lift your chest" tip: ${plain}/${one.length} correct squats, ${folded}/${one.length} with the torso folded\n`);
}

// ---------- 2. movements that must NOT count, on real people ----------
const people = usable.filter((r) => r.truth === 1).slice(0, 40);
function negative(name, build, opts = {}) {
  let falseReps = 0;
  for (const r of people) falseReps += play(build(r), opts).reps;
  check(name, falseReps, 0, `(over ${people.length} people)`);
}

// arm waving: shoulders rise and fall with the arms, and MediaPipe's hip estimate moves with them
negative("waving arms overhead, 8 s", (r) => {
  const out = [...hold(r.stand, 600, 30)];
  for (let i = 0; i < 240; i++) {
    const t = (1 - Math.cos((i / 30) * Math.PI * 2 / 1.2)) / 2;   // up and down every 1.2 s
    const f = clone(r.stand);
    for (const s of [11, 12]) f[s][1] -= 0.10 * t;
    for (const [s, e, w] of [[11, 13, 15], [12, 14, 16]]) {
      const side = Math.sign(f[s][0]) || 1;
      f[e][0] = f[s][0] + side * lerp(0.15, 0.25, t); f[e][1] = f[s][1] + lerp(0.45, -0.45, t);
      f[w][0] = f[s][0] + side * lerp(0.15, 0.30, t); f[w][1] = f[s][1] + lerp(0.90, -0.95, t);
    }
    for (const h of [23, 24]) f[h][1] += 0.04 * Math.sin(i / 3);   // hip landmarks wobble
    for (const k of [25, 26]) f[k][1] += 0.02 * Math.sin(i / 4);
    out.push(f);
  }
  return out;
}, { noise: 0.006 });

// lifting one leg: the knee comes up to hip height, the other leg bends a little, hips shift
function legLift(r, side, stanceBend, ms = 1500) {
  const [h, k, a, H, K] = side === "L" ? [23, 25, 27, 24, 26] : [24, 26, 28, 23, 25];
  const out = [];
  const n = Math.round((ms / 1000) * 30);
  for (let i = 0; i < n; i++) {
    const t = Math.sin((i / (n - 1)) * Math.PI);
    const f = clone(r.stand);
    const thigh = Math.hypot(f[k][0] - f[h][0], f[k][1] - f[h][1]);
    f[k][1] = lerp(f[k][1], f[h][1] + 0.05, t); f[k][2] -= 0.5 * thigh * t;   // knee up to hip height
    f[a][1] = lerp(f[a][1], f[k][1] + 0.6 * thigh, t);                         // the shin hangs
    f[K][1] -= stanceBend * thigh * t;                                         // stance knee flexes
    for (const p of [23, 24, 11, 12]) { f[p][1] += 0.06 * t; f[p][0] += (side === "L" ? -0.06 : 0.06) * t; }
    out.push(f);
  }
  return out;
}
negative("lifting the left leg, 4 times", (r) => {
  const out = [...hold(r.stand, 600, 30)];
  for (let i = 0; i < 4; i++) out.push(...legLift(r, "L", 0.08), ...hold(r.stand, 400, 30));
  return out;
});
negative("lifting the right leg, 4 times", (r) => {
  const out = [...hold(r.stand, 600, 30)];
  for (let i = 0; i < 4; i++) out.push(...legLift(r, "R", 0.08), ...hold(r.stand, 400, 30));
  return out;
});
negative("one-leg squat (stance leg bends deep)", (r) => {
  const out = [...hold(r.stand, 600, 30)];
  for (let i = 0; i < 3; i++) out.push(...legLift(r, i % 2 ? "L" : "R", 0.45, 2000), ...hold(r.stand, 400, 30));
  return out;
});
negative("marching in place, 6 s", (r) => {
  const out = [...hold(r.stand, 600, 30)];
  for (let i = 0; i < 6; i++) out.push(...legLift(r, i % 2 ? "L" : "R", 0.05, 600));
  return out;
});
// bending forward with straight legs (touching the toes)
negative("bending forward, legs straight", (r) => {
  const out = [...hold(r.stand, 600, 30)];
  for (let rep = 0; rep < 3; rep++) for (let i = 0; i < 60; i++) {
    const t = Math.sin((i / 59) * Math.PI);
    const f = clone(r.stand);
    for (const p of [0, 11, 12, 13, 14, 15, 16]) { f[p][1] += 1.2 * t; f[p][2] -= 0.8 * t; }
    for (const p of [23, 24]) { f[p][1] -= 0.02 * t; f[p][2] += 0.3 * t; }
    out.push(f);
  }
  return out;
});
// walking toward the camera and back: everything grows and shrinks
negative("walking toward the camera and back", (r) => {
  const out = [];
  for (let i = 0; i < 240; i++) out.push(r.stand);
  return out;
}, { map: (f, i) => toImage(f, 0.004, 0.5, 0.45, SCALE * (1 + 0.35 * Math.sin((i / 240) * Math.PI * 2))) });
// standing still with heavy jitter and the odd glitch frame
negative("standing still, heavy jitter + glitches", (r) => hold(r.stand, 10000, 30), {
  map: (f, i) => {
    const lms = toImage(f, 0.012);
    if (i % 37 === 0) for (const k of [25, 26]) lms[k].y -= 0.08;   // one bad frame every ~1.2 s
    return lms;
  },
});
// legs partly outside the picture: MediaPipe still guesses them
negative("legs cut off by the frame, guessed", (r) => hold(r.stand, 6000, 30), {
  map: (f) => toImage(f, 0.02, 0.5, 0.75),
});

// ---------- 3. starting in the middle of a squat ----------
{
  let off = 0;
  for (const r of people) {
    const bottom = r.frames.reduce((b, f) => (foldOf(f) < foldOf(b) ? f : b));
    const seq = [...hold(bottom, 800, 30)];
    const up = r.frames.slice(r.frames.indexOf(bottom));
    seq.push(...pace(up.length > 1 ? up : [bottom, r.stand], 1000, 30), ...hold(r.stand, 800, 30));
    for (let k = 0; k < 2; k++) seq.push(...pace(r.frames, 1800 / Math.max(r.moving, 0.15), 30), ...hold(r.stand, 700, 30));
    if (play(seq).reps !== 2) off++;
  }
  check("camera opens mid-squat, then 2 reps", off, 0, `(people counted wrong, of ${people.length})`);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nALL REP TESTS PASSED");
process.exit(failures ? 1 : 0);
