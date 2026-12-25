"""Generated squats (unseen seed) with known answers for test_judge.mjs."""
import json, os
import numpy as np
import augment as A

rng = np.random.default_rng(987)
cases = []
GROUPS = dict(correct=((.8, 1.0), (.98, 1.5), ["good"]), knees_in=((.8, 1.0), (.45, .75), ["valgus"]),
              shallow=((.42, .5), (1.0, 1.4), ["shallow"]), tiny_dip=((.05, .15), (1.0, 1.2), []))
for g, (dr, rr, exp) in GROUPS.items():
    for _ in range(60):
        d, r = rng.uniform(*dr), rng.uniform(*rr)
        fps, asp = float(rng.choice([10, 15, 30, 60])), float(rng.choice([16 / 9, 4 / 3, 9 / 16]))
        n = int(fps * rng.uniform(1.6, 3.5))
        reps = 1 if g != "correct" else int(rng.integers(1, 4))
        s = A.synth_rep(rng, ratio=r, depth=d, n=n, noise=.008)
        hold = np.repeat(s[:1], int(fps * .6), 0)
        seq = np.concatenate([np.concatenate([hold, s])] * reps + [hold])
        cases.append(dict(group=g, info=f"depth={d:.2f} ratio={r:.2f} fps={fps:.0f}", fps=fps, aspect=asp,
                          expect=exp * reps, frames=np.round(seq, 5).tolist()))
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models_src", "judge_cases.json")
json.dump(cases, open(p, "w"))
