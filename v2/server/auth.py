"""Accounts: register, log in, log out, passwords, delete account."""
import hashlib
import re
import secrets
import smtplib
import ssl
from datetime import timedelta
from email.message import EmailMessage

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from flask import Blueprint, current_app, g, request
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from .common import ApiError, body, choice, limiter, ok, past, signed_in, string
from .models import LoginSession, PasswordReset, Profile, User, db, now

bp = Blueprint("auth", __name__, url_prefix="/api/auth")
COOKIE = "fitmate"
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
# OWASP's setting for small servers. The default takes 64 MB for each login, and free hosts give 512 MB in all.
hasher = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
NOBODY = hasher.hash(secrets.token_hex(8))  # checked when the email is unknown, so both cases take the same time


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def correct(hashed, password):
    try:
        return hasher.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def email_of(data):
    e = (string(data, "email", 255, required=True)).lower()
    if not EMAIL.match(e):
        raise ApiError("invalid", field="email")
    return e


def password_of(data, field="password"):
    p = data.get(field)
    if not isinstance(p, str) or not 8 <= len(p) <= 128:
        raise ApiError("weak_password", field=field)
    return p


def make_user(name, email, password, role="trainee", language="ar"):
    user = User(full_name=name, email=email, password_hash=hasher.hash(password), role=role)
    user.profile = Profile(language=language, voice_language=language)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise ApiError("email_taken", 409) from None
    return user


def who(user):
    return {"id": user.id, "name": user.full_name, "email": user.email, "role": user.role}


def start_session(user):
    db.session.execute(delete(LoginSession).where(LoginSession.expires_at < now()))
    token, days = secrets.token_urlsafe(32), current_app.config["SESSION_DAYS"]
    db.session.add(LoginSession(token_hash=digest(token), user_id=user.id, expires_at=now() + timedelta(days=days)))
    db.session.commit()
    res = ok(user=who(user))
    res.set_cookie(COOKIE, token, max_age=days * 86400, httponly=True, samesite="Lax", path="/",
                   secure=current_app.config["SECURE_COOKIES"] or request.is_secure)
    return res


def load_user():
    """Runs before every API request."""
    g.user = None
    token = request.cookies.get(COOKIE)
    if token:
        s = db.session.get(LoginSession, digest(token))
        if s and not past(s.expires_at):
            g.user, g.session = db.session.get(User, s.user_id), s


def end_other_sessions(user, keep=None):
    q = delete(LoginSession).where(LoginSession.user_id == user.id)
    db.session.execute(q.where(LoginSession.token_hash != keep) if keep else q)


@bp.post("/register")
def register():
    limiter.check("register", request.remote_addr, 100, 3600)  # a class or a gym shares one address
    d = body()
    return start_session(make_user(string(d, "name", 100, required=True), email_of(d), password_of(d), language=choice(d, "language", ("ar", "en"), "ar")))


@bp.post("/login")
def login():
    d = body()
    email = email_of(d)
    limiter.check("login-ip", request.remote_addr, 150, 600)
    limiter.check("login", email, 8, 600)
    password = d.get("password") if isinstance(d.get("password"), str) else ""
    user = db.session.scalar(select(User).where(User.email == email))
    if not correct(user.password_hash if user else NOBODY, password[:128]) or not user:
        raise ApiError("wrong_login", 401)
    limiter.clear("login", email)
    return start_session(user)


@bp.post("/logout")
def logout():
    if g.user:
        db.session.delete(g.session)
        db.session.commit()
    res = ok()
    res.delete_cookie(COOKIE, path="/")
    return res


@bp.post("/password")
@signed_in
def change_password():
    d = body()
    limiter.check("password", g.user.id, 8, 600)
    if not correct(g.user.password_hash, str(d.get("current") or "")[:128]):
        raise ApiError("wrong_password", 403)
    g.user.password_hash = hasher.hash(password_of(d, "password"))
    end_other_sessions(g.user, g.session.token_hash)
    db.session.commit()
    return ok()


@bp.post("/delete")
@signed_in
def delete_account():
    limiter.check("password", g.user.id, 8, 600)
    if not correct(g.user.password_hash, str(body().get("password") or "")[:128]):
        raise ApiError("wrong_password", 403)
    if g.user.role == "admin" and db.session.query(User).filter_by(role="admin").count() == 1:
        raise ApiError("last_admin", 409)
    db.session.execute(delete(User).where(User.id == g.user.id))  # the database removes everything that belongs to them
    db.session.commit()
    res = ok()
    res.delete_cookie(COOKIE, path="/")
    return res


# ---------- forgotten password ----------
def new_code(user):
    code = f"{secrets.randbelow(10**6):06d}"
    db.session.merge(PasswordReset(user_id=user.id, code_hash=hasher.hash(code), attempts=0, expires_at=now() + timedelta(minutes=20)))
    db.session.commit()
    return code


def send_code(user, code):
    c = current_app.config
    if not c["SMTP_HOST"]:
        print(f"\n[FitMate] Password code for {user.email}: {code}  (works for 20 minutes)\n", flush=True)
        return
    m = EmailMessage()
    m["Subject"], m["From"], m["To"] = "FitMate password code", c["MAIL_FROM"], user.email
    m.set_content(f"Your FitMate code is {code}. It works for 20 minutes.\nIf you did not ask for it, ignore this message.\n\nكود FitMate بتاعك: {code}. صالح لمدة 20 دقيقة.\nلو مطلبتوش، تجاهل الرسالة.")
    try:
        with smtplib.SMTP(c["SMTP_HOST"], c["SMTP_PORT"], timeout=15) as s:
            s.starttls(context=ssl.create_default_context())
            if c["SMTP_USER"]:
                s.login(c["SMTP_USER"], c["SMTP_PASSWORD"])
            s.send_message(m)
    except (OSError, smtplib.SMTPException):
        current_app.logger.exception("The password email was not sent")


@bp.post("/forgot")
def forgot():
    d = body()
    email = email_of(d)
    limiter.check("forgot", email, 4, 3600)
    limiter.check("forgot-ip", request.remote_addr, 20, 3600)
    user = db.session.scalar(select(User).where(User.email == email))
    if user:
        send_code(user, new_code(user))
    return ok(mail=bool(current_app.config["SMTP_HOST"]))  # the same answer whether the email has an account or not


@bp.post("/reset")
def reset():
    d = body()
    email, password = email_of(d), password_of(d)
    limiter.check("reset-ip", request.remote_addr, 30, 3600)
    user = db.session.scalar(select(User).where(User.email == email))
    r = db.session.get(PasswordReset, user.id) if user else None
    if not r or past(r.expires_at) or r.attempts >= 5:
        raise ApiError("wrong_code", 400)
    if not correct(r.code_hash, str(d.get("code") or "")[:12]):
        r.attempts += 1
        db.session.commit()
        raise ApiError("wrong_code", 400)
    user.password_hash = hasher.hash(password)
    db.session.delete(r)
    end_other_sessions(user)
    db.session.commit()
    return start_session(user)
