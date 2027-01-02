"""The database. Works the same on SQLite (default) and PostgreSQL.

Rows a person creates use ids made on the phone (UUIDs). A change that was queued while offline can
then be sent again without making a second copy.
Weights are always kilograms. Days are the person's own calendar day, not UTC.
"""
from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import CheckConstraint as Check, Index, event, text
from sqlalchemy.engine import Engine

db = SQLAlchemy()
C, Int, Str, Text, Num, Date, Bool = db.Column, db.Integer, db.String, db.Text, db.Float, db.Date, db.Boolean
Time = db.DateTime(timezone=True)

GOALS = ("Build muscle", "Lose fat", "Get stronger", "Stay fit")
LEVELS = ("Beginner", "Intermediate", "Advanced")
EQUIPMENT = ("full_gym", "dumbbells", "bodyweight")
COLORS = ("lime", "ocean", "violet", "orange", "rose", "mono")  # the themes in web/app.css
JOINTS = ("knee", "hip", "lower_back", "shoulder", "elbow", "wrist", "ankle", "neck")
SLOTS = ("Breakfast", "Lunch", "Dinner", "Snack")
GROUPS = ("Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Full body", "Cardio", "Stretching")
GEAR = ("Bodyweight", "Dumbbell", "Barbell", "Machine", "Cable", "Kettlebell", "Band", "Bars and rings", "Cardio machine", "Other")
MUSCLES = ("Chest", "Shoulders", "Biceps", "Forearms", "Core", "Quads", "Inner thighs", "Back", "Traps", "Triceps",
           "Lower back", "Glutes", "Hamstrings", "Calves")
UNITS = ("reps", "seconds", "minutes")


def now():
    return datetime.now(timezone.utc)


def one_of(column, values):
    return Check(f"{column} IN ({', '.join(repr(v) for v in values)})")


def owner(**kw):
    return C(Int, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True, **kw)


def exercise_fk():
    return C(Str(80), db.ForeignKey("exercises.id"), nullable=False)


@event.listens_for(Engine, "connect")
def _sqlite_settings(conn, _):
    if type(conn).__module__.startswith("sqlite3"):
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")


# ---------- accounts ----------
class User(db.Model):
    __tablename__ = "users"
    id = C(Int, primary_key=True)
    full_name = C(Str(100), nullable=False)
    email = C(Str(255), nullable=False, unique=True)
    password_hash = C(Str(255), nullable=False)
    role = C(Str(10), nullable=False, default="trainee")
    created_at = C(Time, nullable=False, default=now)
    profile = db.relationship("Profile", uselist=False, lazy="joined", passive_deletes=True)
    __table_args__ = (one_of("role", ("trainee", "admin")),)


class LoginSession(db.Model):
    """A signed-in device. Only the hash of the token is kept."""
    __tablename__ = "login_sessions"
    token_hash = C(Str(64), primary_key=True)
    user_id = owner()
    created_at = C(Time, nullable=False, default=now)
    expires_at = C(Time, nullable=False)


class PasswordReset(db.Model):
    __tablename__ = "password_resets"
    user_id = C(Int, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    code_hash = C(Str(255), nullable=False)
    attempts = C(Int, nullable=False, default=0)
    expires_at = C(Time, nullable=False)


class Profile(db.Model):
    __tablename__ = "profiles"
    user_id = C(Int, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    gender = C(Str(10))
    birth_year = C(Int)
    height_cm = C(Num)
    weight_kg = C(Num)
    goal = C(Str(20))
    level = C(Str(15))
    days_per_week = C(Int)
    equipment = C(Str(15))
    kcal = C(Int)
    protein_g = C(Int)
    carbs_g = C(Int)
    fat_g = C(Int)
    language = C(Str(2), nullable=False, default="ar")
    weight_unit = C(Str(2), nullable=False, default="kg")
    theme = C(Str(5), nullable=False, default="dark")
    color = C(Str(10), nullable=False, default="lime")
    coach_personality = C(Str(10), nullable=False, default="friendly")
    voice_on = C(Bool, nullable=False, default=True)
    voice_language = C(Str(2), nullable=False, default="ar")
    photo = C(Text)  # a 200 px JPEG as a data URL
    onboarded = C(Bool, nullable=False, default=False)
    __table_args__ = (
        one_of("gender", ("Man", "Woman")), one_of("goal", GOALS), one_of("level", LEVELS), one_of("equipment", EQUIPMENT),
        one_of("language", ("ar", "en")), one_of("voice_language", ("ar", "en")), one_of("weight_unit", ("kg", "lb")), one_of("theme", ("dark", "light")), one_of("color", COLORS),
        one_of("coach_personality", ("friendly", "strict", "scientific")), Check("days_per_week BETWEEN 1 AND 7"),
        Check("height_cm BETWEEN 100 AND 250"), Check("weight_kg BETWEEN 25 AND 350"), Check("birth_year BETWEEN 1900 AND 2100"),
    )


# ---------- exercise library ----------
class Exercise(db.Model):
    """One row per exercise. The pictures and steps of the built-in ones live in web/; this row holds what the
    server needs, and anything an admin changed or added."""
    __tablename__ = "exercises"
    id = C(Str(80), primary_key=True)
    name_en = C(Str(100), nullable=False)
    name_ar = C(Str(100), nullable=False)
    description_en = C(Str(1000))
    description_ar = C(Str(1000))
    steps_en = C(Text)  # one step per line
    steps_ar = C(Text)
    muscle_group = C(Str(20), nullable=False)
    equipment = C(Str(20), nullable=False)
    level = C(Str(15), nullable=False)
    unit = C(Str(10), nullable=False, default="reps")
    is_active = C(Bool, nullable=False, default=True)
    is_custom = C(Bool, nullable=False, default=False)  # added by an admin
    is_edited = C(Bool, nullable=False, default=False)  # built in, then changed by an admin
    muscles = db.relationship("ExerciseMuscle", lazy="selectin", cascade="all, delete-orphan")
    joints = db.relationship("ExerciseJoint", lazy="selectin", cascade="all, delete-orphan")
    __table_args__ = (one_of("muscle_group", GROUPS), one_of("equipment", GEAR), one_of("level", LEVELS), one_of("unit", UNITS))


class ExerciseMuscle(db.Model):
    __tablename__ = "exercise_muscles"
    exercise_id = C(Str(80), db.ForeignKey("exercises.id", ondelete="CASCADE"), primary_key=True)
    muscle = C(Str(20), primary_key=True)
    is_primary = C(Bool, nullable=False, default=True)
    __table_args__ = (one_of("muscle", MUSCLES),)


class ExerciseJoint(db.Model):
    """The joints an exercise loads. Plans leave it out while one of them hurts."""
    __tablename__ = "exercise_joints"
    exercise_id = C(Str(80), db.ForeignKey("exercises.id", ondelete="CASCADE"), primary_key=True)
    joint = C(Str(15), primary_key=True)
    __table_args__ = (one_of("joint", JOINTS),)


class Injury(db.Model):
    __tablename__ = "injuries"
    id = C(Str(36), primary_key=True)
    user_id = owner()
    joint = C(Str(15), nullable=False)
    severity = C(Str(10), nullable=False)
    note = C(Str(300))
    reported_on = C(Date, nullable=False)
    resolved_on = C(Date)  # active while empty
    __table_args__ = (one_of("joint", JOINTS), one_of("severity", ("mild", "moderate", "severe")))


# ---------- plan ----------
class Split(db.Model):
    __tablename__ = "splits"
    id = C(Str(36), primary_key=True)
    user_id = owner()
    name = C(Str(100), nullable=False)
    source = C(Str(10), nullable=False)
    status = C(Str(10), nullable=False, default="active")
    created_at = C(Time, nullable=False, default=now)
    days = db.relationship("SplitDay", lazy="selectin", order_by="SplitDay.position", cascade="all, delete-orphan")
    __table_args__ = (one_of("source", ("manual", "ai", "rules")), one_of("status", ("active", "archived")),
                      Index("ux_one_active_split", "user_id", unique=True, sqlite_where=text("status = 'active'"), postgresql_where=text("status = 'active'")))


class SplitDay(db.Model):
    __tablename__ = "split_days"
    id = C(Str(36), primary_key=True)
    split_id = C(Str(36), db.ForeignKey("splits.id", ondelete="CASCADE"), nullable=False, index=True)
    position = C(Int, nullable=False)
    weekday = C(Int, nullable=False)  # 0 = Sunday, like JavaScript
    name = C(Str(50), nullable=False)
    exercises = db.relationship("SplitExercise", lazy="selectin", order_by="SplitExercise.position", cascade="all, delete-orphan")
    __table_args__ = (Check("weekday BETWEEN 0 AND 6"),)


class SplitExercise(db.Model):
    __tablename__ = "split_exercises"
    split_day_id = C(Str(36), db.ForeignKey("split_days.id", ondelete="CASCADE"), primary_key=True)
    position = C(Int, primary_key=True)
    exercise_id = exercise_fk()
    target_sets = C(Int, nullable=False)
    min_reps = C(Int, nullable=False)  # reps, or seconds / minutes: see exercises.unit
    max_reps = C(Int, nullable=False)
    rest_seconds = C(Int, nullable=False, default=90)
    __table_args__ = (Check("target_sets BETWEEN 1 AND 10"), Check("min_reps >= 1 AND max_reps >= min_reps"), Check("rest_seconds BETWEEN 60 AND 180"))


# ---------- training ----------
class WorkoutSession(db.Model):
    __tablename__ = "workout_sessions"
    id = C(Str(36), primary_key=True)
    user_id = owner()
    split_day_id = C(Str(36), db.ForeignKey("split_days.id", ondelete="SET NULL"))
    name = C(Str(100), nullable=False)
    day = C(Date, nullable=False)
    status = C(Str(15), nullable=False, default="in_progress")
    feel = C(Str(10))
    started_at = C(Time, nullable=False)
    finished_at = C(Time)
    exercises = db.relationship("SessionExercise", lazy="selectin", order_by="SessionExercise.position", cascade="all, delete-orphan")
    sets = db.relationship("WorkoutSet", lazy="selectin", order_by="WorkoutSet.set_number", cascade="all, delete-orphan")
    __table_args__ = (one_of("status", ("in_progress", "completed", "discarded")), one_of("feel", ("Easy", "Just right", "Hard")))


class SessionExercise(db.Model):
    """What the session was meant to contain, copied from the plan, so later plan changes do not rewrite history."""
    __tablename__ = "session_exercises"
    session_id = C(Str(36), db.ForeignKey("workout_sessions.id", ondelete="CASCADE"), primary_key=True)
    position = C(Int, primary_key=True)
    exercise_id = exercise_fk()
    target_sets = C(Int, nullable=False)
    min_reps = C(Int, nullable=False)
    max_reps = C(Int, nullable=False)
    rest_seconds = C(Int, nullable=False)


class WorkoutSet(db.Model):
    __tablename__ = "workout_sets"
    id = C(Str(36), primary_key=True)
    session_id = C(Str(36), db.ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    exercise_id = exercise_fk()
    set_number = C(Int, nullable=False)
    weight_kg = C(Num, nullable=False, default=0)
    reps = C(Int, nullable=False)  # reps, or seconds / minutes: see exercises.unit
    is_pr = C(Bool, nullable=False, default=False)
    form_score = C(Int)
    logged_at = C(Time, nullable=False)
    __table_args__ = (Check("weight_kg >= 0"), Check("reps >= 1"), Check("form_score BETWEEN 0 AND 100"))


class FormCheck(db.Model):
    """Result of a camera check. The video never leaves the phone."""
    __tablename__ = "form_checks"
    id = C(Str(36), primary_key=True)
    user_id = owner()
    exercise_id = exercise_fk()
    created_at = C(Time, nullable=False)
    total_reps = C(Int, nullable=False)
    judged_reps = C(Int, nullable=False)   # reps done facing the camera
    correct_reps = C(Int, nullable=False)
    knees_in = C(Int, nullable=False, default=0)
    shallow = C(Int, nullable=False, default=0)
    leaning = C(Int, nullable=False, default=0)
    score = C(Int)
    __table_args__ = (Check("correct_reps >= 0 AND correct_reps <= judged_reps AND judged_reps <= total_reps"),)


# ---------- food ----------
class Meal(db.Model):
    __tablename__ = "meals"
    id = C(Str(36), primary_key=True)
    user_id = owner()
    day = C(Date, nullable=False, index=True)
    slot = C(Str(10), nullable=False)
    source = C(Str(10), nullable=False)
    created_at = C(Time, nullable=False, default=now)
    items = db.relationship("MealItem", lazy="selectin", order_by="MealItem.position", cascade="all, delete-orphan")
    __table_args__ = (one_of("slot", SLOTS), one_of("source", ("photo", "label", "manual", "foods", "recipe")))


class MealItem(db.Model):
    __tablename__ = "meal_items"
    meal_id = C(Str(36), db.ForeignKey("meals.id", ondelete="CASCADE"), primary_key=True)
    position = C(Int, primary_key=True)
    name = C(Str(100), nullable=False)
    grams = C(Num)
    kcal = C(Num, nullable=False)
    protein_g = C(Num, nullable=False)
    carbs_g = C(Num, nullable=False)
    fat_g = C(Num, nullable=False)
    __table_args__ = (Check("kcal >= 0 AND protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0"),)


class ShoppingItem(db.Model):
    __tablename__ = "shopping_items"
    id = C(Str(36), primary_key=True)
    user_id = owner()
    position = C(Int, nullable=False)
    name = C(Str(100), nullable=False)
    note = C(Str(60))
    done = C(Bool, nullable=False, default=False)


# ---------- recovery and body ----------
class RecoveryLog(db.Model):
    """Water and sleep are separate: one can be logged without the other."""
    __tablename__ = "recovery_logs"
    user_id = C(Int, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    day = C(Date, primary_key=True)
    sleep_hours = C(Num)
    water_ml = C(Int, nullable=False, default=0)
    streak_days = C(Int, nullable=False, default=1)
    score = C(Int, nullable=False, default=0)
    __table_args__ = (Check("sleep_hours BETWEEN 0 AND 24"), Check("water_ml BETWEEN 0 AND 15000"), Check("score BETWEEN 0 AND 100"))


class BodyWeight(db.Model):
    __tablename__ = "body_weights"
    user_id = C(Int, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    day = C(Date, primary_key=True)
    weight_kg = C(Num, nullable=False)
    __table_args__ = (Check("weight_kg BETWEEN 25 AND 350"),)


# ---------- coach ----------
class ChatMessage(db.Model):
    __tablename__ = "chat_messages"
    id = C(Int, primary_key=True)
    user_id = owner()
    sender = C(Str(10), nullable=False)
    content = C(Text, nullable=False)
    action = C(Str(20))           # the button under a reply
    about_pain = C(Bool, nullable=False, default=False)
    by_ai = C(Bool, nullable=False, default=False)
    sent_at = C(Time, nullable=False, default=now)
    __table_args__ = (one_of("sender", ("me", "coach")),)


class CoachMemory(db.Model):
    __tablename__ = "coach_memories"
    id = C(Int, primary_key=True)
    user_id = owner()
    fact = C(Str(300), nullable=False)
    created_at = C(Time, nullable=False, default=now)


class AiUse(db.Model):
    """How many AI requests a person made in a day, to keep the cost under control."""
    __tablename__ = "ai_use"
    user_id = C(Int, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    day = C(Date, primary_key=True)
    requests = C(Int, nullable=False, default=0)
