/** Small motion helpers. Everything here is skipped when the device asks for less motion. */
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Numbers in stat tiles count up when a screen opens. The final text is always the original. */
export function countUp(root) {
  if (calm()) return;
  for (const el of root.querySelectorAll(".stat b, .big, .ring b, [data-count]")) {
    if (el.children.length || el.closest(".timer")) continue;
    const text = el.textContent, m = text.match(/^(\+?)([\d,]+(?:\.\d+)?)(.*)$/);
    if (!m) continue;
    const to = Number(m[2].replaceAll(",", "")), dec = (m[2].split(".")[1] ?? "").length, t0 = performance.now(), ms = 750;
    if (!to) continue;
    const step = (now) => {
      if (!el.isConnected) return;
      const t = Math.min(1, Math.max(0, (now - t0) / ms)), v = to * (1 - (1 - t) ** 4);
      el.textContent = t < 1 ? m[1] + v.toLocaleString("en", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3] : text;
      if (t < 1) requestAnimationFrame(step);
    };
    step(t0);
  }
}

/** A colour of the chosen theme, for what is drawn on a canvas. paint("good") is "#bbf246" in the green one. */
export const paint = (name) => getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim();

/** Confetti from a point on the screen. */
export function confetti(x = innerWidth / 2, y = innerHeight * 0.3, count = 90) {
  if (calm()) return;
  const c = document.createElement("canvas"), g = c.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
  c.className = "confetti"; c.width = Math.ceil(innerWidth * dpr); c.height = Math.ceil(innerHeight * dpr); document.body.append(c); g.scale(dpr, dpr);
  const colors = [paint("lime"), "#ffffff", paint("fig-on"), "#ffb020", "#5ab0ff"];
  const bits = Array.from({ length: count }, (_, i) => { const a = Math.random() * 6.28, v = 160 + Math.random() * 420; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260, r: Math.random() * 6, w: 5 + Math.random() * 6, s: (Math.random() - 0.5) * 14, c: colors[i % 5] }; });
  let last = performance.now(), life = 0;
  const tick = (now) => {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000)); last = now; life += dt;
    g.clearRect(0, 0, c.width, c.height); g.globalAlpha = Math.min(1, Math.max(0, 2.4 - life));
    for (const b of bits) { b.vy += 760 * dt; b.vx *= 1 - 1.4 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.s * dt; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2); g.restore(); }
    if (life < 2.4) requestAnimationFrame(tick); else c.remove();
  };
  requestAnimationFrame(tick);
}

/** Restarts a short CSS animation, e.g. pop(el) when a number changes. */
export function pop(el, name = "pop") { if (!el) return; el.classList.remove(name); void el.offsetWidth; el.classList.add(name); }
export const buzz = (ms = 10) => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); };

/** Drag a finger along a line chart to read its values. */
addEventListener("pointermove", (e) => {
  const svg = e.target.closest?.("svg.line"); if (!svg) return;
  const box = svg.getBoundingClientRect(), x = ((e.clientX - box.left) / box.width) * 320, all = [...svg.querySelectorAll("circle[data-v]")];
  const near = all.reduce((a, b) => (Math.abs(b.getAttribute("cx") - x) < Math.abs(a.getAttribute("cx") - x) ? b : a));
  const tip = svg.querySelector(".tip"), cx = +near.getAttribute("cx"), cy = +near.getAttribute("cy");
  all.forEach((c) => c.setAttribute("r", c === near ? 7 : 4));
  tip.setAttribute("transform", `translate(${Math.min(296, Math.max(24, cx))} ${cy < 34 ? cy + 32 : cy - 14})`);
  tip.querySelector("text").textContent = near.dataset.v; tip.style.opacity = 1;
});

/** Swipe left or right on an element. */
export function swipe(el, left, right) {
  let s = null;
  el.addEventListener("pointerdown", (e) => { s = [e.clientX, e.clientY]; });
  el.addEventListener("pointerup", (e) => { if (!s) return; const dx = e.clientX - s[0], dy = e.clientY - s[1]; s = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? left : right)?.(); });
}
