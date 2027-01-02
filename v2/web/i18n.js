/** Language. The English text is the key, and ar.js holds the Arabic. Changing the language reloads the page. */
import { AR, COUNT_AR } from "./ar.js";

const root = globalThis.document?.documentElement;
export const lang = root?.lang === "en" ? "en" : "ar";
export const ar = lang === "ar";

/** t("Hey, {name}", { name }) */
export const t = (text, vars) => {
  const s = (ar && AR[text]) || text;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "") : s;
};

const COUNT_EN = {
  exercise: ["1 exercise", "{n} exercises"], set: ["1 set", "{n} sets"], rep: ["1 rep", "{n} reps"], day: ["1 day", "{n} days"], minute: ["1 minute", "{n} minutes"],
  workout: ["1 workout", "{n} workouts"], second: ["1 second", "{n} seconds"], change: ["1 change", "{n} changes"], record: ["1 new record", "{n} new records"], hour: ["1 hour", "{n} hours"],
  time: ["once", "{n} times"],
};
const rule = new Intl.PluralRules("ar");
/** count("set", 3): "3 sets", "3 مجموعات" */
export function count(what, n) {
  const shown = num(n, 1);
  if (!ar) return COUNT_EN[what][n === 1 ? 0 : 1].replace("{n}", shown);
  const [one, two, few, many] = COUNT_AR[what], k = rule.select(n);
  return (k === "one" ? one : k === "two" ? two : k === "few" || k === "zero" ? few : many).replace("{n}", shown);
}

/** Numbers keep the 0-9 digits in both languages, like the numbers on gym equipment. */
/** Arabic writes a space before a one-word unit, English does not. */
export const gap = ar ? "\u00a0" : "";
export const num = (n, digits = 0) => Number(n).toLocaleString("en", { maximumFractionDigits: digits });
const LOCALE = ar ? "ar-EG-u-nu-latn" : "en-GB";
export const date = (d, options) => d.toLocaleDateString(LOCALE, options);
export const dayName = (d, long) => date(d, { weekday: long ? "long" : "short" });

/** Language, dark or light, and the colour theme are needed before sign in, so they are also kept on the device. */
export function setLook(change) {
  const { theme, color } = root.dataset, old = { lang, theme, color }, look = { ...old, ...change };
  Object.assign(root.dataset, { theme: look.theme, color: look.color });
  look.bar = getComputedStyle(root).getPropertyValue("--bg").trim();
  document.querySelector("meta[name=theme-color]").content = look.bar;
  try { localStorage.setItem("fitmate-look", JSON.stringify(look)); } catch { /* private mode */ }
  if (look.lang !== old.lang) location.reload();
}
