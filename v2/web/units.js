/** Weights are saved in kilograms and shown in the unit the person chose. */
import { S } from "./store.js";
import { num, t } from "./i18n.js";

const LB = 2.20462;
export const pounds = () => S.profile.unit === "lb";
export const unit = () => t(pounds() ? "lb" : "kg");
/** A number for an input: 62.5 or 138 */
export const shown = (kg) => (pounds() ? Math.round(kg * LB * 2) / 2 : Math.round(kg * 100) / 100);
export const toKg = (v) => (pounds() ? v / LB : v);
export const W = (kg) => `${num(shown(kg), 1)} ${unit()}`;
/** One step of the + and - buttons, in the shown unit */
export const STEP = () => (pounds() ? 5 : 2.5);
export const plus = (kg) => `\u200e${kg > 0 ? "+" : "−"}${W(Math.abs(kg))}`;
/** A target such as "4 × 8-12 reps · 60 kg" */
export const range = (x) => (x.min === x.max ? `${x.max}` : `\u2066${x.min}-${x.max}\u2069`);
