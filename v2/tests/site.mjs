/**
 * Uses the GitHub Pages copy like a person: no server, everything inside the page. Google's answers are made up here.
 *   node browser/build.mjs ../site && SITE=../site node --test tests/site.mjs
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = resolve(process.env.SITE ?? "../site"), TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4" };
let server, browser, B;
const edited = {}; // path: text to add to that file, like an update of the site
before(async () => {
  server = createServer(async (q, r) => {
    const path = decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/fitmate/, "");
    try {
      const b = Buffer.concat([await readFile(join(SITE, path.endsWith("/") ? path + "index.html" : path)), Buffer.from(edited[path] ?? "")]), ETag = `"${createHash("sha1").update(b).digest("hex")}"`, pages = { ETag, "Cache-Control": "max-age=600" }; // what GitHub Pages sends
      if (q.headers["if-none-match"] === ETag) { r.writeHead(304, pages); return r.end(); }
      r.writeHead(200, { ...pages, "Content-Type": TYPES[extname(path)] ?? (path.endsWith("/") ? "text/html" : "application/octet-stream") }); r.end(b);
    } catch { r.writeHead(404); r.end(); }
  }).listen(0);
  B = `http://localhost:${server.address().port}/fitmate/v2/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.closeAllConnections(); server?.close(); });

const at = (p, hash) => p.waitForFunction((h) => location.hash.startsWith(h), hash);
const store = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("fitmate-v2")));
const sent = (p) => p.waitForFunction(() => JSON.parse(localStorage.getItem("fitmate-v2")).queue.length === 0);
async function visitor() {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.setDefaultTimeout(12000); p.wrong = [];
  for (const q of [p]) { q.on("pageerror", (e) => p.wrong.push(e.message)); q.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.wrong.push(m.text()); }); }
  await p.goto(B); await at(p, "#welcome"); return { c, p };
}
async function join_(p, name = "سارة") {
  await p.goto(B + "#signup"); await p.fill("[name=name]", name); await p.check("[type=checkbox]"); await p.click("form .btn");
  const next = () => p.click("#screen > div > .btn:last-child");
  await at(p, "#setup/gender"); await p.click(".who button:nth-child(2)"); await next();
  for (const k of ["age", "height", "weight"]) { await at(p, "#setup/" + k); await next(); }
  await at(p, "#setup/goal"); await p.click(".options .row"); await at(p, "#setup/level"); await p.click(".options .row");
  await at(p, "#setup/days"); await p.click(".nums button:nth-child(3)"); await next();
  await at(p, "#setup/equipment"); await p.click(".options .row:last-child"); await at(p, "#setup/pain"); await next(); await at(p, "#setup/photo"); await next(); await at(p, "#setup/review"); await next();
  await p.click("[data-act=plan-yes]"); await at(p, "#home"); await sent(p);
}
const say = async (p, text) => { await p.fill(".ask input", text); await p.click(".ask button.pri"); await p.waitForFunction((x) => { const m = [...document.querySelectorAll(".msg")]; return m.length > 1 && !document.querySelector(".typing") && m.at(-2).innerText.includes(x); }, text); return p.locator(".msg").last().innerText(); };

test("a name is enough, and everything is still there after closing, without internet too", async () => {
  const { c, p } = await visitor();
  assert.equal(await p.locator("[data-go='#login']").count(), 0, "nothing to sign in to");
  await join_(p);
  await p.goto(B + "#coach"); assert.ok(await p.locator("[data-go='#coach-ai']").isVisible());
  assert.match(await say(p, "اتمرن ايه النهارده؟"), /\p{Script=Arabic}/u);
  await p.goto(B + "#recovery"); await p.goto(B + "#home"); await sent(p);
  // the saved copy of the screens goes away: what comes back is from the database in the page
  await p.evaluate(() => localStorage.removeItem("fitmate-v2")); await p.reload(); await at(p, "#home");
  await p.waitForFunction(() => JSON.parse(localStorage.getItem("fitmate-v2"))?.chat?.length === 2); assert.ok((await store(p)).split);
  await p.waitForFunction(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller));
  await c.setOffline(true); server.closeAllConnections?.();
  await p.reload(); await p.goto(B + "#coach"); assert.match(await say(p, "اشرب ميه قد ايه؟"), /\p{Script=Arabic}/u);
  await c.setOffline(false);
  assert.deepEqual(p.wrong.filter((x) => !/ERR_INTERNET|Failed to fetch/.test(x)), []); await c.close();
});

test("the AI works with a key, and the app says when Google refuses it", async () => {
  const { c, p } = await visitor(); let good = true, asked = [];
  await c.route("https://generativelanguage.googleapis.com/**", async (r) => {
    const q = r.request(), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    asked.push([q.method(), q.headers()["x-goog-api-key"]]);
    if (!good || q.headers()["x-goog-api-key"] !== "test-key-test-key-test-key") return r.fulfill({ status: 403, headers: cors, json: { error: { message: "Your API key was reported as leaked. Please use another API key." } } });
    return r.fulfill({ status: 200, headers: cors, json: q.method() === "GET" ? { name: "m" } : { candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: "رد من الذكاء الاصطناعي", action: "none", about_pain: false, remember: [] }) }] } }] } });
  });
  await join_(p); await p.goto(B + "#coach-ai");
  await p.fill("[name=key]", "wrong-key-wrong-key-wrong-key"); await p.click("form .btn"); await p.waitForFunction(() => document.querySelector(".form-error").textContent);
  await p.fill("[name=key]", "test-key-test-key-test-key"); await p.click("form .btn"); await at(p, "#coach");
  assert.equal(await p.locator("[data-go='#coach-ai']").count(), 0);
  assert.match(await say(p, "اكل ايه قبل التمرين؟"), /رد من الذكاء الاصطناعي/);
  assert.ok(asked.some(([m, k]) => m === "POST" && k === "test-key-test-key-test-key"));
  await p.goto(B + "#scan"); await p.goto(B + "#coach"); good = false;
  await say(p, "طيب وبعد التمرين؟"); assert.ok(await p.locator("[data-go='#coach-ai']").isVisible(), "the app asks for a new key");
  const everywhere = JSON.stringify(await store(p)); assert.ok(!everywhere.includes("test-key"), "the key is not in the person's data");
  assert.deepEqual(p.wrong, []); await c.close();
});

test("two open tabs keep each other's changes, and deleting removes everything", async () => {
  const { c, p } = await visitor(); await join_(p);
  const q = await c.newPage(); q.setDefaultTimeout(12000); await q.goto(B + "#coach"); await say(q, "سؤال من التانية");
  await p.goto(B + "#coach"); await p.reload(); await p.waitForFunction(() => document.body.innerText.includes("سؤال من التانية")); await say(p, "سؤال من الأولى");
  await q.reload(); await q.waitForFunction(() => document.body.innerText.includes("سؤال من الأولى")); await q.close();
  await p.goto(B + "#account"); const [file] = await Promise.all([p.waitForEvent("download"), p.click("[data-act=export]")]);
  assert.match(await readFile(await file.path(), "utf8"), /سؤال من الأولى/);
  await p.click("form .btn.danger"); await p.click("dialog .btn.danger, dialog [value=yes]"); await at(p, "#welcome");
  await p.reload(); await p.waitForFunction(() => fitmateServer.ready); assert.equal((await store(p)).user, null);
  assert.equal(await p.evaluate(() => fitmateServer.fetch("api/state").then((r) => r.status)), 401);
  await join_(p, "حد تاني"); assert.equal((await store(p)).chat.length, 0); assert.deepEqual(p.wrong, []); await c.close();
});

test("an update of the site shows at the next visit, not after the 10 minutes that GitHub Pages allows", async () => {
  const { c, p } = await visitor(); await p.waitForFunction(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller));
  await p.close(); edited["/v2/boot.js"] = "\nglobalThis.updated = true;";
  try { const q = await c.newPage(); await q.goto(B); assert.equal(await q.evaluate(() => globalThis.updated), true); } finally { delete edited["/v2/boot.js"]; }
  assert.deepEqual(p.wrong, []); await c.close();
});

test("the camera demo and version 1 are at their own addresses, as they were", async () => {
  const p = await browser.newPage(); await p.goto(new URL("../", B).href); assert.match(await p.title(), /Squat Form Demo/);
  await p.goto(new URL("../app/#login", B).href); await p.click("text=Try the demo without an account"); await at(p, "#home"); await p.close();
});
