import base64, json, os, re, subprocess, sys, concurrent.futures as cf
from pathlib import Path
sys.dont_write_bytecode = True
import schema, shapes, figs, docs, grid
S = Path(__file__).resolve().parent; R = S.parent; IMG = R/"images"; IMG.mkdir(exist_ok=True); W = S/"_work"; W.mkdir(exist_ok=True)
CH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
MM = os.path.expandvars(r"%LOCALAPPDATA%\npm-cache\_npx\668c188756b835f3\node_modules\@mermaid-js\mermaid-cli\src\cli.js")
(W/"pp.json").write_text(json.dumps(dict(executablePath=CH)))
(W/"mm.json").write_text(json.dumps(dict(theme="base", themeVariables=dict(fontFamily="Arial, Helvetica, sans-serif", fontSize="15px", primaryColor="#eef4fb", primaryBorderColor="#1d4f91", primaryTextColor="#1f2937", lineColor="#475569", useGradient=False, dropShadow="none", edgeLabelBackground="#ffffff", secondaryColor="#fff7e8", tertiaryColor="#f8fafc", noteBkgColor="#fff7e8", noteBorderColor="#a16207"),
  flowchart=dict(curve="linear", nodeSpacing=35, rankSpacing=38), **{"class": dict(hideEmptyMembersBox=True)}, er=dict(layoutDirection="TB"))))
def mer(n):
    (S/"mermaid").mkdir(exist_ok=True); p = S/"mermaid"/f"{n}.mmd"; p.write_text(figs.M[n].replace("\\n", "\n"), encoding="utf-8")
    r = subprocess.run(["node", MM, "-i", str(p), "-o", str(IMG/f"{n}.png"), "-c", str(W/"mm.json"), "-p", str(W/"pp.json"), "-s", "3", "-b", "white"], capture_output=True, text=True, encoding="utf-8")
    return n, r.returncode, (r.stderr or r.stdout)[-600:]
def chrome(*a): subprocess.run([CH, "--headless=new", "--disable-gpu", f"--user-data-dir={W/'cr'}", *a], capture_output=True, timeout=120)
def svg(n, x):
    (S/"svg").mkdir(exist_ok=True); p = S/"svg"/f"{n}.svg"; p.write_text(x, encoding="utf-8"); w, hh = re.search(r"width='([\d.]+)' height='([\d.]+)'", x).groups(); w, hh = round(float(w)), round(float(hh))
    q = W/f"{n}.html"; q.write_text(f"<meta charset=utf-8><body style='margin:0'>{x}", encoding="utf-8")
    chrome("--hide-scrollbars", "--force-device-scale-factor=2.5", f"--window-size={w},{hh}", f"--screenshot={IMG/(n+'.png')}", q.as_uri())
CSS = """@page{size:A4;margin:14mm} @page land{size:A4 landscape;margin:11mm}
body{font:10.5pt/1.45 Arial,Helvetica,sans-serif;color:#1f2937;margin:0} h1{font-size:22pt;margin:0;color:#1d4f91} .sub{margin:2px 0 14px;color:#475569;font-size:11.5pt;border-bottom:2px solid #1d4f91;padding-bottom:8px}
h2{font-size:14pt;color:#1d4f91;margin:16px 0 6px;break-after:avoid} h3{font-size:12pt;margin:14px 0 4px;break-after:avoid} table{border-collapse:collapse;width:100%;margin:6px 0 10px} th,td{border:1px solid #cbd5e1;padding:4px 7px;text-align:left;vertical-align:top} th{background:#e8eff8} tr{break-inside:avoid}
ol,ul{margin:2px 0;padding-left:20px} code{font-family:Consolas,monospace;font-size:9.5pt} .uc{break-inside:avoid} .kv th:first-child,.kv td:first-child{width:92px;font-weight:bold} .kv th:first-child,.kv td:first-child{width:128px} .meta th{width:19%} .meta td{width:31%} .uc+.uc:has(.meta){break-before:page} .uc:has(.meta){font-size:9.8pt} .newpage{break-after:page} .keep{break-inside:avoid} h3:has(+.keep){break-after:avoid} td:empty{height:15pt} .fr td:first-child{white-space:nowrap;font-weight:bold} .db{font-size:9pt} .rules{font-size:9pt;margin-top:0}
figure{margin:0;break-before:page;break-after:page;text-align:center;break-inside:avoid} figure h2{text-align:left;margin:0 0 6px} figure img{max-width:100%;object-fit:contain} figure.land{page:land} figure.land img{max-height:172mm} figure.port img{max-height:250mm}
figure .note{text-align:left;margin:8px 0 0} figure:has(.note).land img{max-height:160mm} figure:has(.note).land.first img{max-height:134mm} figure:has(.note).port img{max-height:240mm}
header+figure{break-before:auto}"""
# documents changed on 30/12/2026: saved with _v2, the first versions stay beside them
V2 = {"01_Requirements","02_Use_Case_Diagram","03_Use_Case_Descriptions","04_Flowcharts","09_Class_Diagrams","10_State_Diagrams","11_Sequence_Diagrams","15_Navigation_Map"}
def pdf(n):
    t, sub, body = docs.D[n]
    body = re.sub(r"</figure>(<p class='note'>.*?</p>)", r"\1</figure>", body)  # a note stays on the page of its figure
    # a document that starts with a figure keeps its title on that first page
    if body.startswith("<figure"):
        cls = re.match(r"<figure class='(\w+)'", body)[1]
        body = body.replace(f"<figure class='{cls}'>", f"<figure class='{cls} first'><h1>{t}</h1><p class='sub'>{sub}</p>", 1); head = ""
    else: head = f"<h1>{t}</h1><p class='sub'>{sub}</p>"
    q = W/f"{n}.html"; body = body.replace("../images/", IMG.as_uri() + "/")
    q.write_text(f"<!doctype html><html lang=en><meta charset=utf-8><title>FitMate: {t}</title><style>{CSS} .first h1,.first .sub{{text-align:left}} figure.land.first img{{max-height:145mm}} figure.port.first img{{max-height:222mm}}</style>{head}{body}", encoding="utf-8")
    chrome("--no-pdf-header-footer", "--allow-file-access-from-files", f"--print-to-pdf={R/(n+('_v2' if n in V2 else '')+'.pdf')}", q.as_uri())
if __name__ == "__main__":
    only = sys.argv[1:]
    names = [n for n in figs.M if not n.startswith("seq_") and (not only or n in only)]
    with cf.ThreadPoolExecutor(4) as ex:
        for n, c, e in ex.map(mer, names):
            if c: print("MERMAID FAIL", n, e)
    X = dict(use_case=shapes.use_case, context=shapes.context, dfd1a=lambda: shapes.dfd1(1), dfd1b=lambda: shapes.dfd1(2), act_plan=shapes.act_plan, act_session=shapes.act_session, gantt=shapes.gantt)
    for n in "flow_system flow_login flow_plan flow_workout flow_form flow_meal sdlc user_life training_cycle ml_pipeline navigation architecture".split(): X[n] = getattr(grid, n)
    for n in figs.M:
        if n.startswith("seq_"): X[n] = lambda n=n: grid.sequence(figs.M[n])
    for n, f in X.items():
        if not only or n in only: svg(n, f())
    (R/"08_Database_Schema.sql").write_text(schema.sql(), encoding="utf-8")
    for n in docs.D: pdf(n)
    print(len(list(IMG.glob("*.png"))), "images", len(list(R.glob("*.pdf"))), "pdfs")
