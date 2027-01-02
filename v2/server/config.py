"""Settings. Everything has a working default, so the app starts with no setup at all."""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
# Railway and Render set these names themselves, so a site there needs fewer settings
HOSTED = "1" if os.getenv("RAILWAY_PROJECT_ID") or os.getenv("RAILWAY_ENVIRONMENT_NAME") or os.getenv("RENDER") else "0"


def database_url():
    # a host's page often copies the whole command: psql 'postgresql://...'
    url = os.getenv("DATABASE_URL", "").strip().removeprefix("psql").strip(" '\"")
    if not url:
        if HOSTED == "1":
            raise SystemExit("DATABASE_URL is empty. This host deletes files at every restart, so FitMate needs a PostgreSQL address here.")
        folder = ROOT / "instance"
        folder.mkdir(exist_ok=True)
        return f"sqlite:///{(folder / 'fitmate.db').as_posix()}"
    # hosts give postgres:// or postgresql://, SQLAlchemy needs the driver name
    for old in ("postgres://", "postgresql://"):
        if url.startswith(old):
            return "postgresql+psycopg://" + url[len(old):]
    return url


class Config:
    MAX_CONTENT_LENGTH = 4 * 1024 * 1024  # a meal photo is the largest thing the app sends
    SESSION_DAYS = 60

    def __init__(self):
        env = os.getenv
        self.SQLALCHEMY_DATABASE_URI = database_url()
        self.SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}
        if "-pooler." in self.SQLALCHEMY_DATABASE_URI:  # a pooled address gives each query another connection, so prepared statements would get lost
            self.SQLALCHEMY_ENGINE_OPTIONS["connect_args"] = {"prepare_threshold": None}
        self.SECURE_COOKIES = (env("SECURE_COOKIES") or HOSTED) == "1"   # set to 1 when the site runs on https
        self.TRUST_PROXY = int(env("TRUST_PROXY") or HOSTED)           # how many proxies stand in front: 1 behind nginx, more behind some hosts
        self.GEMINI_API_KEY = env("GEMINI_API_KEY", "").strip()
        # the first model answers. The next ones take over when it is busy
        self.GEMINI_MODELS = [m.strip() for m in (env("GEMINI_MODELS") or "gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest").split(",") if m.strip()]
        self.AI_TIMEOUT = 20                                      # NFR-08
        self.AI_DAILY_LIMIT = int(env("AI_DAILY_LIMIT", "80"))    # AI requests per person per day
        self.ADMIN_EMAIL = env("ADMIN_EMAIL", "").strip().lower()
        self.ADMIN_PASSWORD = env("ADMIN_PASSWORD", "")
        self.SMTP_HOST = env("SMTP_HOST", "").strip()
        self.SMTP_PORT = int(env("SMTP_PORT", "587"))
        self.SMTP_USER = env("SMTP_USER", "").strip()
        self.SMTP_PASSWORD = env("SMTP_PASSWORD", "")
        self.MAIL_FROM = env("MAIL_FROM", "").strip() or self.SMTP_USER
