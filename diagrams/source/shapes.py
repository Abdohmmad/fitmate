"""Hand-laid SVG diagrams for notations Mermaid does not have: use case, DFD, swimlanes, Gantt."""
from html import escape
INK, LINE, FILL, ACC = "#1f2937", "#475569", "#eef4fb", "#1d4f91"
FONT = "font-family='Arial, Helvetica, sans-serif'"
class Svg:
    def __init__(s, w, h): s.w, s.h, s.b, s.top = w, h, [], []
    def add(s, x): s.b.append(x)
    def text(s, x, y, t, size=14, anchor="middle", weight="normal", fill=INK, bg=False, style="normal"):
        lines = t.split("\n"); lh = size * 1.25; y0 = y - (len(lines) - 1) * lh / 2
        out = []
        if bg:
            w = max(len(l) for l in lines) * size * .54 + 6; hh = len(lines) * lh
            bx = x - w / 2 if anchor == "middle" else x - 3 if anchor == "start" else x - w + 3
            out.append(f"<rect x='{bx}' y='{y0 - lh/2 - 1}' width='{w}' height='{hh + 1}' fill='#fff'/>")
        for i, l in enumerate(lines):
            out.append(f"<text x='{x}' y='{y0 + i*lh}' font-size='{size}' text-anchor='{anchor}' dominant-baseline='central' font-weight='{weight}' font-style='{style}' fill='{fill}'>{escape(l)}</text>")
        (s.top if bg else s.b).append("".join(out))
    def rect(s, x, y, w, h, fill=FILL, stroke=LINE, rx=0, sw=1.5): s.add(f"<rect x='{x}' y='{y}' width='{w}' height='{h}' rx='{rx}' fill='{fill}' stroke='{stroke}' stroke-width='{sw}'/>")
    def path(s, pts, end="arrow", dash=False, start=None):
        d = "M" + " L".join(f"{x},{y}" for x, y in pts)
        s.add(f"<path d='{d}' fill='none' stroke='{LINE}' stroke-width='1.5'" + (" stroke-dasharray='6 4'" if dash else "") +
              (f" marker-end='url(#{end})'" if end else "") + (f" marker-start='url(#{start})'" if start else "") + "/>")
    def out(s):
        return (f"<svg xmlns='http://www.w3.org/2000/svg' width='{s.w}' height='{s.h}' viewBox='0 0 {s.w} {s.h}' {FONT}><defs>"
          f"<marker id='arrow' viewBox='0 0 10 10' refX='9.5' refY='5' markerWidth='8' markerHeight='8' orient='auto-start-reverse'><path d='M0,0 L10,5 L0,10 z' fill='{LINE}'/></marker>"
          f"<marker id='gen' viewBox='0 0 14 14' refX='13' refY='7' markerWidth='12' markerHeight='12' orient='auto'><path d='M1,1 L13,7 L1,13 z' fill='#fff' stroke='{LINE}' stroke-width='1.5'/></marker>"
          f"<marker id='open' viewBox='0 0 12 12' refX='11' refY='6' markerWidth='10' markerHeight='10' orient='auto'><path d='M1,1 L11,6 L1,11' fill='none' stroke='{LINE}' stroke-width='1.6'/></marker>"
          f"</defs><rect width='100%' height='100%' fill='#fff'/>{''.join(s.b)}{''.join(s.top)}</svg>")

UC = {1:"Register",2:"Log in",3:"Browse exercise library",4:"Manage profile and settings",5:"Complete onboarding chat",6:"Generate workout plan",
 7:"Manage workout split",8:"Run workout session",9:"Log set",10:"Check exercise form",11:"Chat with AI coach",12:"Log meal",13:"Log recovery and pain",
 14:"View progress",15:"Manage exercise library",16:"Analyze food photo",17:"Change password"}
GUEST, TRAINEE, ADMIN, LLM = [1,2,3], [3,4,5,6,7,8,10,11,12,13,14], [15], [5,6,11,16]

def use_case():
    s = Svg(1240, 1310); order = [1,2,3,4,5,6,7,8,10,11,12,13,14,17]
    rx, ry, cx, cx2 = 135, 25, 470, 830
    pos = {u:(cx, 105 + i*73) for i, u in enumerate(order)}
    pos[15] = (cx, 1215); pos[9] = (cx2-45, pos[8][1]); pos[16] = (cx2, pos[12][1])
    s.rect(290, 20, 720, 1270, "#fff", ACC, 0, 2); s.text(650, 45, "FitMate", 20, weight="bold", fill=ACC)
    A = {"Guest":(110,178), "Trainee":(110,625), "Registered user":(110,1054), "Admin":(110,1215), "LLM API":(1140, pos[8][1]-40)}
    def edge_x(u, tx):  # point on ellipse toward the actor
        x, y = pos[u]; w = 90 if u == 9 else rx; return x + (w if tx > x else -w), y
    for name, us in (("Guest",GUEST),("Trainee",TRAINEE),("Registered user",[17]),("Admin",ADMIN),("LLM API",LLM)):
        ax, ay = A[name]
        for u in us:
            x, y = edge_x(u, ax); s.path([(ax + (26 if ax < x else -58), ay), (x, y)], end=None)
    for u, (x, y) in pos.items():
        s.add(f"<ellipse cx='{x}' cy='{y}' rx='{90 if u == 9 else rx}' ry='{ry}' fill='{FILL}' stroke='{ACC}' stroke-width='1.6'/>")
        s.text(x, y - 8, f"UC-{u:02d}", 11, fill="#64748b"); s.text(x, y + 7, UC[u], 14)
    def rel(a, b, lab, horizontal):
        (x1,y1),(x2,y2) = pos[a], pos[b]
        if horizontal:
            sg = 1 if x2 > x1 else -1; s.path([(x1+sg*rx,y1),(x2-sg*(90 if b == 9 else rx),y2)], "open", True); s.text((x1+x2)/2, y1-11, lab, 12)
        else:
            sg = 1 if y2 > y1 else -1; s.path([(x1,y1+sg*ry),(x2,y2-sg*ry)], "open", True); s.text(x1+8, (y1+y2)/2, lab, 12, "start")
    rel(5,6,"«include»",False); rel(8,9,"«include»",True); rel(10,8,"«extend»",False); rel(16,12,"«extend»",True)
    s.path([(110,A["Trainee"][1]+62),(110,A["Registered user"][1]-46)], "gen"); s.path([(110,A["Admin"][1]-46),(110,A["Registered user"][1]+60)], "gen")
    for name,(x,y) in A.items():
        if name == "LLM API":
            s.rect(x-58,y-30,116,60,"#fff",INK); s.text(x,y-10,"«system»",12); s.text(x,y+9,"LLM API",15,weight="bold")
        else:
            s.add(f"<g fill='#fff' stroke='{INK}' stroke-width='2'><circle cx='{x}' cy='{y-32}' r='11'/><path fill='none' d='M{x},{y-21} V{y+8} M{x-20},{y-10} H{x+20} M{x},{y+8} L{x-15},{y+32} M{x},{y+8} L{x+15},{y+32}'/></g>")
            s.text(x, y+48, name, 15, weight="bold")
    return s.out()

# --- DFD -------------------------------------------------------------------------------
STORES = {"D1":"Users and profiles","D2":"Exercises","D3":"Workout splits","D4":"Workout sessions","D5":"Form checks","D6":"Meals","D7":"Chat and memory","D8":"Recovery logs"}
STORE_TABLES = {"D1":["users","profiles","injuries"],"D2":["exercises","muscle_groups","joints","exercise_muscles","exercise_joints"],"D3":["workout_splits","split_days","split_exercises"],
 "D4":["workout_sessions","workout_sets"],"D5":["form_checks","form_check_errors"],"D6":["meals","meal_items"],"D7":["chat_messages","coach_memories"],"D8":["recovery_logs"]}
# process: name, [(entity, in, out)], [(store, read, write)]
DFD = [
 ("Manage\naccounts",[("User","Registration, login\nand profile data","Session token\nand profile"),("Admin","Admin login data","Admin session token")],[("D1","Account and profile","New or changed account")]),
 ("Manage exercise\nlibrary",[("User","Exercise search","Exercise details"),("Admin","Exercise data","Exercise list")],[("D2","Exercises","New or changed exercise")]),
 ("Manage\nworkout plans",[("User","Plan request, decision\nor split changes","Proposed plan"),("LLM API","Draft plan","Profile and\nallowed exercises")],[("D1","Profile, injuries",None),("D2","Exercises",None),("D3","Current split","New or changed split")]),
 ("Track\nworkouts",[("User","Sets\n(weight and reps)","Target weights\nand summary")],[("D3","Planned exercises",None),("D4","Previous sets","Session and sets")]),
 ("Check\nexercise form",[("User","Camera video","Live form\nfeedback")],[("D5",None,"Rep counts and errors")]),
 ("Track\nnutrition",[("User","Meal details\nor photo","Nutrition estimate\nand daily totals"),("LLM API","Food estimate","Food photo")],[("D6","Today's meals","Confirmed meal")]),
 ("Coach\nthe user",[("User","Chat message","Coach reply"),("LLM API","Generated reply","Message\nand context")],[("D1","Profile, injuries","Onboarding answers"),("D4","Recent sessions",None),("D6","Recent meals",None),("D7","History and facts","Messages and facts"),("D8","Recovery score",None)]),
 ("Track recovery\nand progress",[("User","Sleep, water\nand pain reports","Recovery score\nand progress")],[("D1",None,"Reported injury"),("D4","Session history",None),("D5","Form history",None),("D8","Recovery history","Recovery log")]),
]
def entity(s,x,y,w,h,t,dup=False):
    s.rect(x,y,w,h,"#fff7e8","#a16207",0,1.8); s.text(x+w/2,y+h/2,t,15,weight="bold")
    if dup: s.add(f"<path d='M{x},{y+14} L{x+14},{y}' stroke='#a16207' stroke-width='1.8'/>")
def context():
    s = Svg(1240, 670); cx, cy, r = 620, 380, 105
    s.add(f"<circle cx='{cx}' cy='{cy}' r='{r}' fill='{FILL}' stroke='{ACC}' stroke-width='2'/>"); s.text(cx,cy-14,"0",16,fill="#64748b"); s.text(cx,cy+10,"FitMate system",18,weight="bold")
    fl = lambda e,i: [x[i].replace("\n"," ") for p in DFD for x in p[1] if x[0]==e]
    entity(s,30,180,130,400,"User"); entity(s,1080,180,130,400,"LLM API"); entity(s,545,30,150,60,"Admin")
    def box(x,y,items): s.text(x,y,"\n".join(items),13,bg=True)
    s.path([(160,270),(cx-85,cy-62)]); s.path([(cx-85,cy+62),(160,490)])
    box(340,195,fl("User",1)); box(340,570,fl("User",2))
    s.path([(cx+85,cy-62),(1080,270)]); s.path([(1080,490),(cx+85,cy+62)])
    box(890,225,fl("LLM API",2)); box(890,535,fl("LLM API",1))
    s.path([(590,90),(590,cy-r+5)]); s.path([(650,cy-r+5),(650,90)])
    s.text(580,150,"\n".join(fl("Admin",1)),13,"end"); s.text(660,150,"\n".join(fl("Admin",2)),13,"start")
    return s.out()
def dfd1(part):
    procs = list(enumerate(DFD,1))[:4] if part==1 else list(enumerate(DFD,1))[4:]
    row = lambda p: max(len(p[1])*100, len(p[2])*62, 110) + 34
    H = sum(row(p) for _,p in procs) + 20; s = Svg(1240,H); y = 10
    for n,p in procs:
        h = row(p); cy = y + h/2; px, pw, ph = 500, 170, min(h-34, max(100, len(p[2])*62-14, len(p[1])*100-20))
        if n != procs[0][0]: s.add(f"<path d='M20,{y} H1220' stroke='#e2e8f0'/>")
        s.rect(px,cy-ph/2,pw,ph,FILL,ACC,16,2); s.path([(px,cy-ph/2+26),(px+pw,cy-ph/2+26)],None); s.text(px+pw/2,cy-ph/2+14,f"{n}",14,weight="bold",fill=ACC); s.text(px+pw/2,cy+12,p[0],15,weight="bold")
        k = len(p[1]); 
        for i,(e,inn,out) in enumerate(p[1]):
            ey = cy + (i-(k-1)/2)*100; entity(s,30,ey-34,120,68,e,True)
            s.path([(150,ey-17),(px,ey-17)]); s.path([(px,ey+19),(150,ey+19)])
            s.text(325,ey-17,inn,12.5,bg=True); s.text(325,ey+19,out,12.5,bg=True)
        k = len(p[2])
        for i,(d,rd,wr) in enumerate(p[2]):
            dy = cy + (i-(k-1)/2)*62; x=960
            s.add(f"<path d='M1210,{dy-20} H{x} V{dy+20} H1210 M{x+42},{dy-20} V{dy+20}' fill='none' stroke='#166534' stroke-width='1.8'/>"); s.text(x+21,dy,d,13,weight="bold",fill="#166534"); s.text(x+54,dy,STORES[d],14,"start")
            both = rd and wr
            if rd: yy = dy-10 if both else dy; s.path([(x,yy),(px+pw,yy)]); s.text(815,yy,rd,12.5,bg=True)
            if wr: yy = dy+11 if both else dy; s.path([(px+pw,yy),(x,yy)]); s.text(815,yy,wr,12.5,bg=True)
        y += h
    return s.out()

# --- activity with swimlanes --------------------------------------------------------------
def swim(lanes, nodes, edges, rows, rh=86):
    W = sum(w for _,w in lanes)+20; s = Svg(W, rows*rh+70); xs=[]; x=10
    for t,w in lanes:
        s.rect(x,10,w,rows*rh+50,"#fff","#94a3b8"); s.rect(x,10,w,34,"#e2e8f0","#94a3b8"); s.text(x+w/2,27,t,15,weight="bold"); xs.append(x+w/2); x+=w
    P={}
    for i,(l,r,k,t,*dx) in nodes.items():
        P[i]=(xs[l]+(dx[0] if dx else 0), 44+rh*r+rh/2, *{"act":(105,25),"dec":(92,34),"start":(12,12),"end":(14,14)}[k])
    for e in edges:
        a,b,lab,mode=e[:4]; xa,ya,wa,ha=P[a]; xb,yb,wb,hb=P[b]
        if mode=="v": pts=[(xa,ya+ha),(xb,yb-hb)]
        elif mode=="h": g=1 if xb>xa else -1; pts=[(xa+g*wa,ya),(xb-g*wb,yb)]
        elif mode=="hv": g=1 if xb>xa else -1; pts=[(xa+g*wa,ya),(xb,ya),(xb,yb-hb)]
        elif mode=="vh": g=1 if xb>xa else -1; pts=[(xa,ya+ha),(xa,yb),(xb-g*wb,yb)]
        elif mode=="mid": m=ya+ha+(yb-hb-ya-ha)/2; pts=[(xa,ya+ha),(xa,m),(xb,m),(xb,yb-hb)]
        else: g=-1 if mode[0]=="left" else 1; X=mode[1]; pts=[(xa+g*wa,ya),(X,ya),(X,yb),(xb+g*wb,yb)]
        s.path(pts)
        if lab:
            (x1,y1),(x2,y2)=pts[0],pts[1]
            if y1==y2: s.text(x1+(24 if x2>x1 else -24),y1-10,lab,13,weight="bold")
            else: s.text(x1+8,y1+12,lab,13,"start",weight="bold")
    for i,(l,r,k,t,*_) in nodes.items():
        x,y,w,h=P[i]
        if k=="act": s.rect(x-w,y-h,2*w,2*h,FILL,ACC,12,1.6); s.text(x,y,t,13)
        elif k=="dec": s.add(f"<path d='M{x-w},{y} L{x},{y-h} L{x+w},{y} L{x},{y+h} z' fill='#fff7e8' stroke='#a16207' stroke-width='1.6'/>"); s.text(x,y,t,13)
        elif k=="start": s.add(f"<circle cx='{x}' cy='{y}' r='12' fill='{INK}'/>")
        else: s.add(f"<circle cx='{x}' cy='{y}' r='14' fill='#fff' stroke='{INK}' stroke-width='2'/><circle cx='{x}' cy='{y}' r='8' fill='{INK}'/>")
    return s.out()
def act_plan():
    N={"s":(0,0,"start",""),"a":(0,1,"act","Ask for a workout plan"),"b":(1,1,"act","Load profile, active injuries\nand exercise library",-60),
     "c":(1,2,"act","Remove exercises that load\nan injured joint",-60),"d":(1,3,"act","Send profile and\nallowed exercises",-60),"e":(2,3,"act","Create draft plan"),
     "f":(1,4,"dec","Valid plan\nreceived?",-60),"g":(1,5,"act","Build rule-based plan",120),"h":(1,6,"act","Save plan as a draft split",-60),
     "i":(0,6,"act","Review the plan"),"j":(0,7,"dec","Approve?"),"k":(1,7,"act","Archive the old active split\nand activate this one",-60),"l":(1,8,"act","Delete the draft split",-60),"z":(1,9,"end","",-60)}
    E=[("s","a","","v"),("a","b","","h"),("b","c","","v"),("c","d","","v"),("d","e","","h"),("e","f","","mid"),("f","h","Yes","v"),("f","g","No","hv"),("g","h","","vh"),
     ("h","i","","h"),("i","j","","v"),("j","k","Yes","h"),("j","l","No","vh"),("l","z","","v"),("k","z","",("right",620))]
    return swim([("Trainee",260),("FitMate system",500),("LLM API",260)],N,E,10)
def act_session():
    N={"s":(0,0,"start",""),"a":(0,1,"act","Choose a split day\nor an empty session"),"b":(1,1,"act","Start session and show\ntarget weights"),
     "c":(0,2,"dec","Use form\ncheck?"),"d":(1,2,"act","Open camera, then count\nand judge each rep"),"e":(1,3,"act","Save form check result"),"f":(0,3,"act","Perform the set"),
     "g":(0,4,"act","Enter weight and reps"),"h":(1,4,"act","Check for a personal\nrecord and save set"),"i":(1,5,"act","Start rest timer"),"j":(0,5,"dec","Another\nset?"),
     "k":(0,6,"act","Finish session"),"l":(1,6,"act","Mark session completed\nand show summary"),"z":(1,7,"end","")}
    E=[("s","a","","v"),("a","b","","h"),("b","c","","mid"),("c","d","Yes","h"),("c","f","No","v"),("d","e","","v"),("e","g","","mid"),("f","g","","v"),
     ("g","h","","h"),("h","i","","v"),("i","j","","h"),("j","c","Yes",("left",40)),("j","k","No","v"),("k","l","","h"),("l","z","","v")]
    return swim([("Trainee",400),("FitMate app",400)],N,E,8,92)

PLAN=[("Planning and requirements",1,2),("System design and diagrams",2,4),("Accounts, profile, exercise library",4,6),("Splits and workout logging",6,8),("Form check (squat, then other exercises)",5,11),
 ("AI coach, onboarding, plan generation",8,11),("Nutrition and recovery",11,13),("Integration and system testing",13,15),("User testing and fixes",14,15),("Documentation and presentation",14,16)]
def gantt():
    L,W,rh=330,54,42; s=Svg(L+16*W+20,len(PLAN)*rh+70)
    for w in range(16):
        s.rect(L+w*W,10,W,32,"#e2e8f0","#94a3b8",0,1); s.text(L+w*W+W/2,26,f"W{w+1}",13,weight="bold")
    for i,(n,a,b) in enumerate(PLAN):
        y=42+i*rh; s.rect(10,y,L-10+16*W,rh,"#fff" if i%2 else "#f8fafc","#e2e8f0",0,1); s.text(20,y+rh/2,n,14,"start")
        s.rect(L+(a-1)*W+3,y+9,(b-a+1)*W-6,rh-18,ACC,ACC,5)
    for w in range(1,16): s.add(f"<path d='M{L+w*W},42 V{42+len(PLAN)*rh}' stroke='#cbd5e1' stroke-width='1' opacity='.6'/>")
    return s.out()
