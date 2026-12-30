"""Flowcharts, life cycles, architecture, navigation and sequence diagrams on fixed grids, so text stays large on A4."""
import re
from shapes import Svg, INK, LINE, FILL, ACC
HALF = dict(term=(75,19), proc=(105,25), io=(104,25), dec=(108,35), small=(82,23), store=(100,28), sq=(95,27))
def draw(W, rows, rh, nodes, edges, frames=(), pad=12):
    s = Svg(W, rows*rh + 2*pad); P = {}
    Y = lambda r: pad + rh*r + rh/2
    for x0, r0, x1, r1, t in frames:
        s.rect(x0, Y(r0)-rh/2+4, x1-x0, (r1-r0+1)*rh-8, "#f8fafc", "#94a3b8", 8, 1.3); s.text(x0+10, Y(r0)-rh/2+18, t, 13, "start", "bold", "#475569")
    for i, (x, r, k, t) in nodes.items(): P[i] = (x, Y(r), *HALF[k])
    for e in edges:
        a, b, lab, m = e[:4]; dash = len(e) > 4; xa, ya, wa, ha = P[a]; xb, yb, wb, hb = P[b]; g = 1 if xb > xa else -1; at = None
        if m == "v": q = [(xa,ya+ha),(xb,yb-hb)]
        elif m == "^": q = [(xa,ya-ha),(xb,yb+hb)]
        elif m == "h": q = [(xa+g*wa,ya),(xb-g*wb,yb)]
        elif m == "hv": q = [(xa+g*wa,ya),(xb,ya),(xb,yb-hb)]
        elif m == "h^": q = [(xa+g*wa,ya),(xb,ya),(xb,yb+hb)]
        elif m == "vh": q = [(xa,ya+ha),(xa,yb),(xb-g*wb,yb)]
        elif m == "^h": q = [(xa,ya-ha),(xa,yb),(xb-g*wb,yb)]
        elif m == "mid": c = (ya+ha+yb-hb)/2; q = [(xa,ya+ha),(xa,c),(xb,c),(xb,yb-hb)]; at = (xb+6, yb-hb-13)
        elif m == "fan": c = (xa+wa+xb-wb)/2; q = [(xa+wa,ya),(c,ya),(c,yb),(xb-wb,yb)]
        elif m[0] == "off": q = [(xa+m[1],ya+ha),(xb+m[1],yb-hb)] if yb > ya else [(xa+m[1],ya-ha),(xb+m[1],yb+hb)]
        else: g = -1 if m[0] == "left" else 1; q = [(xa+g*wa,ya),(m[1],ya),(m[1],yb),(xb+g*wb,yb)]
        s.path(q, dash=dash)
        if lab:
            (x1,y1),(x2,y2) = q[:2]
            if at: s.text(*at, lab, 12.5, "start", bg=True)
            elif m[0] == "off": s.text(x1+(8 if m[1] > 0 else -8), (y1+y2)/2, lab, 13, "start" if m[1] > 0 else "end")
            elif y1 == y2 and len(lab) > 7: s.text((x1+x2)/2, y1-12-8*lab.count(chr(10)), lab, 13)
            elif y1 == y2: s.text(x1+(20 if x2 > x1 else -20), y1-10, lab, 13.5, weight="bold")
            else: s.text(x1+8, y1+(11 if y2 > y1 else -11), lab, 13.5, "start", weight="bold")
    for i, (x, r, k, t) in nodes.items():
        x, y, w, h = P[i]
        if k == "term": s.rect(x-w,y-h,2*w,2*h,"#e2e8f0",INK,h,1.6)
        elif k == "io": w += 8; s.add(f"<path d='M{x-w+16},{y-h} H{x+w} L{x+w-16},{y+h} H{x-w} z' fill='#ecfdf5' stroke='#166534' stroke-width='1.6'/>")
        elif k == "dec": s.add(f"<path d='M{x-w},{y} L{x},{y-h} L{x+w},{y} L{x},{y+h} z' fill='#fff7e8' stroke='#a16207' stroke-width='1.6'/>")
        elif k == "store": s.add(f"<path d='M{x-w},{y-h+7} a{w},7 0 0 1 {2*w},0 V{y+h-7} a{w},7 0 0 1 {-2*w},0 z M{x-w},{y-h+7} a{w},7 0 0 0 {2*w},0' fill='#ecfdf5' stroke='#166534' stroke-width='1.6'/>")
        else: s.rect(x-w,y-h,2*w,2*h,FILL,ACC,4,1.6)
        s.text(x, y+(4 if k == "store" else 0), t, 13.5)
    return s.out()

def flow_system():
    c = 605
    N = dict(a=(c,0,"term","Start"),b=(c,1,"proc","Open FitMate"),d=(c,2,"dec","Logged in?"),e=(900,2,"io","Register or log in"),f=(c,3,"dec","Admin?"),
      g=(250,3,"proc","Manage exercise\nlibrary"),h=(c,4,"dec","Onboarding\ncompleted?"),i=(900,4,"proc","Complete\nonboarding chat"),j=(900,5,"proc","Review and decide\non starter plan"),
      k=(c,6,"io","Show Home screen"),l=(c,7,"dec","Choose an\nactivity"),m1=(130,8.5,"proc","Run workout\nsession"),m2=(367,8.5,"proc","Chat with\nAI coach"),m3=(c,8.5,"proc","Log meal"),
      m4=(843,8.5,"proc","Log recovery\nand pain"),m5=(1080,8.5,"proc","View progress"),n=(c,10,"dec","Continue?"),z=(c,11.2,"term","End"))
    E = [("a","b","","v"),("b","d","","v"),("d","e","No","h"),("d","f","Yes","v"),("e","f","","vh"),("f","g","Yes","h"),("f","h","No","v"),("h","i","No","h"),("i","j","","v"),("h","k","Yes","v"),("j","k","","vh"),("k","l","","v")]
    for x, t in zip(("m1","m2","m3","m4","m5"),("Workout","Coach","Nutrition","Recovery","Progress")): E += [("l",x,t,"mid"),(x,"n","","mid")]
    E += [("n","k","Yes",("right",1205)),("n","z","No","v"),("g","z","",("left",10))]
    return draw(1220, 12, 88, N, E)
def flow_login():
    N = dict(a=(700,0,"term","Start"),b=(700,1,"dec","Has an account?"),c=(410,2,"io","Enter name, email\nand password"),d=(410,3,"dec","Data valid and\nemail unused?"),e=(130,3,"io","Show the problem"),
      f=(410,4,"proc","Hash password, create\nuser and profile"),g=(700,5,"io","Enter email\nand password"),h=(700,6,"dec","Email and\npassword correct?"),i=(990,6,"io","Show: wrong email\nor password"),j=(700,7,"proc","Create session token"),k=(700,8,"io","Open the app"),z=(700,9,"term","End"))
    E = [("a","b","","v"),("b","c","No","hv"),("b","g","Yes","v"),("c","d","","v"),("d","e","No","h"),("e","c","","^h"),("d","f","Yes","v"),("f","g","","vh"),("g","h","","v"),("h","i","No","h"),("i","g","","^h"),("h","j","Yes","v"),("j","k","","v"),("k","z","","v")]
    return draw(1120, 10, 98, N, E)
def flow_plan():
    c, r = 340, 680
    N = dict(a=(c,0,"term","Start"),b=(c,1,"io","Read profile, active\ninjuries and exercises"),d=(c,2,"proc","Remove exercises that\nload an injured joint"),e=(c,3,"proc","Ask LLM API for\na draft plan"),f=(c,4,"dec","Reply received\nand plan valid?"),g=(r,4,"proc","Build rule-based plan"),
      h=(c,5,"proc","Save plan as\na draft split"),i=(c,6,"io","Show the plan\nto the trainee"),j=(c,7,"dec","Approved?"),k=(r,7,"proc","Delete the draft split"),l=(c,8,"proc","Archive the current\nactive split, if any"),m=(c,9,"proc","Activate the new split"),z=(c,10,"term","End"))
    E = [("a","b","","v"),("b","d","","v"),("d","e","","v"),("e","f","","v"),("f","g","No","h"),("f","h","Yes","v"),("g","h","","vh"),("h","i","","v"),("i","j","","v"),("j","k","No","h"),("j","l","Yes","v"),("l","m","","v"),("m","z","","v"),("k","z","","vh")]
    return draw(880, 11, 94, N, E)
def flow_workout():
    c, r = 380, 720
    N = dict(a=(c,0,"term","Start"),b=(c,1,"io","Choose a split day\nor an empty session"),d=(c,2,"proc","Create session with\nstatus in_progress"),e=(c,3,"io","Show exercise\nand target weight"),f=(c,4,"io","Enter weight\nand reps"),g=(c,5,"dec","Values valid?"),
      h=(c,7,"proc","Save set"),i=(c,6,"dec","Personal record?\n(BR-2)"),j=(r,6,"proc","Mark set as PR\nand celebrate"),k=(c,8,"proc","Start rest timer"),l=(c,9,"dec","Another set?"),m=(c,10,"dec","Keep the session?"),n=(r,10,"proc","Set status to\ndiscarded"),
      o=(c,11,"proc","Set status to\ncompleted"),p=(c,12,"io","Show total volume\nand PRs"),z=(c,13,"term","End"))
    E = [("a","b","","v"),("b","d","","v"),("d","e","","v"),("e","f","","v"),("f","g","","v"),("g","f","No",("left",190)),("g","i","Yes","v"),("i","j","Yes","h"),("j","h","","vh"),("i","h","No","v"),("h","k","","v"),("k","l","","v"),("l","e","Yes",("left",90)),
      ("l","m","No","v"),("m","n","No","h"),("m","o","Yes","v"),("o","p","","v"),("p","z","","v"),("n","z","","vh")]
    return draw(900, 14, 88, N, E)
def flow_form():
    l, c, r, X = 125, 480, 830, 990
    N = dict(a=(c,0,"term","Start"),b=(c,1,"io","Ask for camera\npermission"),d=(c,2,"dec","Allowed?"),e=(l,2,"io","Show how to allow\nthe camera"),f=(c,3,"io","Read next\ncamera frame"),g=(c,4,"proc","Detect body landmarks"),h=(c,5,"dec","Hips, knees and\nankles visible?"),i=(r,5,"io","Show: move back"),
      j=(c,6,"proc","Calculate leg fold\nand update the rep"),k=(c,7,"dec","Rep finished?"),m=(r,7,"io","Show live hint"),n=(c,8,"proc","Check knee position\nand depth (BR-4)"),o=(c,9,"dec","Any error?"),p=(r,9,"io","Count as incorrect\nand name the error"),
      q=(c,10,"dec","Facing the\ncamera?"),s=(r,10,"io","Not judged. Show:\nturn to the camera"),t=(c,11,"io","Count as correct\nand show it"),u=(c,12,"dec","Trainee stopped?"),v=(c,13,"proc","Save rep counts\nand errors"),w=(c,14,"io","Show result"),z=(c,15,"term","End"))
    E = [("a","b","","v"),("b","d","","v"),("d","e","No","h"),("d","f","Yes","v"),("f","g","","v"),("g","h","","v"),("h","i","No","h"),("h","j","Yes","v"),("j","k","","v"),("k","m","No","h"),("k","n","Yes","v"),("n","o","","v"),("o","p","Yes","h"),("o","q","No","v"),("q","s","No","h"),("q","t","Yes","v"),("t","u","","v")]
    E += [(x,"u","",("right",X)) for x in "imps"] + [("u","f","No",("left",295)),("u","v","Yes","v"),("v","w","","v"),("w","z","","v"),("e","z","","vh")]
    return draw(1020, 16, 86, N, E)
def flow_meal():
    l, c, r = 220, 560, 890
    N = dict(a=(c,0,"term","Start"),b=(c,1,"dec","Log by photo?"),d=(c,2,"io","Take or choose\na photo"),e=(c,3,"proc","Ask LLM API to estimate\nfoods and macros"),f=(c,4,"dec","Estimate received?"),g=(l,4,"io","Show: enter the\nmeal manually"),h=(l,5,"io","Enter foods\nand quantities"),i=(c,5,"io","Show foods,\nquantities and macros"),
      j=(c,6,"dec","Trainee confirms?"),k=(r,6,"io","Change values"),m=(c,7,"proc","Save meal\nand its items"),n=(c,8,"io","Show daily totals"),z=(c,9,"term","End"))
    E = [("a","b","","v"),("b","d","Yes","v"),("b","h","No",("left",50)),("d","e","","v"),("e","f","","v"),("f","g","No","h"),("g","h","","v"),("h","i","","h"),("f","i","Yes","v"),("i","j","","v"),("j","k","Edit","h"),("k","i","","^h"),("j","m","Yes","v"),("m","n","","v"),("n","z","","v"),("j","z","Cancel",("left",380))]
    # the manual path enters the left side of its target, not the usual outer side
    return draw(1030, 10, 98, N, [e for e in E if e[:2] not in (("b","h"),("j","z"))], pad=12).replace("</svg>", _side([(c-108,1),(50,1),(50,5),(l-104,5)],"No",98)+_side([(c-108,6),(370,6),(370,9),(c-75,9)],"Cancel",98)+"</svg>")
def _side(pts, lab, rh, pad=12):
    q = [(x, pad+rh*r+rh/2) for x, r in pts]; s = Svg(1,1); s.path(q); s.text(q[0][0]-(20 if len(lab) < 5 else 34), q[0][1]-10, lab, 13.5, weight="bold"); return "".join(s.b)

def sdlc():
    c = 420
    N = {str(i):(c,r,k,t) for i,(r,k,t) in enumerate([(0,"proc","1. Planning"),(1,"proc","2. Requirements"),(2,"proc","3. Design"),(3.3,"proc","4. Build"),(4.3,"proc","5. Test"),(5.3,"dec","Accepted?"),(6.3,"dec","More modules?"),(7.6,"proc","6. System testing"),(8.6,"dec","Problem found?"),(9.6,"proc","7. Deployment"),(10.6,"proc","8. Maintenance")])}
    E = [(str(i),str(i+1),{5:"Yes",6:"No",8:"No"}.get(i,""),"v") for i in range(10)] + [("5","3","No",("left",250)),("6","3","Yes",("left",170)),("8","3","Yes",("right",640)),("10","1","New requirement",("right",760),1)]
    return draw(800, 12, 84, N, E, [(120,3.1,570,6.55,"Repeated for each module")])
def user_life():
    N = dict(v=(110,1,"term","Visitor"),r=(420,1,"proc","Registered"),o=(730,1,"proc","Onboarded"),a=(1070,1,"proc","Active"),i=(1070,3,"proc","Inactive"),d=(420,4.6,"term","Deleted"),x=(420,3.25,"small",""))
    E = [("v","r","registers","h"),("r","o","completes\nonboarding","h"),("o","a","completes\nfirst session","h"),("a","i","no session\nfor 14 days",("off",-40)),("i","a","completes\na session",("off",40))]
    s = draw(1240, 5.3, 96, {k:v for k,v in N.items() if k != "x"}, E, [(290,0.1,1225,3.4,"Account exists")])
    q = Svg(1,1); y0 = 12+96*3.4+96-4; y1 = 12+96*4.6+48-19; q.path([(420,y0-0),(420,y1)]); q.text(432,(y0+y1)/2,"deletes the account (from any of these stages)",13,"start"); return s.replace("</svg>","".join(q.b)+"</svg>")
def training_cycle():
    N = dict(p=(140,0,"proc","Plan\nsplit and target weights"),t=(540,0,"proc","Train\nsets and form check"),f=(940,0,"proc","Fuel and recover\nmeals, sleep, water, pain"),r=(940,1.4,"proc","Review\nprogress, coach advice"),j=(140,1.4,"proc","Adjust\nnew weights or new plan"))
    return draw(1080, 3, 100, N, [("p","t","","h"),("t","f","","h"),("f","r","","v"),("r","j","","h"),("j","p","","^")])
def ml_pipeline():
    N = dict(a=(130,0,"store","Exercise dataset and\nrecorded videos"),b=(420,0,"proc","Extract landmarks\n(MediaPipe Pose)"),c=(710,0,"proc","Calculate features\n(angles and widths)"),d=(1000,0,"proc","Train\nRandom Forest"),e=(1000,1.2,"dec","Good on people\nnot in training?"),f=(710,1.2,"proc","Add data\nor adjust"),g=(1000,2.4,"proc","Export model.json"),h=(710,2.4,"proc","Load in the browser"))
    return draw(1130, 3.5, 104, N, [("a","b","","h"),("b","c","","h"),("c","d","","h"),("d","e","","v"),("e","f","No","h"),("f","a","","h^"),("e","g","Yes","v"),("g","h","","h")])
def navigation():
    A,B,C,D,E_,F = 100,320,545,790,1010,1210
    sm = lambda x,r,t: (x,r,"small",t)
    N = dict(op=(A,1,"term","Open app"),lg=sm(A,2,"Log in"),rg=sm(A,3,"Register"),ob=sm(B,0,"Onboarding chat"),pp=sm(B,1,"Plan proposal"),ad=sm(B,3,"Manage exercise\nlibrary (admin)"),
      hm=sm(C,1,"Home"),wk=sm(C,4,"Workout"),co=sm(C,6.5,"Coach"),nu=sm(C,7.5,"Nutrition"),pr=sm(C,8.5,"Profile"),rc=sm(D,0,"Recovery\nand pain"),pg=sm(D,1,"Progress"),p2=sm(D,2,"Plan proposal"),sb=sm(D,3,"Split builder"),el=sm(D,4,"Exercise library\n(also for guests)"),
      se=sm(D,5,"Workout session"),ed=sm(E_,4,"Exercise details"),fm=sm(F,4,"Form check"),su=sm(E_,6,"Session summary"),ml=sm(D,7.5,"Log meal"),cf=sm(E_,7.5,"Confirm meal"),sx=sm(D,8.5,"Settings"))
    E = [("op","lg","","v"),("lg","rg","",("off",-20)),("rg","lg","",("off",20)),("lg","ob","","fan"),("ob","pp","","v"),("pp","hm","","h"),("lg","hm","","fan"),("lg","ad","","fan"),("hm","rc","","fan"),("hm","pg","","h")]
    E += [("wk",x,"","fan") for x in ("p2","sb","se")] + [("wk","el","","h"),("sb","el","","v"),("el","ed","","h"),("ed","fm","","h"),("se","fm","","h^"),("se","su","","fan"),("nu","ml","","h"),("ml","cf","","h"),("pr","sx","","h")]
    # log in to Home runs in the free lane beside the Home tab
    s = draw(1310, 9.5, 74, N, [e for e in E if e[:2] != ("lg","hm")], [(C-100,0.2,C+100,8.6,"Main tabs")])
    Y = lambda r: 12+74*r+37
    q = Svg(1,1); q.path([(A+82,Y(2)),(428,Y(2)),(428,Y(1)+10),(C-82,Y(1)+10)]); return s.replace("</svg>","".join(q.b)+"</svg>")
def architecture():
    s = Svg(1240, 500)
    def fr(x,y,w,h,t): s.rect(x,y,w,h,"#f8fafc","#94a3b8",8,1.3); s.text(x+w/2,y+18,t,14,weight="bold",fill="#475569")
    def bx(x,y,w,h,t,sub=""): s.rect(x,y,w,h,FILL,ACC,4,1.6); s.text(x+w/2,y+h/2-(sub.count("\n")*8+10 if sub else 0),t,14.5,weight="bold"); sub and s.text(x+w/2,y+h/2+12,sub,13)
    def st(x,y,w,h,t,sub): s.add(f"<path d='M{x},{y+9} a{w/2},9 0 0 1 {w},0 V{y+h-9} a{w/2},9 0 0 1 {-w},0 z M{x},{y+9} a{w/2},9 0 0 0 {w},0' fill='#ecfdf5' stroke='#166534' stroke-width='1.6'/>"); s.text(x+w/2,y+h/2-4,t,14.5,weight="bold"); s.text(x+w/2,y+h/2+15,sub,13)
    fr(130,20,270,380,"User device: browser (PWA)"); fr(540,20,370,380,"Server (Python, Flask)"); fr(1000,20,225,270,"Data")
    bx(155,75,220,90,"Web interface","HTML, CSS, JavaScript"); bx(155,265,220,100,"Form check module","MediaPipe Pose,\nRandom Forest")
    bx(560,75,140,90,"REST API",""); bx(560,265,140,100,"Chat gateway","Flask-SocketIO"); bx(760,75,130,290,"Services","auth, plans,\nworkouts,\nnutrition, coach,\nrecovery,\nprogress")
    st(1020,60,185,90,"SQL Server","20 tables"); st(1020,180,185,90,"File storage","food photos"); s.rect(1000,325,225,75,"#fff7e8","#a16207",0,1.8); s.text(1112,353,"Gemini API",14.5,weight="bold"); s.text(1112,376,"external service",13)
    s.add(f"<g fill='#fff' stroke='{INK}' stroke-width='2'><circle cx='50' cy='88' r='11'/><path fill='none' d='M50,99 V128 M30,110 H70 M50,128 L35,152 M50,128 L65,152'/></g>"); s.text(50,170,"User",14.5,weight="bold")
    two = lambda q: s.path(q, start="arrow")
    two([(82,120),(155,120)]); two([(265,165),(265,265)]); s.text(275,215,"video frames,\nfeedback",13,"start")
    two([(375,105),(560,105)]); s.text(470,92,"HTTPS, JSON",13,bg=True); two([(375,140),(430,140),(430,315),(560,315)]); s.text(480,302,"WebSocket",13,bg=True)
    two([(700,120),(760,120)]); two([(700,315),(760,315)]); two([(890,105),(1020,105)]); two([(890,225),(1020,225)]); two([(890,350),(1000,350)]); s.text(955,337,"HTTPS",13,bg=True)
    return s.out()

def sequence(src):
    """Renders the subset of Mermaid sequence syntax used in figs.py."""
    parts, ev = [], []
    for ln in src.replace("\\n","\n").split("\n")[1:]:
        ln = ln.strip()
        if m := re.match(r"(actor|participant) (\w+) as (.+)", ln): parts.append((m[2], m[3], m[1]))
        elif m := re.match(r"(\w+)(--?>>)(\w+): (.+)", ln): ev.append(("msg", m[1], m[3], m[4], m[2] == "-->>"))
        elif m := re.match(r"Note over (\w+),(\w+): (.+)", ln): ev.append(("note", m[1], m[2], m[3]))
        elif m := re.match(r"(loop|alt|opt) (.+)", ln): ev.append(("open", m[1], m[2]))
        elif ln.startswith("else"): ev.append(("else", ln[5:]))
        elif ln == "end": ev.append(("close",))
        elif ln and ln != "autonumber": raise SystemExit("sequence: cannot read " + ln)
    ix = {p[0]:i for i,p in enumerate(parts)}; n = len(parts); tw = lambda t: len(t)*7.0; gap = [165]*(n-1)
    for e in ev:
        if e[0] == "msg":
            a, b = sorted((ix[e[1]], ix[e[2]]))
            if a == b:
                if a < n-1: gap[a] = max(gap[a], tw(e[3])+75)
            else:
                need = tw(e[3])+48; have = sum(gap[a:b])
                if need > have:
                    for k in range(a,b): gap[k] += (need-have)/(b-a)
    for e in ev:  # a condition has to fit before the next lifeline
        if e[0] in ("open","else") and n > 1: gap[0] = max(gap[0], tw(e[-1])+50)
    x = [90]
    for g in gap: x.append(x[-1]+g)
    acts = [[] for _ in parts]; bw = 6  # activation bars: [top, bottom, has sent something, has returned]
    W = int(x[-1]+100); y = 84; stack = []; body = Svg(1,1); num = 0; under = Svg(1,1)
    for e in ev:
        if e[0] == "msg":
            num += 1; a, b = ix[e[1]], ix[e[2]]; y += 42
            for f in stack: f["lo"] = min(f["lo"],a,b); f["hi"] = max(f["hi"],a,b); f["self"] = max(f["self"], x[a]+tw(e[3])+60 if a == b else 0)
            if a == b:
                body.path([(x[a],y-8),(x[a]+34,y-8),(x[a]+34,y+12),(x[a]+bw+1,y+12)]); body.text(x[a]+42,y+2,e[3],13.5,"start",bg=True); num_y = y-8; y += 12
            else:
                g = 1 if b > a else -1; body.path([(x[a],y),(x[b]-g*(bw+1),y)],dash=e[4]); body.text((x[a]+x[b])/2+g*6,y-12,e[3],13.5,bg=True); num_y = y
            A, B = acts[a], acts[b]
            if a != b and not e[4] and (not B or B[-1][3] or not B[-1][2]): B.append([y,y,False,False])  # a new call starts a new bar
            for q in (A, B):
                if q: q[-1][1] = y
            if A: A[-1][2] = True; A[-1][3] = a != b and e[4]
            body.top.append(f"<circle cx='{x[a]}' cy='{num_y}' r='10' fill='{ACC}'/>"); body.top.append(f"<text x='{x[a]}' y='{num_y}' font-size='11' fill='#fff' font-weight='bold' text-anchor='middle' dominant-baseline='central'>{num}</text>")
        elif e[0] == "note":
            y += 16; a, b = ix[e[1]], ix[e[2]]; body.top.append(f"<rect x='{x[a]-30}' y='{y}' width='{x[b]-x[a]+60}' height='28' fill='#fff7e8' stroke='#a16207'/>"); body.top.append(f"<text x='{(x[a]+x[b])/2}' y='{y+14}' font-size='13' text-anchor='middle' dominant-baseline='central' fill='{INK}'>{e[3]}</text>"); y += 30
        elif e[0] == "open": y += 22; stack.append(dict(y=y,k=e[1],c=e[2],lo=99,hi=0,self=0,el=[],d=len(stack))); y += 24
        elif e[0] == "else": y += 24; stack[-1]["el"].append((y,e[1])); y += 20
        else:
            f = stack.pop(); y += 20; ins = 24-7*f["d"]; x0 = x[f["lo"]]-ins; x1 = max(x[f["hi"]]+ins, f["self"], x0+tw(f["c"])+80)
            under.add(f"<rect x='{x0}' y='{f['y']}' width='{x1-x0}' height='{y-f['y']}' fill='none' stroke='#64748b' stroke-width='1.3'/>")
            body.top.append(f"<path d='M{x0},{f['y']} h46 v14 l-8,8 h-38 z' fill='#e2e8f0' stroke='#64748b'/><text x='{x0+21}' y='{f['y']+11}' font-size='12.5' font-weight='bold' text-anchor='middle' dominant-baseline='central' fill='{INK}'>{f['k']}</text>")
            body.text(x0+56,f["y"]+12,f"[{f['c']}]",13,"start")
            for ey, c in f["el"]: under.add(f"<path d='M{x0},{ey} H{x1}' stroke='#64748b' stroke-dasharray='6 4'/>"); body.text(x0+56,ey+13,f"[{c}]",13,"start")
            W = max(W, int(x1+20)); y += 4
    H = int(y+44); s = Svg(W,H)
    for i,(k,t,kind) in enumerate(parts):
        s.add(f"<path d='M{x[i]},72 V{H-14}' stroke='#94a3b8' stroke-width='1.5' stroke-dasharray='5 4'/>")
        for top, bot, *_ in ([(100, H-24)] if kind == "actor" else acts[i]): s.rect(x[i]-bw, top-4, 2*bw, max(bot-top,14)+8, "#cfe0f5", ACC, 0, 1.2)
        if kind == "actor": s.add(f"<g fill='#fff' stroke='{INK}' stroke-width='1.8'><circle cx='{x[i]}' cy='16' r='8'/><path fill='none' d='M{x[i]},24 V42 M{x[i]-14},31 H{x[i]+14} M{x[i]},42 L{x[i]-10},55 M{x[i]},42 L{x[i]+10},55'/></g>"); s.text(x[i],65,t,14,weight="bold")
        else: w = max(66, tw(t)/2+14); s.rect(x[i]-w,24,2*w,46,FILL,ACC,4,1.6); s.text(x[i],47,t,14,weight="bold")
    s.b += under.b + body.b; s.top = body.top; return s.out()
