/** The rules of the app. rules.json is shared with the python tests, so the app and the server cannot drift apart. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../web/logic.js";

const RULES = JSON.parse(readFileSync(new URL("rules.json", import.meta.url), "utf8"));
const session = (sets, { day = "2027-01-02", started = 1, status = "completed", min = 8, max = 12, id = `s${started}` } = {}) => ({ id, day, started, status, split_day: "d", exs: [{ ex: "bench", min, max, sets: 3, rest: 90 }], done: sets.map(([kg, reps], i) => ({ id: `${id}-${i}`, ex: "bench", kg, reps, at: started + i })) });

test("recovery score", () => { for (const [sleep, water, streak, want] of RULES.recovery) assert.equal(L.recoveryScore(sleep, water, streak), want); });
test("records", () => { for (const r of RULES.records) { const old = r.before.map((kg, i) => session([[kg, 8]], { started: i * 10 + 1 })), s = session(r.sets.map((kg) => [kg, 8]), { started: 1000 }); assert.deepEqual(L.markRecords(s, [...old, s]).done.map((x) => x.pr), r.pr, r.why); } });
test("the next weight", () => {
  const next = (...sets) => L.nextWeight([session(sets)], "bench");
  assert.equal(L.nextWeight([], "bench"), null);
  assert.deepEqual(next([60, 12], [60, 12]), { kg: 62.5, change: 2.5 });
  assert.deepEqual(next([60, 12], [60, 10]), { kg: 60, change: 0 });
  assert.deepEqual(next([60, 12], [60, 7]), { kg: 57.5, change: -2.5 });
  assert.equal(next([2.5, 3]).kg, 2.5, "never below the smallest weight");
  assert.equal(next([0, 12]).change, 0, "nothing to add on a bodyweight exercise");
  assert.equal(L.nextWeight([session([[60, 12]]), session([[90, 12]], { started: 9, status: "discarded" })], "bench").kg, 62.5, "a discarded workout does not count");
});
test("days and weeks", () => {
  assert.equal(L.weekStart("2027-01-01"), "2026-12-26"); assert.equal(L.weekStart("2027-01-02"), "2027-01-02"); // weeks start on Saturday
  assert.equal(L.addDays("2027-02-28", 1), "2027-03-01"); assert.equal(L.daysBetween("2026-12-31", "2027-01-02"), 2); assert.equal(L.weekDays("2027-01-05").length, 7);
});
test("today's workout, and the next one after it is done", () => {
  const split = { days: [{ id: "a", day: 6, list: [1] }, { id: "b", day: 1, list: [1] }] };
  assert.equal(L.nextWorkout(split, [], "2027-01-02").plan.id, "a");
  const n = L.nextWorkout(split, [{ day: "2027-01-02", status: "completed", split_day: "a" }], "2027-01-02"); assert.equal(n.plan.id, "b"); assert.equal(n.inDays, 2);
  assert.equal(L.nextWorkout(null, []), null);
});
test("the daily target", () => {
  const a = L.dailyTarget({ gender: "Man", birth: 2002, height: 178, weight: 80, goal: "Build muscle", days: 4 }, 2027); assert.ok(a.kcal > 2700 && a.kcal < 3100 && a.p === 160, JSON.stringify(a));
  assert.ok(Math.abs(a.p * 4 + a.c * 4 + a.f * 9 - a.kcal) < 10, "the parts add up to the calories");
  assert.ok(L.dailyTarget({ gender: "Woman", birth: 1965, height: 150, weight: 45, goal: "Lose fat", days: 2 }, 2027).kcal >= 1300, "never too low");
  const teen = { gender: "Man", birth: 2012, height: 170, weight: 70, days: 4 }; assert.equal(L.dailyTarget({ ...teen, goal: "Lose fat" }, 2027).kcal, L.dailyTarget({ ...teen, goal: "Stay fit" }, 2027).kcal, "no cut under 18");
});
test("a streak ends at the first empty day", () => { const on = new Set(["2027-01-02", "2027-01-01", "2026-12-30"]); assert.equal(L.streak((d) => on.has(d), "2027-01-02"), 2); });
test("things said out loud", () => {
  assert.deepEqual(L.understand("85 كيلو 8 عدات"), { set: { kg: 85, reps: 8 } }); assert.deepEqual(L.understand("٨٥ كيلو ٨ عدات"), { set: { kg: 85, reps: 8 } }); assert.deepEqual(L.understand("85 kilos 8 reps"), { set: { kg: 85, reps: 8 } });
  assert.deepEqual(L.understand("شربت 500 مل مياه"), { water: 500 }); assert.deepEqual(L.understand("شربت كوبايتين مياه"), { water: 500 }); assert.deepEqual(L.understand("نمت 7 ساعات"), { sleep: 7 });
  assert.equal(L.understand("أتمرن إيه النهارده؟"), null);
});
