"""FitMate v2: one Flask app that serves the web app, the API and the database."""
import logging
import mimetypes

from flask import Flask, g, jsonify, request, send_from_directory
from sqlalchemy import inspect, select, text
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

from . import admin, auth, coach, data
from .common import ApiError
from .config import ROOT, Config
from .llm import Gemini
from .models import Exercise, ExerciseJoint, ExerciseMuscle, User, db
from .planner import CATALOG

WEB = ROOT / "web"
CSP = ("default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; "
       "connect-src 'self' blob: data:; worker-src 'self' blob:; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'")
# Windows may have wrong types for these in its registry
for ext, kind in ((".js", "text/javascript"), (".mjs", "text/javascript"), (".wasm", "application/wasm"), (".webp", "image/webp"), (".webmanifest", "application/manifest+json"), (".woff2", "font/woff2")):
    mimetypes.add_type(kind, ext)


def create_app(**overrides):
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config())
    app.config.update(overrides)
    app.logger.setLevel(logging.INFO)
    if app.config["TRUST_PROXY"]:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=app.config["TRUST_PROXY"], x_proto=1)
    db.init_app(app)
    app.extensions["ai"] = Gemini(app.config["GEMINI_API_KEY"], app.config["GEMINI_MODELS"], app.config["AI_TIMEOUT"])
    for part in (auth, data, coach, admin):
        app.register_blueprint(part.bp)
    with app.app_context():
        db.create_all()
        add_columns()
        fill_library()
        first_admin(app.config)

    @app.before_request
    def guard():
        if not request.path.startswith("/api/"):
            return None
        # A page on another site cannot add this header without permission, so it cannot act for the person
        if request.method not in ("GET", "HEAD") and request.headers.get("X-FitMate") != "1":
            raise ApiError("bad_request", 403)
        auth.load_user()

    @app.after_request
    def headers(res):
        res.headers.setdefault("X-Content-Type-Options", "nosniff")
        res.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        res.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
        if request.path.startswith("/api/"):
            res.headers["Cache-Control"] = "no-store"
        elif res.mimetype == "text/html":
            res.headers["Content-Security-Policy"] = CSP
        if request.is_secure and app.config["SECURE_COOKIES"]:
            res.headers["Strict-Transport-Security"] = "max-age=31536000"
        return res

    @app.errorhandler(ApiError)
    def api_error(e):
        db.session.rollback()
        return jsonify(ok=False, error=e.code, **e.extra), e.status

    @app.errorhandler(HTTPException)
    def http_error(e):
        if not request.path.startswith("/api/"):
            return e
        return jsonify(ok=False, error={404: "not_found", 413: "too_big"}.get(e.code, "bad_request")), e.code

    @app.errorhandler(Exception)
    def crash(e):
        db.session.rollback()
        app.logger.exception("Error in %s %s", request.method, request.path)
        return (jsonify(ok=False, error="server"), 500) if request.path.startswith("/api/") else ("FitMate had a problem. Try again.", 500)

    @app.get("/api/health")
    def health():
        db.session.execute(select(1))
        return jsonify(ok=True, ai=app.extensions["ai"].on)

    @app.get("/")
    @app.get("/<path:name>")
    def web(name="index.html"):
        res = send_from_directory(WEB, name, conditional=True)
        # app code is checked for a newer copy on every visit; large files that never change are kept
        res.headers["Cache-Control"] = "public, max-age=2592000" if name.startswith(("img/", "video/", "models/", "vendor/", "fonts/")) else "no-cache"
        return res

    return app


def add_columns():
    """create_all() makes missing tables, not missing columns. A database from before the colour themes gets its column here."""
    if "color" not in {c["name"] for c in inspect(db.engine).get_columns("profiles")}:
        db.session.execute(text("ALTER TABLE profiles ADD COLUMN color VARCHAR(10) DEFAULT 'lime' NOT NULL"))
        db.session.commit()


def fill_library():
    """Adds the built-in exercises that are not in the database yet. Never touches what an admin edited."""
    have = set(db.session.scalars(select(Exercise.id)))
    for e in CATALOG.values():
        if e["id"] not in have:
            db.session.add(Exercise(id=e["id"], name_en=e["en"], name_ar=e["ar"], muscle_group=e["group"], equipment=e["gear"], level=e["level"], unit=e["unit"],
                                    muscles=[ExerciseMuscle(muscle=m, is_primary=True) for m in e["main"]] + [ExerciseMuscle(muscle=m, is_primary=False) for m in e["help"] if m not in e["main"]],
                                    joints=[ExerciseJoint(joint=j) for j in e["joints"]]))
    db.session.commit()


def first_admin(config):
    """On a host there is no terminal, so the first admin can come from the settings."""
    email, password = config["ADMIN_EMAIL"], config["ADMIN_PASSWORD"]
    if email and len(password) >= 8 and not db.session.scalar(select(User.id).where(User.role == "admin")):
        user = db.session.scalar(select(User).where(User.email == email))
        if user:
            user.role = "admin"
            db.session.commit()
        else:
            auth.make_user("Admin", email, password, role="admin")
