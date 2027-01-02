/** The sounds: every name that the screens use exists, nothing is made and not used, and a phone can play them. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SOUNDS, lengthOf } from "../web/sound.js";

const web = new URL("../web/", import.meta.url);
const code = [...readdirSync(new URL("screens/", web)).map((f) => "screens/" + f), "ui.js"].map((f) => readFileSync(new URL(f, web), "utf8")).join("\n");

test("the names in the screens and the sounds are the same list", () => {
  const used = new Set([...code.matchAll(/\bplay\(((?:[^()]|\([^()]*\))*)\)/g)].flatMap((m) => [...m[1].replace(/[=!]==? ?"\w+"/g, "").matchAll(/"(\w+)"/g)].map((x) => x[1])));
  for (const line of code.split("\n")) if (line.includes("toast(")) for (const m of line.matchAll(/\), (?:ok \? |first\(\) \? "" : )?"(\w+)"(?: : "(\w+)")?\)/g)) for (const x of m.slice(1)) if (x) used.add(x);
  for (const m of code.match(/const TRY = (.*);/)[1].matchAll(/\["(\w+)", /g)) used.add(m[1]);
  assert.deepEqual([...used].sort(), Object.keys(SOUNDS).sort());
});
test("the sounds are short, and a phone speaker can play them", () => {
  for (const [name, notes] of Object.entries(SOUNDS)) {
    assert.ok(lengthOf(name) <= 1.7, `${name}: ${lengthOf(name)} s`);
    for (const [pitch, , , , to = pitch] of notes) assert.ok(Math.min(pitch, to) >= 300 && Math.max(pitch, to) <= 4000, `${name}: ${pitch} to ${to} Hz`);
  }
  for (const name of ["tap", "tick", "rep", "set", "sent", "water"]) assert.ok(lengthOf(name) < 0.4, `${name} is heard often, so it is short`);
});
