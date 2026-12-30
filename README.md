# FitMate

AI gym coach (PWA). Graduation project, EELU.

| Folder | Content |
|---|---|
| `demo/` | Squat form check that runs in the browser |
| `training/` | Model training and tests |
| `data/`, `models_src/` | Training data and features |
| `diagrams/` | Requirements, diagrams and database schema. Files ending in `_v2` are the newer versions |
| `documentation/` | Midyear documentation. **Not finished yet** |

## Run the demo
```
python serve.py
```
Or open the GitHub Pages link of this repository. The camera needs `localhost` or `https`.

## Data
The model is trained on [AttentiveSkel-3D](https://www.kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset) (MIT).
