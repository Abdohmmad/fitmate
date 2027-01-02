"""Tests use a throwaway SQLite file. Set TEST_DATABASE_URL to run the same tests on PostgreSQL."""
import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from server import create_app, fill_library  # noqa: E402
from server.common import limiter  # noqa: E402
from server.models import db  # noqa: E402


@pytest.fixture(scope="session")
def app(tmp_path_factory):
    url = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{tmp_path_factory.mktemp('db') / 'test.db'}"
    app = create_app(TESTING=True, SQLALCHEMY_DATABASE_URI=url, GEMINI_API_KEY="", ADMIN_EMAIL="", SMTP_HOST="", AI_DAILY_LIMIT=80)
    yield app
    with app.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture(autouse=True)
def clean(app):
    yield
    limiter.hits.clear()
    app.extensions["ai"].key = ""
    with app.app_context():
        db.session.remove()
        for table in reversed(db.metadata.sorted_tables):
            if not table.name.startswith("exercise"):
                db.session.execute(table.delete())
        db.session.execute(db.text("DELETE FROM exercise_muscles WHERE exercise_id LIKE 'x-%'"))
        db.session.execute(db.text("DELETE FROM exercise_joints WHERE exercise_id LIKE 'x-%'"))
        db.session.execute(db.text("DELETE FROM exercises WHERE id LIKE 'x-%'"))
        db.session.execute(db.text("UPDATE exercises SET is_active = :t, is_edited = :f"), dict(t=True, f=False))
        db.session.commit()
        fill_library()


class Person:
    """A browser with its own cookies."""
    def __init__(self, app, email=None, password="long enough", **profile):
        self.http, self.email, self.password = app.test_client(), email, password
        if email:
            assert self.post("auth/register", name="Test Person", email=email, password=password, language="en").status_code == 200
        if profile:
            assert self.put("profile", **profile).status_code == 200

    def call(self, method, path, data):
        return self.http.open("/api/" + path, method=method, json=data, headers={"X-FitMate": "1"})

    def get(self, path): return self.http.get("/api/" + path)
    def post(self, path, **d): return self.call("POST", path, d)
    def put(self, path, **d): return self.call("PUT", path, d)
    def delete(self, path): return self.call("DELETE", path, None)

    @property
    def state(self):
        return self.get("state").get_json()


@pytest.fixture
def person(app):
    return lambda email=None, **kw: Person(app, email, **kw)


FULL = dict(gender="Man", birth=2003, height=178, weight=80, goal="Build muscle", level="Intermediate", days=4, equipment="full_gym", onboarded=True)


@pytest.fixture
def ali(person):
    return person("ali@example.com", **FULL)
