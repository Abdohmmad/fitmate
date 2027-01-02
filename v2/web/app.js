/** Starts the app: collects the screens, opens the saved data, then asks the server for anything newer. */
import { S, events, flush, local, pull, save } from "./store.js";
import { loadChanges } from "./exercises.js";
import { lang, setLook, t } from "./i18n.js";
import { toast } from "./ui.js";
import { add, go, refresh, render } from "./nav.js";
import * as start from "./screens/start.js";
import * as setup from "./screens/setup.js";
import * as home from "./screens/home.js";
import * as coach from "./screens/coach.js";
import * as train from "./screens/train.js";
import * as library from "./screens/library.js";
import * as log from "./screens/log.js";
import * as camera from "./screens/camera.js";
import * as food from "./screens/food.js";
import * as recovery from "./screens/recovery.js";
import * as progress from "./screens/progress.js";
import * as profile from "./screens/profile.js";
import * as admin from "./screens/admin.js";

add(start, setup, home, coach, train, library, log, camera, food, recovery, progress, profile, admin);

/** The language and colours of the account win over the ones on the device. */
const look = () => { if (!S.user) return; const { lang: l, theme, color = "lime" } = S.profile, now = document.documentElement.dataset; if (l !== lang || theme !== now.theme || color !== now.color) setLook({ lang: l, theme, color }); };
events.addEventListener("change", () => { look(); refresh(); });
events.addEventListener("refused", () => toast(t("One change was not accepted, so the app went back to the saved copy")));
events.addEventListener("sign-in", () => { S.user = null; save(); if (local) return go("#welcome/1", true); toast(t("Sign in again to keep saving")); go("#login"); });

render();
const fresh = async () => {
  try {
    const guest = !S.user;
    // Phones may clear the saved copy while the person is still signed in, so a guest is checked too
    await pull().catch((e) => { if (!guest || e.status !== 401) throw e; });
    if (guest && S.user) render();
    if (await loadChanges()) refresh();
  } catch (e) {
    if (e.status === 401) events.dispatchEvent(new Event("sign-in"));
    else if (e.status) console.warn(e);
  }
};
fresh();
// coming back to the app after a while: another device may have changed something, and the day may be a new one
let left = 0;
document.addEventListener("visibilitychange", () => { if (document.hidden) { left = Date.now(); flush(); } else if (Date.now() - left > 60000) { refresh(); fresh(); } });
if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Offline use is not available:", e.message));
