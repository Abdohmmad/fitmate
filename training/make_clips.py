"""Cut the exercise clips of the app from the wger.de videos (CC BY-SA 4.0, by Goulart).

    python training/make_clips.py <folder with the downloaded videos> <ffmpeg>

For each video: look inside a hand-picked window for the two most similar moments 6 to 10 s apart,
so the clip repeats without a jump, then save a small silent MP4 and a poster picture.
Files are named <wger exercise id>_<wger video id>.mp4, as listed in demo/app/CREDITS.md.
"""
import re, subprocess, sys
from pathlib import Path
import numpy as np

SRC, FF = Path(sys.argv[1]), sys.argv[2]
APP = Path(__file__).resolve().parent.parent / "demo" / "app"
CLIPS = {  # app exercise: (file, window start, window end)
    "squat": ("615_145", 1, 21), "bench": ("73_199", 4, 17), "deadlift": ("184_169", 0, 19.5), "ohp": ("687_118", 0, 7.5),
    "row": ("83_93", 0, 7.4), "pulldown": ("355_104", 0, 18.8), "lateral": ("348_184", 0, 10), "legpress": ("371_220", 3, 34),
    "legcurl": ("365_212", 0, 23), "calf": ("622_191", 3, 16.5), "pushdown": ("660_135", 0, 19),
    # the library, checked by eye against the RepDB pictures; 0, 0 = look in the whole video
    "hip-adduction": ("12_247", 0, 0), "db-bench-press": ("75_194", 0, 0), "single-arm-db-row": ("81_96", 0, 0),
    "barbell-curl": ("91_131", 0, 0), "bicep-curl": ("92_224", 0, 0), "cable-curl": ("95_133", 0, 0),
    "db-pullover": ("161_99", 0, 0), "dips": ("194_240", 0, 0), "db-lunge": ("205_208", 0, 0),
    "walking-lunge": ("206_209", 4, 12.6), "seated-dumbbell-tricep-extension": ("211_140", 0, 8), "db-fly": ("238_85", 15, 29),
    "skull-crusher": ("246_238", 0, 0), "dumbbell-front-raise": ("256_80", 0, 0), "front-squat": ("257_203", 0, 0),
    "hammer-curl": ("272_227", 0, 0), "cable-hammer-curl": ("275_134", 0, 0), "hip-thrust": ("294_246", 0, 9),
    "smith-machine-squat": ("1747_149", 0, 0), "cable-lateral-raise": ("349_183", 0, 0), "seated-leg-curl": ("366_213", 3, 24),
    "pendlay-row": ("448_163", 0, 0), "preacher-curl": ("465_132", 0, 0), "pull-up": ("475_244", 0, 0),
    "dumbbell-romanian-deadlift": ("507_180", 0, 0), "seated-cable-row": ("1117_105", 0, 0), "incline-db-press": ("537_200", 9, 27),
    "incline-bench-press": ("538_193", 4, 19.5), "machine-shoulder-press": ("543_188", 0, 0), "seated-barbell-overhead-press": ("566_120", 0, 0),
    "seated-db-press": ("567_112", 0, 0), "db-shrug": ("572_129", 0, 0), "smith-machine-shrug": ("575_241", 2, 11),
    "seated-calf-raise": ("590_190", 0, 0), "sumo-deadlift": ("630_110", 3, 12.5), "tricep-kickback": ("655_249", 0, 0),
    "ez-bar-upright-row": ("693_128", 0, 0), "single-arm-tricep-pushdown": ("1969_138", 8, 16), "reverse-nordic-curl": ("909_156", 0, 0),
    "hack-squat": ("1414_157", 14, 23), "lying-tricep-extension": ("1480_176", 3.5, 9.5), "cable-tricep-kickback": ("1509_143", 0, 0),
    "cable-overhead-tricep-extension": ("1513_139", 0, 0), "bulgarian-split-squat": ("1706_155", 0, 0), "chest-supported-machine-row": ("1725_125", 0, 0),
    "straight-arm-pulldown": ("1726_108", 0, 0), "cable-front-raise": ("1731_122", 0, 0), "hip-abduction": ("1748_158", 0, 0),
    "machine-reverse-fly": ("1775_161", 0, 0), "bent-over-db-row": ("2669_98", 0, 0), "smith-machine-split-squat": ("1593_151", 0, 0),
}
W, H, FPS = 48, 27, 10

for name, (file, a, b) in CLIPS.items():
    src, out = SRC / f"{file}.mp4", APP / "video" / f"{name}.mp4"
    if out.exists(): continue  # delete a clip to make it again
    if not b:
        h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", subprocess.run([FF, "-i", str(src)], capture_output=True, text=True, errors="ignore").stderr).groups()
        b = int(h) * 3600 + int(m) * 60 + float(s)
    raw = subprocess.run([FF, "-v", "error", "-ss", str(a), "-t", str(b - a), "-i", str(src), "-vf", f"fps={FPS},scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, H * W).astype(float)
    lo, hi = (int(5 * FPS), int(10 * FPS))
    best = min(((np.abs(F[i] - F[j]).mean() + np.abs(F[min(i + 1, len(F) - 1)] - F[min(j + 1, len(F) - 1)]).mean(), i, j)
                for i in range(len(F)) for j in range(i + lo, min(i + hi, len(F)))))
    d, i, j = best
    start, length = a + i / FPS, (j - i) / FPS
    subprocess.run([FF, "-y", "-v", "error", "-ss", f"{start:.2f}", "-t", f"{length:.2f}", "-i", str(src), "-an", "-map_metadata", "-1", "-vf", "fps=24,scale=720:-2", "-c:v", "libx264", "-preset", "veryslow",
                    "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)], check=True)
    if (APP / "img" / "lib" / f"{name}-peak.webp").exists(): print(name, round(length, 1), round(d, 1), out.stat().st_size // 1024, "KB"); continue  # the library shows its own picture
    subprocess.run([FF, "-y", "-v", "error", "-i", str(out), "-frames:v", "1", "-c:v", "libwebp", "-quality", "72", str(APP / "img" / "ex" / f"{name}.webp")], check=True)
    print(f"{name:9} from {start:5.1f}s for {length:4.1f}s  jump {d:4.1f}  {out.stat().st_size // 1024} KB")
