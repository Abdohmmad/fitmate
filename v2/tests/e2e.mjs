/**
 * Opens the real app in Chromium with its own server and an empty database, and uses it like a person.
 *   npm i -D playwright && npx playwright install chromium     (once)
 *   node --test tests/e2e.mjs
 * PYTHON=... chooses the python. The camera test needs ffmpeg and is skipped without it.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = fileURLToPath(new URL("..", import.meta.url)), DIR = mkdtempSync(join(tmpdir(), "fitmate-")), PORT = 8200 + Math.floor(Math.random() * 700), B = `http://localhost:${PORT}/`;
const python = process.env.PYTHON ?? (process.platform === "win32" ? "python" : "python3");
let server, browser;
const y4m = join(DIR, "squat.mjpeg");

before(async () => {
  server = spawn(python, ["run.py", "--port", String(PORT)], { cwd: ROOT, env: { ...process.env, DATABASE_URL: `sqlite:///${join(DIR, "t.db").replaceAll("\\", "/")}`, GEMINI_API_KEY: "", ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "admin-pass-1" }, stdio: "ignore" });
  for (let i = 0; i < 120; i++) { if (await fetch(B + "api/health").then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 250)); }
  const clip = spawnSync("ffmpeg", ["-v", "error", "-stream_loop", "3", "-i", join(ROOT, "web/video/front-squat.mp4"), "-t", "20", "-vf", "scale=640:-2", "-q:v", "4", "-c:v", "mjpeg", "-an", y4m]);
  browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", ...(clip.status === 0 ? [`--use-file-for-fake-video-capture=${y4m}`] : [])] });
}, { timeout: 90000 });
after(async () => { await browser?.close(); server?.kill(); rmSync(DIR, { recursive: true, force: true, maxRetries: 5 }); });

let n = 0;
/** A new person on a phone. With plan = true the questions are answered through the API, so most tests start at home. */
async function person({ lang = "ar", plan = true, w = 390, h = 844, theme = "dark", hear = false } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800, isMobile: w < 800, serviceWorkers: hear ? "block" : "allow" }), p = await c.newPage(), email = `p${process.pid}-${++n}@example.com`;
  p.setDefaultTimeout(8000); p.wrong = [];
  p.on("pageerror", (e) => p.wrong.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|INFO:|WebGL|GL Driver/.test(m.text())) p.wrong.push(m.text()); });
  await c.addInitScript(([lang, theme]) => { if (!localStorage.getItem("fitmate-look")) localStorage.setItem("fitmate-look", JSON.stringify({ lang, theme })); }, [lang, theme]);
  const call = async (method, path, data) => { const r = await c.request.fetch(B + "api/" + path, { method, data, headers: { "X-FitMate": "1" } }); return r.json(); };
  const must = async (...a) => { const r = await call(...a); assert.ok(r.ok, `${a[1]}: ${JSON.stringify(r).slice(0, 200)}`); return r; };
  // hear: the page also writes down each sound that it really plays, and when
  if (hear) await c.route("**/sound.js", async (r) => { const x = await r.fetch(), code = (await x.text()).replace("sing(c, name, from) {", "$& if (c instanceof AudioContext) (globalThis.heard ??= []).push([name, c.state, performance.now() + (from - c.currentTime) * 1000]);"); await r.fulfill({ response: x, body: code }); });
  if (plan) {
    await must("POST", "auth/register", { name: "Test Person", email, password: "password-1", language: lang });
    await must("PUT", "profile", { lang, theme, gender: "Man", birth: new Date().getFullYear() - 25, height: 178, weight: 80, goal: "Build muscle", level: "Intermediate", days: 4, equipment: "full_gym", target: { kcal: 2800, p: 160, c: 340, f: 85 }, onboarded: true });
    const { plan: made } = await must("POST", "plan", { day: new Date().toISOString().slice(0, 10), lang });
    await must("PUT", "split", { ...made, id: randomUUID(), days: made.days.map((d) => ({ id: randomUUID(), ...d })) });
  }
  await p.goto(B);
  if (plan) await p.waitForFunction(() => location.hash === "#home" && JSON.parse(localStorage.getItem("fitmate-v2")).split);
  return { c, p, email, call };
}
const at = (p, hash) => p.waitForFunction((h) => location.hash.startsWith(h), hash);
const sent = (p) => p.waitForFunction(() => JSON.parse(localStorage.getItem("fitmate-v2")).queue.length === 0);
const store = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("fitmate-v2")));
/** Parts of the page that stick out of the screen sideways */
const sideways = (p) => p.evaluate(async () => {
  // a screen slides in: measure it where it stops
  await Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})));
  const W = document.documentElement.clientWidth, out = document.documentElement.scrollWidth > W ? ["page " + document.documentElement.scrollWidth] : [];
  for (const e of document.querySelectorAll("#screen *, #tabs *")) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || (r.right <= W + 1 && r.left >= -1)) continue; let q = e.parentElement; while (q && q.id !== "screen" && !/(auto|scroll|hidden|clip)/.test(getComputedStyle(q).overflowX)) q = q.parentElement; if (!q || q.id === "screen") out.push(e.tagName + "." + (e.className.baseVal ?? e.className)); }
  return out.slice(0, 5);
});

describe("FitMate in the browser", { concurrency: 4 }, () => {
  test("sign up, answer the questions, get a plan, sign out and in", async () => {
    const { c, p, email } = await person({ plan: false });
    await at(p, "#welcome"); await p.goto(B + "#signup");
    await p.fill("[name=name]", "سارة"); await p.fill("[name=email]", email); await p.fill("[name=password]", "password-1"); await p.check("[type=checkbox]"); await p.click("form .btn");
    const next = () => p.click("#screen > div > .btn:last-child");
    await at(p, "#setup/gender"); await p.click(".who button:nth-child(2)"); await next();
    for (const k of ["age", "height", "weight"]) { await at(p, "#setup/" + k); await next(); }
    await at(p, "#setup/goal"); await p.click(".options .row"); await at(p, "#setup/level"); await p.click(".options .row");
    await at(p, "#setup/days"); await p.click(".nums button:nth-child(3)"); await next();
    await at(p, "#setup/equipment"); await p.click(".options .row:last-child"); await at(p, "#setup/pain"); await p.click(".chip:has-text('الركبة')"); await next();
    await at(p, "#setup/photo"); await next(); await at(p, "#setup/review"); await next();
    const first = await p.innerText("[data-act=plan-yes] >> xpath=ancestor::*[@id='screen']");
    await p.click("[data-act=plan-again]"); await p.waitForFunction((x) => document.querySelector("[data-act=plan-yes]") && document.querySelector("#screen").innerText !== x, first);
    await p.click("[data-act=plan-yes]"); await at(p, "#home"); await sent(p);
    assert.ok((await store(p)).split.days.length >= 1);
    await p.goto(B + "#profile"); await p.click("[data-act=logout]"); await p.waitForFunction(() => /^#(welcome|login)/.test(location.hash));
    assert.equal((await store(p)).user, null, "nothing of the person stays on the device");
    await p.goto(B + "#login"); await p.fill("[name=email]", email); await p.fill("[name=password]", "wrong-pass"); await p.click("form .btn"); await p.waitForFunction(() => document.querySelector(".form-error").textContent);
    await p.fill("[name=password]", "password-1"); await p.click("form .btn"); await at(p, "#home");
    assert.ok((await store(p)).split, "the plan came back from the server");
    assert.deepEqual(p.wrong, []); await c.close();
  });

  test("a whole workout: log, rest, record, summary, next weight", async () => {
    const { c, p, call } = await person();
    await p.goto(B + "#split"); await p.click("[data-act=start-day]"); await at(p, "#log/");
    const exs = (await store(p)).sessions.at(-1).exs, first = exs[0];
    for (let i = 0; i < first.sets; i++) {
      await at(p, "#log/"); const box = `[data-set="${i}"]`;
      if (!i) { await p.fill(box + "[data-f=kg]", "60"); await p.dispatchEvent(box + "[data-f=kg]", "change"); }
      await p.fill(box + "[data-f=reps]", String(first.max)); await p.dispatchEvent(box + "[data-f=reps]", "change");
      await p.click("[data-act=set-log]"); await at(p, "#rest/"); await p.click("#skip"); await at(p, "#log/");
    }
    await p.click("[data-act^=finish]"); await p.click("dialog .btn:not(.alt)"); await at(p, "#summary/"); await sent(p);
    await p.click("[data-act=feel] >> nth=0");
    await sent(p); const { sessions } = await call("GET", "state"), s = sessions.at(-1);
    assert.equal(s.status, "completed"); assert.equal(s.done.length, first.sets); assert.ok(s.done[0].kg === 60 && s.done[0].reps === first.max);
    assert.match(await p.innerText("#screen"), /62\.5/, "every set reached the top, so the next weight is 2.5 kg more");
    await p.goto(B + "#progress"); await p.waitForSelector(".line, .bars"); await p.waitForTimeout(800); assert.deepEqual(await sideways(p), []); assert.deepEqual(p.wrong, []); await c.close();
  });

  test("food: search, portion, by hand, edit, delete, recipe, shopping", async () => {
    const { c, p, call } = await person();
    await p.goto(B + "#diary"); await p.click("[data-act=add-to][data-v=Lunch]"); await at(p, "#add-food"); await p.fill("#q", "كشري"); await p.click("#foods .row"); await at(p, "#food-item/koshari");
    const before = await p.innerText("#sum"); await p.click("[data-n='2']"); assert.notEqual(await p.innerText("#sum"), before); await p.click("form .btn"); await at(p, "#diary");
    await p.goto(B + "#manual"); await p.fill("[name=name]", "<b>أكلة</b>"); await p.fill("[name=kcal]", "300"); await p.fill("[name=p]", "20"); await p.click("form .btn"); await at(p, "#diary");
    await p.waitForFunction(() => document.querySelector("#screen").innerText.includes("<b>أكلة</b>")); // what people write is shown as text
    await sent(p); let { meals } = await call("GET", "state"); assert.equal(meals.length, 2); assert.ok(meals.some((m) => m.slot === "Lunch"));
    await p.click("[data-act^=meal-remove] >> nth=0"); await p.click("dialog .btn:not(.alt)"); await p.waitForFunction(() => JSON.parse(localStorage.getItem("fitmate-v2")).meals.length === 1); await sent(p);
    assert.equal((await call("GET", "state")).meals.length, 1);
    await p.goto(B + "#meals"); await p.click("#screen .row >> nth=0"); await at(p, "#recipe/"); await p.click("[data-act^=recipe-shop], [data-act*=shop]"); await p.goto(B + "#shopping"); await p.waitForSelector(".check-line"); await sent(p);
    assert.ok((await call("GET", "state")).shopping.length); assert.deepEqual(p.wrong, []); await c.close();
  });

  test("coach: answers, starts pain help, keeps what it learns, and cannot run html", async () => {
    const { c, p } = await person();
    await p.goto(B + "#coach"); await p.fill(".ask input", "<img src=x onerror=alert(1)> أتمرن إيه النهارده؟"); await p.press(".ask input", "Enter");
    await p.waitForFunction(() => document.querySelector(".msg.me + .msg:not(.typing)")); assert.equal(await p.locator(".msg img").count(), 0);
    await p.fill(".ask input", "ركبتي بتوجعني"); await p.press(".ask input", "Enter"); await p.waitForFunction(() => /دكتور/.test(document.querySelector(".msgs").lastElementChild.innerText) || [...document.querySelectorAll(".msg")].some((m) => /دكتور/.test(m.innerText)));
    await p.goto(B + "#memories"); await p.fill("form input", "بتمرن الصبح"); await p.click("form .btn, form button"); await p.waitForFunction(() => /بتمرن الصبح/.test(document.querySelector("#screen").innerText));
    assert.deepEqual(p.wrong, []); await c.close();
  });

  test("without internet: opens, logs, and sends everything later", async () => {
    const { c, p, call } = await person();
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => caches.keys().then(async (k) => k.length && (await (await caches.open(k[0])).keys()).length > 40));
    await p.reload(); await at(p, "#home"); await c.setOffline(true); await p.reload(); await at(p, "#home"); await p.click("[data-act=drink]"); await p.goto(B + "#manual"); await p.fill("[name=name]", "Offline meal"); await p.fill("[name=kcal]", "111"); await p.click("form .btn"); await at(p, "#diary");
    await p.goto(B + "#split"); await p.click("[data-act=start-day]"); await at(p, "#log/"); await p.fill("[data-set='0'][data-f=kg]", "40"); await p.dispatchEvent("[data-set='0'][data-f=kg]", "change"); await p.click("[data-act=set-log]"); await at(p, "#rest/");
    assert.ok((await store(p)).queue.length >= 3); await p.reload(); await at(p, "#rest/");
    await c.setOffline(false); await p.evaluate(() => dispatchEvent(new Event("online"))); await sent(p);
    const s = await call("GET", "state"); assert.equal(Object.values(s.recovery)[0].water, 250); assert.equal(s.meals[0].items[0].name, "Offline meal"); assert.equal(s.sessions.at(-1).done.length, 1);
    await c.close();
  });

  test("the squat camera counts a real squat video", { skip: !spawnSync("ffmpeg", ["-version"]).stdout && "needs ffmpeg" }, async (x) => {
    const { c, p, call } = await person();
    await p.goto(B + "#form-check/squat"); await p.click("#cam-go"); await p.waitForSelector(".stop:not([hidden])", { timeout: 60000 });
    await p.waitForFunction(() => +document.querySelector("#reps").textContent >= 2, null, { timeout: 30000 }); await p.screenshot({ path: join(process.env.SHOTS ?? DIR, "camera.png") }); await p.click(".stop"); await at(p, "#form-result"); await p.waitForTimeout(700); await p.screenshot({ path: join(process.env.SHOTS ?? DIR, "result.png"), fullPage: true });
    await p.click("[data-act=save-check]"); await at(p, "#progress"); await sent(p); const { checks } = await call("GET", "state"); x.diagnostic(JSON.stringify(checks)); assert.ok(checks[0].reps >= 2);
    assert.deepEqual(p.wrong, []); await c.close();
  });

  test("sounds: the rest starts and ends, a set, a meal with its photo, and the button that stops them", async (x) => {
    const { c, p } = await person({ hear: true }), heard = () => p.evaluate(() => { const h = globalThis.heard ?? []; globalThis.heard = []; return h; }), names = async () => (await heard()).map((h) => h[0]);
    const wait = (name) => p.waitForFunction((n) => globalThis.heard?.some((h) => h[0] === n), name, { timeout: 15000 });
    await p.goto(B + "#split"); await p.click("[data-act=start-day]"); await at(p, "#log/"); await wait("start"); await names();
    /** Moves the clock close to its end, then presses +15 */
    const soon = async (ms) => { await p.evaluate(async (ms) => { (await import("./store.js")).S.rest.end = Date.now() + ms - 15000; }, ms); await p.click("[data-t='15']"); };
    await p.fill("[data-set='0'][data-f=kg]", "0"); await p.dispatchEvent("[data-set='0'][data-f=kg]", "change"); await p.click("[data-act=set-log]"); await wait("wrong"); await names();
    await p.fill("[data-set='0'][data-f=kg]", "60"); await p.dispatchEvent("[data-set='0'][data-f=kg]", "change"); await p.click("[data-act=set-log]"); await at(p, "#rest/"); await wait("rest"); await soon(3900);
    await wait("over"); await at(p, "#log/"); const one = await heard(), gaps = one.slice(-4).map((h, i, all) => (i ? h[2] - all[i - 1][2] : 1000)); x.diagnostic(JSON.stringify(one.map((h) => [h[0], Math.round(h[2] - one[0][2])])));
    assert.match(one.map((h) => h[0]).join(), /^(set|record),rest,tap,tick,tick,tick,over$/); assert.ok(one.every((h) => h[1] === "running"), "the phone really plays them");
    assert.ok(gaps.every((g) => Math.abs(g - 1000) < 120), "the last seconds are even: " + gaps.map(Math.round));
    // another screen is open when the rest ends
    await p.click("[data-act=set-log]"); await at(p, "#rest/"); await soon(1500); await p.click("[data-go='#pain']"); await at(p, "#pain"); await wait("over"); assert.match(await p.innerText("#toast"), /الراحة خلصت/); assert.ok((await p.evaluate(() => location.hash)).startsWith("#pain")); assert.equal((await store(p)).rest, null); await names();
    // the app is opened again in the middle of a rest: one tap is enough
    await p.goBack(); await p.goto(B + "#split"); await p.evaluate(() => { location.hash = `#log/${JSON.parse(localStorage.getItem("fitmate-v2")).sessions.at(-1).id}/0`; }); await p.click("[data-act=set-log]"); await at(p, "#rest/"); await soon(6000); await p.reload(); await p.click(".ring"); await wait("over"); assert.ok(!(await names()).includes("rest"));
    // skipping and taking a set back: no bell later
    await p.waitForSelector("[data-act=set-tick][aria-pressed=true]"); await p.click("[data-act=set-tick][aria-pressed=true]"); await wait("off"); await p.click("[data-act=set-log]"); await at(p, "#rest/"); await soon(1800); await p.click("#skip"); await at(p, "#log/"); await names(); await p.waitForTimeout(2500); assert.deepEqual(await names(), []);
    await p.click("[data-act^=finish]"); await p.click("dialog .btn:not(.alt)"); await at(p, "#summary/"); assert.deepEqual(await names(), ["finish"]);
    // a meal: the photo, the answer, the diary
    await p.route("**/api/health", (r) => r.fulfill({ json: { ok: true, ai: true } })); await p.route("**/api/ai/meal", (r) => r.fulfill({ json: { ok: true, sure: true, items: [{ name: "كشري", g: 400, kcal: 600, p: 20, c: 110, f: 9 }] } }));
    await p.goto(B + "#meal-camera"); await p.setInputFiles("input[capture]", join(ROOT, "web/icons/icon-192.png")); await at(p, "#detected"); await p.click("[data-act=detected-save]"); await at(p, "#diary"); assert.deepEqual(await names(), ["photo", "found", "meal"]);
    await p.click("[data-act^=meal-remove]"); await p.click("dialog .btn:not(.alt)"); await wait("gone"); await p.goto(B + "#home"); await names(); await p.click("[data-act=drink]"); assert.deepEqual(await names(), ["water"]);
    await p.goto(B + "#preferences"); await p.click("[data-act=sound-try][data-v=over]"); assert.deepEqual(await names(), ["over"]); await p.click("[data-act=pref-sound][data-v=off]"); assert.equal(await p.locator("[data-act=sound-try]").count(), 0);
    await p.goto(B + "#home"); await p.reload(); await p.click("[data-act=drink]"); await p.waitForTimeout(300); assert.deepEqual(await names(), [], "off stays off");
    // how loud each one is
    const loud = await p.evaluate(async () => { const { SOUNDS, lengthOf, sing } = await import("./sound.js"), out = {}; for (const n of Object.keys(SOUNDS)) { const o = new OfflineAudioContext(1, Math.ceil(lengthOf(n) * 44100), 44100); sing(o, n, 0); const d = (await o.startRendering()).getChannelData(0); out[n] = [Math.max(...Array.from(d.filter((_, i) => i % 1 === 0), Math.abs).reduce((a, v, i) => { a[i >> 12] = Math.max(a[i >> 12] ?? 0, v); return a; }, [])), Math.hypot(...d.filter((v) => v)) / Math.sqrt(d.length)].map((v) => Math.round(v * 100) / 100); } return out; });
    x.diagnostic(JSON.stringify(loud)); for (const [n, [top]] of Object.entries(loud)) { assert.ok(top > 0.1 && top < 1, `${n}: ${top}`); if (!["over", "finish"].includes(n)) assert.ok(top <= loud.over[0], `${n} is louder than the end of the rest`); }
    assert.deepEqual(p.wrong, []); await c.close();
  });

  test("a theme changes the whole app, is there after a reload, and follows the account", async () => {
    const { c, p, call } = await person({ lang: "en" }), now = () => p.evaluate(() => { const s = getComputedStyle(document.documentElement), x = (q) => getComputedStyle(document.querySelector(q)).backgroundColor; return { ...document.documentElement.dataset, bg: s.getPropertyValue("--bg").trim(), page: x("body"), tab: x("#tabs"), bar: document.querySelector("meta[name=theme-color]").content }; });
    await p.goto(B + "#profile"); const green = await now(); await p.click("[data-go='#look']"); await at(p, "#look");
    await p.click("[data-act=look-color][data-v=ocean]"); await p.waitForFunction(() => document.querySelector("[data-v=ocean]").getAttribute("aria-pressed") === "true"); const blue = await now();
    assert.equal(blue.color, "ocean"); for (const k of ["page", "tab", "bar"]) assert.notEqual(blue[k], green[k], k);
    await p.click("[data-act=look-mode][data-v=light]"); await p.waitForFunction(() => document.querySelector("[data-v=light]").getAttribute("aria-pressed") === "true"); const light = await now();
    assert.equal(light.theme, "light"); assert.equal(light.bar, light.bg); assert.notEqual(light.page, blue.page);
    await sent(p); const { profile } = await call("GET", "state"); assert.deepEqual([profile.color, profile.theme], ["ocean", "light"]);
    await p.reload(); await p.waitForSelector(".swatch"); assert.deepEqual(await now(), light);
    await p.evaluate(() => localStorage.clear()); await p.goto(B + "?again#home"); await p.waitForFunction(() => document.documentElement.dataset.color === "ocean" && document.documentElement.dataset.theme === "light");
    assert.deepEqual(p.wrong, []); await c.close();
  });

  test("the admin sees numbers and edits an exercise, others cannot", async () => {
    const { c, p, call } = await person({ plan: false, lang: "en" });
    await p.goto(B + "#login"); await p.fill("[name=email]", "admin@example.com"); await p.fill("[name=password]", "admin-pass-1"); await p.click("form .btn"); await p.waitForFunction(() => !location.hash.startsWith("#login"));
    await p.goto(B + "#admin"); await p.waitForSelector(".stat"); await p.goto(B + "#admin-edit/squat"); await p.waitForSelector("form"); assert.ok((await call("GET", "admin/stats")).ok); assert.deepEqual(p.wrong, []); await c.close();
    const other = await person(); assert.equal((await other.call("GET", "admin/stats")).ok, false); await other.p.goto(B + "#admin"); await other.p.waitForFunction(() => !location.hash.startsWith("#admin")); await other.c.close();
  });

  const SCREENS = "home today split edit-plan edit-day/6 explore training/home-full history library exercise/squat exercise/plank dataset coach voice memories diary add-food food-item/egg meal-camera manual meals recipe/chicken-rice shopping target recovery pain pain-history progress checks weight report/0 badges muscle-map profile answers look preferences account info/help info/about form-check/squat".split(" ");
  for (const [name, o] of Object.entries({ "small phone, Arabic": { w: 320, h: 568 }, "phone, English, light": { w: 390, h: 844, lang: "en", theme: "light" }, "tablet, Arabic, light": { w: 820, h: 1180, theme: "light" }, "laptop, English": { w: 1366, h: 768, lang: "en" } }))
    test(`every screen fits: ${name}`, async () => {
      const { c, p } = await person(o), bad = [];
      for (const s of SCREENS) { await p.goto(B + "#" + s); await p.waitForFunction(() => document.querySelector("#screen > *")); await p.waitForTimeout(450); const out = await sideways(p); if (!p.url().endsWith("#" + s)) out.push("went to " + p.url()); if (out.length) bad.push(s + ": " + out.join(", ")); if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, `${o.w}-${s.replaceAll("/", "_")}.png`), fullPage: true }); }
      assert.deepEqual(bad, []); assert.deepEqual(p.wrong, []); await c.close();
    });
});
