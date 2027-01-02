"""Settings. Everything has a working default, so the app starts with no setup at all."""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")


def database_url():
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        folder = ROOT / "instance"
        folder.mkdir(exist_ok=True)
        return f"sqlite:///{(folder / 'fitmate.db').as_posix()}"
    # hosts give postgres:// or postgresql://, SQLAlchemy needs the driver name
    for old in ("postgres://", "postgresql://"):
        if url.startswith(old):
            return "postgresql+psycopg://" + url[len(old):]
    return url


class Config:
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}
    MAX_CONTENT_LENGTH = 4 * 1024 * 1024  # a meal photo is the largest thing the app sends
    SESSION_DAYS = 60

    def __init__(self):
        env = os.getenv
        self.SQLALCHEMY_DATABASE_URI = database_url()
        self.SECURE_COOKIES = env("SECURE_COOKIES", "0") == "1"   # set to 1 when the site runs on https
        self.TRUST_PROXY = env("TRUST_PROXY", "0") == "1"         # set to 1 behind Render, Railway, nginx...
        self.GEMINI_API_KEY = env("GEMINI_API_KEY", "").strip()
        self.GEMINI_MODEL = env("GEMINI_MODEL", "gemini-flash-latest").strip()
        self.AI_TIMEOUT = 20                                      # NFR-08
        self.AI_DAILY_LIMIT = int(env("AI_DAILY_LIMIT", "80"))    # AI requests per person per day
        self.ADMIN_EMAIL = env("ADMIN_EMAIL", "").strip().lower()
        self.ADMIN_PASSWORD = env("ADMIN_PASSWORD", "")
        self.SMTP_HOST = env("SMTP_HOST", "").strip()
        self.SMTP_PORT = int(env("SMTP_PORT", "587"))
        self.SMTP_USER = env("SMTP_USER", "").strip()
        self.SMTP_PASSWORD = env("SMTP_PASSWORD", "")
        self.MAIL_FROM = env("MAIL_FROM", "").strip() or self.SMTP_USER
