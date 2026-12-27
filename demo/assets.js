/**
 * The two big files (~10 MB each). GitHub Pages can crawl or stall on them, so try a
 * CDN mirror of this repository first, and keep the result on the device: it is
 * downloaded once, not again after every update of the page.
 */
// paths are relative to this file, so pages in sub-folders (app/) can use it too
const HERE = new URL("./", import.meta.url).href;
const CACHE = "fitmate-assets-v1"; // change the name if a model or wasm file changes
const PINNED = "Abdohmmad/fitmate@4d38708/demo/";
const CDN = "https://cdn.jsdelivr.net/gh/" + PINNED;
const SOURCES = [
  { base: CDN, minSpeed: 100 },
  { base: "https://raw.githubusercontent.com/" + PINNED.replace("@", "/"), minSpeed: 100 },
  { base: "./", minSpeed: 100 },
  { base: CDN, minSpeed: 0 }, // the network itself is slow: take whatever speed it gives
];

export const SIZES = {
  "models/pose_landmarker_full.task": 9398198,
  "vendor/wasm/vision_wasm_internal.wasm": 9574032,
  "vendor/wasm/vision_wasm_nosimd_internal.wasm": 9448638,
};

export async function bigFile(path, onProgress) {
  const size = SIZES[path];
  const key = new URL(path, HERE).href;
  const cache = await globalThis.caches?.open(CACHE).catch(() => null);
  const hit = await cache?.match(key);
  if (hit) {
    const bytes = new Uint8Array(await hit.arrayBuffer());
    if (bytes.length === size) { onProgress(size); return bytes; }
  }
  let lastError;
  for (const source of SOURCES) {
    try {
      const bytes = await download(new URL(source.base + path, HERE), size, source.minSpeed, onProgress);
      cache?.put(key, new Response(bytes)).catch(() => {}); // a full disk only costs the next visit
      return bytes;
    } catch (e) {
      console.warn("download failed, trying the next source:", source.base, e.message);
      lastError = e;
    }
  }
  throw lastError;
}

/** Gives up when nothing arrives for 15 s, or when the average stays under minSpeed KB/s. */
async function download(url, size, minSpeed, onProgress) {
  const abort = new AbortController();
  const start = performance.now();
  let received = 0, stall;
  const arm = () => { clearTimeout(stall); stall = setTimeout(() => abort.abort(), 15000); };
  const speed = setInterval(() => {
    const ms = performance.now() - start;
    if (ms > 10000 && received / ms < minSpeed) abort.abort();
  }, 2000);
  try {
    arm();
    const res = await fetch(url, { signal: abort.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const out = new Uint8Array(size);
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.length > size) throw new Error("bigger than expected");
      out.set(value, received);
      received += value.length;
      onProgress(received);
      arm();
    }
    if (received !== size) throw new Error("incomplete download");
    return out;
  } finally {
    clearTimeout(stall);
    clearInterval(speed);
    abort.abort(); // no-op after a full read, stops the transfer after a failure
  }
}
