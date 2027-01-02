/** Every colour theme is complete, known to the server, and easy to read in dark and in light. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8"), css = read("web/app.css");
const block = (selector) => { const i = css.indexOf("\n" + selector + " {"); assert.ok(i >= 0, selector); return Object.fromEntries([...css.slice(i, css.indexOf("}", i)).matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]])); };
const ids = [...read("web/screens/profile.js").match(/const COLORS = (.*);/)[1].matchAll(/\["(\w+)", /g)].map((m) => m[1]);
const dark = Object.fromEntries(ids.map((id) => [id, block(id === "lime" ? ":root, .cam, [data-color=lime]" : `[data-color=${id}], [data-color=${id}] .cam`)]));
const light = Object.fromEntries(ids.map((id) => [id, block(id === "lime" ? "[data-theme=light]" : `[data-color=${id}][data-theme=light]`)]));

const lum = (h) => { h = h.slice(1); if (h.length === 3) h = [...h].map((c) => c + c).join(""); const [r, g, b] = [0, 2, 4].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("the page and the server know the same themes", () => assert.deepEqual(ids, [...read("server/models.py").match(/COLORS = \((.*)\)/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1])));
test("no theme misses a colour that another one has", () => {
  for (const id of ids) { assert.deepEqual(Object.keys(dark[id]).sort(), Object.keys(dark.lime).sort(), id); assert.deepEqual(Object.keys(light[id]).sort(), Object.keys(light.lime).sort(), id + " light"); }
});
test("text is easy to read in every theme", () => {
  const low = [];
  for (const id of ids) for (const [name, c] of [["dark", dark[id]], ["light", light[id]]]) {
    const pairs = [["on-lime", "lime"], ["ink-lime", "lime-soft"], ["red", "red-soft"], ...["bg", "card", "card-2"].flatMap((g) => ["text", "muted", "ink-lime", "red", "amber", "blue"].map((t) => [t, g]))];
    for (const [a, b] of pairs) { const r = contrast(c[a], c[b]); if (r < 4.5) low.push(`${id} ${name}: ${a} on ${b} ${r.toFixed(2)}`); }
  }
  assert.deepEqual(low, []);
});
test("correct and wrong do not look alike in the squat check", () => {
  const hue = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (d < 0.1) return null; return ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360; };
  for (const id of ids) { const h = hue(dark[id].good); assert.ok(h === null || Math.min(h, 360 - h) > 60, `${id}: ${dark[id].good}`); }
});
