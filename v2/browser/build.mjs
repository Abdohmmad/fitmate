/**
 * Builds the whole GitHub Pages site:  node v2/browser/build.mjs site
 *   site/      version 1, copied from demo/ as it is
 *   site/v2/   the app of version 2, with its Python server packed to run inside the page
 * Needs node 20+, tar and python 3 with pip. The downloads have fixed versions and checked hashes.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PYODIDE = "314.0.8", INTEGRITY = "sha512-74Wq1kXOC+CCEzAfxuRAO701nAcCMLjf8NrwvWpu8S41dVMXwXmLQ05dYB+F4e46AdnGo0oq7YHSVUpHsoarLQ==";
const HERE = fileURLToPath(new URL(".", import.meta.url)), V2 = resolve(HERE, ".."), REPO = resolve(V2, ".."), OUT = resolve(process.argv[2] ?? "site");
if (existsSync(OUT) && readdirSync(OUT).length) { console.error(`${OUT} is not empty. Choose a new folder.`); process.exit(1); }
const TMP = mkdtempSync(join(tmpdir(), "fitmate-site-")), run = (cmd, args) => execFileSync(cmd, args, { cwd: TMP, stdio: ["ignore", "pipe", "inherit"] }).toString().trim();
const swap = (file, from, to) => { const s = readFileSync(file, "utf8"); if (s.split(from).length !== 2) throw new Error(`${file}: expected once: ${from}`); writeFileSync(file, s.replace(from, () => to)); };

try {
  // 1. downloads
  const tgz = join(TMP, run("npm", ["pack", "--silent", `pyodide@${PYODIDE}`]));
  if ("sha512-" + createHash("sha512").update(readFileSync(tgz)).digest("base64") !== INTEGRITY) throw new Error("the Pyodide download is not the expected file");
  run("tar", ["xzf", tgz]);
  const python = process.env.PYTHON ?? (process.platform === "win32" ? "python" : "python3");
  run(python, ["-m", "pip", "download", "-q", "--disable-pip-version-check", "--no-deps", "--require-hashes", "--only-binary=:all:", "--platform", "manylinux2014_x86_64", "--platform", "manylinux_2_28_x86_64", "--python-version", "3.14", "--implementation", "cp", "-r", join(HERE, "packages.txt"), "-d", "wheels"]);

  // 2. the server and its packages in one zip, compiled by the same Python that will run them, so the page starts sooner
  const core = join(TMP, "package"), { loadPyodide } = await import(pathToFileURL(join(core, "pyodide.mjs")));
  const py = await loadPyodide();
  for (const [name, path] of [["tmp_", TMP], ["v2", V2]]) { py.FS.mkdirTree("/" + name); py.FS.mount(py.FS.filesystems.NODEFS, { root: path }, "/" + name); }
  py.runPython(`
import compileall, py_compile, shutil, zipfile
from pathlib import Path

def pack(folder, out):
    """Every .py becomes a .pyc next to where it was. The dates are fixed, so the same code always gives the same file."""
    ok = compileall.compile_dir(folder, quiet=1, legacy=True, optimize=2, invalidation_mode=py_compile.PycInvalidationMode.UNCHECKED_HASH, stripdir=folder)
    assert ok, "a file did not compile"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(p for p in Path(folder).rglob("*") if p.is_file() and p.suffix != ".py" and "__pycache__" not in p.parts):
            z.writestr(zipfile.ZipInfo(str(f.relative_to(folder)), (2026, 1, 1, 0, 0, 0)), f.read_bytes(), zipfile.ZIP_DEFLATED, 9)

app = Path("/build/app"); app.mkdir(parents=True)
for w in Path("/tmp_/wheels").glob("*.whl"):
    zipfile.ZipFile(w).extractall(app)
for f in [p for p in app.rglob("*") if p.is_file() and p.suffix in (".so", ".pyi", ".pyx", ".pxd", ".c", ".typed")]:
    f.unlink()  # parts for other machines
for d in ("testing", "dialects/mssql", "dialects/mysql", "dialects/oracle"):
    shutil.rmtree(app / "sqlalchemy" / d)  # the page uses SQLite only
shutil.copytree("/v2/server", app / "server", ignore=shutil.ignore_patterns("__pycache__"))
shutil.copytree("/v2/browser/python", app, dirs_exist_ok=True, ignore=shutil.ignore_patterns("__pycache__"))
pack("/build/app", "/tmp_/server.zip")
std = Path("/build/std"); std.mkdir()
zipfile.ZipFile("/tmp_/package/python_stdlib.zip").extractall(std)
pack("/build/std", "/tmp_/package/python_stdlib.zip")
`);

  // 3. the site
  mkdirSync(OUT, { recursive: true });
  cpSync(join(REPO, "demo"), OUT, { recursive: true });
  const app = join(OUT, "v2"); cpSync(join(V2, "web"), app, { recursive: true });
  const files = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"].map((f) => join(core, f)).concat(join(TMP, "server.zip"), join(HERE, "worker.js"));
  const hash = createHash("sha256"); for (const f of files) hash.update(readFileSync(f));
  const place = `vendor/server-${hash.digest("hex").slice(0, 10)}`; // a new name for every change: files under vendor/ are kept on the device
  mkdirSync(join(app, place), { recursive: true });
  const names = files.map((f) => { const name = f.split(/[\\/]/).at(-1); cpSync(f, join(app, place, name)); return `${place}/${name}`; });
  cpSync(join(HERE, "page.js"), join(app, "browser-server.js")); swap(join(app, "browser-server.js"), "%PLACE%", place);
  swap(join(app, "index.html"), `<script src="boot.js"></script>`, `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' blob: data: https://generativelanguage.googleapis.com; worker-src 'self' blob:; frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'self'; object-src 'none'" />
  <script src="boot.js"></script>
  <script src="browser-server.js"></script>`);
  swap(join(app, "sw.js"), `"icons/icon-192.png"];`, `"icons/icon-192.png", "browser-server.js", ${names.map((n) => JSON.stringify(n)).join(", ")}];`);
  swap(join(app, "sw.js"), `.then(() => self.clients.claim())`, `.then(() => caches.open(CACHE)).then((c) => c.keys().then((old) => Promise.all(old.filter((r) => r.url.includes("/vendor/server-") && !r.url.includes("/${place}/")).map((r) => c.delete(r))))).then(() => self.clients.claim())`);
  const size = (f) => (statSync(f).size / 1e6).toFixed(1) + " MB";
  console.log(`${OUT}\n${names.map((n) => `  ${n.split("/").at(-1)}  ${size(join(app, n))}`).join("\n")}`);
} finally { rmSync(TMP, { recursive: true, force: true }); }
process.exit(0);
