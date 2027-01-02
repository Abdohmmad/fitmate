"""The server of FitMate for the copy that runs inside a web page. worker.js calls handle() for each request."""
import json
import os
from http.cookies import SimpleCookie
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite:////data/fitmate.db"

from sqlalchemy import delete

from server import create_app
from server.auth import COOKIE
from server.llm import Gemini
from server.models import User, db

SESSION = Path("/data/session")  # the page cannot hold a cookie for a server that is inside it


class DeviceKey(Gemini):
    """Gemini with the key that the person typed on this device. Remembers when Google refuses it."""
    refused = False

    def use(self, key):
        if key != self.key:
            self.key, self.refused = key, False
            self.busy.clear()

    def _send(self, *a, **kw):
        res = super()._send(*a, **kw)
        if res.status_code in (400, 401, 403) and "key" in res.text.lower():
            self.refused = True
        elif res.status_code == 200:
            self.refused = False
        return res


app = create_app()
ai = app.extensions["ai"] = DeviceKey("", app.config["GEMINI_MODELS"], app.config["AI_TIMEOUT"])


def check_key(body):
    """Asks Google about a new key before the page saves it."""
    key = str(json.loads(body or "{}").get("key") or "").strip()
    problem = DeviceKey(key, ai.models).key_problem() if key.isascii() and 20 <= len(key) <= 200 else "wrong form"
    if problem:
        return [502 if problem.startswith("no connection") else 400, json.dumps({"ok": False, "error": "offline" if problem.startswith("no connection") else "bad_key"}), False]
    return [200, json.dumps({"ok": True, "key": key}), False]


def wipe():
    with app.app_context():
        db.session.execute(delete(User))  # the database removes everything that belongs to them
        db.session.commit()
        db.engine.dispose()
    SESSION.unlink(missing_ok=True)
    return [200, json.dumps({"ok": True}), False]


def handle(method, path, body, key):
    if path == "api/ai-key":
        return check_key(body)
    if path == "api/wipe":
        return wipe()
    ai.use(key)
    headers = {"X-FitMate": "1"}
    if SESSION.exists():
        headers["Cookie"] = f"{COOKIE}={SESSION.read_text()}"
    res = app.test_client(use_cookies=False).open("/" + path, method=method, data=body, content_type="application/json" if body else None, headers=headers)
    for line in res.headers.getlist("Set-Cookie"):
        if COOKIE in (jar := SimpleCookie(line)):
            if jar[COOKIE].value:
                SESSION.write_text(jar[COOKIE].value)
            else:
                SESSION.unlink(missing_ok=True)
    with app.app_context():
        db.engine.dispose()  # closes the file, so the saved copy is complete
    return [res.status_code, res.get_data(as_text=True), ai.refused]
