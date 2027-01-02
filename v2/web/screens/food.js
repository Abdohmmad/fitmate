/** Food diary, adding food (search, photo, label, by hand), meal ideas and the shopping list. */
import { S, api, eatenOn, removeMeal, saveMeal, setProfile, setShopping, uid } from "../store.js";
import { FOODS, RECIPES, foodItem, suggest } from "../foods.js";
import { plain } from "../exercises.js";
import { addDays, dailyTarget, fromIso, iso, sum } from "../logic.js";
import { count, date, lang, num, t, gap } from "../i18n.js";
import { ask, bar, btn, chips, empty, esc, field, ic, iconBtn, photo, stats, toast, top } from "../ui.js";
import { go, redraw } from "../nav.js";
import { play, wake } from "../sound.js";
import { error, why } from "./start.js";

const SLOTS = ["Breakfast", "Lunch", "Dinner", "Snack"];
const slotNow = () => { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 17 ? "Lunch" : h < 23 ? "Dinner" : "Snack"; };
/** Where new food goes. Chosen in the diary, so adding to yesterday works too. */
let to = { day: "", slot: "" };
const place = () => ({ day: to.day || iso(), slot: to.slot || slotNow() });
const dayLabel = (d) => (d === iso() ? t("Today") : d === addDays(iso(), -1) ? t("Yesterday") : date(fromIso(d), { weekday: "long", day: "numeric", month: "short" }));
const macros = (x) => stats([[num(x.kcal), t("kcal")], [num(x.p) + gap + t("g"), t("protein")], [num(x.c) + gap + t("g"), t("carbs"), "blue"], [num(x.f) + gap + t("g"), t("fat"), "amber"]]);
const target = () => S.profile.target ?? { kcal: 2000, p: 120, c: 220, f: 60 };
const ICON = { photo: "camera", label: "file", manual: "edit", foods: "apple", recipe: "food" };
export function log(items, source) {
  const { day, slot } = place(); saveMeal({ id: uid(), day, slot, source, items });
  toast(t("Added to {slot}", { slot: t(slot) }), "meal"); go(day === iso() ? "#diary" : "#diary/" + day, location.hash.startsWith("#detected"));
}

const diary = { tab: "food", html(d) {
  const day = /^\d{4}-\d\d-\d\d$/.test(d ?? "") ? d : iso(), e = eatenOn(day), g = target(); to = { day, slot: "" };
  return `<header class="head"><h1 class="grow">${t("Food")}</h1>${iconBtn("bulb", "#meals", t("Meal ideas"), "sq")}${iconBtn("cart", "#shopping", t("Shopping list"), "sq")}</header>
  <div class="between day-nav">${iconBtn("back", "#diary/" + addDays(day, -1), t("Previous day"))}<b>${dayLabel(day)}</b>${day < iso() ? iconBtn("next", "#diary/" + addDays(day, 1), t("Next day")) : "<span class='ibtn ghost'></span>"}</div>
  <section class="card"><div class="between"><h2>${t("{a} of {b} kcal", { a: num(e.kcal), b: num(g.kcal) })}</h2><button class="link" data-go="#target">${t("Change")}</button></div>${bar(e.kcal / g.kcal)}<small>${e.kcal > g.kcal ? t("{n} kcal over your target", { n: num(e.kcal - g.kcal) }) : t("{n} kcal left", { n: num(g.kcal - e.kcal) })}</small>
    <div class="macro">${[["p", "protein", ""], ["c", "carbs", "blue"], ["f", "fat", "amber"]].map(([k, name, tone]) => `<div><small>${t(name)}</small><b class="${tone}">${num(e[k])}<small> / ${num(g[k])}${gap}${t("g")}</small></b><div class="bar ${tone}"><i style="width:${Math.min(100, (e[k] / g[k]) * 100)}%"></i></div></div>`).join("")}</div></section>
  ${SLOTS.map((s) => { const list = S.meals.filter((m) => m.day === day && m.slot === s), k = sum(list.flatMap((m) => m.items)).kcal; return `<section class="card meal"><div class="between"><h2>${t(s)}</h2>${k ? `<small>${num(k)} ${t("kcal")}</small>` : ""}${iconBtn("plus", "add-to:" + s, t("Add to {slot}", { slot: t(s) }), "soft")}</div>${list.map((m) => `<div class="kv"><button class="grow" data-go="#meal/${m.id}"><b>${esc(m.items.map((i) => i.name).join(t(", ")))}</b><small>${num(sum(m.items).kcal)} ${t("kcal")} · ${num(sum(m.items).p)}${gap}${t("g")} ${t("protein")}</small></button>${iconBtn("trash", "meal-remove:" + m.id, t("Delete"), "plain")}</div>`).join("")}</section>`; }).join("")}
  ${btn(t("Add food"), "#add-food", "", "plus")}${btn(t("Take a photo of your meal"), "#meal-camera", "alt", "camera")}`;
} };

/* ---------- search ---------- */
const QUICK = ["egg", "foul", "baladi", "chicken-breast", "rice", "greek", "banana", "salad", "tuna", "koshari", "oats", "areesh"];
const addFood = {
  tab: "food", keep: true,
  html: () => { const p = place(); return top(t("Add food"), { left: iconBtn("back", "#diary/" + p.day, t("Go back")) }) + chips(SLOTS, p.slot, "slot", "fill") + (p.day === iso() ? "" : `<small class="center">${dayLabel(p.day)}</small>`)
    + `<div class="ways">${[["camera", "Photo", "#meal-camera"], ["file", "Label", "#label"], ["edit", "By hand", "#manual"], ["bulb", "Ideas", "#meals"]].map(([i, name, h]) => `<button data-go="${h}">${ic(i, 22)}${t(name)}</button>`).join("")}</div>
    <input type="search" id="q" placeholder="${t("Search foods")}" aria-label="${t("Search foods")}" autocomplete="off" /><div class="stack" id="foods"></div><small class="center">${t("The numbers are estimates for usual recipes. Home cooking differs, mostly in the oil.")}</small>`; },
  mount(el) {
    const box = el.querySelector("#foods"), q = el.querySelector("#q");
    const line = (x) => `<button class="row" data-go="#food-item/${x.id}"><span class="grow"><b>${x.name}</b><small>${x.portion} · ${num((x.kcal * x.g) / 100)} ${t("kcal")} · ${num((x.p * x.g) / 100)}${gap}${t("g")} ${t("protein")}</small></span>${ic("plus", 18)}</button>`;
    const often = () => { const n = {}; for (const m of S.meals) for (const i of m.items) n[i.name] = (n[i.name] ?? 0) + 1; const mine = Object.values(FOODS).filter((x) => n[x.name]).sort((a, b) => n[b.name] - n[a.name]).slice(0, 6); return [...new Set([...mine, ...QUICK.map((id) => FOODS[id])])].slice(0, 14); };
    const show = () => { const w = plain(q.value).split(/\s+/).filter(Boolean), list = w.length ? Object.values(FOODS).filter((x) => { const s = plain(x.name + " " + x.other); return w.every((y) => s.includes(y)); }) : often(); box.innerHTML = list.map(line).join("") || `<p class="center muted">${t("This food is not in the list. Add it by hand or from its label.")}</p>${btn(t("Add by hand"), "#manual", "alt")}`; };
    q.addEventListener("input", show); show();
  },
};
const foodItemScreen = {
  tab: "food", keep: true,
  html(id) {
    const x = FOODS[id]; if (!x) return go("#add-food", true) ?? null;
    return top(x.name) + `<form class="stack" data-submit="food-add" data-v="${id}"><div class="two">${field(`${t("Portions")} (${x.portion})`, `<input name="n" type="number" inputmode="decimal" min="0.25" max="20" step="any" value="1" />`)}${field(t("Grams"), `<input name="g" type="number" inputmode="numeric" min="1" max="5000" step="any" value="${x.g}" />`)}</div>
      <div class="chips fill">${[0.5, 1, 1.5, 2, 3].map((n) => `<button type="button" class="chip" data-n="${n}">${n}</button>`).join("")}</div><div id="sum"></div>${btn(t("Add to {slot}", { slot: t(place().slot) }))}</form>`;
  },
  mount(el, id) {
    const x = FOODS[id]; if (!x) return;
    const f = el.querySelector("form").elements, box = el.querySelector("#sum"), show = () => { box.innerHTML = macros(foodItem(id, +f.g.value || 0)); };
    f.n.addEventListener("input", () => { f.g.value = Math.round(x.g * (+f.n.value || 0)); show(); });
    f.g.addEventListener("input", () => { f.n.value = Math.round(((+f.g.value || 0) / x.g) * 100) / 100; show(); });
    el.querySelectorAll("[data-n]").forEach((b) => b.addEventListener("click", () => { f.n.value = b.dataset.n; f.n.dispatchEvent(new Event("input")); }));
    show();
  },
};

/* ---------- photo and label ---------- */
let found = null; // { items, sure, source, img, portion }
/** A photo small enough to send: the long side is 1024 px. */
async function shrink(file) {
  const b = await createImageBitmap(file), k = Math.min(1, 1024 / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}
const capture = (kind, title, text, icon) => ({
  tab: "food", keep: true,
  html: () => top(t(title)) + `<section class="shoot"><div class="frame" id="frame">${ic(icon, 54)}</div><p class="center muted" id="scan-text" role="status">${t(text)}</p></section><div class="two"><label class="btn">${ic("camera", 18)}${t("Take a photo")}<input type="file" accept="image/*" capture="environment" hidden></label><label class="btn alt">${ic("share", 18)}${t("From the phone")}<input type="file" accept="image/*" hidden></label></div>
    ${btn(t("Add by hand"), "#manual", "ghost")}<small class="center">${t("The photo is sent to Google's AI to be read, and FitMate does not keep it. Keep faces out of it.")}</small>`,
  mount(el) {
    const frame = el.querySelector("#frame"), text_ = el.querySelector("#scan-text"); let gone = false;
    // Say it before the person takes a photo, not after
    api("GET", "health").then((x) => x.ai || Promise.reject({ code: "no_ai" })).catch((x) => { if (gone) return; text_.innerHTML = `<span class="red">${esc(why(x))}</span>`; el.querySelectorAll(".two .btn").forEach((b) => { b.classList.add("off"); b.querySelector("input").disabled = true; }); });
    el.addEventListener("click", () => wake()?.catch(() => {})); // the sounds come later, when the camera gives the photo back
    el.addEventListener("change", async (e) => {
      const file = e.target.files?.[0]; if (!file) return; e.target.value = "";
      let img;
      try { img = await shrink(file); } catch { text_.textContent = t("This file is not a photo"); play("wrong"); return; }
      play("photo");
      frame.innerHTML = `<img src="${img}" alt="">`; frame.classList.add("busy"); text_.textContent = t("Reading the photo…");
      try {
        const out = await api("POST", "ai/" + kind, { image: img, day: iso(), lang }); if (gone) return;
        found = { items: kind === "meal" ? out.items : [out.item], sure: kind === "label" || out.sure, source: kind === "meal" ? "photo" : "label", img, portion: 1 };
        play("found"); go("#detected", true);
      } catch (x) { if (gone) return; play("wrong"); frame.classList.remove("busy"); text_.innerHTML = `<span class="red">${esc(why(x))}</span>`; }
    });
    return () => { gone = true; };
  },
});
const mealCamera = capture("meal", "Photo of your meal", "Take the photo from above, in good light, with the whole plate in it.", "food");
const label = capture("label", "Nutrition label", "Keep the table of numbers straight, close and sharp.", "file");
const scaled = () => found.items.map((x) => ({ ...x, g: x.g && Math.round(x.g * found.portion), ...Object.fromEntries(["kcal", "p", "c", "f"].map((k) => [k, Math.round(x[k] * found.portion * 10) / 10])) }));
const detected = { tab: "food", keep: true, html() {
  if (!found) return go("#add-food", true) ?? null;
  const items = scaled();
  return top(t("Is this right?"), { sub: t("Check it before you save") }) + `<img class="plate" src="${found.img}" alt="">` + (found.sure ? "" : `<section class="card" style="flex-direction:row"><span class="amber">${ic("alert")}</span><small>${t("The portion is hard to judge from this photo. Check the grams.")}</small></section>`)
    + `<section class="card on"><div class="between"><b>${t(found.source === "label" ? "Servings" : "Portion")}</b><div class="between">${iconBtn("minus", "portion:-0.25", t("Less"))}<b dir="ltr">${num(found.portion, 2)}×</b>${iconBtn("plus", "portion:0.25", t("More"), "soft")}</div></div>${macros(sum(items))}</section>
    <div class="stack">${items.map((x, i) => `<div class="row"><button class="grow" data-act="item-edit" data-v="${i}"><b>${esc(x.name)}</b><small>${x.g ? `${num(x.g)} ${t("g")} · ` : ""}${num(x.kcal)} ${t("kcal")} · ${num(x.p)}${gap}${t("g")} ${t("protein")}</small></button>${iconBtn("edit", "item-edit:" + i, t("Edit"), "plain")}${found.items.length > 1 ? iconBtn("trash", "item-drop:" + i, t("Delete"), "plain") : ""}</div>`).join("")}</div>
    ${chips(SLOTS, place().slot, "slot", "fill")}<span class="push"></span>${btn(t("Add to my diary"), "detected-save", "", "check")}`;
} };
/** Edits one item in a dialog. Resolves to the new item, or null. */
function editItem(x) {
  return new Promise((done) => {
    const d = document.createElement("dialog"), n = (k, l, v) => field(t(l), `<input name="${k}" type="number" inputmode="decimal" min="0" max="10000" step="any" value="${v ?? ""}" ${k === "g" ? "" : "required"} />`);
    d.innerHTML = `<form class="stack">${field(t("Name"), `<input name="name" required maxlength="100" value="${esc(x.name)}" />`)}<div class="two">${n("g", "Grams", x.g)}${n("kcal", "Calories (kcal)", x.kcal)}${n("p", "Protein (g)", x.p)}${n("c", "Carbs (g)", x.c)}${n("f", "Fat (g)", x.f)}</div><div class="two"><button type="button" class="btn alt">${t("Cancel")}</button><button class="btn">${t("Save")}</button></div></form>`;
    const f = d.querySelector("form").elements; let out = null;
    if (x.g) f.g.addEventListener("input", () => { const k = (+f.g.value || 0) / x.g; for (const m of ["kcal", "p", "c", "f"]) f[m].value = Math.round(x[m] * k * 10) / 10; }); // new grams change the rest
    d.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); out = { name: f.name.value.trim(), g: +f.g.value || null, kcal: +f.kcal.value, p: +f.p.value, c: +f.c.value, f: +f.f.value }; d.close(); });
    d.querySelector("[type=button]").addEventListener("click", () => d.close());
    d.addEventListener("close", () => { d.remove(); done(out); });
    document.body.append(d); d.showModal();
  });
}

const manual = { tab: "food", keep: true, html: () => top(t("Add by hand")) + `<form class="stack" data-submit="manual">${field(t("What did you eat?"), `<input name="name" required maxlength="100" />`)}${chips(SLOTS, place().slot, "slot", "fill")}
  <div class="two">${[["kcal", "Calories (kcal)"], ["p", "Protein (g)"], ["c", "Carbs (g)"], ["f", "Fat (g)"]].map(([k, l]) => field(t(l), `<input name="${k}" type="number" inputmode="decimal" min="0" max="5000" step="any" ${k === "kcal" ? "required" : ""} />`)).join("")}</div>${btn(t("Add to my diary"))}</form>` };
const meal = { tab: "food", keep: true, html(id) {
  const m = S.meals.find((x) => x.id === id); if (!m) return go("#diary", true) ?? null;
  return top(t(m.slot), { sub: dayLabel(m.day), left: iconBtn("back", "#diary/" + m.day, t("Go back")) }) + macros(sum(m.items)) + `<div class="stack">${m.items.map((x, i) => `<div class="row"><span class="slot">${ic(ICON[m.source] ?? "apple")}</span><span class="grow"><b>${esc(x.name)}</b><small>${x.g ? `${num(x.g)} ${t("g")} · ` : ""}${num(x.kcal)} ${t("kcal")}</small></span>${iconBtn("edit", `meal-item:${id}:${i}`, t("Edit"), "plain")}${m.items.length > 1 ? iconBtn("trash", `meal-item-drop:${id}:${i}`, t("Delete"), "plain") : ""}</div>`).join("")}</div>
    <h2>${t("Meal")}</h2>${chips(SLOTS.map((s) => [`${id}:${s}`, t(s)]), `${id}:${m.slot}`, "meal-slot", "fill")}<span class="push"></span>${m.day === iso() ? "" : btn(t("Eat the same today"), "meal-again:" + id, "alt", "flip")}${btn(t("Delete"), "meal-remove:" + id, "danger")}`;
} };

/* ---------- ideas ---------- */
const meals = { tab: "food", html(s) {
  const slot = SLOTS.includes(s) ? s : slotNow(), e = eatenOn(iso()), g = target(), left = { kcal: g.kcal - e.kcal, p: Math.max(0, g.p - e.p) }, list = suggest(left, slot);
  return top(t("Meal ideas")) + chips(SLOTS, slot, "ideas", "fill") + `<section class="card" style="flex-direction:row"><span class="lime">${ic("bulb")}</span><small>${left.kcal > 0 ? t("You have {a} kcal and {b} g of protein left today. The best fit is first.", { a: num(left.kcal), b: num(left.p) }) : t("You reached your calories today. These are for your next days.")}</small></section>
    <div class="stack">${list.slice(0, 7).map((r, i) => `<button class="row" data-go="#recipe/${r.id}">${r.img ? photo(r.img, "", "slot shot big") : `<span class="slot big">${ic("food")}</span>`}<span class="grow">${i ? "" : `<small class="over">${t("Best fit")}</small>`}<b>${r.name}</b><small>${num(r.total.kcal)} ${t("kcal")} · ${num(r.total.p)}${gap}${t("g")} ${t("protein")} · ${count("minute", r.min)}</small></span>${ic("next", 18)}</button>`).join("")}</div>${btn(t("Ask the coach for something else"), "coach-ask:" + t("What can I eat now?"), "alt", "chat")}`;
} };
const recipe = { tab: "food", html(id) {
  const r = RECIPES.find((x) => x.id === id); if (!r) return go("#meals", true) ?? null;
  return top(r.name, { sub: count("minute", r.min) }) + (r.img ? photo(r.img, "", "plate") : "") + macros(r.total) + `<section class="card"><h2>${t("Ingredients")}</h2>${r.items.map((x) => `<div class="kv"><span>${x.name}</span><b>${num(x.g)} ${t("g")}</b></div>`).join("")}</section><section class="card"><h2>${t("How to make it")}</h2><ol class="tips">${r.steps.map((x) => `<li>${x}</li>`).join("")}</ol></section>
    <span class="push"></span>${chips(SLOTS, place().slot, "slot", "fill")}${btn(t("I ate this"), "recipe-eat:" + id, "", "check")}${btn(t("Add the ingredients to my shopping list"), "recipe-shop:" + id, "alt", "cart")}`;
} };
const shopping = { tab: "food", keep: true, html: () => top(t("Shopping list")) + `<form class="reply" data-submit="shop-add"><input name="name" required maxlength="100" aria-label="${t("Add something")}" placeholder="${t("Add something")}" autocomplete="off" /><button class="btn small">${t("Add")}</button></form>`
  + (S.shopping.length ? `<div class="stack">${[...S.shopping].sort((a, b) => a.done - b.done).map((x) => `<div class="row"><button class="grow check-line ${x.done ? "off" : ""}" data-act="shop-tick" data-v="${x.id}" aria-pressed="${x.done}"><span class="slot ${x.done ? "fill" : ""}">${ic(x.done ? "check" : "cart")}</span><span><b>${esc(x.name)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ""}</span></button>${iconBtn("trash", "shop-drop:" + x.id, t("Delete"), "plain")}</div>`).join("")}</div><span class="push"></span><div class="two">${btn(t("Share"), "shop-share", "alt", "share")}${btn(t("Remove what I bought"), "shop-clear", "alt", "trash")}</div>`
    : empty("cart", t("Your list is empty"), t("Add things yourself, or open a meal idea and add its ingredients."), btn(t("Meal ideas"), "#meals", "alt"))) };
const targetScreen = { tab: "food", keep: true, html: () => { const g = target(); return top(t("Daily target")) + `<p class="muted">${t("Worked out from your height, weight, age, training days and goal. Change it if a dietitian gave you other numbers.")}</p><form class="stack" data-submit="target"><div class="two">${[["kcal", "Calories (kcal)", 1000, 7000], ["p", "Protein (g)", 20, 500], ["c", "Carbs (g)", 0, 1200], ["f", "Fat (g)", 10, 400]].map(([k, l, a, b]) => field(t(l), `<input name="${k}" type="number" inputmode="numeric" required min="${a}" max="${b}" value="${g[k]}" />`)).join("")}</div>${error}${btn(t("Save"))}</form>${btn(t("Work it out again from my profile"), "target-auto", "alt", "flip")}`; } };
export const screens = { diary, "add-food": addFood, "food-item": foodItemScreen, "meal-camera": mealCamera, label, detected, manual, meal, meals, recipe, shopping, target: targetScreen };

const mealOf = (v) => { const [id, x] = v.split(":"); return [S.meals.find((m) => m.id === id), x]; };
export const actions = {
  "add-to": (v) => { to.slot = v; go("#add-food"); },
  "slot": (v, b) => { to = { ...place(), slot: v }; for (const c of b.parentElement.children) { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); } const main = b.closest("main").querySelector("form .btn:not(.alt)"); if (main && location.hash.startsWith("#food-item")) main.textContent = t("Add to {slot}", { slot: t(v) }); },
  "ideas": (v) => go("#meals/" + v, true),
  "food-add": (id, f) => { const g = +f.elements.g.value; if (g > 0) log([foodItem(id, g)], "foods"); },
  "portion": (v) => { found.portion = Math.min(5, Math.max(0.25, found.portion + +v)); play("tap"); redraw(); },
  "item-edit": async (v) => { const x = await editItem(scaled()[v]); if (!x) return; found.items = scaled(); found.portion = 1; found.items[v] = x; redraw(); },
  "item-drop": (v) => { found.items.splice(+v, 1); redraw(); },
  "detected-save": () => { const x = found; log(scaled(), x.source); found = null; },
  "manual": (_, f) => { const e = f.elements; log([{ name: e.name.value.trim(), g: null, kcal: +e.kcal.value, p: +e.p.value || 0, c: +e.c.value || 0, f: +e.f.value || 0 }], "manual"); },
  "meal-remove": async (v) => { const m = S.meals.find((x) => x.id === v); if (!m || !(await ask(t("Delete this meal?"), esc(m.items.map((i) => i.name).join(t(", "))), t("Delete"), { danger: true }))) return; removeMeal(v); if (location.hash.startsWith("#meal/")) go("#diary/" + m.day, true); else redraw(); },
  "meal-item": async (v) => { const [m, i] = mealOf(v), x = await editItem(m.items[i]); if (x) { m.items[i] = x; saveMeal(m); redraw(); } },
  "meal-item-drop": (v) => { const [m, i] = mealOf(v); m.items.splice(+i, 1); saveMeal(m); redraw(); },
  "meal-slot": (v) => { const [m, s] = mealOf(v); m.slot = s; saveMeal(m); redraw(); },
  "meal-again": (v) => { const [m] = mealOf(v); to = { day: iso(), slot: m.slot }; log(structuredClone(m.items), m.source); },
  "recipe-eat": (v) => log(RECIPES.find((r) => r.id === v).items, "recipe"),
  "recipe-shop": (v) => {
    const have = new Map(S.shopping.filter((x) => !x.done).map((x) => [x.name, x])), list = [...S.shopping];
    for (const x of RECIPES.find((r) => r.id === v).items) { const old = have.get(x.name), g = old && /^(\d+) /.exec(old.note ?? ""); if (old) { if (g) old.note = `${+g[1] + x.g} ${t("g")}`; } else list.push({ id: uid(), name: x.name, note: `${x.g} ${t("g")}`, done: false }); }
    setShopping(list); toast(t("Added to your shopping list"), "saved");
  },
  "shop-add": (_, f) => { const name = f.elements.name.value.trim(); if (!name) return; setShopping([...S.shopping, { id: uid(), name, note: null, done: false }]); play("tap"); redraw(); document.querySelector("form.reply input")?.focus(); },
  "shop-tick": (v) => { const x = S.shopping.find((y) => y.id === v); x.done = !x.done; play(x.done ? "set" : "off"); setShopping(S.shopping); redraw(); },
  "shop-drop": (v) => { setShopping(S.shopping.filter((x) => x.id !== v)); redraw(); },
  "shop-clear": () => { const left = S.shopping.filter((x) => !x.done); if (left.length === S.shopping.length) return toast(t("Tap the things you bought first"), "wrong"); play("gone"); setShopping(left); redraw(); },
  "shop-share": async () => { const text = S.shopping.filter((x) => !x.done).map((x) => `- ${x.name}${x.note ? ` (${x.note})` : ""}`).join("\n") || "-"; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t("The list was copied"), "saved"); } } catch (e) { if (e.name !== "AbortError") toast(t("The list could not be shared")); } },
  "target": (_, f) => { const e = f.elements; setProfile({ target: { kcal: Math.round(+e.kcal.value), p: Math.round(+e.p.value), c: Math.round(+e.c.value), f: Math.round(+e.f.value) } }); toast(t("Saved"), "saved"); go("#diary"); },
  "target-auto": () => { const p = S.profile; if (!p.height || !p.weight || !p.birth) return toast(t("Finish your profile first"), "wrong"); setProfile({ target: dailyTarget(p) }); toast(t("Saved"), "saved"); redraw(); },
};
