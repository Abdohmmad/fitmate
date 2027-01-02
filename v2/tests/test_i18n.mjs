/** Every text of the interface has an Arabic one, with the same {values}, and no Arabic text is left over. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { keys } from "./keys.mjs";
import { AR, COUNT_AR } from "../web/ar.js";

const used = keys(), holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
test("nothing is missing", () => assert.deepEqual(used.filter(({ k }) => !(k in AR)).map(({ k, f }) => `${f}: ${k}`), []));
test("nothing is left over", () => { const all = new Set(used.map((x) => x.k)); assert.deepEqual(Object.keys(AR).filter((k) => !all.has(k)), []); });
test("the values are the same", () => assert.deepEqual(Object.entries(AR).filter(([k, v]) => holes(k) !== holes(v)).map(([k]) => k), []));
test("four forms of every counted word", () => { for (const [k, v] of Object.entries(COUNT_AR)) assert.equal(v.length, 4, k); });
