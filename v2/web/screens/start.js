/** Welcome, sign up, sign in and forgotten password. */
import { S, api, local, signedIn, uid } from "../store.js";
import { ar, lang, setLook, t } from "../i18n.js";
import { btn, field, ic, iconBtn, photo, toast, top } from "../ui.js";
import { go } from "../nav.js";
import { play } from "../sound.js";

const ERRORS = {
  offline: "No internet connection. Try again when you are back online", wrong_login: "The email or password is not right", email_taken: "This email already has an account. Sign in instead",
  weak_password: "Use a password of 8 characters or more", too_many: "Too many tries. Wait a few minutes", wrong_code: "The code is wrong or too old", wrong_password: "The current password is not right",
  last_admin: "This is the only admin account, so it cannot be deleted", no_ai: local ? "Turn on the AI first: Profile, then Coach AI" : "The photo reader is not connected on this server yet", ai_failed: "The photo could not be read now. Try again or add the meal yourself",
  ai_limit: "You used all of today's AI requests. They start again tomorrow", no_food: "I could not find food in this photo", no_label: "I could not read this label. Try closer and in better light", too_big: "This photo is too big",
  bad_key: "Google did not accept this key. Copy it again, or make a new one", no_start: "This browser could not start the app. Update the browser, or open the link in Chrome",
};
const FIELDS = { name: "Check the name", email: "Check the email", password: "Check the password" };
/** A sentence for an error of the server. */
export const why = (e) => t(ERRORS[e.code] ?? FIELDS[e.data?.field] ?? (e.status >= 500 ? "The server had a problem. Try again" : "Something is not right. Check what you wrote"));
/** Runs a form: the button waits, and an error shows under the fields. */
export async function submit(form, work) {
  const b = form.querySelector(".btn:not([type=button])"), note = form.querySelector(".form-error");
  b.disabled = true; note.textContent = "";
  try { await work(Object.fromEntries(new FormData(form))); } catch (e) { if (!e.code) console.error(e); note.textContent = why(e); play("wrong"); } finally { b.disabled = false; }
}
export const error = `<p class="form-error" role="alert"></p>`;
const langBtn = () => `<button class="chip" data-act="other-lang" lang="${ar ? "en" : "ar"}">${ar ? "English" : "العربية"}</button>`;
const mail = (v = "") => field(t("Email"), `<input name="email" type="email" required autocomplete="email" dir="ltr" maxlength="255" value="${v}" />`);
const password = (label, auto) => field(label, `<input name="password" type="password" required minlength="${auto === "new-password" ? 8 : 1}" maxlength="128" autocomplete="${auto}" dir="ltr" />`);

const ON = [
  ["coach", "A coach that knows your day", "It reads your workouts, food and sleep before it answers, in Arabic or English."],
  ["dumbbell", "Your plan, your days", "Choose your goal, days and equipment. Exercises that load a painful joint are left out."],
  ["gym", "It checks your squat", "Your camera counts each rep and tells you out loud what to fix. The video stays on your device."],
];
const welcome = { guest: "only", html(n) {
  const i = Math.min(3, Math.max(1, +n || 1)), [img, h, p] = ON[i - 1];
  return `<div class="between on-top">${langBtn()}${local ? "" : `<button class="chip" data-go="#login">${t("Sign in")}</button>`}</div><div class="onb"><div class="pic bleed">${photo(img)}</div><h1>${t(h)}</h1><p>${t(p)}</p>
    <div class="dots">${[1, 2, 3].map((k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div></div>${btn(t(i < 3 ? "Continue" : local ? "Start" : "Create account"), i < 3 ? `#welcome/${i + 1}` : "#signup")}${btn(t("Look at the exercises first"), "#library", "ghost")}`;
} };
const accept = `<label class="check"><input type="checkbox" required /><span>${t("I accept the")} <a href="#info/terms">${t("terms")}</a> ${t("and the")} <a href="#info/privacy">${t("privacy rules")}</a></span></label>`;
/** In the copy that runs in the browser there is nothing to sign in to: a name is enough. */
const hello = { guest: "only", cls: "auth", html: () => `<div class="pic">${photo("gym")}</div><div class="between on-top">${iconBtn("back", "back", t("Go back"))}${langBtn()}</div><h1 class="hero-title">${t("What is your name?")}</h1>
  <form class="glass" data-submit="hello">${field(t("Name"), `<input name="name" required maxlength="100" autocomplete="given-name" />`)}${accept}${error}${btn(t("Start"))}<small id="wait" role="status">${t("No account needed. What you write stays in this browser.")}</small></form>`,
  mount(el) { const note = el.querySelector("#wait"); const late = setTimeout(() => { note.textContent = t("Getting the app ready. The first time takes a few seconds…"); }, 300); local.ready.then((ok) => { clearTimeout(late); note.textContent = ok ? t("No account needed. What you write stays in this browser.") : ""; if (!ok) el.querySelector(".form-error").textContent = why({ code: "no_start" }); }); } };
const signup = local ? hello : { guest: "only", cls: "auth", html: () => `<div class="pic">${photo("gym")}</div><div class="between on-top">${iconBtn("back", "back", t("Go back"))}${langBtn()}</div><h1 class="hero-title">${t("Create your account")}</h1>
  <form class="glass" data-submit="signup">${field(t("Name"), `<input name="name" required maxlength="100" autocomplete="name" />`)}${mail()}${password(t("Password, 8 characters or more"), "new-password")}
  ${accept}${error}${btn(t("Create account"))}</form><p class="center muted">${t("Already have an account?")} <button class="link" data-go="#login">${t("Sign in")}</button></p>` };
const login = { guest: "only", cls: "auth", html: () => local ? go("#signup", true) ?? null : `<div class="pic">${photo("dumbbell")}</div><div class="between on-top">${iconBtn("back", "#welcome/1", t("Go back"))}${langBtn()}</div><h1 class="hero-title">${t("Welcome back")}</h1>
  <form class="glass" data-submit="login">${mail()}${password(t("Password"), "current-password")}<button type="button" class="link" style="justify-self:end" data-go="#forgot">${t("Forgot your password?")}</button>${error}${btn(t("Sign in"))}</form>
  <p class="center muted">${t("No account yet?")} <button class="link" data-go="#signup">${t("Create account")}</button></p>` };
let asked = "", byMail = true;
const forgot = { guest: "only", html: () => top(t("Forgot your password?")) + `<p class="muted">${t("Write your email and we send you a code of 6 digits.")}</p><form class="stack" data-submit="forgot">${mail(asked)}${error}${btn(t("Send the code"))}</form>` };
const reset = { guest: "only", html: () => top(t("New password")) + `<p class="muted">${t(byMail ? "If this email has an account, the code is on its way. It works for 20 minutes." : "This server does not send email. Ask the person who runs it for the code: it shows in the server window and in the admin page.")}</p>
  <form class="stack" data-submit="reset">${mail(asked)}${field(t("The code"), `<input name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" dir="ltr" class="code" />`)}${password(t("New password, 8 characters or more"), "new-password")}${error}${btn(t("Save and sign in"))}</form>` };
const missing = { guest: true, setup: true, html: () => `<div class="center push red" style="display:grid;justify-items:center">${ic("alert", 60)}</div><h1 class="center">${t("This page does not exist")}</h1>${btn(t("Back to Home"), "#home")}<span class="push"></span>` };
export const screens = { welcome, signup, login, forgot, reset, missing };

const enter = async (user) => { await signedIn(user); go(S.profile.onboarded ? "#home" : "#setup/gender", true); };
export const actions = {
  "other-lang": () => setLook({ lang: ar ? "en" : "ar" }),
  "signup": (_, f) => submit(f, async (d) => enter((await api("POST", "auth/register", { ...d, language: lang })).user)),
  "hello": (_, f) => submit(f, async (d) => {
    navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear the data by itself
    await enter((await api("POST", "auth/register", { name: d.name, email: "me@this.device", password: uid() + uid(), language: lang })).user);
  }),
  "login": (_, f) => submit(f, async (d) => enter((await api("POST", "auth/login", d)).user)),
  "forgot": (_, f) => submit(f, async (d) => { asked = d.email; byMail = (await api("POST", "auth/forgot", d)).mail; go("#reset"); }),
  "reset": (_, f) => submit(f, async (d) => { await enter((await api("POST", "auth/reset", d)).user); toast(t("Your password was changed")); }),
};
