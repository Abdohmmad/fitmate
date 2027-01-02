/** The first questions, a check of the answers, then the plan to approve. */
import { ApiError, S, api, flush, painNow, saveInjury, setProfile, setSplit, setWeight, uid } from "../store.js";
import { EX } from "../exercises.js";
import { dailyTarget, fromIso, iso, weekDays } from "../logic.js";
import { count, dayName, lang, num, t, gap } from "../i18n.js";
import { btn, chips, empty, ic, iconBtn, stats, toast, top } from "../ui.js";
import { focus, minutes } from "../week.js";
import { range } from "../units.js";
import { go, redraw } from "../nav.js";
import { confetti } from "../fx.js";
import { play } from "../sound.js";

export const GOALS = [["Build muscle", "gym"], ["Lose fat", "flame"], ["Get stronger", "trophy"], ["Stay fit", "apple"]];
export const LEVELS = [["Beginner", "Less than 6 months of training"], ["Intermediate", "6 months to 2 years"], ["Advanced", "More than 2 years"]];
export const EQUIPMENT = [["full_gym", "Full gym", "Machines, bars and dumbbells"], ["dumbbells", "Dumbbells only", "At home or in a small gym"], ["bodyweight", "No equipment", "Your body is enough"]];
export const JOINTS = [["knee", "Knee"], ["hip", "Hip"], ["lower_back", "Lower back"], ["shoulder", "Shoulder"], ["elbow", "Elbow"], ["wrist", "Wrist"], ["ankle", "Ankle"], ["neck", "Neck"]];
export const jointName = (j) => t(JOINTS.find(([k]) => k === j)?.[1] ?? j);
export const equipmentName = (e) => t(EQUIPMENT.find(([k]) => k === e)?.[1] ?? "Full gym");

const STEPS = ["gender", "age", "height", "weight", "goal", "level", "days", "equipment", "pain", "photo", "review"];
const year = new Date().getFullYear();
const WHEEL = { age: ["How old are you?", "years", 13, 90, 22], height: ["How tall are you?", "cm", 120, 220, 170], weight: ["What is your weight?", "kg", 30, 200, 70] };
/** The answers wait here until the person has seen them all. */
let a = null;
const draft = () => (a ??= { gender: S.profile.gender ?? null, age: S.profile.birth ? year - S.profile.birth : 22, height: S.profile.height ?? 170, weight: S.profile.weight ?? 70, goal: S.profile.goal, level: S.profile.level, days: S.profile.days ?? 3, equipment: S.profile.equipment, pain: painNow().map((x) => x.joint), photo: S.profile.photo });
const next = (k) => `#setup/${STEPS[STEPS.indexOf(k) + 1]}`;
const options = (list, on, key) => `<div class="stack options">${list.map(([v, title, text, icon]) => `<button class="row ${v === on ? "chosen" : ""}" data-act="setup-pick" data-v="${key}:${v}" aria-pressed="${v === on}">${icon ? `<span class="slot">${ic(icon)}</span>` : ""}<span class="grow"><b>${t(title)}</b>${text ? `<small>${t(text)}</small>` : ""}</span>${ic("check", 18)}</button>`).join("")}</div>`;

const body = {
  gender: (d) => [t("Let's get to know you"), t("It changes your calories and the body drawing."), `<div class="who">${["Man", "Woman"].map((g) => `<button class="${d.gender === g ? "on" : ""}" data-act="setup-pick" data-v="gender:${g}" aria-pressed="${d.gender === g}">${ic("user", 44)}${t(g)}</button>`).join("")}</div>`],
  goal: (d) => [t("What is your main goal?"), "", options(GOALS.map(([v, icon]) => [v, v, "", icon]), d.goal, "goal")],
  level: (d) => [t("How long have you trained?"), "", options(LEVELS.map(([v, x]) => [v, v, x]), d.level, "level")],
  days: (d) => [t("How many days a week can you train?"), t("Your plan will have exactly this number of days."), `<div class="nums">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button class="chip round ${d.days === n ? "on" : ""}" data-act="setup-pick" data-v="days:${n}" aria-pressed="${d.days === n}">${n}</button>`).join("")}</div>`],
  equipment: (d) => [t("What equipment do you have?"), "", options(EQUIPMENT, d.equipment, "equipment")],
  pain: (d) => [t("Does anything hurt now?"), t("Exercises that load a painful joint are left out of your plan. Choose more than one if you need."), chips(JOINTS.map(([v, l]) => [v, t(l)]), d.pain, "setup-pain", "wrap-center")],
  photo: (d) => [t("Add your photo"), t("It is optional. Only you can see it."), `<label class="photo-pick"><img id="me" src="${d.photo || "img/avatar.webp"}" alt=""><input type="file" accept="image/*" hidden><span class="link">${t("Choose a photo")}</span></label>`],
  review: (d) => [t("Is this right?"), t("Tap a line to change it."), `<div class="stack">${[["gender", "Gender", t(d.gender ?? "")], ["age", "Age", num(d.age)], ["height", "Height", `${d.height} ${t("cm")}`], ["weight", "Weight", `${d.weight} ${t("kg")}`], ["goal", "Goal", t(d.goal ?? "")], ["level", "Level", t(d.level ?? "")], ["days", "Training days", count("day", d.days)], ["equipment", "Equipment", equipmentName(d.equipment)], ["pain", "Pain", d.pain.map(jointName).join(t(", ")) || t("Nothing hurts")]].map(([k, label, v]) => `<button class="kv boxed" data-go="#setup/${k}"><span class="muted">${t(label)}</span><b>${v}</b></button>`).join("")}</div>`],
};
const ready = (k, d) => !["gender", "goal", "level", "equipment"].includes(k) || d[k];
const setup = {
  setup: true, keep: true, cls: "setup",
  html(k) {
    if (!STEPS.includes(k)) return go("#setup/gender", true) ?? null;
    const d = draft(), i = STEPS.indexOf(k), w = WHEEL[k];
    if (k === "review") { const gap = STEPS.find((s) => !ready(s, d)); if (gap) return go("#setup/" + gap, true) ?? null; }
    const [h, p, html] = w ? [t(w[0]), "", `<div class="wheel" id="wheel" data-k="${k}" role="listbox" aria-label="${t(w[0])}" tabindex="0">${Array.from({ length: w[3] - w[2] + 1 }, (_, n) => `<button data-n="${w[2] + n}" tabindex="-1" role="option">${w[2] + n}</button>`).join("")}</div><small class="center">${t(w[1])}</small>`] : body[k](d);
    return `<header class="top">${i ? iconBtn("back", "#setup/" + STEPS[i - 1], t("Go back")) : iconBtn("out", "logout", t("Sign out"))}<div class="bar"><i style="width:${((i + 1) / STEPS.length) * 100}%"></i></div><small>${i + 1}/${STEPS.length}</small></header><h1>${h}</h1>${p ? `<p class="muted">${p}</p>` : ""}<div class="push body">${html}</div><span class="push"></span>
      ${k === "review" ? btn(t("Save and build my plan"), "setup-save") : btn(t(k === "pain" && !d.pain.length ? "Nothing hurts" : k === "photo" && !d.photo ? "Skip" : "Continue"), next(k)).replace("<button", ready(k, d) ? "<button" : "<button disabled")}`;
  },
  mount(el, k) {
    const w = el.querySelector("#wheel"), d = draft();
    if (w) {
      const all = [...w.children], pick = (b) => { all.forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); }); d[k] = +b.dataset.n; };
      const cur = Math.max(0, all.findIndex((b) => +b.dataset.n === Math.round(d[k])));
      w.scrollTop = cur * 56; pick(all[cur]);
      w.addEventListener("scroll", () => pick(all[Math.min(all.length - 1, Math.max(0, Math.round(w.scrollTop / 56)))]));
      w.addEventListener("click", (e) => { const i = all.indexOf(e.target); if (i >= 0) w.scrollTo({ top: i * 56, behavior: "smooth" }); });
      w.addEventListener("keydown", (e) => { const n = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[e.key]; if (n) { e.preventDefault(); w.scrollTop += n * 56; } });
    }
    el.querySelector("input[type=file]")?.addEventListener("change", async (e) => { const p = await smallPhoto(e.target.files[0]); if (p) { d.photo = p; redraw(); } });
  },
};
/** A small square copy of a photo, or null when the file is not a picture. */
export async function smallPhoto(file) {
  try {
    const b = await createImageBitmap(file), c = document.createElement("canvas"), s = Math.min(b.width, b.height);
    c.width = c.height = 200; c.getContext("2d").drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, 200, 200);
    return c.toDataURL("image/jpeg", 0.8);
  } catch { toast(t("This file is not a photo"), "wrong"); return null; }
}

/* ---------- the plan to approve ---------- */
let offer = null, asking = null, variant = 0;
const first = () => !S.profile.onboarded;
async function propose() {
  offer = null;
  // the answers must be on the server before it can use them
  const mine = (asking = flush().then(() => { if (S.queue.length) throw new ApiError("offline", 0); return api("POST", "plan", { day: iso(), lang, variant }); }));
  try { const { plan } = await mine; if (asking === mine) offer = plan; } catch (e) { if (asking === mine) offer = { error: e.code }; }
  if (asking === mine && /^#(new-plan|building)/.test(location.hash)) redraw();
}
const planRow = (x) => `<div class="kv"><span>${EX[x.ex]?.name ?? x.ex}</span><b class="lime">${count("set", x.sets)} × ${range(x)}</b></div>`;
const newPlan = {
  setup: true, keep: true, cls: "glow",
  html() {
    if (!asking) propose();
    if (!offer) return `<div class="push"></div><div class="skel" style="height:26px;width:50%"></div><div class="skel" style="height:150px"></div><div class="skel" style="height:170px"></div><p class="center muted" role="status">${t("Building your plan…")}</p><div class="push"></div>`;
    if (offer.error) return top(t("Your plan")) + empty("offline", t("The plan did not load"), t("Building a plan needs internet. Check it and try again."), btn(t("Try again"), "plan-again")) + (first() ? btn(t("Continue without a plan"), "plan-later", "ghost") : "");
    const target = S.profile.target, days = weekDays();
    return top(t(first() ? "Your plan is ready" : "A new plan"), { left: first() ? "<span></span>" : undefined, sub: t("You can change any part of it later") })
      + (first() && target ? stats([[num(target.kcal), t("kcal a day")], [target.p + gap + t("g"), t("protein")], [offer.days.length, t("days a week")]]) : "")
      + `<div class="between"><h2>${offer.name}</h2><span class="tag ${offer.source === "ai" ? "" : "off"}">${t(offer.source === "ai" ? "Written by AI, checked by rules" : "Built by rules")}</span></div>`
      + offer.days.map((d, i) => `<details class="card fold" ${i ? "" : "open"}><summary><span class="grow"><small class="lime">${dayName(fromIso(days.find((x) => fromIso(x).getDay() === d.day)), true)}</small><b>${d.name}</b><small>${focus(d.list)} · ${count("minute", minutes(d.list))}</small></span>${ic("down", 18)}</summary>${d.list.map(planRow).join("")}</details>`).join("")
      + (painNow().length ? `<small class="center">${t("Left out because of pain: exercises that load the {joints}", { joints: painNow().map((x) => jointName(x.joint)).join(t(", ")) })}</small>` : "")
      + `<span class="push"></span>${btn(t("Use this plan"), "plan-yes", "", "check")}${btn(t("Show me another one"), "plan-again", "alt", "flip")}${first() ? btn(t("Continue without a plan"), "plan-later", "ghost") : ""}`;
  },
  mount: () => () => { if (!/^#(new-plan|exercise)/.test(location.hash)) { offer = null; asking = null; variant = 0; } },
};
export const screens = { setup, "new-plan": newPlan };

const finish = () => { if (first()) { setProfile({ onboarded: true }); confetti(); play("finish"); } offer = null; asking = null; go("#home", true); };
export const actions = {
  "setup-pick": (v) => { const [k, x] = v.split(":"); draft()[k] = k === "days" ? +x : x; if (["goal", "level", "equipment"].includes(k)) go(next(k)); else redraw(); },
  "setup-pain": (v) => { const p = draft().pain, i = p.indexOf(v); if (i < 0) p.push(v); else p.splice(i, 1); redraw(); },
  "setup-save": () => {
    const d = draft(), p = { gender: d.gender, birth: year - d.age, height: d.height, weight: d.weight, goal: d.goal, level: d.level, days: d.days, equipment: d.equipment };
    setProfile({ ...p, ...(d.photo !== S.profile.photo && { photo: d.photo }), target: dailyTarget(p) });
    setWeight(iso(), d.weight);
    for (const j of d.pain) if (!painNow().some((x) => x.joint === j)) saveInjury({ id: uid(), joint: j, severity: "moderate", note: null, day: iso(), resolved: null });
    for (const x of painNow()) if (!d.pain.includes(x.joint)) saveInjury({ ...x, resolved: iso() });
    a = null; asking = null; go("#new-plan", true);
  },
  "plan-again": () => { if (!offer?.error) variant++; propose(); redraw(); },
  "plan-yes": () => { setSplit({ id: uid(), name: offer.name, source: offer.source, days: offer.days.map((d) => ({ id: uid(), ...d })) }); toast(t("Your plan is saved"), first() ? "" : "saved"); finish(); },
  "plan-later": finish,
};
