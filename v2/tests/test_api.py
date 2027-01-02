import base64
import json
import uuid
from pathlib import Path

import pytest
from sqlalchemy import MetaData, create_engine

from server import create_app
from server.models import User, db

RULES = json.loads((Path(__file__).parent / "rules.json").read_text("utf-8"))
DAY, T = "2027-01-02", 1798880000000  # a Saturday
nid = lambda: str(uuid.uuid4())


def session(day=DAY, started=T, sets=(), ex="bench", status="completed", **kw):
    return dict(day=day, name="Push", status=status, started=started, finished=started + 3600_000, exs=[dict(ex=ex, sets=3, min=8, max=12, rest=90)],
                done=[dict(id=nid(), ex=ex, n=i + 1, kg=kg, reps=8, at=started + i * 1000) for i, kg in enumerate(sets)], **kw)


def split(*weekdays, sid=None, ids=None, name="My plan"):
    return dict(id=sid or nid(), name=name, source="manual", days=[dict(id=(ids or {}).get(w) or nid(), day=w, name=f"Day {w}", list=[dict(ex="squat", sets=3, min=8, max=12, rest=90)]) for w in weekdays])


# ---------- accounts ----------
def test_register_login_logout(person):
    a = person("New@Example.com")
    s = a.state
    assert s["user"]["email"] == "new@example.com" and s["user"]["role"] == "trainee"
    assert s["split"] is None and s["sessions"] == [] and s["meals"] == [] and s["chat"] == [] and s["recovery"] == {}  # a new person starts empty
    assert not s["profile"]["onboarded"]
    a.post("auth/logout")
    assert a.get("state").status_code == 401
    assert a.post("auth/login", email="new@example.com", password="wrong one").get_json()["error"] == "wrong_login"
    assert a.post("auth/login", email="nobody@example.com", password="wrong one").get_json()["error"] == "wrong_login"
    assert a.post("auth/login", email="NEW@example.com ", password="long enough").status_code == 200
    assert a.get("state").status_code == 200


def test_register_refuses_bad_input(person):
    a = person("one@example.com")
    assert a.post("auth/register", name="B", email="ONE@example.com", password="long enough").get_json()["error"] == "email_taken"
    assert a.post("auth/register", name="B", email="two@example.com", password="short").get_json()["error"] == "weak_password"
    assert a.post("auth/register", name="", email="two@example.com", password="long enough").get_json()["field"] == "name"
    assert a.post("auth/register", name="B", email="not an email", password="long enough").get_json()["field"] == "email"


def test_password_is_hashed_and_cookie_is_protected(app, person):
    a = person()
    res = a.post("auth/register", name="A", email="a@example.com", password="long enough")
    cookie = res.headers["Set-Cookie"]
    assert "HttpOnly" in cookie and "SameSite=Lax" in cookie
    with app.app_context():
        u = db.session.query(User).one()
        assert u.password_hash.startswith("$argon2id$")
        assert cookie.split("=")[1].split(";")[0] not in str(db.session.execute(db.text("SELECT token_hash FROM login_sessions")).all())


def test_other_sites_cannot_post(person, app):
    a = person("a@example.com")
    assert a.http.post("/api/auth/logout", json={}).status_code == 403
    assert a.get("state").status_code == 200


def test_login_tries_are_limited(person):
    person("a@example.com")
    b = person()
    codes = [b.post("auth/login", email="a@example.com", password="bad password").status_code for _ in range(9)]
    assert codes == [401] * 8 + [429]


def test_change_password_signs_out_other_devices(person):
    a, b = person("a@example.com"), person()
    b.post("auth/login", email="a@example.com", password="long enough")
    assert a.post("auth/password", current="wrong", password="another long one").status_code == 403
    assert a.post("auth/password", current="long enough", password="another long one").status_code == 200
    assert a.get("state").status_code == 200 and b.get("state").status_code == 401
    assert b.post("auth/login", email="a@example.com", password="long enough").status_code == 401


def test_forgotten_password(person, capsys):
    person("a@example.com")
    b = person()
    assert b.post("auth/forgot", email="a@example.com").get_json() == b.post("auth/forgot", email="nobody@example.com").get_json()
    code = capsys.readouterr().out.split(": ")[1][:6]
    wrong = "000000" if code != "000000" else "111111"
    assert b.post("auth/reset", email="a@example.com", code=wrong, password="brand new pass").status_code == 400
    assert b.post("auth/reset", email="a@example.com", code=code, password="brand new pass").status_code == 200
    assert b.get("state").status_code == 200
    assert b.post("auth/reset", email="a@example.com", code=code, password="again new pass").status_code == 400  # works once


def test_reset_code_stops_after_five_wrong_tries(person, capsys):
    person("a@example.com")
    b = person()
    b.post("auth/forgot", email="a@example.com")
    code = capsys.readouterr().out.split(": ")[1][:6]
    for _ in range(5):
        b.post("auth/reset", email="a@example.com", code="no", password="brand new pass")
    assert b.post("auth/reset", email="a@example.com", code=code, password="brand new pass").status_code == 400


def test_delete_account_removes_everything(app, ali):
    ali.put("split", **split(6, 1))
    ali.put(f"sessions/{nid()}", **session(sets=[60, 70]))
    ali.put(f"meals/{nid()}", day=DAY, slot="Lunch", items=[dict(name="Rice", kcal=200, p=4, c=44, f=1)])
    ali.put(f"recovery/{DAY}", sleep=8, water=1000)
    ali.put(f"injuries/{nid()}", joint="knee", severity="mild", day=DAY)
    ali.put(f"weights/{DAY}", kg=80)
    ali.put("shopping", items=[dict(id=nid(), name="Eggs")])
    ali.post("chat", text="hello", day=DAY, lang="en")
    assert ali.post("auth/delete", password="wrong").status_code == 403
    assert ali.post("auth/delete", password="long enough").status_code == 200
    assert ali.get("state").status_code == 401
    with app.app_context():
        for table in db.metadata.sorted_tables:
            if not table.name.startswith("exercise"):
                assert db.session.execute(db.select(db.func.count()).select_from(table)).scalar() == 0, table.name


# ---------- the person's data ----------
def test_profile(ali):
    p = ali.state["profile"]
    assert (p["gender"], p["birth"], p["days"], p["equipment"], p["onboarded"]) == ("Man", 2003, 4, "full_gym", True)
    assert ali.put("profile", lang="ar", unit="lb", theme="light", color="ocean", coach="strict", name="Ali Hassan", target=dict(kcal=2600, p=160, c=300, f=70)).status_code == 200
    s = ali.state
    assert s["user"]["name"] == "Ali Hassan" and s["profile"]["target"]["kcal"] == 2600 and s["profile"]["unit"] == "lb" and s["profile"]["color"] == "ocean" and s["profile"]["weight"] == 80
    for wrong in (dict(color="beige"), dict(height=20), dict(days=9), dict(goal="Fly"), dict(weight="80"), dict(birth=2026), dict(target=dict(kcal=100, p=1, c=1, f=1)), dict(photo="http://x/y.png"), dict(name="")):
        assert ali.put("profile", **wrong).status_code == 400, wrong


def test_database_from_before_the_themes(tmp_path):
    """Someone who already uses the app keeps everything and starts in the green theme."""
    url, old = f"sqlite:///{tmp_path / 'old.db'}", MetaData()
    for table in db.metadata.sorted_tables:
        table.to_metadata(old)
    profiles = old.tables["profiles"]
    profiles.constraints = {c for c in profiles.constraints if "color IN" not in str(getattr(c, "sqltext", ""))}
    profiles._columns.remove(profiles.c.color)
    engine = create_engine(url)
    old.create_all(engine)
    with engine.begin() as c:
        c.execute(old.tables["users"].insert(), dict(id=1, email="old@example.com", password_hash="x", full_name="Old"))
        c.execute(profiles.insert(), dict(user_id=1, kcal=2150))
    engine.dispose()
    for _ in range(2):  # the second start finds the column there
        app = create_app(TESTING=True, SQLALCHEMY_DATABASE_URI=url, GEMINI_API_KEY="", ADMIN_EMAIL="", SMTP_HOST="")
        with app.app_context():
            p = db.session.get(User, 1).profile
            assert (p.color, p.theme, p.kcal) == ("lime", "dark", 2150)
            db.engine.dispose()


def test_split_edit_keeps_days_and_history(ali):
    first = split(6, 1, 3)
    assert ali.put("split", **first).status_code == 200
    day = first["days"][1]["id"]
    sid = nid()
    ali.put(f"sessions/{sid}", **session(sets=[60], split_day=day))
    # swap two weekdays, rename, drop one day and add another
    a, b, _ = first["days"]
    a["day"], b["day"] = 1, 6
    b["name"] = "Changed"
    first["days"] = [b, a, split(4)["days"][0]]
    assert ali.put("split", **first).status_code == 200
    s = ali.state
    assert [(d["day"], d["name"]) for d in s["split"]["days"]] == [(6, "Changed"), (1, "Day 6"), (4, "Day 4")]
    assert s["sessions"][0]["split_day"] == day
    assert ali.put("split", **split(0, 2)).status_code == 200  # a new plan replaces it
    s = ali.state
    assert len(s["split"]["days"]) == 2 and s["sessions"][0]["split_day"] == day
    assert ali.put("split", **split(0, 0)).status_code == 400
    bad = split(0)
    bad["days"][0]["list"][0]["ex"] = "no-such-exercise"
    assert ali.put("split", **bad).status_code == 400
    assert len(ali.state["split"]["days"]) == 2


@pytest.mark.parametrize("case", RULES["records"], ids=lambda c: c["why"])
def test_records(ali, case):
    for i, kg in enumerate(case["before"]):
        ali.put(f"sessions/{nid()}", **session(started=T - (9 - i) * 86400_000, sets=[kg]))
    ali.put(f"sessions/{nid()}", **session(started=T, sets=case["sets"]))
    assert [x["pr"] for x in ali.state["sessions"][-1]["done"]] == case["pr"]


def test_discarded_sessions_do_not_count(ali):
    ali.put(f"sessions/{nid()}", **session(started=T - 86400_000, sets=[200], status="discarded"))
    ali.put(f"sessions/{nid()}", **session(started=T - 3600_000, sets=[60]))
    ali.put(f"sessions/{nid()}", **session(started=T, sets=[70]))
    s = ali.state["sessions"]
    assert len(s) == 2 and s[-1]["done"][0]["pr"]


def test_session_can_be_sent_twice_edited_and_deleted(ali):
    sid, x = nid(), session(sets=[60, 65], status="in_progress")
    for _ in range(2):
        assert ali.put(f"sessions/{sid}", **x).status_code == 200
    x["done"][1]["kg"] = 62.5
    x["done"].pop(0)
    x |= dict(status="completed", feel="Hard")
    ali.put(f"sessions/{sid}", **x)
    s = ali.state["sessions"]
    assert len(s) == 1 and [d["kg"] for d in s[0]["done"]] == [62.5] and s[0]["feel"] == "Hard"
    ali.delete(f"sessions/{sid}")
    assert ali.delete(f"sessions/{sid}").status_code == 200
    assert ali.state["sessions"] == []


def test_nobody_reaches_another_persons_data(ali, person):
    bob = person("bob@example.com")
    sid, mid, iid, plan = nid(), nid(), nid(), split(1)
    x = session(sets=[60])
    ali.put(f"sessions/{sid}", **x)
    ali.put(f"meals/{mid}", day=DAY, slot="Lunch", items=[dict(name="Rice", kcal=200)])
    ali.put(f"injuries/{iid}", joint="knee", severity="mild", day=DAY)
    ali.put("split", **plan)
    for path, d in ((f"sessions/{sid}", session(sets=[1])), (f"meals/{mid}", dict(day=DAY, items=[dict(name="X", kcal=1)])), (f"injuries/{iid}", dict(joint="hip", day=DAY))):
        assert bob.put(path, **d).status_code == 404 and bob.delete(path).status_code == 404
    assert bob.put("split", **plan).status_code == 404
    assert bob.put(f"sessions/{nid()}", **(session() | dict(done=x["done"]))).status_code == 400  # a set id that is already used
    bob.put(f"sessions/{nid()}", **session(split_day=plan["days"][0]["id"]))
    assert bob.state["sessions"][0]["split_day"] is None
    s = ali.state
    assert s["sessions"][0]["done"][0]["kg"] == 60 and s["meals"][0]["items"][0]["name"] == "Rice" and s["injuries"][0]["joint"] == "knee"


@pytest.mark.parametrize("sleep,water,streak,score", RULES["recovery"])
def test_recovery_score(sleep, water, streak, score):
    from server.data import recovery_score
    assert recovery_score(sleep, water, streak) == score


def test_recovery_streak(ali):
    for d in ("2026-12-29", "2026-12-31", "2027-01-01"):
        ali.put(f"recovery/{d}", sleep=8, water=2500)
    assert ali.put(f"recovery/{DAY}", sleep=None, water=250).get_json()["streak"] == 3
    r = ali.state["recovery"][DAY]
    assert r["sleep"] is None and r["water"] == 250 and r["score"] == 12


def test_meals_weights_shopping_checks(ali):
    mid = nid()
    ali.put(f"meals/{mid}", day=DAY, slot="Lunch", source="foods", items=[dict(name="كشري", g=400, kcal=640, p=19, c=120, f=10), dict(name="Salad", kcal=60)])
    m = ali.state["meals"][0]
    assert m["day"] == DAY and m["items"][0]["name"] == "كشري" and m["items"][1]["p"] == 0
    assert ali.put(f"meals/{mid}", day=DAY, slot="Lunch", items=[]).status_code == 400
    assert ali.put(f"meals/{mid}", day="yesterday", slot="Lunch", items=[dict(name="X", kcal=1)]).status_code == 400
    ali.put("weights/2027-01-01", kg=81)
    ali.put(f"weights/{DAY}", kg=79.5)
    ali.put("weights/2026-12-01", kg=85)
    s = ali.state
    assert s["weights"] == {"2026-12-01": 85, "2027-01-01": 81, DAY: 79.5} and s["profile"]["weight"] == 79.5
    items = [dict(id=nid(), name="Eggs", note="30"), dict(id=nid(), name="Oats", done=True)]
    for _ in range(2):
        assert ali.put("shopping", items=items).status_code == 200
    assert [(i["name"], i["done"]) for i in ali.state["shopping"]] == [("Eggs", False), ("Oats", True)]
    assert ali.put(f"checks/{nid()}", ex="squat", at=T, reps=10, judged=8, good=6, valgus=2, score=75).status_code == 200
    assert ali.put(f"checks/{nid()}", ex="squat", at=T, reps=5, judged=8, good=6).status_code == 400
    assert ali.state["checks"][0]["good"] == 6


def test_wrong_json_never_crashes(ali):
    for junk in (None, [], "x", {"items": 5}, {"items": [1]}, {"days": [{}]}, {"done": [{"ex": None}]}, {"day": DAY, "name": "x", "done": [{"ex": "bench", "id": nid(), "reps": 1e400}]}):
        for path in ("profile", "split", f"sessions/{nid()}", f"meals/{nid()}", f"recovery/{DAY}", f"injuries/{nid()}", f"checks/{nid()}", "shopping", f"weights/{DAY}", "sessions/bad id!"):
            assert ali.call("PUT", path, junk).status_code in (200, 400), (path, junk)


def test_export(ali):
    ali.put(f"meals/{nid()}", day="2020-01-01", slot="Lunch", items=[dict(name="Old", kcal=1)])
    assert ali.state["meals"] == []
    assert ali.get("export").get_json()["meals"][0]["items"][0]["name"] == "Old"


# ---------- coach ----------
def test_coach_without_ai(ali):
    r = ali.post("chat", text="my knee hurts when I squat", day=DAY, lang="en").get_json()["messages"]
    assert r[1]["pain"] and r[1]["action"] == "report_pain" and not r[1]["ai"]
    r = ali.post("chat", text="ركبتي بتوجعني", day=DAY, lang="ar").get_json()["messages"]
    assert r[1]["pain"] and "دكتور" in r[1]["text"]
    assert len(ali.state["chat"]) == 4
    assert ali.post("chat", text="", day=DAY).status_code == 400
    ali.delete("chat")
    assert ali.state["chat"] == []


class Answer:
    def __init__(self, data, status=200):
        self.status_code, self.data = status, data
        self.text = json.dumps(data)

    def json(self):
        return self.data


def says(x):
    return Answer({"candidates": [{"content": {"parts": [{"text": "thinking", "thought": True}, {"text": json.dumps(x)}]}}]})


@pytest.fixture
def gemini(app, monkeypatch):
    """Stands in for Google. Collects what was sent and gives the answers in order."""
    class Fake:
        sent, answers = [], []
    fake = Fake()
    fake.sent, fake.answers = [], []

    def request(method, url, json=None, headers=None, timeout=None):
        fake.sent.append(dict(url=url, body=json, headers=headers))
        a = fake.answers.pop(0)
        if isinstance(a, Exception):
            raise a
        return a
    monkeypatch.setattr("server.llm.requests.request", request)
    ai = app.extensions["ai"]
    monkeypatch.setattr(ai, "key", "test-key")
    monkeypatch.setattr(ai, "models", ["gemini-test"])
    monkeypatch.setattr(ai, "plain", set())
    monkeypatch.setattr(ai, "busy", {})
    return fake


def test_coach_with_ai(ali, gemini):
    gemini.answers = [says(dict(reply="Go for it.", action="start_workout", remember=["Trains in the morning"])), says(dict(reply="Yes.", action="fly", remember=["trains in the morning"]))]
    r = ali.post("chat", text="I train in the morning", day=DAY, lang="en").get_json()
    assert r["messages"][1]["text"] == "Go for it." and r["messages"][1]["ai"] and r["messages"][1]["action"] == "start_workout"
    assert [m["fact"] for m in r["memories"]] == ["Trains in the morning"]
    r = ali.post("chat", text="ok", day=DAY, lang="en").get_json()
    assert r["messages"][1]["action"] is None and len(r["memories"]) == 1
    sent = gemini.sent[1]
    assert sent["headers"]["x-goog-api-key"] == "test-key" and "key" not in sent["url"]
    everything = json.dumps(sent["body"])
    assert "Trains in the morning" in everything and "178 cm" in everything
    assert "ali@example.com" not in everything and "Test Person" not in everything  # NFR-05
    assert [c["role"] for c in sent["body"]["contents"]] == ["user", "model", "user"]
    ali.delete(f"memories/{r['memories'][0]['id']}")
    assert ali.state["memories"] == []


def test_coach_falls_back_when_ai_fails(ali, gemini):
    import requests
    for a in (requests.Timeout(), Answer({"error": "x"}, 500), Answer({"candidates": []}), says(dict(reply=""))):
        gemini.answers = [a]
        r = ali.post("chat", text="what should I eat?", day=DAY, lang="en")
        assert r.status_code == 200 and not r.get_json()["messages"][1]["ai"]


def test_ai_finds_another_model_and_drops_a_refused_setting(app, ali, gemini):
    models = [dict(name=f"models/{n}", supportedGenerationMethods=["generateContent"]) for n in ("gemini-8-flash", "gemini-9-flash", "gemini-10.1-flash", "gemini-11-flash-lite", "gemini-12-flash-preview", "gemini-9-pro")]
    gemini.answers = [Answer({}, 404), Answer(dict(models=models)), Answer({"error": "thinking level is not supported"}, 400), says(dict(reply="Hi", action="none", remember=[]))]
    assert ali.post("chat", text="hi", day=DAY, lang="en").get_json()["messages"][1]["ai"]
    assert app.extensions["ai"].models == ["gemini-10.1-flash"]
    assert "thinkingConfig" not in gemini.sent[-1]["body"]["generationConfig"]


@pytest.mark.parametrize("text", ["I have chest pain", "pain in my chest and I feel dizzy", "I fainted after squats", "I can't breathe well", "حاسس بوجع في صدري ودوخة وأنا بتمرن", "صدري بيوجعني", "حاسس بألم في قلبي", "عندي ألم شديد في الصدر",
                                  "أغمى عليا بعد السكوات", "عندي ضيق في التنفس", "مش قادر أتنفس", "مش قادرة اخد نفسي"])
def test_signs_that_need_help_now_never_go_to_the_ai(ali, gemini, text):
    for lang, word in (("ar", "الإسعاف"), ("en", "ambulance")):
        m = ali.post("chat", text=text, day=DAY, lang=lang).get_json()["messages"][1]
        assert word in m["text"] and m["pain"] and not m["ai"] and not gemini.sent


@pytest.mark.parametrize("text", ["my chest muscles are sore", "عضلة الصدر واجعاني من البنش", "تمرين الصدر إيه النهارده؟", "how do I breathe in a squat?", "ضغط دمبل على الصدر كام مرة؟", "إيه التمرين المناسب للصدر؟", "chest press or push ups?", "ركبتي بتوجعني"])
def test_ordinary_questions_go_to_the_ai(ali, gemini, text):
    gemini.answers = [says(dict(reply="Hi", action="none", remember=[]))]
    assert ali.post("chat", text=text, day=DAY, lang="ar").get_json()["messages"][1]["ai"]


def test_another_model_answers_when_the_first_is_busy(app, ali, gemini, monkeypatch):
    import requests
    monkeypatch.setattr(app.extensions["ai"], "models", ["first", "second"])
    yes = says(dict(reply="Hi", action="none", remember=[]))
    asked = lambda: [s["url"].split("/")[-1].split(":")[0] for s in gemini.sent]
    for problem in (Answer({"error": "high demand"}, 503), Answer({"error": "quota"}, 429), requests.Timeout()):
        gemini.sent.clear()
        app.extensions["ai"].busy.clear()
        gemini.answers = [problem, yes, yes]
        for _ in range(2):
            assert ali.post("chat", text="hi", day=DAY, lang="en").get_json()["messages"][1]["ai"]
        assert asked() == ["first", "second", "second"]  # a busy model is not asked first for a minute
    gemini.answers = [Answer({"error": "bad key"}, 403)]  # a wrong key is wrong for every model
    gemini.sent.clear()
    assert not ali.post("chat", text="hi", day=DAY, lang="en").get_json()["messages"][1]["ai"] and len(gemini.sent) == 1


def test_daily_ai_limit(app, ali, gemini, monkeypatch):
    monkeypatch.setitem(app.config, "AI_DAILY_LIMIT", 1)
    gemini.answers = [says(dict(reply="One", action="none", remember=[]))]
    assert ali.post("chat", text="hi", day=DAY, lang="en").get_json()["messages"][1]["ai"]
    assert not ali.post("chat", text="hi", day=DAY, lang="en").get_json()["messages"][1]["ai"]
    assert len(gemini.sent) == 1


def test_plan_from_ai_is_checked(ali, gemini):
    day = lambda *ids: dict(name="Day", exercises=[dict(id=i, sets=3, min_reps=8, max_reps=12, rest_seconds=90) for i in ids])
    good = dict(name="Strong", days=[day("bench", "row", "plank")] * 4)
    gemini.answers = [says(good)]
    plan = ali.post("plan", day=DAY, lang="en").get_json()["plan"]
    assert plan["source"] == "ai" and [d["day"] for d in plan["days"]] == [6, 0, 2, 3]
    ali.put(f"injuries/{nid()}", joint="knee", severity="moderate", day=DAY)
    for bad in (dict(name="X", days=[day("bench", "row", "squat")] * 4), dict(name="X", days=[day("bench", "row", "made-up")] * 4), dict(name="X", days=[day("bench", "row", "plank")] * 3), dict(days=5)):
        gemini.answers = [says(bad)]
        assert ali.post("plan", day=DAY, lang="en").get_json()["plan"]["source"] == "rules", bad
    assert ali.state["split"] is None  # a proposal is never saved by itself
    assert "ali@example.com" not in json.dumps(gemini.sent)


PHOTO = "data:image/jpeg;base64," + base64.b64encode(b"x" * 500).decode()


def test_meal_photo_and_label(ali, gemini):
    item = dict(name="Koshari", grams=400, kcal=640, protein_g=19, carbs_g=120, fat_g=10)
    gemini.answers = [says(dict(is_food=True, sure=False, items=[item, dict(name="", kcal=1), dict(name="Bad", kcal="many")]))]
    r = ali.post("ai/meal", image=PHOTO, day=DAY, lang="en").get_json()
    assert r["items"] == [dict(name="Koshari", g=400, kcal=640, p=19, c=120, f=10)] and r["sure"] is False
    assert gemini.sent[0]["body"]["contents"][0]["parts"][0]["inlineData"]["mimeType"] == "image/jpeg"
    gemini.answers = [says(dict(is_food=False, sure=True, items=[]))]
    assert ali.post("ai/meal", image=PHOTO, day=DAY).get_json()["error"] == "no_food"
    gemini.answers = [says(dict(readable=True, name="Yogurt", serving_g=170, kcal=100, protein_g=17, carbs_g=6, fat_g=0.7))]
    assert ali.post("ai/label", image=PHOTO, day=DAY).get_json()["item"] == dict(name="Yogurt", g=170, kcal=100, p=17, c=6, f=0.7)
    assert ali.post("ai/meal", image="data:text/html;base64,AAAA", day=DAY).status_code == 400


def test_photo_without_ai_says_so(ali):
    assert ali.post("ai/meal", image=PHOTO, day=DAY).get_json()["error"] == "no_ai"


# ---------- admin and the web app ----------
@pytest.fixture
def admin(app, person):
    a = person("admin@example.com")
    with app.app_context():
        db.session.query(User).filter_by(email="admin@example.com").update(dict(role="admin"))
        db.session.commit()
    return a


NEW = dict(en="Sled Push", ar="دفع الزلاجة", group="Legs", gear="Other", level="Beginner", unit="seconds", main=["Quads"], help=["Calves"], joints=["knee"], steps_en="Push it.", active=True)


def test_admin_manages_exercises(admin, ali, person):
    assert ali.post("admin/exercises", **NEW).status_code == 403 and person().post("admin/exercises", **NEW).status_code == 401
    e = admin.post("admin/exercises", **NEW).get_json()["exercise"]
    assert e["id"] == "x-sled-push" and e["joints"] == ["knee"]
    assert admin.post("admin/exercises", **(NEW | dict(en="<b>x</b>"))).status_code == 400
    assert admin.post("admin/exercises", **(NEW | dict(main=[]))).status_code == 400
    admin.put("admin/exercises/squat", active=False)
    admin.put("admin/exercises/bench", **(NEW | dict(en="Flat Bench", group="Chest", main=["Chest"])))
    seen = {x["id"]: x for x in person().get("exercises").get_json()["exercises"]}  # a guest can read
    assert set(seen) == {"x-sled-push", "squat", "bench"} and not seen["squat"]["active"] and seen["bench"]["en"] == "Flat Bench"
    plan = ali.post("plan", day=DAY, lang="en").get_json()["plan"]
    assert "squat" not in json.dumps([x["ex"] for d in plan["days"] for x in d["list"]])  # hidden exercises are not planned
    assert admin.get("admin/stats").get_json()["users"] == 1


def test_admin_reset_code(admin, ali, person):
    code = admin.post("admin/reset-code", email="ali@example.com").get_json()["code"]
    assert person().post("auth/reset", email="ali@example.com", code=code, password="brand new pass").status_code == 200
    assert ali.get("state").status_code == 401  # a reset signs out every device
    ali.post("auth/login", email="ali@example.com", password="brand new pass")
    assert ali.post("admin/reset-code", email="admin@example.com").status_code == 403
    assert admin.post("auth/delete", password="long enough").get_json()["error"] == "last_admin"


def test_the_link_opens_the_app(app):
    c = app.test_client()
    r = c.get("/")
    assert r.status_code == 200 and b"FitMate" in r.data and "script-src 'self'" in r.headers["Content-Security-Policy"]
    assert c.get("/app.js").mimetype == "text/javascript"
    assert c.get("/../server/config.py").status_code == 404 and c.get("/%2e%2e/requirements.txt").status_code == 404
    assert c.get("/api/health").get_json()["ok"] and c.get("/api/nope").get_json()["error"] == "not_found"
