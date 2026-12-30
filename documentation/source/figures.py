"""Compact versions of the project diagrams, sized for a Letter page in the midyear document.
Run: python figures.py   (writes figures/*.png; needs Chrome)"""
import re, subprocess, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
SRC = HERE.parents[1]/"diagrams"/"source"
sys.path.insert(0, str(SRC))
import schema, figs, shapes
from shapes import Svg, INK, LINE, FILL, ACC
CH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
OUT = HERE/"figures"; OUT.mkdir(exist_ok=True)

def render(name, svg):
    w, h = (round(float(v)) for v in re.search(r"width='([\d.]+)' height='([\d.]+)'", svg).groups())
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
        q = Path(t)/"p.html"; q.write_text(f"<meta charset=utf-8><body style='margin:0'>{svg}", encoding="utf-8")
        subprocess.run([CH, "--headless=new", "--disable-gpu", f"--user-data-dir={t}/cr", "--hide-scrollbars", "--force-device-scale-factor=3",
                        f"--window-size={w},{h}", f"--screenshot={OUT/(name+'.png')}", q.as_uri()], capture_output=True, timeout=120)
    print(name, w, h)

# ---------------- box and line diagrams (class diagram and ERD)
FS, LH = 12, 15.5
class Boxes:
    def __init__(s, w, h, cols, bw): s.s, s.cols, s.bw, s.b = Svg(w, h), cols, bw, {}
    def box(s, name, col, y, *parts, stereo="", italic=False):
        x, w = s.cols[col], s.bw; th = 24 + (13 if stereo else 0); h = th + sum(len(p)*LH + 8 for p in parts if p)
        s.s.rect(x, y, w, h, "#fff", ACC, 0, 1.4); s.s.rect(x, y, w, th, FILL, ACC, 0, 1.4)
        if stereo: s.s.text(x+w/2, y+11, stereo, 10.5)
        s.s.text(x+w/2, y+th-12, name, 12.5, weight="bold", style="italic" if italic else "normal"); yy = y+th
        for i, p in enumerate(parts):
            if not p: continue
            if i: s.s.add(f"<path d='M{x},{yy} H{x+w}' stroke='{ACC}' stroke-width='1.2'/>")
            for k, l in enumerate(p): s.s.text(x+7, yy+4+LH*(k+.5), l, FS, "start")
            yy += len(p)*LH + 8
        s.b[name] = (x, y, w, h)
    def at(s, name, side, t=.5):
        x, y, w, h = s.b[name]
        if isinstance(t, tuple): return (x, t[0]) if side == "l" else (x+w, t[0])
        return {"l": (x, y+h*t), "r": (x+w, y+h*t), "t": (x+w*t, y), "b": (x+w*t, y+h)}[side]
    def line(s, pts, a="", b="", dash=False):
        d = "M" + " L".join(f"{x},{y}" for x, y in pts)
        s.s.add(f"<path d='{d}' fill='none' stroke='{LINE}' stroke-width='1.4'{' stroke-dasharray=\"5 4\"' if dash else ''}/>")
        s.end(pts[0], pts[1], a); s.end(pts[-1], pts[-2], b)
    def end(s, p, q, k):
        """Draws the symbol k at point p of a line that comes from q."""
        if not k: return
        (x, y), (u, v) = p, q; dx, dy = (0 if u == x else (1 if u > x else -1)), (0 if v == y else (1 if v > y else -1))
        P = lambda along, side: f"{x+dx*along+dy*side},{y+dy*along+dx*side}"
        st = f"stroke='{LINE}' stroke-width='1.4'"
        g = {"dia": f"<path d='M{P(0,0)} L{P(8,5)} L{P(16,0)} L{P(8,-5)} z' fill='{LINE}'/>",
             "tri": f"<path d='M{P(0,0)} L{P(13,8)} L{P(13,-8)} z' fill='#fff' {st}/>",
             "arr": f"<path d='M{P(10,5)} L{P(0,0)} L{P(10,-5)}' fill='none' {st}/>",
             "one": f"<path d='M{P(6,6)} L{P(6,-6)} M{P(11,6)} L{P(11,-6)}' {st}/>",
             "many": f"<path d='M{P(0,6)} L{P(11,0)} L{P(0,-6)}' fill='none' {st}/><circle cx='{x+dx*15}' cy='{y+dy*15}' r='4' fill='#fff' {st}/>",
             "many1": f"<path d='M{P(0,6)} L{P(11,0)} L{P(0,-6)} M{P(14,6)} L{P(14,-6)}' fill='none' {st}/>",
             "zone": f"<path d='M{P(6,6)} L{P(6,-6)}' {st}/><circle cx='{x+dx*12}' cy='{y+dy*12}' r='4' fill='#fff' {st}/>"}
        s.s.top.append(g[k])
    def lab(s, x, y, t, anchor="middle"): s.s.text(x, y, t, 11, anchor)

def class_diagram():
    w = 196; c = [6, 244, 482, 720]; g = [223, 461, 699]
    d = Boxes(948, 1010, c, w)
    d.box("Profile", 0, 6, ["+goal: Goal", "+experienceLevel: Level", "+daysPerWeek: int", "+equipment: Equipment", "+heightCm, weightKg: Decimal", "+language, theme: String"], ["+isComplete(): bool"])
    d.box("User", 1, 6, ["-userId: int", "+fullName, email: String", "-passwordHash: String", "+role: Role"], ["+checkPassword(pw): bool", "+setPassword(newPw)"], stereo="«abstract»", italic=True)
    d.box("Admin", 2, 40, [], ["+createExercise(data): Exercise"])
    d.box("Trainee", 1, 230, [], ["+activeInjuries(): Injury[]", "+activeSplit(): WorkoutSplit"])
    d.box("RecoveryLog", 0, 232, ["+logDate: Date", "+sleepHours: Decimal", "+waterMl, streakDays: int", "+score: int"])
    d.box("ChatMessage", 0, 390, ["+sender, content: String", "+sentAt: DateTime"], ["+isFromCoach(): bool"])
    d.box("CoachMemory", 0, 540, ["+fact: String", "+createdAt: DateTime"])
    d.box("Injury", 0, 680, ["+severity, note: String", "+reportedAt: DateTime", "+resolvedAt: DateTime"], ["+isActive(): bool", "+resolve()"])
    d.box("Meal", 1, 400, ["+mealType, source: String", "+eatenAt: DateTime"], ["+totalCalories(): Decimal", "+addItem(item)"])
    d.box("MealItem", 1, 570, ["+foodName: String", "+quantityG, calories: Decimal", "+proteinG, carbsG, fatG"], ["+changeQuantity(grams)"])
    d.box("Joint", 1, 900, ["+nameEn, nameAr: String"])
    d.box("WorkoutSplit", 2, 180, ["+name, source: String", "+status: SplitStatus"], ["+activate()", "+archive()"])
    d.box("WorkoutSession", 2, 390, ["+status: SessionStatus", "+startedAt: DateTime", "+finishedAt: DateTime"], ["+totalVolume(): Decimal", "+finish()", "+discard()"])
    d.box("FormCheck", 2, 600, ["+totalReps: int", "+correctReps: int"], ["+accuracy(): Decimal"])
    d.box("FormCheckError", 2, 770, ["+errorCode: String", "+repCount: int"])
    d.box("SplitDay", 3, 200, ["+dayNumber: int", "+name: String"])
    d.box("SplitExercise", 3, 306, ["+position, targetSets: int", "+minReps, maxReps: int"], ["+isValid(): bool"])
    d.box("WorkoutSet", 3, 442, ["+setNumber, reps: int", "+weightKg: Decimal", "+isPr: bool"], ["+volume(): Decimal"])
    d.box("Exercise", 3, 600, ["+nameEn, nameAr: String", "+equipment: Equipment", "+difficulty: Level", "+supportsFormCheck: bool", "+isActive: bool"], ["+loadsJoint(joint): bool", "+deactivate()"])
    d.box("MuscleGroup", 3, 810, ["+nameEn, nameAr: String"])
    A, L = d.at, d.line
    y = 70; L([A("User","l",(y,)), A("Profile","r",(y,))], "dia"); d.lab(228, y-9, "1"); d.lab(210, y+10, "1")
    L([A("Trainee","t"), A("User","b")], "", "tri"); L([A("Admin","l",(66,)), A("User","r",(66,))], "", "tri")
    # Trainee owns the records of the user: one shared line on each side
    ty = 268; L([A("Trainee","l",(ty,)), (g[0], ty)], "dia"); d.lab(230, ty-14, "1", "start")
    ys = {"RecoveryLog": 290, "ChatMessage": 430, "CoachMemory": 580, "Injury": 720}
    d.s.add(f"<path d='M{g[0]},{ty} V{ys['Injury']}' stroke='{LINE}' stroke-width='1.4'/>")
    for k, v in ys.items(): L([(g[0], v), A(k,"r",(v,))]); d.lab(212, v-8, "0..*", "middle")
    L([A("Trainee","r",(ty,)), (g[1], ty)], "dia"); d.lab(453, ty-14, "1", "end")
    ys = {"WorkoutSplit": 235, "WorkoutSession": 440, "FormCheck": 640}
    d.s.add(f"<path d='M{g[1]},{235} V{640}' stroke='{LINE}' stroke-width='1.4'/>")
    for k, v in ys.items(): L([(g[1], v), A(k,"l",(v,))]); d.lab(472, v-8, "0..*")
    L([A("Trainee","b"), A("Meal","t")], "dia"); d.lab(350, 318, "1", "start"); d.lab(350, 390, "0..*", "start")
    L([A("Meal","b"), A("MealItem","t")], "dia"); d.lab(350, A("Meal","b")[1]+10, "1", "start"); d.lab(350, 560, "1..*", "start")
    L([A("CoachMemory","t"), A("ChatMessage","b")], "", "arr"); d.lab(112, 530, "0..*", "start"); d.lab(112, A("ChatMessage","b")[1]+12, "0..1", "start"); d.lab(98, 505, "source", "end")
    L([A("Injury","b"), (104, 924), A("Joint","l",(924,))], "", "arr"); d.lab(112, A("Injury","b")[1]+12, "0..*", "start"); d.lab(232, 914, "1")
    L([A("WorkoutSplit","r",(225,)), A("SplitDay","l",(225,))], "dia"); d.lab(684, 239, "1"); d.lab(706, 216, "0..7")
    L([A("SplitDay","b"), A("SplitExercise","t")], "dia"); d.lab(826, A("SplitDay","b")[1]+10, "1", "start"); d.lab(826, 297, "0..*", "start")
    rx = 932; y1 = 340; y2 = 640
    L([A("SplitExercise","r",(y1,)), (rx, y1), (rx, y2), A("Exercise","r",(y2,))], "", "arr"); d.lab(928, y1-9, "0..*"); d.lab(926, y2+14, "1")
    L([A("WorkoutSession","r",(410,)), (g[2], 410), (g[2], 250), A("SplitDay","l",(250,))], "", "arr"); d.lab(681, 401, "0..*", "start"); d.lab(702, 264, "0..1", "start")
    L([A("WorkoutSession","r",(480,)), A("WorkoutSet","l",(480,))], "dia"); d.lab(684, 494, "1"); d.lab(706, 471, "0..*")
    L([A("WorkoutSet","b"), A("Exercise","t")], "", "arr"); d.lab(826, A("WorkoutSet","b")[1]+9, "0..*", "start"); d.lab(826, 588, "1", "start")
    L([A("FormCheck","t"), A("WorkoutSession","b")], "", "arr"); d.lab(588, 590, "0..*", "start"); d.lab(588, A("WorkoutSession","b")[1]+13, "0..1", "start")
    L([A("FormCheck","r",(650,)), A("Exercise","l",(650,))], "", "arr"); d.lab(690, 641, "0..*"); d.lab(711, 664, "1")
    L([A("FormCheck","b"), A("FormCheckError","t")], "dia"); d.lab(588, A("FormCheck","b")[1]+10, "1", "start"); d.lab(588, 760, "0..*", "start")
    L([A("Exercise","b"), A("MuscleGroup","t")], "", "arr"); eb = A("Exercise","b")[1]; d.lab(826, eb+9, "0..*", "start"); d.lab(826, 798, "0..*", "start"); d.lab(812, (eb+810)/2, "trains", "end")
    L([A("Exercise","l",(745,)), (g[2], 745), (g[2], 924), A("Joint","r",(924,))], "", "arr"); d.lab(708, 736, "0..*"); d.lab(456, 914, "0..*"); d.lab(570, 914, "loads")
    d.s.h = 960
    return d.s.out()

def erd():
    w = 186; c = [6, 250, 494, 738]; g = [221, 465, 709]
    d = Boxes(950, 990, c, w); SKIP = {"note", "photo_url", "media_url", "description_en", "description_ar"}
    pos = {"profiles": (0, 6), "recovery_logs": (0, 212), "chat_messages": (0, 372), "coach_memories": (0, 520), "injuries": (0, 668),
           "users": (1, 60), "meals": (1, 330), "meal_items": (1, 500), "joints": (1, 880),
           "workout_splits": (2, 6), "workout_sessions": (2, 250), "form_checks": (2, 440), "form_check_errors": (2, 640), "exercise_joints": (2, 880),
           "split_days": (3, 6), "split_exercises": (3, 134), "workout_sets": (3, 322), "exercises": (3, 510), "exercise_muscles": (3, 706), "muscle_groups": (3, 830)}
    left = set(schema.T) - set(pos); assert not left, left
    H = {}
    for t, (col, y) in pos.items():
        rows = []
        for n, ty, fl, ref, _ in schema.T[t]["cols"]:
            if n in SKIP: continue
            k = "PK, FK" if "PK" in fl and ref else "PK" if "PK" in fl else "FK" if ref else ""
            rows.append(f"{n} ({k})" if k else n)
        # short attributes share a row so that the page stays readable
        keys = [r for r in rows if "(" in r]; rest = [r for r in rows if "(" not in r]; out = keys; cur = ""
        for r in rest:
            if cur and len(cur) + len(r) + 2 <= 28: cur += ", " + r
            else:
                if cur: out.append(cur)
                cur = r
        if cur: out.append(cur)
        d.box(t, col, y, out)
    A, L = d.at, d.line
    L([A("users","l",(84,)), A("profiles","r",(84,))], "one", "one")
    ty = 130; L([A("users","l",(ty,)), (g[0], ty)], "one"); V = {"recovery_logs": 262, "chat_messages": 422, "coach_memories": 570, "injuries": 718}
    d.s.add(f"<path d='M{g[0]},{ty} V718' stroke='{LINE}' stroke-width='1.4'/>")
    for k, v in V.items(): L([(g[0], v), A(k,"r",(v,))], "", "many")
    V = {"workout_splits": 60, "workout_sessions": 300, "form_checks": 490}
    L([A("users","r",(ty,)), (g[1], ty)], "one"); d.s.add(f"<path d='M{g[1]},60 V490' stroke='{LINE}' stroke-width='1.4'/>")
    for k, v in V.items(): L([(g[1], v), A(k,"l",(v,))], "", "many")
    L([A("users","b"), A("meals","t")], "one", "many"); L([A("meals","b"), A("meal_items","t")], "one", "many1")
    L([A("chat_messages","b"), A("coach_memories","t")], "zone", "many")
    jy = 906; L([A("injuries","b"), (c[0]+w/2, jy), A("joints","l",(jy,))], "many", "one")
    L([A("workout_splits","r",(40,)), A("split_days","l",(40,))], "one", "many"); L([A("split_days","b"), A("split_exercises","t")], "one", "many")
    L([A("split_days","l",(76,)), (g[2], 76), (g[2], 280), A("workout_sessions","r",(280,))], "zone", "many")
    rx = 938; L([A("split_exercises","r",(190,)), (rx, 190), (rx, 560), A("exercises","r",(560,))], "many", "one")
    L([A("workout_sessions","r",(350,)), A("workout_sets","l",(350,))], "one", "many")
    L([A("workout_sets","b"), A("exercises","t")], "many", "one"); L([A("workout_sessions","b"), A("form_checks","t")], "zone", "many")
    L([A("form_checks","r",(540,)), A("exercises","l",(540,))], "many", "one"); L([A("form_checks","b"), A("form_check_errors","t")], "one", "many")
    L([A("exercises","b"), A("exercise_muscles","t")], "one", "many"); L([A("exercise_muscles","b"), A("muscle_groups","t")], "many", "one")
    L([A("exercises","l",(610,)), (g[2], 610), (g[2], jy), A("exercise_joints","r",(jy,))], "one", "many"); L([A("exercise_joints","l",(jy,)), A("joints","r",(jy,))], "many", "one")
    d.s.h = max(y+h for _, y, _, h in d.b.values()) + 8
    return d.s.out()

# ---------------- system architecture
def architecture():
    s = Svg(880, 372)
    def fr(x, y, w, h, t): s.rect(x, y, w, h, "#f8fafc", "#94a3b8", 8, 1.3); s.text(x+w/2, y+16, t, 13, weight="bold", fill="#475569")
    def bx(x, y, w, h, t, sub): s.rect(x, y, w, h, FILL, ACC, 4, 1.5); s.text(x+w/2, y+h/2-(sub.count("\n")*8+9 if sub else 0), t, 13.5, weight="bold"); sub and s.text(x+w/2, y+h/2+11, sub, 12.5)
    def st(x, y, w, h, t, sub): s.add(f"<path d='M{x},{y+8} a{w/2},8 0 0 1 {w},0 V{y+h-8} a{w/2},8 0 0 1 {-w},0 z M{x},{y+8} a{w/2},8 0 0 0 {w},0' fill='#ecfdf5' stroke='#166534' stroke-width='1.5'/>"); s.text(x+w/2, y+h/2-3, t, 13.5, weight="bold"); s.text(x+w/2, y+h/2+14, sub, 12.5)
    fr(72, 6, 180, 356, "Device: browser (PWA)"); fr(346, 6, 292, 356, "Server (Python, Flask)"); fr(712, 6, 160, 240, "Data")
    bx(84, 48, 156, 84, "Web interface", "HTML, CSS,\nJavaScript"); bx(84, 236, 156, 100, "Form check", "MediaPipe Pose,\nRandom Forest,\nrules")
    bx(358, 48, 116, 84, "REST API", ""); bx(358, 236, 116, 100, "Chat gateway", "Flask-SocketIO")
    bx(520, 48, 106, 288, "Services", "auth, plans,\nworkouts,\nnutrition,\ncoach,\nrecovery,\nprogress")
    st(724, 42, 136, 84, "SQL Server", "20 tables"); st(724, 146, 136, 84, "File storage", "food photos")
    s.rect(712, 278, 160, 66, "#fff7e8", "#a16207", 0, 1.6); s.text(792, 301, "Gemini API", 13.5, weight="bold"); s.text(792, 322, "external service", 12.5)
    s.add(f"<g fill='#fff' stroke='{INK}' stroke-width='1.8'><circle cx='28' cy='66' r='9'/><path fill='none' d='M28,75 V100 M12,84 H44 M28,100 L16,120 M28,100 L40,120'/></g>"); s.text(28, 134, "User", 13, weight="bold")
    two = lambda q: s.path(q, start="arrow")
    two([(48, 90), (84, 90)]); two([(162, 132), (162, 236)]); s.text(170, 184, "video frames,\nfeedback", 12, "start")
    two([(240, 76), (358, 76)]); s.text(299, 63, "HTTPS, JSON", 12, bg=True); two([(240, 112), (299, 112), (299, 286), (358, 286)]); s.text(299, 200, "WebSocket", 12, bg=True)
    two([(474, 90), (520, 90)]); two([(474, 286), (520, 286)]); two([(626, 84), (724, 84)]); two([(626, 188), (724, 188)]); two([(626, 311), (712, 311)]); s.text(668, 298, "HTTPS", 12, bg=True)
    return s.out()

# ---------------- use case diagram
def use_case():
    U = shapes.UC; order = [1,2,3,4,5,6,7,8,10,11,12,13,14,17,15]; rx, ry, cx, c2 = 112, 22, 330, 628; st = 58
    s = Svg(890, 940); pos = {u: (cx, 74+i*st) for i, u in enumerate(order)}; pos[15] = (cx, 900-6); pos[9] = (c2, pos[8][1]); pos[16] = (c2, pos[12][1])
    s.rect(196, 6, 564, 928, "#fff", ACC, 0, 1.8); s.text(478, 26, "FitMate", 16, weight="bold", fill=ACC)
    A = {"Guest": (58, pos[2][1]), "Trainee": (58, pos[8][1]), "Registered user": (58, pos[17][1]-14), "Admin": (58, 894), "LLM API": (832, pos[8][1])}
    A["Registered user"] = (58, 742)
    for n, us in (("Guest", shapes.GUEST), ("Trainee", shapes.TRAINEE), ("Registered user", [17]), ("Admin", [15]), ("LLM API", shapes.LLM)):
        ax, ay = A[n]
        for u in us:
            x, y = pos[u]; x += rx if ax > x else -rx; s.path([(ax+(20 if ax < x else -46), ay), (x, y)], end=None)
    for u, (x, y) in pos.items():
        s.add(f"<ellipse cx='{x}' cy='{y}' rx='{rx}' ry='{ry}' fill='{FILL}' stroke='{ACC}' stroke-width='1.5'/>"); s.text(x, y-7, f"UC-{u:02d}", 10.5, fill="#475569"); s.text(x, y+7, U[u], 13)
    def v(a, b, t): (x, y1), (_, y2) = pos[a], pos[b]; g = 1 if y2 > y1 else -1; s.path([(x, y1+g*ry), (x, y2-g*ry)], "open", True); s.text(x+7, (y1+y2)/2, t, 11.5, "start")
    def h(a, b, t): (x1, y), (x2, _) = pos[a], pos[b]; g = 1 if x2 > x1 else -1; s.path([(x1+g*rx, y), (x2-g*rx, y)], "open", True); s.text((x1+x2)/2, y-10, t, 11.5)
    v(5, 6, "«include»"); v(10, 8, "«extend»"); h(8, 9, "«include»"); h(16, 12, "«extend»")
    s.path([(58, A["Trainee"][1]+56), (58, A["Registered user"][1]-36)], "gen"); s.path([(58, A["Admin"][1]-36), (58, A["Registered user"][1]+54)], "gen")
    for n, (x, y) in A.items():
        if n == "LLM API": s.rect(x-46, y-26, 92, 52, "#fff", INK); s.text(x, y-9, "«system»", 11.5); s.text(x, y+9, n, 13.5, weight="bold")
        else:
            s.add(f"<g fill='#fff' stroke='{INK}' stroke-width='1.8'><circle cx='{x}' cy='{y-25}' r='9'/><path fill='none' d='M{x},{y-16} V{y+6} M{x-16},{y-8} H{x+16} M{x},{y+6} L{x-12},{y+25} M{x},{y+6} L{x+12},{y+25}'/></g>"); s.text(x, y+38, n, 13, weight="bold")
    return s.out()

# ---------------- sequence diagrams: same drawing code, narrower columns and shorter labels
def seq(src):
    code = (SRC/"grid.py").read_text(encoding="utf-8")
    for a, b in (("gap = [165]*(n-1)", "hw = [30 if p[2] == 'actor' else max(44, len(p[1])*3.6+9) for p in parts]; gap = [max(112, hw[i]+hw[i+1]+12) for i in range(n-1)]"),
                 ("w = max(66, tw(t)/2+14)", "w = hw[i]"), ("x = [90]", "x = [48]"), ("W = int(x[-1]+100)", "W = int(x[-1]+hw[-1]+8)"), ("s.text(x[i],47,t,14", "s.text(x[i],47,t,13"), ("y += 42", "y += 37")):
        assert code.count(a) == 1, a; code = code.replace(a, b)
    ns = {}; exec(compile(code, "grid", "exec"), ns); return ns["sequence"](src)
def short(name, *pairs):
    t = figs.M[name]
    for a, b in pairs: assert t.count(a) >= 1, a; t = t.replace(a, b)
    return seq(t)
F = dict(architecture=architecture, use_case=use_case, class_diagram=class_diagram, erd=erd,
  seq_form=lambda: short("seq_form", ("detectForVideo(frame, time)", "detectForVideo()"), ("update(landmarks, aspect, time)", "update(landmarks)"), ("predictWindow(frames)", "predictWindow()"), ("Probability of correct form", "Probability"),
     ("Live hint, or the result of a finished rep", "Hint, or rep result"), ("Show and speak feedback, show rep count", "Feedback, rep count"), ("Insert form check and errors", "Insert result")),
  seq_plan=lambda: short("seq_plan", ("Read profile, active injuries, exercises", "Read profile, injuries, exercises")))
if __name__ == "__main__":
    for n in sys.argv[1:] or F: render(n, F[n]())
