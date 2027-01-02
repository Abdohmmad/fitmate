/** Ready workouts that can be started without a plan. list: [exercise, sets, from, to, rest]. The amount is reps, seconds or minutes. */
import { ar } from "./i18n.js";

const ALL = [
  ["home-full", "home-workout", "Full body at home", "الجسم كله في البيت", "Beginner", "bodyweight", [["jumping-jacks", 2, 30, 40, 60], ["bodyweight-squat", 3, 10, 15, 60], ["incline-push-ups", 3, 6, 12, 60], ["glute-bridge", 3, 10, 15, 60], ["superman", 3, 8, 12, 60], ["plank", 3, 20, 40, 60]]],
  ["lower-home", "lower", "Legs and hips, no equipment", "رجل ومؤخرة من غير أدوات", "Beginner", "bodyweight", [["bodyweight-squat", 3, 12, 15, 60], ["bodyweight-reverse-lunge", 3, 8, 12, 60], ["glute-bridge", 3, 12, 15, 60], ["glute-kickback", 3, 10, 15, 60], ["bodyweight-calf-raise", 3, 12, 20, 60]]],
  ["push-home", "pushup", "Push-up day", "يوم الضغط", "Intermediate", "bodyweight", [["push-up", 4, 8, 15, 90], ["wide-grip-push-ups", 3, 8, 12, 75], ["pike-push-ups", 3, 6, 10, 90], ["close-grip-push-ups", 3, 6, 12, 75], ["plank", 3, 30, 60, 60]]],
  ["first-push", "kneepush", "Your first push-ups", "أول ضغط ليك", "Beginner", "bodyweight", [["incline-push-ups", 3, 8, 12, 75], ["knee-push-ups", 3, 6, 12, 75], ["bird-dog", 3, 8, 12, 60], ["plank", 3, 15, 30, 60]]],
  ["core-10", "belly", "Core in 10 minutes", "البطن في 10 دقايق", "Beginner", "bodyweight", [["dead-bug", 2, 8, 12, 60], ["bicycle-crunch", 2, 12, 20, 60], ["side-plank", 2, 15, 30, 60], ["plank", 2, 20, 40, 60]]],
  ["sweat", "losefat", "Sweat in 15 minutes", "حرق في 15 دقيقة", "Intermediate", "bodyweight", [["jumping-jacks", 3, 30, 45, 60], ["high-knees", 3, 20, 30, 60], ["bodyweight-squat", 3, 12, 15, 60], ["mountain-climbers", 3, 20, 30, 60]]],
  ["dumbbell-full", "kettlebell", "Full body with dumbbells", "الجسم كله بالدمبل", "Beginner", "dumbbells", [["db-goblet-squat", 3, 8, 12, 90], ["db-bench-press", 3, 8, 12, 90], ["single-arm-db-row", 3, 8, 12, 90], ["dumbbell-romanian-deadlift", 3, 8, 12, 90], ["seated-db-press", 3, 8, 12, 75], ["bicep-curl", 2, 10, 15, 60]]],
  ["back-wide", "wider", "A wider back", "ضهر أعرض", "Intermediate", "full_gym", [["pulldown", 4, 8, 12, 120], ["row", 3, 8, 12, 120], ["seated-cable-row", 3, 10, 12, 90], ["face-pull", 3, 12, 15, 75], ["barbell-curl", 3, 8, 12, 75]]],
  ["leg-gym", "legs", "Leg day at the gym", "يوم الرجل في الجيم", "Intermediate", "full_gym", [["squat", 4, 6, 10, 150], ["legpress", 3, 10, 12, 120], ["legcurl", 3, 10, 15, 75], ["leg-extension", 3, 10, 15, 75], ["calf", 4, 12, 15, 60]]],
];
export const READY = Object.fromEntries(ALL.map(([id, img, en, arabic, level, gear, list]) => [id, { id, img, name: ar ? arabic : en, level, gear, list: list.map(([ex, sets, min, max, rest]) => ({ ex, sets, min, max, rest })) }]));
