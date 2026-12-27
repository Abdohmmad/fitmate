"""Cut the exercise clips of the app from the wger.de videos (CC BY-SA 4.0, by Goulart).

    python training/make_clips.py <folder with the downloaded videos> <ffmpeg>

For each video: look inside a hand-picked window for the two most similar moments 6 to 10 s apart,
so the clip repeats without a jump, then save a small silent MP4 and a poster picture.
Files are named <wger exercise id>_<wger video id>.mp4, as listed in demo/app/CREDITS.md.
"""
import subprocess, sys
from pathlib import Path
import numpy as np

SRC, FF = Path(sys.argv[1]), sys.argv[2]
APP = Path(__file__).resolve().parent.parent / "demo" / "app"
CLIPS = {  # app exercise: (file, window start, window end)
    "squat": ("615_145", 1, 21), "bench": ("73_199", 4, 17), "deadlift": ("184_169", 0, 19.5), "ohp": ("687_118", 0, 7.5),
    "row": ("83_93", 0, 7.4), "pulldown": ("355_104", 0, 18.8), "lateral": ("348_184", 0, 10), "legpress": ("371_220", 3, 34),
    "legcurl": ("365_212", 0, 23), "calf": ("622_191", 3, 16.5), "pushdown": ("660_135", 0, 19),
}
W, H, FPS = 48, 27, 10

for name, (file, a, b) in CLIPS.items():
    src = SRC / f"{file}.mp4"
    raw = subprocess.run([FF, "-v", "error", "-ss", str(a), "-t", str(b - a), "-i", str(src), "-vf", f"fps={FPS},scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, H * W).astype(float)
    lo, hi = (int(5 * FPS), int(10 * FPS))
    best = min(((np.abs(F[i] - F[j]).mean() + np.abs(F[min(i + 1, len(F) - 1)] - F[min(j + 1, len(F) - 1)]).mean(), i, j)
                for i in range(len(F)) for j in range(i + lo, min(i + hi, len(F)))))
    d, i, j = best
    start, length = a + i / FPS, (j - i) / FPS
    out = APP / "video" / f"{name}.mp4"
    subprocess.run([FF, "-y", "-v", "error", "-ss", f"{start:.2f}", "-t", f"{length:.2f}", "-i", str(src), "-an", "-map_metadata", "-1", "-vf", "fps=24,scale=720:-2", "-c:v", "libx264", "-preset", "veryslow",
                    "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)], check=True)
    subprocess.run([FF, "-y", "-v", "error", "-i", str(out), "-frames:v", "1", "-c:v", "libwebp", "-quality", "72", str(APP / "img" / "ex" / f"{name}.webp")], check=True)
    print(f"{name:9} from {start:5.1f}s for {length:4.1f}s  jump {d:4.1f}  {out.stat().st_size // 1024} KB")
