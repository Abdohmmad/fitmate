# FitMate

AI gym coach (PWA). Graduation project, EELU.

| Folder | Content |
|---|---|
| `demo/` | Squat form check that runs in the browser |
| `training/` | Model training and tests |
| `data/`, `models_src/` | Training data and features |
| `diagrams/` | Requirements, diagrams and database schema |
| `docs/` | Project documentation (Word, PDF) and presentation (PowerPoint, PDF) |

## Design
[FitMate on Figma](https://www.figma.com/design/uXEZxxNUobBzNhTs0Fn90r/FitMate---Graduation-Project--Complete-?node-id=0-1)

## Run the demo
```
python serve.py
```
Or open the GitHub Pages link of this repository. The camera needs `localhost` or `https`.

## Data
The model is trained on [AttentiveSkel-3D](https://www.kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset) (MIT).
