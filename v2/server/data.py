"""The person's own data: read everything once, then save one thing at a time.

Every PUT sends the whole thing (a whole session, a whole meal) under an id made on the phone, so the
same request can be repeated safely. That is what makes offline use work.
"""
from datetime import date, timedelta

from flask import Blueprint, g
from sqlalchemy import delete, func, select

from .common import ApiError, as_day, as_id, as_time, bad, body, choice, ms, number, ok, rows, signed_in, string
from .coach import memories, message_json
from .models import (COLORS, EQUIPMENT, GOALS, JOINTS, LEVELS, SLOTS, BodyWeight, ChatMessage, Exercise, FormCheck, Injury, Meal, MealItem, RecoveryLog,
                     SessionExercise, ShoppingItem, Split, SplitDay, SplitExercise, WorkoutSession, WorkoutSet, db, now)
from .auth import who

bp = Blueprint("data", __name__, url_prefix="/api")


def mine(model, rid):
    """The person's own row, or None when it does not exist yet. An id that belongs to someone else is refused."""
    row = db.session.get(model, as_id(rid))
    if row and row.user_id != g.user.id:
        raise ApiError("not_found", 404)
    return row


def remove(model, rid):
    row = mine(model, rid)
    if row:
        db.session.delete(row)
        db.session.commit()
    return ok()


def known_exercises(ids):
    found = set(db.session.scalars(select(Exercise.id).where(Exercise.id.in_(ids)))) if ids else set()
    if set(ids) - found:
        raise bad("exercise")


# ---------- to JSON ----------
def profile_json(p):
    return dict(gender=p.gender, birth=p.birth_year, height=p.height_cm, weight=p.weight_kg, goal=p.goal, level=p.level, days=p.days_per_week, equipment=p.equipment,
                target=dict(kcal=p.kcal, p=p.protein_g, c=p.carbs_g, f=p.fat_g) if p.kcal else None, lang=p.language, unit=p.weight_unit, theme=p.theme, color=p.color,
                coach=p.coach_personality, voice=p.voice_on, voiceLang=p.voice_language, photo=p.photo, onboarded=p.onboarded)


def split_json(s):
    return s and dict(id=s.id, name=s.name, source=s.source, days=[dict(id=d.id, day=d.weekday, name=d.name, list=[
        dict(ex=x.exercise_id, sets=x.target_sets, min=x.min_reps, max=x.max_reps, rest=x.rest_seconds) for x in d.exercises]) for d in s.days])


def session_json(s):
    return dict(id=s.id, day=s.day.isoformat(), name=s.name, split_day=s.split_day_id, status=s.status, feel=s.feel, started=ms(s.started_at), finished=ms(s.finished_at),
                exs=[dict(ex=x.exercise_id, sets=x.target_sets, min=x.min_reps, max=x.max_reps, rest=x.rest_seconds) for x in s.exercises],
                done=[dict(id=x.id, ex=x.exercise_id, n=x.set_number, kg=x.weight_kg, reps=x.reps, pr=x.is_pr, score=x.form_score, at=ms(x.logged_at)) for x in s.sets])


def meal_json(m):
    return dict(id=m.id, day=m.day.isoformat(), slot=m.slot, source=m.source, items=[dict(name=i.name, g=i.grams, kcal=i.kcal, p=i.protein_g, c=i.carbs_g, f=i.fat_g) for i in m.items])


def check_json(c):
    return dict(id=c.id, ex=c.exercise_id, at=ms(c.created_at), reps=c.total_reps, judged=c.judged_reps, good=c.correct_reps, valgus=c.knees_in, shallow=c.shallow, lean=c.leaning, score=c.score)


def everything(short=True):
    u = g.user.id

    def all_of(model, *where, order=None, limit=None):
        q = select(model).filter_by(user_id=u).where(*where)
        q = q.order_by(order) if order is not None else q
        return db.session.scalars(q.limit(limit) if short and limit else q).all()

    since = now().date() - timedelta(days=100) if short else date.min
    return dict(
        user=who(g.user), profile=profile_json(g.user.profile),
        split=split_json(db.session.scalar(select(Split).filter_by(user_id=u, status="active"))),
        sessions=[session_json(s) for s in all_of(WorkoutSession, WorkoutSession.status != "discarded", order=WorkoutSession.started_at.desc(), limit=400)][::-1],
        meals=[meal_json(m) for m in all_of(Meal, Meal.day >= since, order=Meal.created_at)],
        recovery={r.day.isoformat(): dict(sleep=r.sleep_hours, water=r.water_ml, streak=r.streak_days, score=r.score) for r in all_of(RecoveryLog, RecoveryLog.day >= since)},
        injuries=[dict(id=i.id, joint=i.joint, severity=i.severity, note=i.note, day=i.reported_on.isoformat(), resolved=i.resolved_on and i.resolved_on.isoformat()) for i in all_of(Injury, order=Injury.reported_on)],
        checks=[check_json(c) for c in all_of(FormCheck, order=FormCheck.created_at.desc(), limit=100)][::-1],
        weights={w.day.isoformat(): w.weight_kg for w in all_of(BodyWeight)},
        shopping=[dict(id=s.id, name=s.name, note=s.note, done=s.done) for s in all_of(ShoppingItem, order=ShoppingItem.position)],
        chat=[message_json(m) for m in all_of(ChatMessage, order=ChatMessage.id.desc(), limit=60)][::-1],
        memories=memories())


@bp.get("/state")
@signed_in
def state():
    return ok(**everything())


@bp.get("/export")
@signed_in
def export():
    """Everything the app knows about the person, as one file."""
    res = ok(**everything(short=False))
    res.headers["Content-Disposition"] = "attachment; filename=fitmate-data.json"
    return res


# ---------- saving ----------
@bp.put("/profile")
@signed_in
def save_profile():
    d, p = body(), g.user.profile
    year = now().year
    for key, column, value in (
        ("gender", "gender", lambda: choice(d, "gender", ("Man", "Woman"))), ("birth", "birth_year", lambda: number(d, "birth", year - 100, year - 13, whole=True)),
        ("height", "height_cm", lambda: number(d, "height", 100, 250)), ("weight", "weight_kg", lambda: number(d, "weight", 25, 350)),
        ("goal", "goal", lambda: choice(d, "goal", GOALS)), ("level", "level", lambda: choice(d, "level", LEVELS)),
        ("days", "days_per_week", lambda: number(d, "days", 1, 7, whole=True)), ("equipment", "equipment", lambda: choice(d, "equipment", EQUIPMENT)),
        ("lang", "language", lambda: choice(d, "lang", ("ar", "en"), p.language)), ("unit", "weight_unit", lambda: choice(d, "unit", ("kg", "lb"), p.weight_unit)),
        ("theme", "theme", lambda: choice(d, "theme", ("dark", "light"), p.theme)), ("color", "color", lambda: choice(d, "color", COLORS, p.color)), ("coach", "coach_personality", lambda: choice(d, "coach", ("friendly", "strict", "scientific"), p.coach_personality)),
        ("voice", "voice_on", lambda: bool(d["voice"])), ("voiceLang", "voice_language", lambda: choice(d, "voiceLang", ("ar", "en"), p.voice_language)),
        ("onboarded", "onboarded", lambda: bool(d["onboarded"])),
    ):
        if key in d:
            setattr(p, column, value())
    if "name" in d:
        g.user.full_name = string(d, "name", 100, required=True)
    if "photo" in d:
        photo = string(d, "photo", 60_000)
        if photo and not photo.startswith("data:image/jpeg;base64,"):
            raise bad("photo")
        p.photo = photo
    if d.get("target"):
        t = d["target"] if isinstance(d["target"], dict) else {}
        p.kcal, p.protein_g = number(t, "kcal", 1000, 7000, whole=True), number(t, "p", 20, 500, whole=True)
        p.carbs_g, p.fat_g = number(t, "c", 0, 1200, whole=True), number(t, "f", 10, 400, whole=True)
        if None in (p.kcal, p.protein_g, p.carbs_g, p.fat_g):
            raise bad("target")
    db.session.commit()
    return ok()


def planned(x, position):
    """One planned exercise, in a split or a session."""
    low, high = number(x, "min", 1, 600, whole=True), number(x, "max", 1, 600, whole=True)
    sets = number(x, "sets", 1, 10, whole=True)
    if None in (low, high, sets) or low > high:
        raise bad("reps")
    return dict(position=position, exercise_id=x.get("ex"), target_sets=sets, min_reps=low, max_reps=high, rest_seconds=number(x, "rest", 60, 180, 90, whole=True))


@bp.put("/split")
@signed_in
def save_split():
    """Saves the active plan. A plan with a new id replaces the active one, which is kept as archived."""
    d = body()
    days = rows(d, "days", 7)
    if not days or len({x.get("day") for x in days}) != len(days):
        raise bad("days")
    known_exercises([x.get("ex") for x_day in days for x in rows(x_day, "list", 20)])
    split = mine(Split, d.get("id"))
    for other in db.session.scalars(select(Split).filter_by(user_id=g.user.id, status="active")):
        if other is not split:
            other.status = "archived"
    db.session.flush()
    if not split:
        split = Split(id=d["id"], user_id=g.user.id)
        db.session.add(split)
    split.name, split.source, split.status = string(d, "name", 100, required=True), choice(d, "source", ("manual", "ai", "rules"), "manual"), "active"
    db.session.flush()
    keep = [as_id(x.get("id")) for x in days]
    old = {x.id: x for x in split.days}
    if len(set(keep)) != len(keep) or any(i not in old and db.session.get(SplitDay, i) for i in keep):
        raise bad("id")
    for i, x in enumerate(days):  # a day that stays keeps its row, so past sessions stay linked to it
        row = old.pop(x["id"], None) or SplitDay(id=x["id"], split_id=split.id)
        row.position, row.name, row.weekday = i, string(x, "name", 50, required=True), number(x, "day", 0, 6, whole=True)
        if row.weekday is None:
            raise bad("day")
        db.session.add(row)
        row.exercises.clear()
        db.session.flush()
        row.exercises.extend(SplitExercise(**planned(e, k)) for k, e in enumerate(rows(x, "list", 20)))
    for row in old.values():
        db.session.delete(row)
    db.session.commit()
    return ok()


@bp.put("/sessions/<sid>")
@signed_in
def save_session(sid):
    d, s = body(), mine(WorkoutSession, sid)
    exs, done = rows(d, "exs", 40), rows(d, "done", 300)
    known_exercises([x.get("ex") for x in exs + done])
    if not s:
        s = WorkoutSession(id=sid, user_id=g.user.id)
        db.session.add(s)
    s.day, s.name = as_day(d.get("day")), string(d, "name", 100, required=True)
    s.status, s.feel = choice(d, "status", ("in_progress", "completed", "discarded"), "in_progress"), choice(d, "feel", ("Easy", "Just right", "Hard"))
    s.started_at, s.finished_at = as_time(d.get("started"), "started", now()), as_time(d.get("finished"), "finished")
    day = d.get("split_day")
    owner = isinstance(day, str) and db.session.scalar(select(Split.user_id).join(SplitDay, SplitDay.split_id == Split.id).where(SplitDay.id == day))
    s.split_day_id = day if owner == g.user.id else None  # the plan may have changed since
    s.exercises.clear()
    s.sets.clear()
    db.session.flush()
    s.exercises.extend(SessionExercise(**planned(x, i)) for i, x in enumerate(exs))
    best = best_before(s, {x["ex"] for x in done})
    for x in sorted(done, key=lambda x: (x.get("at") or 0, x.get("n") or 0)):
        kg, reps = number(x, "kg", 0, 1000, 0), number(x, "reps", 1, 2000, whole=True)
        if reps is None:
            raise bad("reps")
        ex, old = x["ex"], best.get(x["ex"])
        # BR-2: heavier than every earlier set, and the first set ever is not a record
        pr = old is not None and kg > old
        best[ex] = kg if old is None else max(old, kg)
        if db.session.get(WorkoutSet, as_id(x.get("id"))):
            raise bad("id")
        s.sets.append(WorkoutSet(id=x["id"], exercise_id=ex, set_number=number(x, "n", 1, 300, 1, whole=True), weight_kg=kg, reps=reps, is_pr=pr,
                                 form_score=number(x, "score", 0, 100, whole=True), logged_at=as_time(x.get("at"), default=now())))
    db.session.commit()
    return ok(records=[x.id for x in s.sets if x.is_pr])


def best_before(s, ids):
    """Heaviest weight of each exercise in the person's earlier sessions."""
    if not ids:
        return {}
    q = select(WorkoutSet.exercise_id, func.max(WorkoutSet.weight_kg)).join(WorkoutSession).where(
        WorkoutSession.user_id == g.user.id, WorkoutSession.status != "discarded", WorkoutSession.id != s.id,
        WorkoutSession.started_at < s.started_at, WorkoutSet.exercise_id.in_(ids)).group_by(WorkoutSet.exercise_id)
    return {ex: kg for ex, kg in db.session.execute(q)}


@bp.delete("/sessions/<sid>")
@signed_in
def delete_session(sid):
    return remove(WorkoutSession, sid)


@bp.put("/meals/<mid>")
@signed_in
def save_meal(mid):
    d, m = body(), mine(Meal, mid)
    items = rows(d, "items", 40)
    if not items:
        raise bad("items")
    if not m:
        m = Meal(id=mid, user_id=g.user.id)
        db.session.add(m)
    m.day, m.slot, m.source = as_day(d.get("day")), choice(d, "slot", SLOTS, "Snack"), choice(d, "source", ("photo", "label", "manual", "foods", "recipe"), "manual")
    m.items.clear()
    db.session.flush()
    m.items.extend(MealItem(position=i, name=string(x, "name", 100, required=True), grams=number(x, "g", 0, 10000), kcal=number(x, "kcal", 0, 10000, 0),
                            protein_g=number(x, "p", 0, 2000, 0), carbs_g=number(x, "c", 0, 2000, 0), fat_g=number(x, "f", 0, 2000, 0)) for i, x in enumerate(items))
    db.session.commit()
    return ok()


@bp.delete("/meals/<mid>")
@signed_in
def delete_meal(mid):
    return remove(Meal, mid)


def recovery_score(sleep, water, streak):
    """BR-3. The 0.5 rounds halves up, like the app does."""
    return int(50 * min((sleep or 0) / 8, 1) + 30 * min(water / 2500, 1) + 20 * min(streak / 7, 1) + 0.5)


@bp.put("/recovery/<day>")
@signed_in
def save_recovery(day):
    d, day = body(), as_day(day)
    r = db.session.get(RecoveryLog, (g.user.id, day))
    if not r:
        r = RecoveryLog(user_id=g.user.id, day=day)
        db.session.add(r)
    r.sleep_hours, r.water_ml = number(d, "sleep", 0, 24), number(d, "water", 0, 15000, 0, whole=True)
    logged = set(db.session.scalars(select(RecoveryLog.day).where(RecoveryLog.user_id == g.user.id, RecoveryLog.day < day, RecoveryLog.day >= day - timedelta(days=400))))
    streak = 1
    while day - timedelta(days=streak) in logged:
        streak += 1
    r.streak_days, r.score = streak, recovery_score(r.sleep_hours, r.water_ml, streak)
    db.session.commit()
    return ok(streak=streak, score=r.score)


@bp.put("/injuries/<iid>")
@signed_in
def save_injury(iid):
    d, i = body(), mine(Injury, iid)
    if not i:
        i = Injury(id=iid, user_id=g.user.id)
        db.session.add(i)
    i.joint, i.severity, i.note = choice(d, "joint", JOINTS), choice(d, "severity", ("mild", "moderate", "severe"), "mild"), string(d, "note", 300)
    if not i.joint:
        raise bad("joint")
    i.reported_on, i.resolved_on = as_day(d.get("day")), as_day(d["resolved"], "resolved") if d.get("resolved") else None
    db.session.commit()
    return ok()


@bp.delete("/injuries/<iid>")
@signed_in
def delete_injury(iid):
    return remove(Injury, iid)


@bp.put("/checks/<cid>")
@signed_in
def save_check(cid):
    d, c = body(), mine(FormCheck, cid)
    known_exercises([d.get("ex")])
    if not c:
        c = FormCheck(id=cid, user_id=g.user.id)
        db.session.add(c)
    n = {k: number(d, k, 0, 1000, 0, whole=True) for k in ("reps", "judged", "good", "valgus", "shallow", "lean")}
    if not n["good"] <= n["judged"] <= n["reps"]:
        raise bad("reps")
    c.exercise_id, c.created_at = d["ex"], as_time(d.get("at"), default=now())
    c.total_reps, c.judged_reps, c.correct_reps, c.knees_in, c.shallow, c.leaning = n["reps"], n["judged"], n["good"], n["valgus"], n["shallow"], n["lean"]
    c.score = number(d, "score", 0, 100, whole=True)
    db.session.commit()
    return ok()


@bp.put("/weights/<day>")
@signed_in
def save_weight(day):
    kg = number(body(), "kg", 25, 350)
    if kg is None:
        raise bad("kg")
    day = as_day(day)
    db.session.merge(BodyWeight(user_id=g.user.id, day=day, weight_kg=kg))
    newest = db.session.scalar(select(func.max(BodyWeight.day)).filter_by(user_id=g.user.id))
    if not newest or day >= newest:
        g.user.profile.weight_kg = kg
    db.session.commit()
    return ok()


@bp.delete("/weights/<day>")
@signed_in
def delete_weight(day):
    db.session.execute(delete(BodyWeight).filter_by(user_id=g.user.id, day=as_day(day)))
    db.session.commit()
    return ok()


@bp.put("/shopping")
@signed_in
def save_shopping():
    items = rows(body(), "items", 200)
    db.session.execute(delete(ShoppingItem).filter_by(user_id=g.user.id))
    for i, x in enumerate(items):
        if db.session.get(ShoppingItem, as_id(x.get("id"))):
            raise bad("id")
        db.session.add(ShoppingItem(id=x["id"], user_id=g.user.id, position=i, name=string(x, "name", 100, required=True), note=string(x, "note", 60), done=bool(x.get("done"))))
    db.session.commit()
    return ok()
