<div align="center">

<a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/banner.webp" width="100%" alt="FitMate: the home, coach and food screens"></a>

<br><br>

<table>
<tr>
<td align="center" valign="top" width="33%"><a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/card-v2.webp" width="240" alt="Version 2"></a><br><br><a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/open-v2.png" width="210" alt="Open version 2"></a></td>
<td align="center" valign="top" width="33%"><a href="https://abdohmmad.github.io/fitmate/app/"><img src="v2/docs/readme/card-v1.webp" width="240" alt="Version 1"></a><br><br><a href="https://abdohmmad.github.io/fitmate/app/"><img src="v2/docs/readme/open-v1.png" width="210" alt="Open version 1"></a></td>
<td align="center" valign="top" width="33%"><a href="https://abdohmmad.github.io/fitmate/"><img src="v2/docs/readme/card-camera.webp" width="240" alt="The camera demo"></a><br><br><a href="https://abdohmmad.github.io/fitmate/"><img src="v2/docs/readme/open-camera.png" width="210" alt="Open the camera demo"></a></td>
</tr>
<tr>
<td align="center" valign="top">The full app, in Arabic and English, with colour themes</td>
<td align="center" valign="top">The first app, in English. Tap Skip, Log In, then Try the demo without an account</td>
<td align="center" valign="top">Only the squat check by camera, in Arabic</td>
</tr>
</table>

</div>

## Try version 2

1. Open **[version 2](https://abdohmmad.github.io/fitmate/v2/)** on a phone or a computer. There is nothing to install and no account to make.
2. It starts in Arabic. The button at the top of the first screen changes it to English.
3. Type your name and answer a few questions, and the app builds your plan.

Your data stays in your browser. The first visit downloads about 15 MB, and after that the app also opens without internet.

## What is inside

| Part | What it does |
|---|---|
| **Plan** | A training plan for your goal, days and equipment, without the exercises that load a joint that hurts |
| **Workout** | Logs sets and weights, times your rest with a sound at the start and the end, keeps records and suggests the next weight |
| **Coach** | Reads your training, food and sleep before it answers, in Arabic or English |
| **Squat check** | Counts your reps with the camera and says what to fix. The video never leaves your device |
| **Food** | Calories and protein, recipes, a shopping list, and meals or nutrition labels read from a photo |
| **Library** | 708 exercises, by muscle and joint, with how to do each one |
| **Look** | Six colour themes, each one dark and light, in **Profile › Look** |

<div align="center">

<img src="v2/docs/readme/plan.webp" width="30%" alt="The workout screen"> &nbsp;
<img src="v2/docs/readme/library.webp" width="30%" alt="The exercise library"> &nbsp;
<img src="v2/docs/readme/progress.webp" width="30%" alt="The progress screen">

<br><br>

<img src="v2/docs/readme/themes.webp" width="100%" alt="The home screen in the six themes, dark on top and light below">

</div>

## Run it on your computer

The full version has a server, accounts, a database and an admin page. [Download the repository](https://github.com/Abdohmmad/fitmate/archive/refs/heads/main.zip), and on Windows double-click `v2/start.bat`. All the steps are in the [version 2 guide](v2/README.md) (in Arabic).

## What is in the repository

| Folder | What is in it |
|---|---|
| [`v2`](v2) | Version 2: the app, the server, the database and the tests |
| [`demo`](demo) | The camera demo, with version 1 in [`demo/app`](demo/app). Run both with `python serve.py` |
| [`training`](training) | Training and testing the model |
| [`data`](data) and [`models_src`](models_src) | The training data and its features |
| [`diagrams`](diagrams) | Requirements, diagrams and the database design. Where two files have the same name, the one with `v2` is newer |
| [`documentation`](documentation) | The mid-year documentation. **Not finished yet** |
| [`presentation`](presentation) | The slides |

FitMate is a graduation project at EELU. The model is trained on [AttentiveSkel-3D](https://www.kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset) (MIT licence).
