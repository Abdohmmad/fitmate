"""Build demo/app/body-man.json and body-woman.json from react-native-body-highlighter 3.2.0 (MIT).

    python training/make_body.py <unpacked npm package folder>
"""
import json, re, sys
from pathlib import Path

ASSETS = Path(sys.argv[1]) / "dist" / "assets"
APP = Path(__file__).resolve().parent.parent / "demo" / "app"
FILES = {"man": {"front": ("bodyFront", "60 80 604 1300"), "back": ("bodyBack", "784 80 604 1300")},
         "woman": {"front": ("bodyFemaleFront", "0 0 640 1420"), "back": ("bodyFemaleBack", "830 0 640 1420")}}
NUM = re.compile(r"[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?")


def shorten(path):
    """Round to one decimal. Arc flags may be glued to the next number, so arcs are read one value at a time."""
    out = []
    for cmd, body in re.findall(r"([A-Za-z])([^A-Za-z]*)", path):
        i, k, vals = 0, 0, []
        while True:
            while i < len(body) and body[i] in " ,\n\t": i += 1
            if i >= len(body): break
            if cmd in "aA" and k % 7 in (3, 4):
                assert body[i] in "01"; vals.append(body[i]); i += 1
            else:
                m = NUM.match(body, i); assert m, (cmd, body[i:i + 20])
                vals.append(f"{float(m.group()):.1f}".removesuffix(".0").replace("-0.", "-.") if float(m.group()) else "0"); i = m.end()
            k += 1
        vals = ["0" if v in ("-0", "-") else v for v in vals]
        if cmd == "m" and not out:  # a path may open with a relative move; that breaks once paths are joined
            out.append("M" + " ".join(vals[:2]) + ("l" + " ".join(vals[2:]) if vals[2:] else ""))
        else:
            out.append(cmd + " ".join(vals))
    return "".join(out)


for who, sides in FILES.items():
    data = {}
    for side, (file, box) in sides.items():
        text = (ASSETS / f"{file}.js").read_text(encoding="utf8")
        parts = [(re.match(r'"([^"]+)"', b).group(1), re.findall(r'"([Mm][^"]+)"', b)) for b in text.split("slug: ")[1:]]
        data[side] = {"box": box, "parts": [[slug, "".join(shorten(p) for p in paths)] for slug, paths in parts]}
    f = APP / f"body-{who}.json"
    f.write_text(json.dumps(data, separators=(",", ":")), encoding="utf8")
    print(f.name, f.stat().st_size // 1024, "KB")
