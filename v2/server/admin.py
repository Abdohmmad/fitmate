"""The admin panel: manage the exercise library, see totals, and help someone who forgot their password."""
import re

from flask import Blueprint, g
from sqlalchemy import func, select

from .auth import email_of, new_code
from .common import ApiError, admin_only, bad, body, choice, ok, string
from .models import GEAR, GROUPS, JOINTS, LEVELS, MUSCLES, UNITS, ChatMessage, Exercise, ExerciseJoint, ExerciseMuscle, FormCheck, Meal, User, WorkoutSession, db

bp = Blueprint("admin", __name__, url_prefix="/api")


def exercise_json(e):
    return dict(id=e.id, en=e.name_en, ar=e.name_ar, about_en=e.description_en, about_ar=e.description_ar, steps_en=e.steps_en, steps_ar=e.steps_ar,
                group=e.muscle_group, gear=e.equipment, level=e.level, unit=e.unit, active=e.is_active, custom=e.is_custom, edited=e.is_edited,
                main=[m.muscle for m in e.muscles if m.is_primary], help=[m.muscle for m in e.muscles if not m.is_primary], joints=[j.joint for j in e.joints])


@bp.get("/exercises")
def changed_exercises():
    """Only what differs from the built-in library, which the app already has. Open to guests."""
    q = select(Exercise).where((Exercise.is_custom) | (Exercise.is_edited) | (Exercise.is_active.is_(False)))
    return ok(exercises=[exercise_json(e) for e in db.session.scalars(q)])


@bp.get("/admin/stats")
@admin_only
def stats():
    count = lambda model, *where: db.session.scalar(select(func.count()).select_from(model).where(*where))
    return ok(users=count(User, User.role == "trainee"), workouts=count(WorkoutSession, WorkoutSession.status == "completed"), meals=count(Meal),
              checks=count(FormCheck), messages=count(ChatMessage, ChatMessage.sender == "me"),
              exercises=count(Exercise, Exercise.is_active), hidden=count(Exercise, Exercise.is_active.is_(False)))


def clean(d, field, limit, required=False):
    """Text an admin writes is shown to everyone, so it cannot hold markup."""
    v = string(d, field, limit, required)
    if v and re.search(r'[<>"&]', v):
        raise bad(field)
    return v


def names(d, field, allowed):
    v = d.get(field) or []
    if not isinstance(v, list) or any(x not in allowed for x in v):
        raise bad(field)
    return list(dict.fromkeys(v))


@bp.post("/admin/exercises")
@admin_only
def add_exercise():
    d = body()
    slug = re.sub(r"[^a-z0-9]+", "-", (string(d, "en", 100, required=True)).lower()).strip("-")[:60] or "exercise"
    ex_id, n = f"x-{slug}", 2
    while db.session.get(Exercise, ex_id):
        ex_id, n = f"x-{slug}-{n}", n + 1
    e = Exercise(id=ex_id, is_custom=True)
    return save(e, d)


@bp.put("/admin/exercises/<ex_id>")
@admin_only
def edit_exercise(ex_id):
    e = db.session.get(Exercise, ex_id)
    if not e:
        raise ApiError("not_found", 404)
    d = body()
    if set(d) == {"active"}:  # hide or show only
        e.is_active = bool(d["active"])
        db.session.commit()
        return ok(exercise=exercise_json(e))
    e.is_edited = not e.is_custom
    return save(e, d)


def save(e, d):
    e.name_en, e.name_ar = clean(d, "en", 100, True), clean(d, "ar", 100, True)
    e.description_en, e.description_ar = clean(d, "about_en", 1000), clean(d, "about_ar", 1000)
    e.steps_en, e.steps_ar = clean(d, "steps_en", 4000), clean(d, "steps_ar", 4000)
    e.muscle_group, e.equipment = choice(d, "group", GROUPS), choice(d, "gear", GEAR)
    e.level, e.unit = choice(d, "level", LEVELS, "Beginner"), choice(d, "unit", UNITS, "reps")
    e.is_active = bool(d.get("active", True))
    main, extra, joints = names(d, "main", MUSCLES), names(d, "help", MUSCLES), names(d, "joints", JOINTS)
    if not e.muscle_group or not e.equipment or not main:
        raise bad("main" if e.muscle_group and e.equipment else "group")
    e.muscles.clear()
    e.joints.clear()
    db.session.add(e)
    db.session.flush()
    e.muscles.extend([ExerciseMuscle(muscle=m, is_primary=True) for m in main] + [ExerciseMuscle(muscle=m, is_primary=False) for m in extra if m not in main])
    e.joints.extend(ExerciseJoint(joint=j) for j in joints)
    db.session.commit()
    return ok(exercise=exercise_json(e))


@bp.post("/admin/reset-code")
@admin_only
def reset_code():
    """For someone who cannot get the email: the admin reads them the code. The admin never sees a password."""
    user = db.session.scalar(select(User).where(User.email == email_of(body())))
    if not user:
        raise ApiError("not_found", 404)
    if user.role == "admin" and user.id != g.user.id:
        raise ApiError("not_allowed", 403)
    return ok(code=new_code(user))
