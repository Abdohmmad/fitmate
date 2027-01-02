/** Runs the Python server of FitMate in the browser, with its database in the browser's storage (IndexedDB). */
import { loadPyodide } from "./pyodide.mjs";

let py, handle;
const sync = (load) => new Promise((ok, no) => { py.FS.syncfs(load, (e) => (e ? no(e) : ok())); });
/** One tab at a time works with the database, so two open tabs never write over each other. */
const alone = (work) => (navigator.locks ? navigator.locks.request("fitmate-v2-data", work) : work());

const started = (async () => {
  const [python, files] = await Promise.all([loadPyodide(), fetch(new URL("server.zip", import.meta.url)).then((r) => { if (!r.ok) throw new Error("server.zip: HTTP " + r.status); return r.arrayBuffer(); })]);
  py = python;
  py.unpackArchive(files, "zip", { extractDir: "/app" });
  py.FS.mkdirTree("/data"); py.FS.mount(py.FS.filesystems.IDBFS, {}, "/data");
  await alone(async () => {
    await sync(true);
    py.runPython("import sys; sys.path.insert(0, '/app')");
    handle = py.pyimport("in_browser").handle;
    await sync(false);
  });
  postMessage({ ready: true });
})();
started.catch((e) => { console.error(e); postMessage({ broken: true }); });

let turn = started.catch(() => {});
onmessage = ({ data }) => { turn = turn.then(() => answer(data)); };
async function answer({ id, method, path, body, key }) {
  let out;
  try {
    await started;
    out = await alone(async () => {
      await sync(true); // another tab may have saved something
      const res = handle(method, path, body ?? null, key), [status, text, refused] = res.toJs();
      res.destroy();
      if (method !== "GET") await sync(false);
      return { status, body: text, refused };
    });
  } catch (e) { console.error(e); out = { status: handle ? 500 : 503, body: JSON.stringify({ ok: false, error: handle ? "server" : "no_start" }) }; }
  postMessage({ id, ...out });
}
