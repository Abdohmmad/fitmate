"""Fills the EELU midyear template with the FitMate content.
Save the EELU midyear template as template.docx in this folder (it is not in the repository).
Run: python figures.py, then python build_doc.py   (needs python-docx)"""
import copy, datetime, re
from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH as AL
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
from docx.shared import Cm, Pt, RGBColor
HERE = Path(__file__).resolve().parent; FIG = HERE/"figures"; OUT = HERE.parent/"FitMate_Midyear_Documentation_NOT_FINISHED.docx"
FONT, SIZE, W = "Cambria", 12, 17.8

# ---- fill in the team here: (name, student ID), up to 10
TEAM = []
SUPERVISOR = "Dr. Mai"
YEAR = "2026-2027"

d = Document(HERE/"template.docx"); body = d.element.body
sec = d.sections[0]; sec.left_margin = sec.right_margin = Cm((21.59-W)/2); sec.top_margin = Cm(1.9); sec.bottom_margin = Cm(1.8); sec.footer_distance = Cm(0.9)
titles = [copy.deepcopy(d.paragraphs[i]._p) for i in (2, 3)]
for el in list(body):
    if el.tag != qn("w:sectPr"): body.remove(el)

def font(style, bold=None):
    r = style.element.get_or_add_rPr(); f = r.find(qn("w:rFonts"))
    if f is not None: r.remove(f)
    f = OxmlElement("w:rFonts"); r.insert(0, f)
    for k in ("ascii", "hAnsi", "cs", "eastAsia"): f.set(qn("w:"+k), FONT)
    style.font.size = Pt(SIZE); style.font.color.rgb = RGBColor(0, 0, 0); style.font.italic = False
    if bold is not None: style.font.bold = bold
    u = r.find(qn("w:u")); u is not None and r.remove(u)
def style(name, base="Normal"):
    try: return d.styles[name]
    except KeyError: s = d.styles.add_style(name, 1); s.base_style = d.styles[base]; return s
def space(s, before, after, line=1.0, keep=False, left=0, first=0):
    p = s.paragraph_format; p.space_before, p.space_after, p.line_spacing = Pt(before), Pt(after), line
    p.keep_with_next = keep; p.left_indent = Cm(left); p.first_line_indent = Cm(first)
n = d.styles["Normal"]; font(n); space(n, 0, 5, 1.05)
for i, (b, a) in ((1, (10, 4)), (2, (7, 3))):
    s = style(f"Heading {i}"); s.base_style = n; font(s, True); space(s, b, a, 1.0, True); s.paragraph_format.keep_together = True; s.paragraph_format.alignment = AL.LEFT
    ppr = s.element.get_or_add_pPr()
    for t in ("numPr", "outlineLvl", "bidi"):
        x = ppr.find(qn("w:"+t)); x is not None and ppr.remove(x)
c = style("Caption"); font(c, False); space(c, 3, 8); c.paragraph_format.alignment = AL.CENTER
tb = style("Table Text"); font(tb); space(tb, 1, 1)
bl = style("FitMate Bullet"); font(bl); space(bl, 0, 2, 1.05, left=1.0, first=-0.5)
nl = style("FitMate Number"); font(nl); space(nl, 0, 2, 1.05, left=1.1, first=-0.6)
rf = style("FitMate Reference"); font(rf); space(rf, 0, 3, 1.0, left=0.95, first=-0.95)

# ---- numbering: headings 1, 1.1 and lists
num = d.part.numbering_part.element
def add_abs(i, lvls):
    x = f"<w:abstractNum {nsdecls('w')} w:abstractNumId='{i}'><w:multiLevelType w:val='multilevel'/>"
    for k, (fmt, txt, st, left, hang) in enumerate(lvls):
        x += (f"<w:lvl w:ilvl='{k}'><w:start w:val='1'/><w:numFmt w:val='{fmt}'/>" + (f"<w:pStyle w:val='{st}'/>" if st else "") +
              f"<w:lvlText w:val='{txt}'/><w:lvlJc w:val='left'/><w:pPr><w:ind w:left='{left}' w:hanging='{hang}'/></w:pPr><w:rPr><w:rFonts w:ascii='{FONT}' w:hAnsi='{FONT}' w:cs='{FONT}'/></w:rPr></w:lvl>")
    e = parse_xml(x + "</w:abstractNum>"); first = num.find(qn("w:num")); first.addprevious(e) if first is not None else num.append(e)
def add_num(i, a, restart=False):
    num.append(parse_xml(f"<w:num {nsdecls('w')} w:numId='{i}'><w:abstractNumId w:val='{a}'/>" + ("<w:lvlOverride w:ilvl='0'><w:startOverride w:val='1'/></w:lvlOverride>" if restart else "") + "</w:num>"))
def use_num(s, i, lvl=0):
    ppr = s.element.get_or_add_pPr(); x = ppr.find(qn("w:numPr")); x is not None and ppr.remove(x)
    e = parse_xml(f"<w:numPr {nsdecls('w')}><w:ilvl w:val='{lvl}'/><w:numId w:val='{i}'/></w:numPr>"); ppr._insert_numPr(e) if hasattr(ppr, "_insert_numPr") else ppr.append(e)
ids = {s: d.styles[s].style_id for s in ("Heading 1", "Heading 2", "FitMate Bullet", "FitMate Number", "FitMate Reference")}
add_abs(901, [("decimal", "%1.", ids["Heading 1"], 454, 454), ("decimal", "%1.%2", ids["Heading 2"], 624, 624)])
add_abs(902, [("bullet", "\u2022", ids["FitMate Bullet"], 567, 284)]); add_abs(903, [("decimal", "%1.", ids["FitMate Number"], 624, 340)]); add_abs(904, [("decimal", "[%1]", ids["FitMate Reference"], 539, 539)])
for i in (901, 902, 903, 904): add_num(i, i)
use_num(d.styles["Heading 1"], 901, 0); use_num(d.styles["Heading 2"], 901, 1); use_num(bl, 902); use_num(nl, 903); use_num(rf, 904)
for i, s in ((0, "Heading 1"), (1, "Heading 2")):
    ppr = d.styles[s].element.get_or_add_pPr(); ind = ppr.find(qn("w:ind")); ind is not None and ppr.remove(ind)
    o = OxmlElement("w:outlineLvl"); o.set(qn("w:val"), str(i)); ppr.append(o)

# ---- helpers
def runs(p, text):
    for i, t in enumerate(re.split(r"\*\*", text)):
        if t: p.add_run(t).bold = True if i % 2 else None
    return p
def P(text, st=None, align=AL.JUSTIFY, keep=False):
    p = runs(d.add_paragraph(style=st), text); p.alignment = align; p.paragraph_format.widow_control = True
    if keep: p.paragraph_format.keep_with_next = True
    return p
H1 = lambda t: d.add_paragraph(t, "Heading 1")
def H2(t, brk=False):
    p = d.add_paragraph(t, "Heading 2"); p.paragraph_format.page_break_before = brk; return p
def bullets(*xs):
    for x in xs: P(x, "FitMate Bullet")
lists = [904]
def numbers(*xs):
    """Every numbered list starts again at 1."""
    lists[0] += 1; add_num(lists[0], 903, True)
    for x in xs: P(x, "FitMate Number")._p.get_or_add_pPr()._insert_numPr(parse_xml(f"<w:numPr {nsdecls('w')}><w:ilvl w:val='0'/><w:numId w:val='{lists[0]}'/></w:numPr>"))
def field(p, code, shown="1"):
    for t, v in (("begin", None), (None, code), ("separate", None), ("text", shown), ("end", None)):
        r = p.add_run()
        if t == "text": r.text = v
        elif t: e = OxmlElement("w:fldChar"); e.set(qn("w:fldCharType"), t); r._r.append(e)
        else: e = OxmlElement("w:instrText"); e.set(qn("xml:space"), "preserve"); e.text = v; r._r.append(e)
count = {"Figure": 0, "Table": 0}
def caption(kind, text, keep=False):
    count[kind] += 1; p = d.add_paragraph(style="Caption"); p.add_run(kind + " "); field(p, f" SEQ {kind} \\* ARABIC ", str(count[kind])); p.add_run(". " + text)
    p.paragraph_format.keep_with_next = keep; p.alignment = AL.CENTER
    if kind == "Table": p.paragraph_format.space_after = Pt(3)
def figure(name, text, width=W, alt=""):
    p = d.add_paragraph(); p.alignment = AL.CENTER; p.paragraph_format.keep_with_next = True; p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(0); p.paragraph_format.line_spacing = 1.0
    pic = p.add_run().add_picture(str(FIG/f"{name}.png"), width=Cm(width)); pic._inline.docPr.set("descr", alt or text); caption("Figure", text)
def table(widths, head, rows, center=(), text=None, bold0=False):
    if text: caption("Table", text, True)
    t = d.add_table(0, len(widths)); t.alignment = WD_TABLE_ALIGNMENT.CENTER; t.autofit = False; pr = t._tbl.tblPr
    pr.append(parse_xml(f"<w:tblBorders {nsdecls('w')}>" + "".join(f"<w:{s} w:val='single' w:sz='4' w:space='0' w:color='595959'/>" for s in ("top", "left", "bottom", "right", "insideH", "insideV")) + "</w:tblBorders>"))
    pr.append(parse_xml(f"<w:tblCellMar {nsdecls('w')}><w:left w:w='85' w:type='dxa'/><w:right w:w='85' w:type='dxa'/></w:tblCellMar>"))
    for ri, row in enumerate(([head] if head else []) + list(rows)):
        cells = t.add_row().cells; hd = head and ri == 0
        trp = t.rows[-1]._tr.get_or_add_trPr(); trp.append(OxmlElement("w:cantSplit")); hd and trp.append(OxmlElement("w:tblHeader"))
        for i, (cell, v) in enumerate(zip(cells, row)):
            cell.width = Cm(widths[i]); p = cell.paragraphs[0]; p.style = d.styles["Table Text"]; runs(p, f"**{v}**" if v and (hd or (bold0 and i == 0)) else v)
            p.alignment = AL.CENTER if (hd or i in center) else AL.LEFT
            if hd: cell._tc.get_or_add_tcPr().append(parse_xml(f"<w:shd {nsdecls('w')} w:val='clear' w:color='auto' w:fill='E7E6E6'/>")); cell.vertical_alignment = 1
    for g, w in zip(t._tbl.tblGrid.findall(qn("w:gridCol")), widths): g.set(qn("w:w"), str(round(w*567)))
    e = d.add_paragraph(); e.paragraph_format.space_after = Pt(0); e.paragraph_format.line_spacing = Pt(6); e.paragraph_format.line_spacing_rule = 4
    return t

# ================= title
for el, text in zip(titles, ("Graduation Project", f"Academic Year {YEAR}")): body.insert(len(body)-1, el)
ps = d.paragraphs[:2]
for p, text in zip(ps, ("Graduation Project", f"Academic Year {YEAR}")):
    for r in p.runs[1:]: r._r.getparent().remove(r._r)
    p.runs[0].text = text; p.runs[0].font.name = FONT; p.runs[0].bold = True; p.runs[0].font.size = Pt(17)
def big(t):
    p = d.add_paragraph(); r = p.add_run(t); r.bold = True; r.font.size = Pt(17); ps.append(p)
big("Midyear Short Documentation"); big("FitMate: An AI Gym Coach")
for p in ps:
    p.alignment = AL.CENTER; f = p.paragraph_format; f.left_indent = f.right_indent = f.first_line_indent = Cm(0); f.space_before = Pt(0); f.space_after = Pt(2)
ps[-1].paragraph_format.space_before = Pt(6)
P(f"Egyptian E-Learning University (EELU)", align=AL.CENTER).paragraph_format.space_after = Pt(0)
P(f"Supervisor: {SUPERVISOR}", align=AL.CENTER)
T = (TEAM + [("", "")]*10)[:10]
table([1.0, 5.2, 2.7, 1.0, 5.2, 2.7], ["No.", "Team member", "ID", "No.", "Team member", "ID"], [[str(i+1), *T[i], str(i+6), *T[i+5]] for i in range(5)], center=(0, 3))

# ================= 1
H1("Abstract")
P("Many people train alone. Nobody corrects their movement, most logging apps store numbers without saying what to do next, and typing every meal is slow. We want to make part of what a personal trainer does available to anyone with a phone. FitMate is a web app that brings training, food and recovery together, and is designed for Arabic and English. It will plan the week, log every set, suggest the next weight, check the movement through the camera and speak the correction. The camera check for the squat is built and works in the browser. MediaPipe Pose finds 33 points on the body, and our own rules and a Random Forest model judge each repetition, so the video never leaves the device. In cross-validation on 171 recorded squats, the model reached 97.7% accuracy, but only 13 of those squats were incorrect, so more data is needed. The front end uses HTML, CSS and JavaScript. The server (Python, Flask), the database (Microsoft SQL Server) and the AI coach (Gemini API) are designed and will be built in the second half of the project.")
# ================= 2
H1("Background")
H2("Main area")
P("FitMate belongs to digital fitness coaching. It joins two fields. The first is computer vision, where human pose estimation finds the joints of a person in an ordinary camera image. The second is large language models, which can hold a conversation and write a plan from a user’s data.")
H2("Motivation and beneficiaries")
P("A personal trainer watches the movement, adjusts the plan and answers questions, but costs money and is not there in every session. Pose estimation now runs in real time on a phone [1], so part of this help can be given by software. The main beneficiaries are:")
bullets("beginners who do not know whether their movement is correct,", "people who train at home or in a gym without a trainer,", "regular gym-goers who want to log sets quickly and know the next weight,", "Arabic speakers who want guidance in their own language.")
H2("Main techniques")
bullets("**Pose estimation:** MediaPipe Pose Landmarker gives 33 body landmarks for each camera frame [2].", "**Machine learning:** a Random Forest classifier [3] decides whether the knees move inward during a squat.", "**Rule-based logic:** counting repetitions, squat depth, the next target weight, personal records and the recovery score.", "**Large language model:** the Gemini API will write coach replies, draft plans and estimate meals from photos.", "**Progressive web app (PWA):** one code base for phone and desktop, installed from the browser.")
H2("Main applications")
P("The same techniques serve gym and home training, checking the technique of other exercises, and following up on food and recovery. FitMate gives training guidance. It is not a medical device.")
# ================= 3
H1("Problem definition")
P("People who train without a trainer face four problems:", keep=True)
numbers("**Nobody corrects the movement.** A person can repeat the same mistake for months without knowing, which can lead to injury.", "**Logs do not advise.** Many apps store weights and repetitions but leave the next step to the user.", "**Food logging is slow.** Typing every meal makes people stop.", "**Plans are generic.** Ready-made plans rarely consider an injured joint, the equipment at hand or the days available.")
P("The project answers one question: how can a single app, using only a phone and its camera, plan the training, check the movement, and follow food and recovery, while keeping the camera video on the device?")
# ================= 4
H1("Related work")
H2("Existing similar applications")
P("We compared five applications using their official pages and store listings in December 2026 [4]–[8]. A feature is called “not listed” when those pages do not mention it.")
table([3.5, 7.3, 7.0], ["Application", "What it offers", "Compared with FitMate"], [
 ["Strong [4]", "Fast set logging, routines, rest timer, personal records and charts.", "No camera form check and no meal logging listed."],
 ["Hevy [5]", "Set logging, exercise videos and social feed. Hevy Trainer (paid) builds a program with progressive overload. Has Arabic.", "No camera form check and no meal logging listed."],
 ["Fitbod [6]", "AI-generated workouts by goal, level and equipment. Over 1,000 exercises.", "No camera form check and no meal logging listed. No Arabic."],
 ["MyFitnessPal [7]", "Calorie and macro tracking, barcode and meal photo scan, exercise tracking and an AI coach.", "Built around food. No camera form check listed. No Arabic."],
 ["Kemtai [8]", "Real-time exercise feedback from the camera, in the browser, for over 2,000 exercises.", "Sold to healthcare providers and platforms. No meal logging listed."]], text="Existing applications", bold0=True)
H2("Main differences")
P("Each idea in FitMate exists somewhere else. What we did not find in any of the five is all of them together. FitMate differs in these points:", keep=True)
bullets("One app covers the plan, set logging, camera form check, food and recovery.", "The form check is planned to be part of the workout session, and its result is saved with the trainee’s history.", "The interface and the spoken feedback are designed for Arabic and English.", "The plan leaves out exercises that load an injured joint.")
P("FitMate is also smaller than these products. Its form check covers one exercise today, while Kemtai covers more than 2,000.")
# ================= 5
H1("Project specifications")
H2("System architecture")
P("FitMate has three layers: the app in the browser, a Flask server, and the data. The form check runs entirely in the browser. The browser never calls the Gemini API directly. The server does, so the API key stays hidden.")
figure("architecture", "System architecture", alt="The browser app talks to the Flask server over HTTPS and WebSocket. The server uses SQL Server, file storage and the Gemini API.")
P("At midyear, a working demo of the browser side is built and keeps its data on the device. Its interface is in English, and its spoken feedback is in Arabic or English. The server, the database, the Gemini connection, the Arabic interface and installation on the phone are designed but not built.")
H2("Stakeholders")
table([4.0, 13.8], ["Stakeholder", "Interest in the system"], [
 ["Guest", "Browses the exercise library, registers and logs in."], ["Trainee", "Main user. Trains, checks form, logs food and recovery, and talks to the coach."],
 ["Admin", "Adds, edits and deactivates exercises in the library."], ["Project team", "Designs, builds and tests the system."], ["Supervisor, examiners", "Follow and evaluate the project."],
 ["LLM provider", "External service (Gemini API) used for the coach, plans and meal photos."]], text="Stakeholders", bold0=True)
H2("Functional requirements")
P("The full system has 36 functional requirements. The last column gives the use case in Figure 2.")
FR = """Register with name, email and password.|Must|01
Log in with email and password.|Must|02
Browse and search the exercise library without an account.|Must|03
Edit the profile and settings (goal, language, unit, theme).|Must|04
Delete the account and all of its data.|Must|04
Collect goal, level, days, equipment and injuries by chat.|Must|05
Show the answers for correction before saving.|Must|05
Generate a workout plan from the profile.|Must|06
Exclude exercises that load an injured joint.|Must|06
Check the AI plan. If it is not valid, build one by rules.|Must|06
Let the trainee approve or reject the plan.|Must|06
Create and edit splits, days, exercises, sets and rest time.|Must|07
Keep no more than one active split per trainee.|Must|07
Start a session from a split day or an empty session.|Must|08
Finish or discard a session and show the total volume.|Must|08
Show a target weight for each planned exercise.|Must|08
Log, edit and delete the weight and reps of each set.|Must|09
Start the rest timer after each saved set.|Must|09
Detect and celebrate a personal record.|Must|09
Count and judge squat reps from the camera, on the device.|Must|10
Give live feedback that names the error.|Must|10
Save total reps, correct reps and errors.|Must|10
Chat with the coach in real time.|Must|11
Remember facts the trainee tells the coach.|Must|11
Use recent workouts, meals and recovery in replies.|Must|11
Show a non-medical notice on replies about pain or injury.|Must|11
Log a meal manually.|Must|12
Let the trainee confirm or edit the meal before saving.|Must|12
Show daily calories, protein, carbohydrates and fat.|Must|12
Log sleep and water and calculate the recovery score.|Must|13
Report joint pain and mark it as resolved.|Must|13
Show progress: volume, records, form checks and recovery.|Should|14
Add, edit and deactivate exercises (admin).|Must|15
Estimate foods, quantities and macros from a photo.|Should|16
Change the password after checking the current one.|Must|17
Speak the form feedback in Arabic or English.|Should|10""".split("\n"); assert len(FR) == 36
table([1.7, 11.8, 2.0, 2.3], ["ID", "The system shall", "Priority", "Use case"], [[f"FR-{i:02d}", *(lambda a: (a[0], a[1], "UC-"+a[2]))(x.split("|"))] for i, x in enumerate(FR, 1)], center=(2, 3), text="Functional requirements")
H2("Non-functional requirements")
NF = [("Security", "Passwords are stored only as salted hashes."), ("Security", "Only registration, login and the exercise library work without a valid token. Trainees reach only their own data."), ("Security", "All traffic uses HTTPS."),
 ("Privacy", "Form check video stays on the device. It is never uploaded or stored."), ("Privacy", "Requests to the LLM never contain the name, email or password."), ("Performance", "The form check runs at 10 frames per second or more."), ("Performance", "95% of requests that do not call the LLM finish within 1 second."),
 ("Reliability", "An LLM request is stopped after 20 seconds and a fallback is shown."), ("Reliability", "Each set is saved as soon as it is logged."), ("Usability", "The interface works in Arabic (right to left) and English."), ("Compatibility", "The app runs on current Chrome, Edge and Safari and installs as a PWA."), ("Maintainability", "All LLM calls go through one interface, so the provider can change."), ("Availability", "The app is available at least 99% of each month.")]
table([2.0, 3.4, 12.4], ["ID", "Type", "Requirement"], [[f"NFR-{i:02d}", a, b] for i, (a, b) in enumerate(NF, 1)], text="Non-functional requirements")
P("The numeric limits are targets. They will be measured on the finished system.")
H2("Use case diagram")
figure("use_case", "Use case diagram", 16.6, "Seventeen use cases with the actors Guest, Trainee, Admin and the LLM API.")
H2("Class diagram")
P("Figure 3 shows the domain classes with their main attributes and operations. Trainee and Admin inherit from User.", keep=True)
figure("class_diagram", "Class diagram of the domain", alt="Twenty domain classes with attributes, operations and relations.")
H2("Sequence diagrams")
P("Figure 4 shows the form check, which already works in the browser. Saving to the server (steps 10 to 12) is part of the next stage. Figure 5 shows how a plan will be generated, with a rule-based plan if the AI fails.", keep=True)
figure("seq_form", "Sequence diagram: check exercise form", 16.4)
figure("seq_plan", "Sequence diagram: generate workout plan", 14.6)
H2("Entity relationship diagram")
P("The database has 20 tables. Weights are stored in kilograms. Figure 6 lists the keys and main attributes.", keep=True)
figure("erd", "Entity relationship diagram", alt="Twenty tables with primary keys, foreign keys and relations.")
H2("AI components")
P("**Task.** The camera check judges each squat repetition. Two errors are detected: the squat is not deep enough, and the knees move inward. Depth is judged by a rule. The knees are judged by a rule together with our trained model.")
P("**Dataset.** We use the squat part of AttentiveSkel-3D [9] (MIT license): 171 recordings, 158 correct and 13 incorrect. Every incorrect one has the knees moving inward. Each recording is 64 frames of 33 body points in 3D. The dataset also has bench press and deadlift recordings that we have not used yet.")
P("**Feature list.** Raw coordinates change with body size and distance from the camera, so the points are first centered on the hips and divided by the torso length. Each recording then becomes 122 numbers:", keep=True)
table([4.6, 11.2, 2.0], ["Group", "Features", "Count"], [["Eight measures over time", "Left and right knee angle, left and right hip angle, torso lean, knee width ÷ ankle width, hip height, knee forward position. Each gives 8 samples and 6 statistics (minimum, maximum, mean, deviation, time of minimum, time of maximum).", "112"],
 ["Bottom of the squat", "Knee width ÷ ankle width around the lowest point (6 values), smallest knee and hip angle, largest torso lean, time of the lowest point.", "10"]], center=(2,), text="Features of the squat model")
P("**Feature selection.** We chose the features by hand from how a squat is done, not with an automatic method. The second group was added because live recording does not start and end at fixed points. In the trained model, the features based on knee width ÷ ankle width carry about 98% of the importance. This is expected, since the dataset marks a squat as incorrect when this ratio is below 0.85. A later version can use fewer features.")
P("**Training process.**", keep=True)
numbers("Load the 171 recordings and calculate the features.", "Because only 13 are incorrect, create more training windows by cropping real recordings, changing knee width and adding noise, and by simulating repetitions. This gives 6,519 windows.", "Train a Random Forest with 120 trees, a maximum depth of 8 and balanced class weights.", "Test with 5-fold cross-validation, split by recording, so copies of a test recording are never used in training.", "Export the model to JSON and run it in the browser. Automated tests confirm that Python and JavaScript give the same result.")
P("**Results.** Each original recording was tested by a model that had not seen it:", keep=True)
table([5.6, 4.0, 4.0, 4.2], ["Recordings", "Judged correct", "Judged incorrect", "Total"], [["Correct squats", "154", "4", "158"], ["Incorrect squats", "0", "13", "13"]], center=(1, 2, 3), text="Cross-validation results")
P("Accuracy is 97.7%, precision 76.5%, recall 100% and F1 86.7% for incorrect squats. With only 13 incorrect examples, these figures are an early result. The recordings are not split by person, and the check still needs testing with real people in front of the camera.")
P("**Next AI work.** Record more squats, extend the check to other exercises, and connect the Gemini API for the coach, plans and meal photos. The coach will receive the trainee’s profile and recent data with each question. Its replies in the current demo are fixed samples.")
# ================= 6
H1("Work plan")
P("The table lists the finished and planned work. Dates of planned tasks are estimates.", keep=True)
D = "Completed (December 2026)"; E = lambda m: f"Expected ({m} 2027)"
WP = [("Idea and scope", "Chose the idea, wrote the project description and set the main features.", "Completed (October 2026)"),
 ("Survey of similar apps", "Compared Strong, Hevy, Fitbod, MyFitnessPal and Kemtai with our idea.", D),
 ("Technologies learned", "MediaPipe Pose, scikit-learn, JavaScript modules, Figma and Git.", D),
 ("Requirements analysis", "36 functional and 13 non-functional requirements, and 17 use cases.", D),
 ("System and database design", "UML and data flow diagrams, architecture, ERD and SQL script of 20 tables.", D),
 ("Interface design", "76 phone screens and 2 desktop screens in Figma.", D),
 ("Squat form check", "Model training, rep counting, live feedback and spoken feedback in the browser.", D),
 ("Front-end demo", "Library of 708 exercises, plan and set logging, food diary and muscle map. Coach replies and meal photo results are samples.", D),
 ("Tests of the form check", "Automated tests of rep counting, judging and the exported model.", D),
 ("Midyear document and presentation", "This document and the project presentation.", D),
 ("Technologies to learn", "Flask, Flask-SocketIO, SQL Server from Python, and the Gemini API.", E("February")),
 ("Server and accounts", "REST API, database, registration and login, and saving the app data on the server.", E("February to March")),
 ("AI coach and plans", "Connect Gemini to the chat, onboarding and plan generation, with a rule-based fallback.", E("March to April")),
 ("More form check data and exercises", "Record more incorrect squats and add another exercise.", E("March to April")),
 ("Arabic interface and installation", "Right-to-left Arabic screens, and installing the app on the phone as a PWA.", E("April")),
 ("Meals and recovery", "Meal photo analysis, daily totals, recovery score and pain reports.", E("April")),
 ("System and user testing", "Test the full system, measure the non-functional limits and try it with real users.", E("May")),
 ("Final documentation", "Final document, presentation and online release.", E("June"))]
table([1.3, 4.2, 8.2, 4.1], ["Task", "Task title", "Description", "Task status (completed / expected in time)"], [[str(i), *r] for i, r in enumerate(WP, 1)], center=(0,), text="Work plan")
# ================= 7
H1("References")
for r in ["V. Bazarevsky et al., “BlazePose: On-device Real-time Body Pose tracking,” CVPR Workshop on Computer Vision for Augmented and Virtual Reality, 2020, arXiv:2006.10204.",
 "Google, “Pose Landmarker,” Google AI Edge, ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker.", "L. Breiman, “Random Forests,” Machine Learning, vol. 45, pp. 5–32, 2001.",
 "Strong Workout Tracker Gym Log, App Store and strong.app.", "Hevy – Workout Tracker Gym Log, App Store.", "Fitbod: Workout & Gym Planner, App Store.", "MyFitnessPal, myfitnesspal.com/premium and App Store.", "Kemtai, kemtai.com, pages “Our Computer Vision” and “FAQ”.",
 "“AttentiveSkel-3D Weight Training Error Dataset,” Kaggle, kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset."]: P(r, "FitMate Reference", AL.LEFT)
P("Web pages [2] and [4]–[9] were accessed in December 2026.", align=AL.LEFT)

# ---- page number, properties, and removal of the add-in that came with the template
fp = sec.footer.paragraphs[0]; fp.alignment = AL.CENTER; field(fp, " PAGE ")
cp = d.core_properties; cp.title = "FitMate: Midyear Short Documentation"; cp.author = cp.last_modified_by = "FitMate team"; cp.subject = "EELU graduation project"; cp.created = cp.modified = datetime.datetime(2026, 12, 30)
for k, r in list(d.part.package.rels.items()):
    if "taskpanes" in r.reltype: del d.part.package.rels[k]
    elif "custom-properties" in r.reltype: del d.part.package.rels[k]
    elif "extended-properties" in r.reltype: r.target_part._blob = re.sub(rb"<Company>.*?</Company>", b"", r.target_part.blob)
d.save(OUT); print("saved", OUT)
