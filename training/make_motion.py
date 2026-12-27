"""Builds demo/app/motion.json: the moving 3D figures and the dataset numbers the app shows.

Input 1: poses/*.json, MediaPipe world landmarks (33 points in metres) taken from three
raw AttentiveSkel-3D videos with the same pose model the app uses. One rep each.
Input 2: data/tensors/Squat_*.npy and data/dataset_manifest.csv, for the numbers.

Only the skeleton is kept. No picture of a person from the dataset is published.
Run: python training/make_motion.py
"""
import csv, glob, hashlib, json, os
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]
N = 48
# parent -> child, walked outwards from the hips
CHAIN = [(11, 13), (13, 15), (12, 14), (14, 16), (23, 25), (25, 27), (24, 26), (26, 28), (27, 29), (28, 30), (27, 31), (28, 32)]
MIRROR = {11: 12, 13: 14, 15: 16, 23: 24, 25: 26, 27: 28, 29: 30, 31: 32}


def smooth(a, s=1.6):
    r = int(s * 3); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    p = np.concatenate([np.repeat(a[:1], r, 0), a, np.repeat(a[-1:], r, 0)])
    return np.stack([(p[i:i + 2 * r + 1] * k[:, None, None]).sum(0) for i in range(len(a))])


def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def rigid(a, x, y):
    """Turns the whole clip so that x points along +x and y along +y (y is down)."""
    y = unit(y); x = unit(x - (x @ y) * y); z = np.cross(x, y)
    return a @ np.stack([x, y, z], 1)


def steady_bones(a):
    """Every bone keeps one length for the whole clip, equal on the left and the right."""
    out = a.copy()
    length = lambda i, j: float(np.median(np.linalg.norm(a[:, i] - a[:, j], axis=-1)))
    for p, c in CHAIN:
        mp, mc = MIRROR.get(p, p), MIRROR.get(c, c)
        if p in MIRROR.values(): mp, mc = next(k for k, v in MIRROR.items() if v == p), next(k for k, v in MIRROR.items() if v == c)
        out[:, c] = out[:, p] + unit(a[:, c] - a[:, p]) * (length(p, c) + length(mp, mc)) / 2
    return out


def even(a):
    """Averages the clip with its own mirror image, so left and right move the same."""
    c = a[:, [23, 24]].mean(1, keepdims=True); m = a - c; f = m.copy(); f[:, :, 0] *= -1; g = f.copy()
    for l, r in MIRROR.items(): g[:, l], g[:, r] = f[:, r], f[:, l]
    return (m + g) / 2 + c


def hands_on_bar(a):
    """Back squat: a single camera cannot see how far back the hands are, so the arms are
    bent to reach a bar that rests on the shoulders. Everything else is the recording."""
    for s, e, w in ((11, 13, 15), (12, 14, 16)):
        up, low = (float(np.linalg.norm(a[0, i] - a[0, j])) for i, j in ((s, e), (e, w)))
        side = np.sign(a[0, s, 0]); t = a[:, s] + np.array([side * 0.2, 0.0, 0.07])
        d = np.linalg.norm(t - a[:, s], axis=-1, keepdims=True); n = unit(t - a[:, s])
        x = (d ** 2 + up ** 2 - low ** 2) / (2 * d); h = np.sqrt(np.maximum(up ** 2 - x ** 2, 0))
        pole = np.array([side * 0.15, 1.0, 0.25]); pole = unit(pole - (n @ pole)[:, None] * n)
        a[:, e] = a[:, s] + n * x + pole * h; a[:, w] = t
    return a


def cycle(a, signal):
    """One rep: from the top, through the bottom, to the top. Resampled so both halves are smooth."""
    b = int(np.argmin(signal)); lo, hi = signal.min(), signal.max(); gate = lo + 0.94 * (hi - lo)
    s = b
    while s > 0 and signal[s] < gate: s -= 1
    e = b
    while e < len(a) - 1 and signal[e] < gate: e += 1
    clip = a[s:e + 1]; t = np.linspace(0, len(clip) - 1, N)
    i = np.floor(t).astype(int); j = np.minimum(i + 1, len(clip) - 1); f = (t - i)[:, None, None]
    r = clip[i] * (1 - f) + clip[j] * f
    w = np.linspace(0, 1, N)[:, None, None]  # close the loop: spread the difference over the clip
    return r + (r[0] - r[-1]) * w, (e - s)


def load(name):
    J = json.load(open(os.path.join(ROOT, "training", "poses", name + ".json")))
    return np.array(J["w"], float), J


def build(name, kind):
    a, J = load(name); a = smooth(a)
    mid = lambda i, j: (a[:, i] + a[:, j]) / 2
    if kind == "stand":
        height = np.linalg.norm(mid(11, 12) - mid(27, 28), axis=-1); top = int(np.argmax(smooth(height[:, None, None], 3)[:, 0, 0]))
        a = rigid(a, (a[top, 11] - a[top, 12]), (mid(27, 28) - mid(11, 12))[top])
        a = steady_bones(even(a)); signal = -(a[:, [11, 12], 1].mean(1) - a[:, [27, 28], 1].mean(1))
        a, n = cycle(a, signal)
        feet = a[:, [27, 28]].mean(1, keepdims=True); a[:, :, [0, 2]] -= feet[:, :, [0, 2]]
        a[:, :, 1] -= a[:, 27:33, 1].max(1)[:, None]          # feet stay on the floor (y = 0)
        if name == "squat": a = hands_on_bar(a)
    else:  # lying on a bench: head to feet along z, chest up
        sh, hip = mid(11, 12), mid(23, 24); m = len(a) // 2
        along = np.median(hip - sh, 0); across = np.median(a[:, 11] - a[:, 12], 0)
        down = np.cross(unit(along), unit(across)); down = down if down[1] > 0 else -down
        a = steady_bones(even(rigid(a, across, down)))
        signal = -(a[:, [15, 16], 1].mean(1) - a[:, [11, 12], 1].mean(1)); a, n = cycle(a, signal)
        a -= a[:, [11, 12]].mean(1, keepdims=True)            # the shoulders stay on the bench
        legs = np.median(a[:, 23:33], 0, keepdims=True); a[:, 23:33] = legs
        a[:, :, 1] -= a[0, 27:33, 1].max()
    return a[:, KEEP], n / J["fps"], J["source"]


def numbers():
    rows = list(csv.DictReader(open(os.path.join(ROOT, "data", "dataset_manifest.csv"), encoding="utf8")))
    out = {}
    for ex in ("Squat", "BenchPress", "Deadlift"):
        r = [x for x in rows if x["exercise"] == ex]
        out[ex] = {"total": len(r), "correct": sum(x["label"] == "0" for x in r)}
    # depth of the correct squats, measured exactly like judge.js: 2D fold of the less bent leg
    folds, seen = [], set()
    for x in rows:
        if x["exercise"] != "Squat" or x["label"] != "0": continue
        f = os.path.join(ROOT, "data", "tensors", x["file_path"].replace("\\", "/").split("/")[-1])
        a = np.load(f).astype(float); h = hashlib.md5(a.tobytes()).hexdigest()
        if h in seen: continue                                # the dataset holds some clips twice
        seen.add(h); d = lambda i, j: np.hypot(a[:, i, 0] - a[:, j, 0], a[:, i, 1] - a[:, j, 1])
        leg = lambda h_, k, an: (a[:, k, 1] - a[:, h_, 1]) / np.maximum(d(h_, k) + d(k, an), 1e-6)
        folds.append(round(float(np.maximum(leg(23, 25, 27), leg(24, 26, 28)).min()), 3))
    out["Squat"]["depths"] = sorted(folds)
    return out


if __name__ == "__main__":
    clips = {}
    for key, name, kind in (("squat", "squat", "stand"), ("deadlift", "deadlift", "stand"), ("bench", "bench", "lie")):
        a, sec, src = build(name, kind)
        clips[key] = {"seconds": round(sec, 2), "source": src, "frames": np.round(a * 1000).astype(int).reshape(N, -1).tolist()}
        print(key, a.shape, round(sec, 2), "s", src, "height", round(float(-a[..., 1].min()), 2))
    data = {"joints": KEEP, "clips": clips, "dataset": numbers()}
    p = os.path.join(ROOT, "demo", "app", "motion.json"); json.dump(data, open(p, "w"), separators=(",", ":"))
    print(os.path.getsize(p) // 1024, "KB", {k: {a: b for a, b in v.items() if a != "depths"} for k, v in data["dataset"].items()}, len(data["dataset"]["Squat"]["depths"]), "different correct squats")
