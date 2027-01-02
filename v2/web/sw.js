/** Keeps the app on the device, so it opens without internet. Answers of the server are never kept here. */
const CACHE = "fitmate-v2-1";
const FIRST = ["./", "app.css", "boot.js", "app.js", "ar.js", "store.js", "logic.js", "i18n.js", "ui.js", "nav.js", "fx.js", "week.js", "units.js", "exercises.js", "extra.js", "library.js", "body.js", "motion.js", "workouts.js", "foods.js", "listen.js", "form-check.js", "judge.js", "model.js", "assets.js", "voice.js", "sound.js", "body-man.json", "body-woman.json", "motion.json", "steps.json", "steps-ar.json", "manifest.webmanifest",
  ...["start", "setup", "home", "coach", "train", "library", "log", "camera", "food", "recovery", "progress", "profile", "admin"].map((s) => `screens/${s}.js`),
  "fonts/cairo-arabic-wght-normal.woff2", "fonts/inter-latin-wght-normal.woff2", "img/avatar.webp", "img/bolt.webp", "img/gym.webp", "img/dumbbell.webp", "img/coach.webp", "icons/icon-192.png"];
/** Asks the server whether the file changed. Without this a host like GitHub Pages lets the browser mix old and new files for 10 minutes after an update. */
const FRESH = { cache: "no-cache" };
/** Big files that never change under the same name: the copy on the device is used first. */
const STAYS = /\/(?:img|video|fonts|models|vendor)\//;

self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FIRST.map((f) => new Request(f, FRESH)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("fitmate-v2") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/") || e.request.headers.has("range")) return;
  const keep = (res) => { if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}); } return res; };
  const saved = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? (e.request.mode === "navigate" ? caches.match("./") : undefined));
  if (STAYS.test(url.pathname)) e.respondWith(saved().then((r) => r ?? fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request, FRESH).then(keep).catch(async (x) => (await saved()) ?? Promise.reject(x)));
});
