"""Small helpers shared by the API files."""
import re
import time
from collections import defaultdict, deque
from datetime import date, datetime, timezone
from functools import wraps

from flask import g, jsonify, request

from .models import now

UUID = re.compile(r"^[0-9a-fA-F-]{8,36}$")


class ApiError(Exception):
    """Ends the request with a short code. The app has the text for it in both languages."""
    def __init__(self, code, status=400, **extra):
        super().__init__(code)
        self.code, self.status, self.extra = code, status, extra


def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("bad_request")
    return data


def bad(field):
    return ApiError("invalid", field=field)


def number(data, field, lo, hi, default=None, whole=False):
    v = data.get(field)
    if v is None or v == "":
        return default
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not lo <= v <= hi:  # also refuses NaN
        raise bad(field)
    return int(round(v)) if whole else round(float(v), 3)


def string(data, field, limit, required=False):
    v = data.get(field)
    if v is not None and not isinstance(v, str):
        raise bad(field)
    v = (v or "").strip()
    if (required and not v) or len(v) > limit:
        raise bad(field)
    return v or None


def choice(data, field, values, default=None):
    v = data.get(field)
    if v is None or v == "":
        return default
    if v not in values:
        raise bad(field)
    return v


def rows(data, field, limit):
    v = data.get(field) or []
    if not isinstance(v, list) or len(v) > limit or not all(isinstance(x, dict) for x in v):
        raise bad(field)
    return v


def as_day(v, field="day"):
    try:
        return date.fromisoformat(v)
    except (TypeError, ValueError):
        raise bad(field) from None


def as_time(v, field="at", default=None):
    """The app sends milliseconds, like Date.now()."""
    if v is None:
        return default
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not 0 < v < 4e12:
        raise bad(field)
    return datetime.fromtimestamp(v / 1000, timezone.utc)


def ms(t):
    """SQLite gives times back without a zone: they are UTC."""
    if t is None:
        return None
    return int((t if t.tzinfo else t.replace(tzinfo=timezone.utc)).timestamp() * 1000)


def as_id(v):
    if not isinstance(v, str) or not UUID.match(v):
        raise bad("id")
    return v


def past(t):
    return ms(t) <= ms(now())


def ok(**data):
    return jsonify({"ok": True, **data})


def signed_in(view):
    @wraps(view)
    def inner(*a, **kw):
        if g.get("user") is None:
            raise ApiError("sign_in", 401)
        return view(*a, **kw)
    return inner


def admin_only(view):
    @wraps(view)
    def inner(*a, **kw):
        if g.get("user") is None:
            raise ApiError("sign_in", 401)
        if g.user.role != "admin":
            raise ApiError("not_allowed", 403)
        return view(*a, **kw)
    return inner


class Limiter:
    """At most `count` tries in `seconds`, for one key. Kept in memory: enough for one server."""
    def __init__(self):
        self.hits = defaultdict(deque)

    def check(self, name, key, count, seconds):
        t, q = time.monotonic(), self.hits[(name, key)]
        while q and q[0] < t - seconds:
            q.popleft()
        if len(q) >= count:
            raise ApiError("too_many", 429)
        q.append(t)
        if len(self.hits) > 20000:  # drop idle keys
            for k in [k for k, v in self.hits.items() if not v or v[-1] < t - 3600]:
                del self.hits[k]

    def clear(self, name, key):
        self.hits.pop((name, key), None)


limiter = Limiter()
