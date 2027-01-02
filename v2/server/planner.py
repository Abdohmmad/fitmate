"""Builds the weekly plan. The rules always work; an AI plan is used only when it passes check_plan()."""
import json
from pathlib import Path

CATALOG = {e["id"]: e for e in json.loads((Path(__file__).parent / "catalog.json").read_text("utf-8"))}
RANK = {"Beginner": 0, "Intermediate": 1, "Advanced": 2}

# For each job in a workout: exercises to pick from, best first, for each kind of equipment
POOL = {
    "squat": dict(full_gym=["squat", "legpress", "hack-squat", "front-squat", "smith-machine-squat", "db-goblet-squat"],
                  dumbbells=["db-goblet-squat", "dumbbell-front-squat", "db-sumo-squat", "db-squat"], bodyweight=["bodyweight-squat", "split-squat", "squat-pulse", "jump-squat"]),
    "hinge": dict(full_gym=["romanian-deadlift", "deadlift", "smith-machine-rdl", "cable-pull-through"],
                  dumbbells=["dumbbell-romanian-deadlift", "dumbbell-deadlift", "single-leg-romanian-deadlift"], bodyweight=["single-leg-glute-bridge", "bodyweight-good-morning"]),
    "hips": dict(full_gym=["hip-thrust", "smith-machine-hip-thrust", "cable-kickback", "hip-abduction"],
                 dumbbells=["dumbbell-hip-thrust", "glute-bridge", "glute-kickback"], bodyweight=["glute-bridge", "glute-kickback", "side-lying-hip-abduction", "fire-hydrant"]),
    "lunge": dict(full_gym=["db-lunge", "bulgarian-split-squat", "walking-lunge", "smith-machine-reverse-lunge"],
                  dumbbells=["reverse-lunge", "bulgarian-split-squat", "db-lunge"], bodyweight=["bodyweight-reverse-lunge", "walking-lunge", "side-lunge"]),
    "quads": dict(full_gym=["leg-extension", "legpress"], dumbbells=["dumbbell-split-squat", "db-sumo-squat"], bodyweight=["wall-sit", "squat-pulse"]),
    "hams": dict(full_gym=["legcurl", "seated-leg-curl"], dumbbells=["single-leg-romanian-deadlift", "single-leg-glute-bridge"], bodyweight=["single-leg-glute-bridge", "reverse-tabletop-hip-pulses"]),
    "calves": dict(full_gym=["calf", "seated-calf-raise", "smith-machine-calf-raise"], dumbbells=["dumbbell-calf-raise", "single-leg-calf-raise"], bodyweight=["bodyweight-calf-raise", "single-leg-calf-raise"]),
    "push": dict(full_gym=["bench", "db-bench-press", "chest-press-machine", "smith-machine-bench-press"],
                 dumbbells=["db-bench-press", "dumbbell-floor-press", "single-arm-dumbbell-bench-press"], bodyweight=["push-up", "incline-push-ups", "knee-push-ups"]),
    "incline": dict(full_gym=["incline-db-press", "incline-bench-press", "smith-machine-incline-bench-press"],
                    dumbbells=["incline-db-press", "dumbbell-floor-press"], bodyweight=["wide-grip-push-ups", "decline-push-up", "incline-push-ups"]),
    "fly": dict(full_gym=["cable-fly", "pec-deck", "machine-chest-fly"], dumbbells=["db-fly", "incline-dumbbell-fly"], bodyweight=[]),
    "press": dict(full_gym=["ohp", "seated-db-press", "machine-shoulder-press"], dumbbells=["seated-db-press", "arnold-press", "dumbbell-shoulder-press"], bodyweight=["pike-push-ups", "bodyweight-overhead-press"]),
    "row": dict(full_gym=["row", "seated-cable-row", "chest-supported-machine-row", "single-arm-db-row"],
                dumbbells=["single-arm-db-row", "bent-over-db-row", "chest-supported-db-row"], bodyweight=["superman", "back-extension", "locust-pose"]),
    "pull": dict(full_gym=["pulldown", "pull-up", "close-grip-lat-pulldown", "straight-arm-pulldown"],
                 dumbbells=["db-pullover", "chest-supported-db-row"], bodyweight=["back-extension", "superman"]),
    "side": dict(full_gym=["lateral", "cable-lateral-raise", "plate-loaded-lateral-raise"], dumbbells=["lateral", "seated-dumbbell-lateral-raise"], bodyweight=["bodyweight-lateral-raise"]),
    "rear": dict(full_gym=["face-pull", "machine-reverse-fly", "rear-delt-fly"], dumbbells=["rear-delt-fly", "dumbbell-reverse-fly"], bodyweight=[]),
    "biceps": dict(full_gym=["barbell-curl", "hammer-curl", "cable-curl", "bicep-curl"], dumbbells=["bicep-curl", "hammer-curl", "concentration-curl"], bodyweight=[]),
    "triceps": dict(full_gym=["pushdown", "skull-crusher", "overhead-tricep-extension"], dumbbells=["overhead-tricep-extension", "tricep-kickback", "db-skull-crusher"], bodyweight=["close-grip-push-ups", "diamond-push-ups"]),
    "core": dict.fromkeys(("full_gym", "dumbbells", "bodyweight"), ["plank", "dead-bug", "side-plank", "bicycle-crunch", "bird-dog", "lying-leg-raise", "glute-bridge-hold"]),
    "cardio": dict(full_gym=["incline-treadmill-walk", "stationary-bike", "elliptical-trainer", "rowing-machine"],
                   dumbbells=["jumping-jacks", "high-knees", "walking"], bodyweight=["jumping-jacks", "high-knees", "mountain-climbers", "walking"]),
}
BIG = {"squat", "hinge", "push", "incline", "press", "row", "pull", "lunge"}
# when every choice of a job loads a painful joint, do this job instead
INSTEAD = {"squat": "hips", "lunge": "hips", "quads": "hams", "hinge": "hips", "hams": "hips", "push": "fly", "incline": "fly",
           "press": "rear", "fly": "core", "row": "rear", "pull": "core", "hips": "core", "calves": "core", "side": "core",
           "rear": "core", "biceps": "core", "triceps": "core", "cardio": "core"}

FULL = [["squat", "push", "row", "side", "core"], ["hinge", "press", "pull", "lunge", "core"], ["squat", "incline", "row", "hips", "biceps", "core"]]
UPPER = [["push", "row", "press", "pull", "side", "triceps"], ["incline", "pull", "fly", "row", "rear", "biceps"]]
LOWER = [["squat", "hinge", "quads", "hams", "calves", "core"], ["hips", "lunge", "quads", "hams", "calves", "core"]]
PUSH = [["push", "press", "incline", "side", "triceps"], ["incline", "press", "fly", "side", "triceps"]]
PULL = [["pull", "row", "rear", "biceps", "core"], ["row", "pull", "rear", "biceps", "core"]]
LEGS = [["squat", "hinge", "quads", "hams", "calves"], ["hips", "lunge", "quads", "hams", "calves"]]
NAMES = dict(full=("Full Body", "الجسم كله"), upper=("Upper Body", "الجزء العلوي"), lower=("Lower Body", "الجزء السفلي"),
             push=("Push", "الدفع"), pull=("Pull", "السحب"), legs=("Legs", "الأرجل"))
WEEKDAYS = {1: [6], 2: [6, 2], 3: [6, 1, 3], 4: [6, 0, 2, 3], 5: [6, 0, 1, 3, 4], 6: [6, 0, 1, 2, 3, 4], 7: [6, 0, 1, 2, 3, 4, 5]}


def week_of(days, level):
    """The kind of workout for each training day."""
    if days <= 2 or (days == 3 and level == "Beginner"):
        return "Full Body", "الجسم كله", [("full", j) for j in FULL[:days]]
    if days == 3:
        return "Push / Pull / Legs", "دفع / سحب / أرجل", [("push", PUSH[0]), ("pull", PULL[0]), ("legs", LEGS[0])]
    if days == 4:
        return "Upper / Lower", "علوي / سفلي", [("upper", UPPER[0]), ("lower", LOWER[0]), ("upper", UPPER[1]), ("lower", LOWER[1])]
    ppl = [("push", PUSH[0]), ("pull", PULL[0]), ("legs", LEGS[0])]
    if days == 5:
        return "Push / Pull / Legs + Upper / Lower", "دفع / سحب / أرجل + علوي / سفلي", ppl + [("upper", UPPER[1]), ("lower", LOWER[1])]
    return "Push / Pull / Legs", "دفع / سحب / أرجل", ppl + [("push", PUSH[1]), ("pull", PULL[1]), ("legs", LEGS[1])] + ([("full", ["cardio", "core"])] if days == 7 else [])


def targets(job, ex, goal, level):
    """Sets, the rep range and the rest for one exercise."""
    unit, big = ex["unit"], job in BIG
    if unit == "minutes":
        return 1, 10, 20, 60
    if unit == "seconds":
        return 3, 20 if level == "Beginner" else 30, 45 if level == "Beginner" else 60, 60
    if ex["gear"] == "Bodyweight":
        return 3, 8, 15 if level == "Beginner" else 20, 60
    sets = 4 if big and level != "Beginner" else 3
    if goal == "Get stronger":
        return (sets, 4, 6, 180) if big else (3, 8, 12, 90)
    if goal == "Build muscle":
        return (sets, 8, 12, 120) if big else (3, 10, 15, 75)
    return (3, 10, 15, 75) if big else (3, 12, 15, 60)


def allowed(equipment, level, sore, catalog=CATALOG, off=()):
    """Every exercise a plan may use for this person, grouped by job."""
    sore, out = set(sore), {}
    for job, by_gear in POOL.items():
        ids = [i for i in by_gear[equipment] if i in catalog and i not in off and not sore & set(catalog[i]["joints"])]
        easy = [i for i in ids if RANK[catalog[i]["level"]] <= RANK[level]]
        # a beginner starts with the easier choices, and harder ones come last
        out[job] = easy + [i for i in ids if i not in easy and RANK[catalog[i]["level"]] - RANK[level] == 1]
    return out


def rules_plan(goal, level, days, equipment, sore=(), lang="ar", off=(), variant=0):
    """variant 0 uses the best choice for each job; 1, 2, 3... use the next ones, for someone who asked for another plan."""
    choices, used, out = allowed(equipment, level, sore, off=off), set(), []
    name_en, name_ar, week = week_of(days, level)
    seen = {}
    for (kind, jobs), weekday in zip(week, WEEKDAYS[days]):
        today = []
        jobs = jobs + (["cardio"] if goal in ("Lose fat", "Stay fit") and "cardio" not in jobs else [])
        for job in jobs:
            tried = set()
            while job and job not in tried:
                tried.add(job)
                free = [i for i in choices[job] if i not in {x["ex"] for x in today}]
                if free:
                    fresh = [i for i in free if i not in used] or free  # a new exercise each day when there is one
                    fresh = [i for i in fresh if RANK[CATALOG[i]["level"]] <= RANK[level]] or fresh
                    ex = fresh[variant % len(fresh)]
                    used.add(ex)
                    sets, low, high, rest = targets(job, CATALOG[ex], goal, level)
                    today.append(dict(ex=ex, sets=sets, min=low, max=high, rest=rest))
                    break
                job = INSTEAD.get(job)
        seen[kind] = seen.get(kind, 0) + 1
        many = sum(k == kind for k, _ in week) > 1
        label = NAMES[kind][lang == "ar"] + (f" {'ABC'[seen[kind] - 1]}" if many else "")
        if today:
            out.append(dict(day=weekday, name=label, list=today))
    return dict(name=name_ar if lang == "ar" else name_en, source="rules", days=out)


def check_plan(plan, days, equipment, level, sore, off=()):
    """Returns the AI plan in the app's own shape, or None when anything in it is wrong."""
    ok_ids = {i for ids in allowed(equipment, level, sore, off=off).values() for i in ids}
    try:
        if len(plan["days"]) != days:
            return None
        out = []
        for d, weekday in zip(plan["days"], WEEKDAYS[days]):
            items, seen = [], set()
            for x in d["exercises"]:
                ex, sets, low, high, rest = x["id"], int(x["sets"]), int(x["min_reps"]), int(x["max_reps"]), int(x["rest_seconds"])
                if ex not in ok_ids or ex in seen or not 1 <= sets <= 6 or not 1 <= low <= high <= 120 or not 60 <= rest <= 180:
                    return None
                seen.add(ex)
                items.append(dict(ex=ex, sets=sets, min=low, max=high, rest=rest))
            if not 3 <= len(items) <= 9:
                return None
            out.append(dict(day=weekday, name=str(d["name"]).strip()[:50] or "Workout", list=items))
        return dict(name=str(plan["name"]).strip()[:100] or "FitMate", source="ai", days=out)
    except (KeyError, TypeError, ValueError):
        return None
