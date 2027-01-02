"""Trains the knee check of the squat camera and measures it honestly.

    pip install -r ml/requirements.txt
    python ml/train.py            measures, trains, and writes web/models/squat-model/model.json
    python ml/train.py --check    measures only

Data: the squat part of AttentiveSkel-3D (MIT licence), 171 recordings of MediaPipe landmarks, 64 frames each.
Some recordings are in it twice. A copy in the test half would make the score look better than it is, so copies are
removed first and every score below comes from people's recordings that the model has never seen.
"""
import argparse
import datetime
import json
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix, roc_auc_score
from sklearn.model_selection import RepeatedStratifiedKFold

import augment as A
import features as F

HERE = Path(__file__).resolve().parent
MODEL = HERE.parent / "web" / "models" / "squat-model" / "model.json"
FOREST = dict(n_estimators=120, max_depth=8, min_samples_leaf=5, class_weight="balanced", random_state=0, n_jobs=-1)
LINE = 0.5


def load():
    info = json.loads((HERE / "data" / "squats.json").read_text(encoding="utf-8"))
    return np.load(HERE / "data" / "squats.npy").astype(np.float64), np.array(info["wrong"]), info["names"]


def copies(seqs, names, closer_than=0.02):
    """Index pairs of the same recording: the landmarks differ by less than 2% of the torso length on average."""
    flat = seqs.reshape(len(seqs), -1)
    return [(i, j) for i in range(len(flat)) for j in range(i + 1, len(flat)) if np.abs(flat[i] - flat[j]).mean() < closer_than]


def score(y, prob):
    pred = np.asarray(prob) >= LINE
    (tn, fp), (fn, tp) = confusion_matrix(y, pred, labels=[0, 1]).tolist()
    return dict(n=len(y), accuracy=round((tp + tn) / len(y), 4), wrong_found=f"{tp}/{tp + fn}", false_alarms=f"{fp}/{fp + tn}", auc=round(float(roc_auc_score(y, prob)), 4))


def measure(seqs, feats, y, repeats=3):
    """5 folds, repeated. Windows made from a recording are only used when the recording is in the training half."""
    prob, windows = np.zeros((repeats, len(y))), []
    for k, (tr, te) in enumerate(RepeatedStratifiedKFold(n_splits=5, n_repeats=repeats, random_state=42).split(feats, y)):
        m = RandomForestClassifier(**FOREST).fit(*A.build([seqs[i] for i in tr], np.random.default_rng(k)))
        prob[k // 5, te] = m.predict_proba(feats[te])[:, 1]
        x, t = A.build([seqs[i] for i in te], np.random.default_rng(100 + k), n_synth=0)
        windows.append((t, m.predict_proba(x)[:, 1]))
    return [score(y, p) for p in prob], score(np.concatenate([a for a, _ in windows]), np.concatenate([b for _, b in windows]))


def export(model, path, counts, metrics):
    trees = []
    for est in model.estimators_:
        t = est.tree_
        v, leaf = t.value[:, 0, :], t.children_left == -1
        trees.append(dict(feature=[-2 if end else int(f) for f, end in zip(t.feature, leaf)], threshold=[0.0 if end else round(float(x), 6) for x, end in zip(t.threshold, leaf)],
                          left=t.children_left.tolist(), right=t.children_right.tolist(), prob=[round(float(x), 6) for x in v[:, 1] / np.maximum(v.sum(axis=1), 1e-12)]))
    path.write_text(json.dumps(dict(
        format="fitmate-squat-rf-v1", type="random_forest", created=datetime.date.today().isoformat(),
        dataset=dict(name="AttentiveSkel-3D Weight Training Error Dataset (Squat subset)", url="https://www.kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset", license="MIT", **counts),
        featureSpec=dict(series=F.SERIES_NAMES, extras=F.EXTRA_NAMES, nSamples=F.N_SAMPLES, nStats=F.N_STATS, dim=F.FEATURE_DIM, kneeSquatMax=F.KNEE_SQUAT_MAX, landmarkIndices=F.LM),
        threshold=LINE, metrics=metrics, trees=trees), separators=(",", ":")), encoding="utf-8")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--check", action="store_true")
    a = a.parse_args()
    seqs, y, names = load()
    pairs = copies(seqs, names)
    for i, j in pairs:
        assert y[i] == y[j], "a copy has another label"
    keep = np.setdiff1d(np.arange(len(y)), [j for _, j in pairs])
    print(f"{len(y)} recordings, {len(pairs)} are copies: " + ", ".join(f"{names[i]}={names[j]}" for i, j in pairs))
    seqs, y, names = seqs[keep], y[keep], [names[i] for i in keep]
    feats = np.stack([F.feature_vector(s) for s in seqs])
    counts = dict(n_sequences=len(y), n_correct=int((y == 0).sum()), n_incorrect=int(y.sum()))
    print(counts)
    rule = score(y, np.array([A.deep_ratio(s)[0] < A.VALGUS for s in seqs]).astype(float))
    runs, windows = measure(seqs, feats, y)
    report = dict(data=counts, copies_removed=len(pairs), always_correct=round(float((y == 0).mean()), 4), rule_only=rule, model_runs=runs, live_like_windows=windows)
    print(json.dumps(report, indent=1))
    if a.check:
        return
    x, t = A.build(list(seqs), np.random.default_rng(0))
    model = RandomForestClassifier(**FOREST).fit(x, t)
    export(model, MODEL, counts, report)
    (HERE / "report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    # the same recordings through python, for tests/test_squat.mjs: the browser must give the same numbers
    pick = [*np.where(y == 1)[0][:3], *np.where(y == 0)[0][:3]]
    (HERE / "data" / "fixtures.json").write_text(json.dumps([dict(name=names[i], seq=np.round(seqs[i], 6).tolist(), features=F.feature_vector(np.round(seqs[i], 6)).tolist(),
                                                     prob=float(model.predict_proba(F.feature_vector(np.round(seqs[i], 6))[None])[0, 1])) for i in pick]), encoding="utf-8")


if __name__ == "__main__":
    main()
