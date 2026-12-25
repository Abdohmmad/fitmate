"""Feature extraction for the FitMate squat form demo.

IMPORTANT: demo/model.js implements the exact same math in JavaScript.
Any change here must be mirrored there; training/test_parity checks equality.

Input: a (64, 33, 3) float array of MediaPipe pose landmarks in 3D
(hip-centered, torso-length normalized — the dataset's format; live, JS does
the same normalization before calling the feature extractor).
"""
import numpy as np

LM = dict(
    LSH=11, RSH=12,
    LHIP=23, RHIP=24,
    LK=25, RK=26,
    LA=27, RA=28,
)

SERIES_NAMES = ["kneeL", "kneeR", "hipL", "hipR", "torso", "ratio", "hipHeight", "kneeFwd"]
EXTRA_NAMES = ["ratioDeep", "ratioWinMean", "ratioWinMin", "ratioSquatMean", "ratioSquatMin",
               "kneeMin", "hipMin", "torsoMax", "deepFrac", "ratioMedian"]
N_SAMPLES = 8          # evenly-spaced samples per series
N_STATS = 6            # min, max, mean, std, argmin, argmax
KNEE_SQUAT_MAX = 145.0  # frames below this knee angle count as the "squat phase"


def _angle(a, b, c):
    """Angle at b (degrees) for vectors a-b and c-b. Works for (..., 3)."""
    v1 = a - b
    v2 = c - b
    dot = (v1 * v2).sum(-1)
    n1 = np.sqrt((v1 * v1).sum(-1))
    n2 = np.sqrt((v2 * v2).sum(-1))
    cos = np.clip(dot / np.maximum(n1 * n2, 1e-8), -1.0, 1.0)
    return np.degrees(np.arccos(cos))


def per_frame_series(seq):
    """seq: (T, 33, 3). Returns dict name -> (T,) float64."""
    seq = np.asarray(seq, dtype=np.float64)
    LSH, RSH = LM["LSH"], LM["RSH"]
    LHIP, RHIP = LM["LHIP"], LM["RHIP"]
    LK, RK = LM["LK"], LM["RK"]
    LA, RA = LM["LA"], LM["RA"]

    kneeL = _angle(seq[:, LHIP], seq[:, LK], seq[:, LA])
    kneeR = _angle(seq[:, RHIP], seq[:, RK], seq[:, RA])
    hipL = _angle(seq[:, LSH], seq[:, LHIP], seq[:, LK])
    hipR = _angle(seq[:, RSH], seq[:, RHIP], seq[:, RK])

    hip_mid = (seq[:, LHIP] + seq[:, RHIP]) / 2.0
    sh_mid = (seq[:, LSH] + seq[:, RSH]) / 2.0
    torso_vec = sh_mid - hip_mid
    # angle from vertical-up (0,-1,0) in 3D
    tnorm = np.maximum(np.sqrt((torso_vec ** 2).sum(-1)), 1e-8)
    cos_t = np.clip((-torso_vec[:, 1]) / tnorm, -1.0, 1.0)
    torso = np.degrees(np.arccos(cos_t))

    # knee width / ankle width (x axis) — the dataset's valgus proxy
    knee_w = np.abs(seq[:, LK, 0] - seq[:, RK, 0])
    ankle_w = np.abs(seq[:, LA, 0] - seq[:, RA, 0])
    ratio = knee_w / np.maximum(ankle_w, 1e-3)

    # depth proxy: hip height above ankles (y grows downward)
    hip_height = (seq[:, LA, 1] + seq[:, RA, 1]) / 2.0 - (seq[:, LHIP, 1] + seq[:, RHIP, 1]) / 2.0

    # knee forward-ness (sagittal): average knee z relative to ankle z
    knee_fwd = ((seq[:, LK, 2] - seq[:, LA, 2]) + (seq[:, RK, 2] - seq[:, RA, 2])) / 2.0

    return dict(kneeL=kneeL, kneeR=kneeR, hipL=hipL, hipR=hipR,
                torso=torso, ratio=ratio, hipHeight=hip_height, kneeFwd=knee_fwd)


def _resample_positions(T, n=N_SAMPLES):
    return np.linspace(0, T - 1, n)


def _extra_features(series):
    """Depth-aligned ratio features (robust to where the live window starts/ends)."""
    ratio = series["ratio"]
    T = len(ratio)
    knee_avg = (series["kneeL"] + series["kneeR"]) / 2.0
    hip_avg = (series["hipL"] + series["hipR"]) / 2.0
    deep = int(np.argmin(knee_avg))
    half = max(1, int(T * 0.08))
    lo, hi = max(0, deep - half), min(T, deep + half + 1)
    mask = knee_avg < KNEE_SQUAT_MAX
    r_mean = float(np.mean(ratio))
    r_min = float(np.min(ratio))
    squat_mean = float(np.mean(ratio[mask])) if mask.any() else r_mean
    squat_min = float(np.min(ratio[mask])) if mask.any() else r_min
    return [
        float(ratio[deep]), float(np.mean(ratio[lo:hi])), float(np.min(ratio[lo:hi])),
        squat_mean, squat_min, float(knee_avg[deep]), float(hip_avg.min()),
        float(series["torso"].max()), deep / max(T - 1, 1), float(np.median(ratio)),
    ]


def feature_vector(seq):
    """seq: (T, 33, 3) -> 1D float64 feature vector (len 112 + 10 = 122)."""
    seq = np.asarray(seq, dtype=np.float64)
    T = seq.shape[0]
    series = per_frame_series(seq)
    pos = _resample_positions(T, N_SAMPLES)
    feats = []
    for name in SERIES_NAMES:
        s = series[name]
        # 8 evenly spaced samples (linear interpolation)
        samp = np.interp(pos, np.arange(T), s)
        feats.extend(samp.tolist())
        imin = int(np.argmin(s)); imax = int(np.argmax(s))
        feats.extend([
            float(s[imin]), float(s[imax]), float(np.mean(s)), float(np.std(s)),
            imin / max(T - 1, 1), imax / max(T - 1, 1),
        ])
    feats.extend(_extra_features(series))
    return np.asarray(feats, dtype=np.float64)


FEATURE_DIM = len(SERIES_NAMES) * (N_SAMPLES + N_STATS) + len(EXTRA_NAMES)   # 122
