/**
 * The moving 3D figure. The movement is a real rep from the AttentiveSkel-3D dataset,
 * drawn on a plain canvas: drag to turn it.
 */
import { t as say } from "./i18n.js";
import { paint } from "./fx.js";

let file = null;
export const motionData = () => (file ??= fetch(new URL("./motion.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error("motion.json " + r.status); return r.json(); }).catch((e) => { file = null; throw e; }));

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const LIMBS = [[11, 13, 0.062], [13, 15, 0.05], [12, 14, 0.062], [14, 16, 0.05], [23, 25, 0.1], [25, 27, 0.072], [24, 26, 0.1], [26, 28, 0.072], [27, 31, 0.045], [28, 32, 0.045]];
const LINES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
const DOTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

/** Per exercise: camera, the angle to read, the muscles that work, and the usual mistakes. */
export const CLIPS = {
  squat: { high: 2.0, mid: -0.72, yaw: -0.7, angle: ["Knee", 23, 25, 27], work: [[23, 25], [24, 26]],
    modes: {
      "Correct": { text: "Hips go down to knee height and the knees follow the toes." },
      "Knees in": { bad: [25, 26], text: "The knees fall toward each other. Push them out over your toes." },
      "Too shallow": { bad: [23, 24], range: [0, 0.42], text: "The hips stop too high. Lower the weight and go deeper." },
    } },
  bench: { high: 1.6, mid: -0.44, yaw: -0.95, angle: ["Elbow", 11, 13, 15], work: [[11, 13], [12, 14]], bench: true,
    modes: {
      "Correct": { text: "The bar comes down to the chest, then the arms straighten." },
      "Half rep": { bad: [13, 14], range: [0, 0.45], text: "The bar stops far above the chest. Use less weight and lower it fully." },
    } },
  deadlift: { high: 2.0, mid: -0.72, yaw: -1.0, angle: ["Hip", 11, 23, 25], work: [[23, 25], [24, 26]], back: true,
    modes: {
      "Correct": { text: "The bar stays close to the legs and you finish standing tall." },
      "No lockout": { bad: [23, 24], range: [0.5, 1], text: "The hips never open fully. Finish every rep standing tall." },
    } },
};

const mix = (a, b, t) => a + (b - a) * t;
const shade = (a, b, t) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join()})`;
const rgb = (name) => [1, 3, 5].map((i) => parseInt(paint(name).slice(i, i + 2), 16));
const RED = [255, 107, 107], BLACK = [0, 0, 0];

/**
 * Plays a clip. options: mode, interactive (drag to turn), small (a thumbnail), frame (0..1: a still pose),
 * onAngle(text). Returns { stop, mode, playing, speed }.
 */
export function playMotion(canvas, id, { mode = "Correct", interactive = false, small = false, frame = null, onAngle } = {}) {
  const C = CLIPS[id], ctx = canvas.getContext("2d"), calm = still();
  const OLIVE = rgb("fig"), DARK = rgb("fig-2"), WORK = rgb("fig-on"), LIT = rgb("lit").join(), GOOD = paint("good");
  let data = null, at = {}, bottom = 24, raf = 0, last = 0, clock = 0, stopped = false, visible = true;
  let yaw = C.yaw, pitch = 0.16, spin = 0, touched = false, drag = null, playing = !calm, speed = 1, shown = "", blend = 1, from = null, pose = null;

  const point = (f, j) => { const i = at[j] * 3; return [f[i] / 1000, f[i + 1] / 1000, f[i + 2] / 1000]; };
  /** The pose at 0..1 of the rep, with the chosen mistake put into it. */
  function poseAt(phase) {
    const m = C.modes[mode] ?? C.modes.Correct, F = data.clips[id].frames;
    let k = phase * (F.length - 1);
    if (m.range) { // a partial rep: go back and forth on the way down only
      const tri = (1 - Math.cos(phase * 2 * Math.PI)) / 2;
      k = bottom * mix(m.range[0], m.range[1], tri);
    }
    const a = F[Math.floor(k)], b = F[Math.min(F.length - 1, Math.floor(k) + 1)], t = k % 1, P = {};
    for (const j of data.joints) { const p = point(a, j), q = point(b, j); P[j] = p.map((v, i) => mix(v, q[i], t)); }
    if (mode === "Knees in") {
      const deep = Math.min(1, Math.max(0, (P[23][1] - point(F[0], 23)[1]) / 0.35));
      for (const j of [25, 26]) { P[j][0] *= mix(1, 0.35, deep); }
    }
    return P;
  }

  function draw(now) {
    if (stopped) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; // a frame can carry a time just before "last"
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr);
    const moving = playing && frame == null;
    if (moving) clock += (dt * speed) / (data.clips[id].seconds * 1.25);
    if (W && H && visible) {
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      if (!drag) { yaw += spin * dt; spin *= Math.exp(-dt * 3); }
      const target = poseAt(frame != null ? (frame * bottom) / (data.clips[id].frames.length - 1) : calm && !clock ? bottom / (data.clips[id].frames.length - 1) : clock % 1);
      if (blend < 1 && from) { blend = Math.min(1, blend + dt * 3.5); for (const j in target) target[j] = target[j].map((v, i) => mix(from[j][i], v, blend)); }
      pose = target;
      render(W, H, dpr, yaw + (touched || small || calm || frame != null ? 0 : Math.sin(now / 2400) * 0.3));
    }
    const idle = !moving && !drag && Math.abs(spin) < 0.01 && blend >= 1;
    raf = idle ? 0 : requestAnimationFrame(draw);
  }
  const wake = () => { if (!raf && data && !stopped) { last = performance.now(); raf = requestAnimationFrame(draw); } };

  function render(W, H, dpr, turn) {
    const s = Math.min(H / C.high, W / 1.75), D = 4.2, sa = Math.sin(turn), ca = Math.cos(turn), sb = Math.sin(pitch), cb = Math.cos(pitch);
    const V = ([x, y, z]) => {
      const x1 = x * ca + z * sa, z1 = z * ca - x * sa, y1 = y - C.mid, z2 = y1 * sb + z1 * cb, k = D / (D + z2);
      return [W / 2 + x1 * s * k, H / 2 + (y1 * cb - z1 * sb) * s * k, z2, k];
    };
    const m = C.modes[mode] ?? C.modes.Correct, bad = m.bad ?? [], P = pose, Q = {};
    for (const j in P) Q[j] = V(P[j]);
    const poly = (pts, fill, stroke, w = 1) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke(); } };
    ctx.clearRect(0, 0, W, H); ctx.lineCap = ctx.lineJoin = "round";

    // floor
    const zc = C.bench ? (P[11][2] + P[27][2]) / 2 : 0;
    if (!small) for (const r of [0.35, 0.65, 0.95]) poly(Array.from({ length: 49 }, (_, i) => V([Math.cos(i * Math.PI / 24) * r, 0, zc + Math.sin(i * Math.PI / 24) * r])), null, `rgba(${LIT},${0.2 - r * 0.15})`, dpr);
    const move = (p) => (C.bench ? [p[0], p[1], p[2] - zc] : p); // turn the bench around its own middle
    if (C.bench) for (const j in P) Q[j] = V(move(P[j]));

    // the bar: on the shoulders in a squat, in the hands otherwise
    const mid = (a, b) => P[a].map((v, i) => (v + P[b][i]) / 2);
    const hold = id === "squat" ? mid(11, 12).map((v, i) => v + [0, -0.03, 0.07][i]) : mid(15, 16).map((v, i) => v + [0, C.bench ? -0.05 : 0.07, 0][i]);
    const B = (x, dy = 0, dz = 0) => V(move([x, hold[1] + dy, hold[2] + dz]));
    const parts = [];
    for (const side of [-1, 1]) for (const [x, r] of [[0.62, 0.21], [0.67, 0.21]]) {
      const c = B(side * x);
      parts.push([c[2], () => { const ring = Array.from({ length: 33 }, (_, i) => B(side * x, Math.cos(i * Math.PI / 16) * r, Math.sin(i * Math.PI / 16) * r)); poly(ring, shade(DARK, BLACK, 0.2), shade(OLIVE, OLIVE, 0), 1.5 * dpr); poly([c, c], null, `rgb(${LIT})`, 5 * dpr); }]);
    }
    parts.push([B(0)[2] + (id === "squat" ? 0.02 : -0.05), () => poly([B(-0.8), B(0.8)], null, "#c9d1bd", Math.max(2, 0.026 * s))]);

    if (C.bench) {
      const y = P[11][1] + 0.1, z0 = P[11][2] + 0.32, z1 = P[23][2] - 0.1, top = [[-0.15, y, z0], [0.15, y, z0], [0.15, y, z1], [-0.15, y, z1]].map((p) => V(move(p)));
      parts.push([9, () => { for (const z of [z0 - 0.12, z1 + 0.12]) for (const x of [-0.1, 0.1]) poly([V(move([x, y, z])), V(move([x, 0, z]))], null, shade(DARK, OLIVE, 0.25), 0.035 * s); poly(top, shade(DARK, OLIVE, 0.07), shade(DARK, OLIVE, 0.67), 0.05 * s); }]);
    }
    // body
    const pulse = 0.55 + 0.45 * Math.sin((clock % 1) * Math.PI);
    const works = (a, b) => C.work.some(([x, y]) => x === a && y === b);
    const near = (z) => Math.min(1, Math.max(0, 0.5 + z * 1.1));
    const tors = [11, 12, 24, 23].map((j) => Q[j]), tz = tors.reduce((a, p) => a + p[2], 0) / 4;
    parts.push([tz, () => poly([...tors, tors[0]], shade(OLIVE, C.back ? WORK : DARK, C.back ? 0.45 * pulse : near(tz)), shade(OLIVE, C.back ? WORK : DARK, C.back ? 0.45 * pulse : near(tz)), 0.13 * s)]);
    const head = P[0].map((v, i) => v + [0, -0.03, C.bench ? 0 : 0.09][i] + (C.bench ? [0, 0.07, 0][i] : 0)), hq = V(move(head));
    parts.push([hq[2], () => { ctx.beginPath(); ctx.arc(hq[0], hq[1], 0.115 * s * hq[3], 0, 7); ctx.fillStyle = shade(OLIVE, DARK, near(hq[2])); ctx.fill(); }]);
    for (const [a, b, r] of LIMBS) {
      const z = (Q[a][2] + Q[b][2]) / 2, wrong = bad.includes(a) || (bad.includes(b) && b >= 23);
      parts.push([z, () => poly([Q[a], Q[b]], null, wrong ? shade(DARK, RED, 0.45) : works(a, b) ? shade(OLIVE, WORK, 0.75 * pulse) : shade(OLIVE, DARK, near(z)), 2 * r * s * Q[a][3])]);
    }
    parts.sort((a, b) => b[0] - a[0]).forEach(([, f]) => f());

    // the skeleton the camera sees, like the drawing in the design
    if (!small) {
      ctx.globalAlpha = 0.95;
      for (const [a, b] of LINES) poly([Q[a], Q[b]], null, bad.includes(a) || bad.includes(b) ? "#ff6b6b" : GOOD, 2.6 * dpr);
      for (const j of DOTS) { ctx.beginPath(); ctx.arc(Q[j][0], Q[j][1], (bad.includes(j) ? 6 : 3.6) * dpr, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2 * dpr; ctx.strokeStyle = bad.includes(j) ? "#ff6b6b" : GOOD; ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (onAngle) {
      const [name, a, b, c] = C.angle, u = P[a].map((v, i) => v - P[b][i]), v = P[c].map((w, i) => w - P[b][i]);
      const text = `${say(name)} ${Math.round((Math.acos(Math.min(1, Math.max(-1, u.reduce((q, w, i) => q + w * v[i], 0) / (Math.hypot(...u) * Math.hypot(...v))))) * 180) / Math.PI)}°`;
      if (text !== shown) onAngle((shown = text));
    }
  }

  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); seen.observe(canvas);
  const resized = new ResizeObserver(wake); resized.observe(canvas);
  if (interactive) {
    canvas.style.touchAction = "pan-y"; canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; touched = true; spin = 0; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; wake(); });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) * 0.011, t = Math.max(8, e.timeStamp - drag.t);
      yaw -= dx; pitch = Math.min(1.1, Math.max(-0.05, pitch + (e.clientY - drag.y) * 0.006)); spin = Math.max(-5, Math.min(5, (-dx / t) * 1000));
      drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    });
    const up = () => { drag = null; canvas.style.cursor = "grab"; wake(); };
    canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("keydown", (e) => { const d = { ArrowLeft: 0.2, ArrowRight: -0.2 }[e.key]; if (d) { yaw += d; touched = true; e.preventDefault(); wake(); } });
  }
  motionData().then((d) => {
    if (stopped) return;
    data = d; at = Object.fromEntries(d.joints.map((j, i) => [j, i]));
    const F = d.clips[id].frames, y = (f) => point(f, id === "bench" ? 15 : 11)[1];
    bottom = F.reduce((b, f, i) => (y(f) > y(F[b]) ? i : b), 0);
    wake();
  }).catch((e) => { console.error(e); canvas.dispatchEvent(new CustomEvent("motionfail", { bubbles: true })); });

  return {
    stop() { stopped = true; cancelAnimationFrame(raf); seen.disconnect(); resized.disconnect(); },
    set mode(v) { if (v === mode) return; from = pose; blend = pose ? 0 : 1; mode = v; wake(); },
    set playing(v) { playing = v; wake(); }, get playing() { return playing; },
    set speed(v) { speed = v; },
  };
}

/** Bars of how deep the correct dataset squats went; marks = the user's own reps. Low fold = deep. */
export function depthChart(depths, marks = []) {
  const lo = -0.2, hi = 0.4, n = 15, bins = Array(n).fill(0), X = (v) => ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 320;
  for (const d of depths) bins[Math.min(n - 1, Math.max(0, Math.floor(((d - lo) / (hi - lo)) * n)))]++;
  const max = Math.max(...bins);
  return `<svg class="hist" viewBox="0 0 320 104" role="img" dir="ltr" aria-label="${say("How deep {n} correct squats in the dataset went", { n: depths.length })}">
    ${bins.map((b, i) => `<rect x="${(i * 320) / n + 2}" y="${84 - (b / max) * 72}" width="${320 / n - 4}" height="${Math.max(2, (b / max) * 72)}" rx="4" style="--i:${i}"/>`).join("")}
    ${marks.map((v) => `<g class="mark" transform="translate(${X(v)} 0)"><path d="M0 6V84"/><circle cy="6" r="5"/></g>`).join("")}
    <text x="2" y="100">${say("Deeper")}</text><text x="318" y="100" text-anchor="end">${say("Higher")}</text></svg>`;
}
/** Share of the dataset squats that this rep went deeper than, 0..100. */
export const deeperThan = (depths, fold) => Math.round((depths.filter((d) => d > fold).length / depths.length) * 100);
