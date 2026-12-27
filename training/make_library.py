"""Build the exercise library of the app from the free RepDB dataset (https://github.com/RepDB/exercise-dataset).

    python training/make_library.py <RepDB folder>

Writes demo/app/library.js (names, muscles, equipment: loaded with the app), demo/app/steps.json (descriptions,
steps and tips: loaded when an exercise opens) and copies the pictures to demo/app/img/lib/.

To add a video: save it as demo/app/video/<exercise id>.mp4 (about 720 px wide, 5 to 10 s, no sound), add who made it
to VIDEO_BY if it is not from wger.de, and run this script again.
"""
import json, re, shutil, sys
from pathlib import Path

SRC = Path(sys.argv[1])
APP = Path(__file__).resolve().parent.parent / "demo" / "app"
# the exercises written by hand in store.js, and the same move in RepDB
OWN = {"squat": "squat", "bench": "bench-press", "deadlift": "deadlift", "ohp": "ohp", "row": "barbell-row", "pulldown": "lat-pulldown", "lateral": "lateral-raise",
       "legpress": "leg-press", "legcurl": "leg-curl", "calf": "standing-calf-raise", "pushdown": "tricep-pushdown", "plank": "plank"}
VIDEO_BY = {}  # exercise id -> name shown under the video, when it is not Goulart from wger.de

MUSCLE = {"latissimus_dorsi": "Back", "rhomboids": "Back", "infraspinatus_teres_minor": "Back", "trapezius": "Traps", "erector_spinae": "Lower back", "quadratus_lumborum": "Lower back",
          "pectoralis_major": "Chest", "anterior_deltoid": "Shoulders", "lateral_deltoid": "Shoulders", "posterior_deltoid": "Shoulders", "supraspinatus": "Shoulders", "triceps_brachii": "Triceps",
          "biceps_brachii": "Biceps", "brachialis": "Biceps", "brachioradialis": "Forearms", "forearm_flexors": "Forearms", "forearm_extensors": "Forearms", "forearms": "Forearms",
          "rectus_abdominis": "Core", "transverse_abdominis": "Core", "obliques": "Core", "serratus_anterior": "Core", "quadriceps": "Quads", "gluteus_maximus": "Glutes", "gluteus_medius": "Glutes",
          "abductors": "Glutes", "hamstrings": "Hamstrings", "gastrocnemius": "Calves", "soleus": "Calves", "tibialis_anterior": "Calves", "adductors": "Inner thighs", "hip_flexors": "Quads"}
GROUP = {"upper_legs": "Legs", "lower_legs": "Legs", "back": "Back", "core": "Core", "shoulders": "Shoulders", "upper_arms": "Arms", "lower_arms": "Arms", "chest": "Chest", "full_body": "Full body"}
CARDIO = {"air_bike", "bicycle", "elliptical", "treadmill", "jump_rope", "rower", "ski_erg", "stair_climber", "stationary_bike"}


def gear(e):
    k = e.get("equipment")
    if not k: return "Bodyweight"
    if k in ("barbell", "ez_bar", "trap_bar"): return "Barbell"
    if k in ("dumbbell", "kettlebell", "cable"): return k.capitalize()
    if k in ("resistance_band", "loop_band"): return "Band"
    if k in ("pull_up_bar", "dip_station", "rings", "suspension_trainer", "climbing_rope"): return "Bars and rings"
    if "machine" in k or k in ("leg_press", "hack_squat", "leg_curl", "leg_extension", "pec_deck", "glute_ham_developer"): return "Machine"
    if k in CARDIO: return "Cardio machine" if k not in ("bicycle", "jump_rope") else "Other"
    return "Other"


def clean(names):
    return list(dict.fromkeys(MUSCLE[m] for m in names or [] if m and m in MUSCLE))


data = json.loads((SRC / "exercises.json").read_text(encoding="utf8"))["exercises"]
videos = {p.stem for p in (APP / "video").glob("*.mp4")}
own_id = {v: k for k, v in OWN.items()}
rows, steps, pics = [], {}, APP / "img" / "lib"
pics.mkdir(parents=True, exist_ok=True)
for e in data:
    i = own_id.get(e["id"], e["id"])
    img = e["images"]["flat"]
    poses = ["start", "peak"] if "start" in img and "peak" in img else [next(iter(img))]
    for p in poses: shutil.copyfile(SRC / img[p], pics / f"{e['id']}-{p}.webp")
    main, helps = clean(e.get("primary_muscles")), clean(e.get("secondary_muscles"))
    hold = e["category"] == "stretching" or "-hold" in e["id"] or len(poses) == 1 and bool(re.search(r"hold|plank|pose|hang|sit$|lever|planche|flag|stand|stance|support|isometric|wall-sit|carry|walk$|pinch", e["id"]))
    group = "Stretching" if e["category"] == "stretching" else "Cardio" if e["category"] == "cardio" else GROUP[e["body_part"]]
    rows.append([i, e["id"] if i != e["id"] else 0, e["name_en"], group, gear(e), e["difficulty"].capitalize(), main, [m for m in helps if m not in main], poses if len(poses) == 1 else 0, int(hold)])
    steps[i] = [e.get("description_en") or "", e.get("instructions_en") or [], e.get("tips_en") or []]
ids = {r[0] for r in rows}
assert len(ids) == len(rows) and set(OWN) <= ids
print("videos without an exercise:", sorted(videos - ids) or "none")
head = "// Made by training/make_library.py. Exercise data by RepDB (https://repdb.co), see CREDITS.md\n"
head += "/** [id, RepDB id when different, name, group, equipment, level, main muscles, helping muscles, the only pose when there is one, timed] */\n"
(APP / "library.js").write_text(head + "export const LIB = [\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n];\n/** Exercises with a video in video/<id>.mp4 */\nexport const VIDEOS = new Set(" + json.dumps(sorted(videos & ids)) + ");\n/** Who made the video, when it is not Goulart from wger.de */\nexport const VIDEO_BY = " + json.dumps(VIDEO_BY) + ";\n", encoding="utf8", newline="\n")
(APP / "steps.json").write_text(json.dumps(steps, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
print(len(rows), "exercises,", len(videos & ids), "with video,", len(list(pics.iterdir())), "pictures")
