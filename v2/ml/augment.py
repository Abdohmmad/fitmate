"""Training windows that look like what the live camera produces.

The dataset has only 13 knee-valgus clips, and most clips start mid-squat, while the
app classifies windows that start near standing. We add:
  1. random crops of the real clips, with knee width / aspect ratio / noise varied;
  2. single reps from a simple kinematic body model.
Every window is labelled with the dataset's own rule: knee/ankle width < 0.85 at depth.
"""
import numpy as np
import features as F

VALGUS = 0.85
MARGIN = 0.04  # skip ambiguous windows right at the threshold


def renormalize(seq):
    s = seq - ((seq[:, 23] + seq[:, 24]) / 2)[:, None]
    n = np.linalg.norm((s[:, 11] + s[:, 12]) / 2, axis=-1)
    return s / np.maximum(n, 1e-6)[:, None, None]


def deep_ratio(seq):
    s = F.per_frame_series(seq)
    knee = (s["kneeL"] + s["kneeR"]) / 2
    d = int(np.argmin(knee))
    h = max(1, int(len(seq) * 0.08))
    return float(np.median(s["ratio"][max(0, d - h):d + h + 1])), float(knee[d])


def is_frontal(seq):
    sh = np.median(np.abs(seq[:, 11, 0] - seq[:, 12, 0]))
    an = np.abs(seq[:, 27, 0] - seq[:, 28, 0]).min()
    return sh > 0.2 and an > 0.08


def set_ratio(seq, factor):
    """Scale knee separation by `factor` at full depth, tapering to none when standing."""
    out = seq.copy()
    s = F.per_frame_series(seq)
    knee = (s["kneeL"] + s["kneeR"]) / 2
    w = np.clip((165 - knee) / 65, 0, 1)
    k = 1 + (factor - 1) * w
    mid = (out[:, 25, 0] + out[:, 26, 0]) / 2
    for j in (25, 26):
        out[:, j, 0] = mid + (out[:, j, 0] - mid) * k
    return out


def synth_rep(rng, ratio=None, depth=None, n=None, noise=0.012):
    n = n or int(rng.integers(14, 90))
    depth = rng.uniform(0.35, 1.05) if depth is None else depth
    ratio = rng.uniform(0.45, 1.6) if ratio is None else ratio
    stance, hipw, shw = rng.uniform(.2, .42), rng.uniform(.14, .22), rng.uniform(.28, .42)
    shin, thigh = rng.uniform(.7, .9), rng.uniform(.7, .9)
    lean_max, shin_max = rng.uniform(15, 50), rng.uniform(15, 38)
    yaw = np.radians(rng.uniform(-15, 15))
    base = rng.uniform(0, 8)
    bottom = rng.uniform(.35, .65)
    out = np.zeros((n, 33, 3))
    for t in range(n):
        u = t / (n - 1)
        u = .5 * u / bottom if u < bottom else .5 + .5 * (u - bottom) / (1 - bottom)
        p = (1 - np.cos(2 * np.pi * u)) / 2 * depth
        th, sh, ln = np.radians(base + p * 95), np.radians(p * shin_max), np.radians(p * lean_max)
        for s, H, K, A, S in ((1, 23, 25, 27, 11), (-1, 24, 26, 28, 12)):
            stand_x = (hipw + stance) / 2
            target = ratio * stance
            kx = stand_x + (target - stand_x) * min(1, p / max(depth, 1e-6))
            ky, kz = shin + thigh - shin * np.cos(sh), -shin * np.sin(sh)
            hy, hz = ky - thigh * np.cos(th), kz + thigh * np.sin(th)
            out[t, A] = (s * stance, shin + thigh, 0)
            out[t, K] = (s * kx, ky, kz)
            out[t, H] = (s * hipw, hy, hz)
            out[t, S] = (s * shw, hy - np.cos(ln), hz - np.sin(ln))
    c, si = np.cos(yaw), np.sin(yaw)
    out = out @ np.array([[c, 0, si], [0, 1, 0], [-si, 0, c]])
    if noise:
        out += rng.normal(0, noise, out.shape) * np.array([1, 1, 2.0])
    return renormalize(out)


def crop(rng, seq):
    T = len(seq)
    n = int(rng.integers(12, T + 1))
    a = int(rng.integers(0, T - n + 1))
    return seq[a:a + n]


def label(seq):
    r, knee = deep_ratio(seq)
    if knee > 150 or abs(r - VALGUS) < MARGIN:
        return None
    return int(r < VALGUS)


def build(seqs, rng, per_clip=24, n_synth=4000):
    X, y = [], []

    def add(s):
        l = label(s)
        if l is not None:
            X.append(F.feature_vector(s)); y.append(l)

    for s in seqs:
        if not is_frontal(s):
            continue
        r0, _ = deep_ratio(s)
        for _ in range(per_clip):
            a = set_ratio(s, rng.uniform(.45, 1.5) / max(r0, .2))
            a = a * np.array([rng.uniform(.56, 1.78), 1, 1])
            a = a + rng.normal(0, .008, a.shape)
            add(renormalize(crop(rng, a)))
    for _ in range(n_synth):
        s = synth_rep(rng)
        add(s if rng.random() < .6 else crop(rng, s))
    return np.stack(X), np.array(y)
