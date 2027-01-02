"""Prints squats made from a simple body model, each with a known answer, as JSON. tests/test_squat.mjs plays them through the app's own judge."""
import json

import numpy as np

import augment as A

rng, cases = np.random.default_rng(987), []
# how deep, knee width / ankle width, and what the app should say
GROUPS = dict(correct=((.8, 1.0), (.98, 1.5), ["good"]), knees_in=((.8, 1.0), (.45, .75), ["valgus"]), shallow=((.42, .5), (1.0, 1.4), ["shallow"]), tiny_dip=((.05, .15), (1.0, 1.2), []))
for group, (depths, ratios, want) in GROUPS.items():
    for _ in range(60):
        depth, ratio = rng.uniform(*depths), rng.uniform(*ratios)
        fps, aspect = float(rng.choice([10, 15, 30, 60])), float(rng.choice([16 / 9, 4 / 3, 9 / 16]))
        frames, reps = int(fps * rng.uniform(1.6, 3.5)), 1 if group != "correct" else int(rng.integers(1, 4))
        rep = A.synth_rep(rng, ratio=ratio, depth=depth, n=frames, noise=.008)
        stand = np.repeat(rep[:1], int(fps * .6), 0)
        cases.append(dict(group=group, info=f"depth={depth:.2f} ratio={ratio:.2f} fps={fps:.0f}", fps=fps, aspect=aspect, want=want * reps, frames=np.round(np.concatenate([np.concatenate([stand, rep])] * reps + [stand]), 4).tolist()))
print(json.dumps(cases))
