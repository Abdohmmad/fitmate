/** Icons and small pieces shared by the screens. Icon paths come from the FitMate Figma file. */
import { num, t } from "./i18n.js";
import { play } from "./sound.js";
const P = {
  next: "M9 5l7 7-7 7", check: "M4 12l5 5L20 6", back: "M15 5l-7 7 7 7", plus: "M12 5v14M5 12h14", minus: "M5 12h14",
  chat: "M4 4h16v12H9l-5 4z", send: "M3 11l18-8-8 18-2-8z", home: "M3 11l9-8 9 8v10h-6v-6H9v6H3z",
  sliders: "M4 8h16M4 16h16M9 5v6M15 13v6", alert: "M12 3l10 18H2zM12 10v5M12 18h.01", chart: "M4 20h16M7 17v-6M12 17V5M17 17V9",
  moon: "M20 14A8 8 0 1110 4a7 7 0 0010 10z", gym: "M2 12h20M6 6v12M18 6v12M3 9v6M21 9v6", bell: "M6 17v-6a6 6 0 0112 0v6l2 2H4zM10 22h4",
  cart: "M3 4h3l3 11h9l3-8H7M10 20h.01M17 20h.01", search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5",
  book: "M4 5h7l1 2 1-2h7v14h-7l-1 2-1-2H4zM12 7v14", drop: "M12 3c4 6 7 9 7 12a7 7 0 01-14 0c0-3 3-6 7-12z",
  user: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-6 15-6 16 0", camera: "M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 100-8 4 4 0 000 8z",
  flame: "M12 3c1 5 7 6 7 12a7 7 0 01-14 0c0-4 3-5 4-8 1 2 2 2 3-4z", mic: "M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v4",
  apple: "M12 8C7 4 3 8 5 14c2 7 5 7 7 5 2 2 5 2 7-5 2-6-2-10-7-6zM12 8c0-3 1-4 3-5",
  trophy: "M8 4h8v6a4 4 0 01-8 0zM8 6H4c0 4 2 5 4 5M16 6h4c0 4-2 5-4 5M12 14v6M8 21h8", offline: "M3 3l18 18M5 11a10 10 0 015-3M19 11a10 10 0 00-5-3M9 15a5 5 0 016 0M12 19h.01",
  food: "M7 3v18M3 3v5a4 4 0 008 0V3M17 21V3c3 2 4 5 4 8v3h-4", close: "M6 6l12 12M18 6L6 18", body: "M12 2.5a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6M5 9.5l4-1h6l4 1M9 8.5V15l-1 6.5M15 8.5V15l1 6.5M9 14.5h6", flip: "M20 5v5h-5M4 19v-5h5M5 10a7.5 7.5 0 0113-3l2 3M19 14a7.5 7.5 0 01-13 3l-2-3",
  play: "M8 5l11 7-11 7z", clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2", bulb: "M9 18h6M10 21h4M8 14a6 6 0 118 0c-1 1-1 2-1 4H9c0-2 0-3-1-4z",
  card: "M3 6h18v12H3zM3 10h18", lock: "M6 11h12v10H6zM8 11V7a4 4 0 018 0v4", pin: "M12 21c5-6 7-8 7-12a7 7 0 00-14 0c0 4 2 6 7 12zM12 6.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z",
  file: "M6 3h8l5 5v13H6zM14 3v5h5", info: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8h.01", mail: "M3 5h18v14H3zM3 5l9 8 9-8", out: "M10 4H4v16h6M9 12h12M17 8l4 4-4 4",
  palette: "M12 3a9 9 0 100 18c2 0 2.4-1.4 1.6-2.6-1-1.5 0-3.4 1.9-3.4H18a3 3 0 003-3c0-5-4-9-9-9zM7.5 12h.01M9.5 8h.01M14.5 7.5h.01",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19", eye: "M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 100 6 3 3 0 000-6z",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z", shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z", gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3",
  edit: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", share: "M12 15V3M8 7l4-4 4 4M5 12v9h14v-9", star: "M12 3l3 6 6 .8-4.5 4.2 1.2 6.5L12 17.5l-5.7 3 1.2-6.5L3 9.8 9 9z", scale: "M4 4h16v16H4zM8 9a6 6 0 018 0l-3 3h-2z",
  down: "M5 9l7 7 7-7", up: "M5 15l7-7 7 7", pause: "M8 5v14M16 5v14", sound: "M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12", mute: "M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5", trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14",
};
const TURNS = new Set(["next", "back", "send", "out"]); // these point the other way in Arabic
export const ic = (name, size = 20) =>
  `<svg ${TURNS.has(name) ? 'class="turns" ' : ""}width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name]}"/></svg>`;

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export { num };

export const btn = (label, go, kind = "", icon) => `<button class="btn ${kind}" ${attr(go)}>${icon ? ic(icon, 18) : ""}${label}</button>`;
/** "#route" navigates, "back" goes back, "action" or "action:value" runs an action. */
export const attr = (go) => { if (!go) return ""; if (go === "back") return "data-back"; if (go[0] === "#") return `data-go="${go}"`; const [a, ...v] = go.split(":"); return `data-act="${a}"${v.length ? ` data-v="${esc(v.join(":"))}"` : ""}`; };
export const iconBtn = (icon, go, label, cls = "") => `<button class="ibtn ${cls}" ${attr(go)} aria-label="${label}">${ic(icon)}</button>`;
export const top = (title, { left = iconBtn("back", "back", t("Go back")), right = "<span></span>", sub = "" } = {}) =>
  `<header class="top">${left}<div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${right}</header>`;
export const row = (icon, title, sub, go, { tone = "", end = ic("next", 18), over = "" } = {}) =>
  `<${go ? "button" : "div"} class="row" ${attr(go)}><span class="slot ${tone}">${ic(icon)}</span><span class="grow">${over ? `<small class="over">${over}</small>` : ""}<b>${title}</b><small>${sub}</small></span>${go ? end : ""}</${go ? "button" : "div"}>`;
export const stats = (list, cls = "") => `<div class="stats ${cls}">${list.map(([v, l, t = ""]) => `<div class="stat"><b class="${t}">${v}</b><small>${l}</small></div>`).join("")}</div>`;
/** list: values, or [value, label]. The label of a plain value is its translation. */
export const chips = (list, on, act, cls = "") => `<div class="chips ${cls}">${list.map((c) => { const [v, label] = Array.isArray(c) ? c : [c, t(c)], yes = [].concat(on).includes(v); return `<button class="chip ${yes ? "on" : ""}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${yes}">${label}</button>`; }).join("")}</div>`;
export const select = (name, list, on) => `<select name="${name}">${list.map((c) => { const [v, label] = Array.isArray(c) ? c : [c, t(c)]; return `<option value="${esc(v)}" ${v === on ? "selected" : ""}>${label}</option>`; }).join("")}</select>`;
export const field = (label, html) => `<label class="field"><span>${label}</span>${html}</label>`;
export const ring = (value, text, tone = "") => {
  const L = 2 * Math.PI * 34; value = Math.min(1, Math.max(0, value));
  return `<div class="ring ${tone}"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34"/><circle class="v" cx="40" cy="40" r="34" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - value)}"/></svg><b>${text}</b></div>`;
};
/** An exercise that an admin added has no picture: it gets an icon. */
export const photo = (name, alt = "", cls = "") => (name ? `<img class="${cls}" src="img/${name}.webp" alt="${alt}" loading="lazy" />` : `<span class="slot ${cls}">${ic("gym")}</span>`);
export const bar = (part) => `<div class="bar"><i style="width:${Math.min(100, Math.max(0, part * 100 || 0))}%"></i></div>`;
export const avatar = (src) => `<img class="avatar" src="${src || "img/avatar.webp"}" alt="">`;
export const empty = (icon, title, text, button = "") => `<section class="empty">${ic(icon, 40)}<h2>${title}</h2><p class="muted">${text}</p>${button}</section>`;

/** The squat drawing from the design (side view at the bottom of the rep). */
export const squatArt = (cls = "") => `<svg class="art ${cls}" viewBox="525 288 145 235" aria-hidden="true">
  <g stroke="var(--fig)" stroke-linecap="round" stroke-linejoin="round" fill="none"><path stroke-width="34" d="M613 355L560 420L640 432"/><path stroke-width="26" d="M640 434L610 505"/><path stroke-width="12" d="M612 508H657"/></g>
  <circle cx="641" cy="316" r="21" fill="var(--fig)"/><circle cx="558" cy="420" r="25" fill="var(--fig)"/>
  <circle cx="605" cy="346" r="28" fill="var(--stage)" stroke="var(--lit)" stroke-width="2.5"/>
  <path d="M613 351L558 421L633 435L606 507H643" fill="none" stroke="var(--lit)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  ${[[613, 351], [558, 421], [633, 435], [606, 507]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="var(--lit)" stroke-width="3"/>`).join("")}</svg>`;

/** A question with two answers, in the app's own style. Resolves to true or false. */
export function ask(title, text, yes, { danger = false } = {}) {
  return new Promise((done) => {
    const d = document.createElement("dialog");
    d.innerHTML = `<h2>${title}</h2>${text ? `<p class="muted">${text}</p>` : ""}<div class="two"><button class="btn alt" value="">${t("Cancel")}</button><button class="btn ${danger ? "danger" : ""}" value="1">${yes}</button></div>`;
    d.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) d.close(b.value); else if (e.target === d) d.close(""); });
    d.addEventListener("close", () => { const yes = d.returnValue === "1"; if (yes && danger) play("gone"); d.remove(); done(yes); });
    document.body.append(d); d.showModal();
  });
}

/** A list to choose from. options: [[value, title, text]]. Resolves to the value, or "" when closed. */
export function pick(title, options) {
  return new Promise((done) => {
    const d = document.createElement("dialog");
    d.innerHTML = `<h2>${title}</h2><div class="stack">${options.map(([v, label, text]) => `<button class="row" value="${esc(v)}"><span class="grow"><b>${label}</b>${text ? `<small>${text}</small>` : ""}</span>${ic("next", 18)}</button>`).join("")}</div><button class="btn ghost" value="">${t("Cancel")}</button>`;
    d.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) d.close(b.value); else if (e.target === d) d.close(""); });
    d.addEventListener("close", () => { d.remove(); done(d.returnValue); });
    document.body.append(d); d.showModal();
  });
}

/** Line chart. points: [{ v, label, text }]. Charts run left to right in both languages. */
export function lineChart(points) {
  const v = points.map((p) => p.v), a = Math.min(...v), b = Math.max(...v), one = v.length === 1, X = (i) => (one ? 160 : 8 + i * (304 / (v.length - 1))), Y = (n) => (a === b ? 53 : 88 - ((n - a) / (b - a)) * 70);
  const skip = Math.ceil(points.length / 6);
  return `<div dir="ltr"><svg class="line" viewBox="0 0 320 100" role="img" aria-label="${points.map((p) => `${p.label}: ${p.text ?? p.v}`).join(", ")}"><path d="M${v.map((n, i) => `${X(i)} ${Y(n)}`).join("L")}" fill="none" stroke="var(--ink-lime)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>${points.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="4" fill="var(--ink-lime)" data-v="${p.text ?? p.v}" style="--i:${Math.min(i, 9)}"/>`).join("")}<g class="tip" style="opacity:0"><rect x="-30" y="-17" width="60" height="22" rx="8"/><text text-anchor="middle" y="-1"></text></g></svg><div class="axis">${points.map((p, i) => (i % skip && i !== points.length - 1 ? "" : `<span>${p.label}</span>`)).join("")}</div></div>`;
}
/** Bars. list: [{ v, label, on }] */
export const bars = (list) => { const max = Math.max(1, ...list.map((x) => x.v)); return `<div class="bars" dir="ltr">${list.map((x) => `<div class="${x.on ? "on" : ""}"><b>${x.v || ""}</b><i style="height:${Math.max(4, (x.v / max) * 74)}px"></i><small>${x.label}</small></div>`).join("")}</div>`; };

/** A short message. sound is a name from sound.js. */
export function toast(text, sound) {
  if (sound) play(sound);
  const box = document.getElementById("toast");
  box.textContent = text; box.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => box.classList.remove("show"), Math.max(2600, text.length * 60));
}
