/**
 * The two big files (~10 MB each) that the camera check needs. They are downloaded once and kept on
 * the device, so the camera also works without internet after the first time.
 */
const HERE = new URL("./", import.meta.url).href;
const CACHE = "fitmate-assets-v1"; // change the name if a model or wasm file changes
const TRIES = 3; // a weak connection can drop a long download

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
  for (let i = 0; i < TRIES; i++) {
    try {
      const bytes = await download(key, size, onProgress);
      cache?.put(key, new Response(bytes)).catch(() => {}); // a full disk only costs the next visit
      return bytes;
    } catch (e) {
      console.warn("The download stopped:", path, e.message);
      lastError = e;
    }
  }
  throw lastError;
}

/** Gives up when nothing arrives for 15 s. */
async function download(url, size, onProgress) {
  const abort = new AbortController();
  let received = 0, stall;
  const arm = () => { clearTimeout(stall); stall = setTimeout(() => abort.abort(), 15000); };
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
    abort.abort(); // no-op after a full read, stops the transfer after a failure
  }
}
