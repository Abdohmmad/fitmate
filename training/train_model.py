"""Train + evaluate the squat form classifier and export it for the browser demo.

Dataset : AttentiveSkel-3D Weight Training Error Dataset — Squat subset (171 reps)
          158 correct, 13 incorrect (knee valgus) — tensors (64, 33, 3), MediaPipe
          BlazePose landmarks, hip-centered and torso-length normalized.
Training: windows cropped/varied from those clips + synthetic reps (training/augment.py)
Model   : RandomForest (depth 8, 120 trees, balanced class weights) on 122
          engineered angle/geometry features (see training/features.py).
Export  : demo/models/squat-model/model.json  (trees as flat arrays; demo/model.js
          runs the exact same feature extraction + forest traversal in the browser).

Usage:  python training/train_model.py
"""
import csv
import datetime
import glob
import json
import os
import sys

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score, confusion_matrix, f1_score, precision_score,
    recall_score, roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import features as F  # noqa: E402
import augment as A  # noqa: E402

DATA_DIR = os.path.join(ROOT, "data")
OUT_PATH = os.path.join(ROOT, "demo", "models", "squat-model", "model.json")
SRC_DIR = os.path.join(ROOT, "models_src")

RF_PARAMS = dict(n_estimators=120, max_depth=8, min_samples_leaf=5, class_weight="balanced",
                 random_state=0, n_jobs=-1)
THRESHOLD = 0.5


def load_dataset():
    with open(os.path.join(DATA_DIR, "dataset_manifest.csv"), encoding="utf-8-sig") as fh:
        rows = [r for r in csv.DictReader(fh) if r["exercise"] == "Squat"]
    names, y, seqs = [], [], []
    for r in sorted(rows, key=lambda r: r["file_path"]):
        name = os.path.basename(r["file_path"].replace("\\", "/"))[:-4]
        p = os.path.join(DATA_DIR, "tensors", name + ".npy")
        if not os.path.exists(p):
            continue
        seqs.append(np.load(p).astype(np.float64))
        y.append(int(r["label"]))
        names.append(name)
    return np.stack(seqs), np.array(y), names


def scores(y, prob):
    pred = (prob >= THRESHOLD).astype(int)
    return dict(
        n=int(len(y)), accuracy=float(accuracy_score(y, pred)),
        f1=float(f1_score(y, pred, zero_division=0)),
        recall=float(recall_score(y, pred, zero_division=0)),
        precision=float(precision_score(y, pred, zero_division=0)),
        auc=float(roc_auc_score(y, prob)),
        confusion=confusion_matrix(y, pred, labels=[0, 1]).tolist(),
    )


def evaluate(seqs, feats, y):
    """5-fold CV split by clip: augmented copies of a test clip are never trained on."""
    front = np.array([A.is_frontal(s) for s in seqs])
    prob = np.zeros(len(y))
    ay, ap = [], []
    for k, (tr, te) in enumerate(StratifiedKFold(5, shuffle=True, random_state=42).split(feats, y)):
        Xa, ya = A.build([seqs[i] for i in tr], np.random.default_rng(k))
        m = RandomForestClassifier(**RF_PARAMS).fit(Xa, ya)
        prob[te] = m.predict_proba(feats[te])[:, 1]
        Xt, yt = A.build([seqs[i] for i in te], np.random.default_rng(100 + k), n_synth=300)
        ap.append(m.predict_proba(Xt)[:, 1]); ay.append(yt)
    return dict(original_frontal=scores(y[front], prob[front]), original_all=scores(y, prob),
                live_like=scores(np.concatenate(ay), np.concatenate(ap)))


def export_forest(model, path, meta):
    trees_json = []
    for est in model.estimators_:
        t = est.tree_
        value = t.value[:, 0, :]              # (nodes, 2) weighted counts
        total = value.sum(axis=1)
        prob1 = np.where(total > 0, value[:, 1] / np.maximum(total, 1e-12), 0.0)
        n = t.node_count
        feature = [int(f) if t.children_left[i] != -1 else -2 for i, f in enumerate(t.feature)]
        threshold = [round(float(v), 6) if t.children_left[i] != -1 else 0.0
                     for i, v in enumerate(t.threshold)]
        trees_json.append(dict(
            feature=feature,
            threshold=threshold,
            left=[int(x) for x in t.children_left],
            right=[int(x) for x in t.children_right],
            prob=[round(float(p), 6) for p in prob1],
        ))
    doc = dict(
        format="fitmate-squat-rf-v1",
        type="random_forest",
        created=datetime.date.today().isoformat(),
        dataset=dict(
            name="AttentiveSkel-3D Weight Training Error Dataset (Squat subset)",
            url="https://www.kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset",
            license="MIT",
            n_sequences=meta["n_sequences"],
            n_correct=int(meta["n_correct"]),
            n_incorrect=int(meta["n_incorrect"]),
            incorrect_type="knee valgus (knee width / ankle width < 0.85 at deepest frame)",
            tensor_shape=[64, 33, 3],
        ),
        featureSpec=dict(
            series=F.SERIES_NAMES, extras=F.EXTRA_NAMES, nSamples=F.N_SAMPLES, nStats=F.N_STATS,
            dim=F.FEATURE_DIM, stats=["min", "max", "mean", "std", "argmin", "argmax"],
            kneeSquatMax=F.KNEE_SQUAT_MAX,
            landmarkIndices=F.LM,
            inputNormalization="per-frame hip-centered, divided by 3D shoulder-mid to hip-mid distance",
        ),
        threshold=THRESHOLD,
        metrics=meta.get("metrics", {}),
        trees=trees_json,
    )
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, separators=(",", ":"))
    return os.path.getsize(path)


def main():
    seqs, y, names = load_dataset()
    feats = np.stack([F.feature_vector(s) for s in seqs])
    print(f"dataset: {len(y)} squat sequences | correct={int((y == 0).sum())} incorrect={int((y == 1).sum())}")
    print(f"features: {feats.shape}")

    cv = evaluate(seqs, feats, y)
    for k, v in cv.items():
        print(k, {a: (round(b, 3) if isinstance(b, float) else b) for a, b in v.items()})

    Xa, ya = A.build(list(seqs), np.random.default_rng(0))
    print(f"training windows: {len(ya)} (incorrect={int(ya.sum())})")
    model = RandomForestClassifier(**RF_PARAMS).fit(Xa, ya)

    os.makedirs(SRC_DIR, exist_ok=True)
    np.save(os.path.join(SRC_DIR, "X.npy"), seqs.astype(np.float32))
    np.save(os.path.join(SRC_DIR, "y.npy"), y)
    np.save(os.path.join(SRC_DIR, "feats.npy"), feats)

    meta = dict(
        n_sequences=len(y), n_correct=int((y == 0).sum()), n_incorrect=int((y == 1).sum()),
        metrics=dict(cv=cv, n_training_windows=len(ya), threshold=THRESHOLD),
    )
    size = export_forest(model, OUT_PATH, meta)
    print(f"exported {OUT_PATH} ({size / 1024:.0f} KB)")

    # training report (for the README / transparency)
    report = dict(
        dataset=dict(n=len(y), correct=int((y == 0).sum()), incorrect=int((y == 1).sum()),
                     names_correct=[names[i] for i in range(len(y)) if y[i] == 0],
                     names_incorrect=[names[i] for i in range(len(y)) if y[i] == 1]),
        features=dict(spec=F.SERIES_NAMES, extras=F.EXTRA_NAMES, n_samples=F.N_SAMPLES,
                      n_stats=F.N_STATS, dim=F.FEATURE_DIM),
        rf_params=RF_PARAMS, threshold=THRESHOLD,
        cv=cv, n_training_windows=len(ya),
    )
    with open(os.path.join(SRC_DIR, "training_report.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)

    # parity fixtures: raw sequences + expected feature vectors + expected probabilities
    rng = np.random.default_rng(0)
    pos_idx = np.where(y == 1)[0]
    neg_idx = np.where(y == 0)[0]
    chosen = list(pos_idx[:3]) + list(neg_idx[:3])
    fixtures = []
    for i in chosen:
        p = float(model.predict_proba(feats[i:i + 1])[0, 1])
        fixtures.append(dict(name=names[i], y=int(y[i]), seq=seqs[i].tolist(),
                             expected_features=feats[i].tolist(), expected_prob=p))
    with open(os.path.join(SRC_DIR, "parity_fixtures.json"), "w") as fh:
        json.dump(fixtures, fh)
    print(f"wrote parity fixtures: {[f['name'] for f in fixtures]}")


if __name__ == "__main__":
    main()
