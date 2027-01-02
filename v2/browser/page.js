/**
 * The copy of FitMate on GitHub Pages has no server, so the same Python server runs inside the page (worker.js).
 * The app finds it as `fitmateServer` and sends its requests there instead of to the network.
 */
(() => {
  const KEY = "fitmate-ai-key", waiting = new Map();
  let n = 0, broken = false, refused = false, tellReady;
  const ready = new Promise((done) => { tellReady = done; });
  const read = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };
  const worker = new Worker(new URL("%PLACE%/worker.js", document.baseURI), { type: "module" });
  worker.onmessage = ({ data }) => {
    if (data.ready) return tellReady(true);
    if (data.broken) { broken = true; tellReady(false); }
    if (data.id === undefined) return;
    refused = data.refused ?? refused;
    waiting.get(data.id)?.(new Response(data.body, { status: data.status, headers: { "Content-Type": "application/json" } }));
    waiting.delete(data.id);
  };
  worker.onerror = (e) => { console.error("The server in the page did not start:", e.message); broken = true; tellReady(false); for (const [, no] of waiting) no(Response.json({ error: "no_start" }, { status: 503 })); waiting.clear(); };

  globalThis.fitmateServer = {
    /** true when the server runs, false when this browser cannot run it. The first visit takes some seconds. */
    ready,
    fetch: (path, { method = "GET", body } = {}) => broken ? Promise.resolve(Response.json({ error: "no_start" }, { status: 503 }))
      : new Promise((done) => { waiting.set(++n, done); worker.postMessage({ id: n, method, path, body, key: read() }); }),
    /** The Gemini key of this device. It goes only to Google, with each question. */
    get key() { return read(); },
    set key(v) { refused = false; try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* storage is blocked */ } },
    get refused() { return refused; },
  };
})();
