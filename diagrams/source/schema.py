"""Single source of truth for the database. The ERD, the schema document and the SQL come from here."""
# column: (name, type, flags, reference, note)   flags: PK FK UQ NULL ID(identity)
T = {}
def table(name, purpose, cols, checks=(), uniques=(), extra=()):
    T[name] = dict(purpose=purpose, cols=[(c + ("",) * (5 - len(c))) for c in cols],
                   checks=list(checks), uniques=list(uniques), extra=list(extra))
def one_of(col, *v): return f"{col} IN (" + ", ".join(f"'{x}'" for x in v) + ")"
NOW = "DEFAULT SYSUTCDATETIME()"

table("users", "Login account of a trainee or an admin.", [
    ("user_id", "INT", "PK ID"), ("full_name", "NVARCHAR(100)", ""), ("email", "NVARCHAR(255)", "UQ"),
    ("password_hash", "NVARCHAR(255)", "", "", "Never the plain password"),
    ("role", "NVARCHAR(10)", "", "", "trainee or admin"), ("created_at", "DATETIME2", "", "", NOW)],
    [one_of("role", "trainee", "admin")])
table("profiles", "Training profile and settings. One row per user, created at registration.", [
    ("user_id", "INT", "PK FK", "users.user_id"), ("goal", "NVARCHAR(20)", "NULL", "", "Filled in by onboarding"),
    ("experience_level", "NVARCHAR(15)", "NULL"), ("days_per_week", "TINYINT", "NULL"),
    ("equipment", "NVARCHAR(15)", "NULL"), ("height_cm", "DECIMAL(5,1)", "NULL"), ("weight_kg", "DECIMAL(5,2)", "NULL"),
    ("language", "NCHAR(2)", "", "", "DEFAULT 'ar'"), ("weight_unit", "NCHAR(2)", "", "", "DEFAULT 'kg'"),
    ("theme", "NVARCHAR(5)", "", "", "DEFAULT 'dark'"), ("coach_personality", "NVARCHAR(10)", "", "", "DEFAULT 'friendly'"),
    ("onboarding_completed", "BIT", "", "", "DEFAULT 0")],
    [one_of("goal", "build_muscle", "lose_fat", "gain_strength", "stay_fit"),
     one_of("experience_level", "beginner", "intermediate", "advanced"), "days_per_week BETWEEN 1 AND 7",
     one_of("equipment", "full_gym", "dumbbells", "bodyweight"), one_of("language", "ar", "en"),
     one_of("weight_unit", "kg", "lb"), one_of("theme", "dark", "light"),
     one_of("coach_personality", "friendly", "strict", "scientific")])
table("muscle_groups", "Lookup list: chest, back, quads and so on.", [
    ("muscle_group_id", "INT", "PK ID"), ("name_en", "NVARCHAR(50)", "UQ"), ("name_ar", "NVARCHAR(50)", "UQ")])
table("joints", "Lookup list: knee, shoulder, elbow and so on.", [
    ("joint_id", "INT", "PK ID"), ("name_en", "NVARCHAR(50)", "UQ"), ("name_ar", "NVARCHAR(50)", "UQ")])
table("exercises", "Exercise library, managed by the admin.", [
    ("exercise_id", "INT", "PK ID"), ("name_en", "NVARCHAR(100)", "UQ"), ("name_ar", "NVARCHAR(100)", ""),
    ("description_en", "NVARCHAR(1000)", ""), ("description_ar", "NVARCHAR(1000)", ""),
    ("equipment", "NVARCHAR(15)", ""), ("difficulty", "NVARCHAR(15)", ""), ("media_url", "NVARCHAR(500)", "NULL"),
    ("supports_form_check", "BIT", "", "", "DEFAULT 0"),
    ("is_active", "BIT", "", "", "DEFAULT 1. Exercises are deactivated, not deleted")],
    [one_of("equipment", "full_gym", "dumbbells", "bodyweight"), one_of("difficulty", "beginner", "intermediate", "advanced")])
table("exercise_muscles", "Which muscles an exercise trains.", [
    ("exercise_id", "INT", "PK FK", "exercises.exercise_id"), ("muscle_group_id", "INT", "PK FK", "muscle_groups.muscle_group_id"),
    ("is_primary", "BIT", "", "", "DEFAULT 1")])
table("exercise_joints", "Which joints an exercise loads. Used to exclude exercises when a joint is injured.", [
    ("exercise_id", "INT", "PK FK", "exercises.exercise_id"), ("joint_id", "INT", "PK FK", "joints.joint_id")])
table("injuries", "Joint pain reported by the user. Active while resolved_at is empty.", [
    ("injury_id", "INT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"), ("joint_id", "INT", "FK", "joints.joint_id"),
    ("severity", "NVARCHAR(10)", ""), ("note", "NVARCHAR(300)", "NULL"), ("reported_at", "DATETIME2", "", "", NOW),
    ("resolved_at", "DATETIME2", "NULL")], [one_of("severity", "mild", "moderate", "severe")])
table("workout_splits", "Weekly training plan, built by the user or proposed by the AI.", [
    ("split_id", "INT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"), ("name", "NVARCHAR(100)", ""),
    ("source", "NVARCHAR(10)", "", "", "manual or ai"), ("status", "NVARCHAR(10)", "", "", "DEFAULT 'draft'"),
    ("created_at", "DATETIME2", "", "", NOW)],
    [one_of("source", "manual", "ai"), one_of("status", "draft", "active", "archived")],
    extra=["CREATE UNIQUE INDEX ux_one_active_split ON workout_splits(user_id) WHERE status = 'active';"])
table("split_days", "One training day inside a split.", [
    ("split_day_id", "INT", "PK ID"), ("split_id", "INT", "FK CASCADE", "workout_splits.split_id"),
    ("day_number", "TINYINT", ""), ("name", "NVARCHAR(50)", "", "", "Push, Pull, Legs and so on")],
    ["day_number BETWEEN 1 AND 7"], ["split_id, day_number"])
table("split_exercises", "An exercise planned for a split day, with its targets.", [
    ("split_exercise_id", "INT", "PK ID"), ("split_day_id", "INT", "FK CASCADE", "split_days.split_day_id"),
    ("exercise_id", "INT", "FK", "exercises.exercise_id"), ("position", "TINYINT", ""), ("target_sets", "TINYINT", ""),
    ("min_reps", "TINYINT", ""), ("max_reps", "TINYINT", ""), ("rest_seconds", "SMALLINT", "", "", "DEFAULT 90")],
    ["target_sets BETWEEN 1 AND 10", "min_reps >= 1 AND max_reps >= min_reps", "rest_seconds BETWEEN 60 AND 180"],
    ["split_day_id, position"])
table("workout_sessions", "One visit to the gym. split_day_id is empty for a free session.", [
    ("session_id", "INT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"),
    ("split_day_id", "INT", "FK NULL", "split_days.split_day_id"), ("status", "NVARCHAR(15)", "", "", "DEFAULT 'in_progress'"),
    ("started_at", "DATETIME2", "", "", NOW), ("finished_at", "DATETIME2", "NULL")],
    [one_of("status", "in_progress", "completed", "discarded")])
table("workout_sets", "One logged set. Weight is always stored in kg.", [
    ("set_id", "INT", "PK ID"), ("session_id", "INT", "FK CASCADE", "workout_sessions.session_id"),
    ("exercise_id", "INT", "FK", "exercises.exercise_id"), ("set_number", "TINYINT", ""),
    ("weight_kg", "DECIMAL(6,2)", "", "", "0 for bodyweight exercises"), ("reps", "SMALLINT", ""),
    ("is_pr", "BIT", "", "", "DEFAULT 0"), ("logged_at", "DATETIME2", "", "", NOW)],
    ["weight_kg >= 0", "reps >= 1"], ["session_id, exercise_id, set_number"])
table("form_checks", "Result of one camera form check. The video itself is never stored.", [
    ("form_check_id", "INT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"),
    ("exercise_id", "INT", "FK", "exercises.exercise_id"), ("session_id", "INT", "FK NULL", "workout_sessions.session_id", "Empty when used outside a session"),
    ("total_reps", "SMALLINT", "", "", "Judged reps only"), ("correct_reps", "SMALLINT", ""), ("created_at", "DATETIME2", "", "", NOW)],
    ["total_reps >= 0 AND correct_reps BETWEEN 0 AND total_reps"])
table("form_check_errors", "How many reps had each error in a form check.", [
    ("form_check_id", "INT", "PK FK CASCADE", "form_checks.form_check_id"),
    ("error_code", "NVARCHAR(30)", "PK", "", "For the squat: valgus or shallow"), ("rep_count", "SMALLINT", "")], ["rep_count >= 1"])
table("meals", "One meal eaten by the user.", [
    ("meal_id", "INT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"), ("meal_type", "NVARCHAR(10)", ""),
    ("source", "NVARCHAR(10)", "", "", "photo or manual"), ("photo_url", "NVARCHAR(500)", "NULL"), ("eaten_at", "DATETIME2", "", "", NOW)],
    [one_of("meal_type", "breakfast", "lunch", "dinner", "snack"), one_of("source", "photo", "manual")])
table("meal_items", "One food inside a meal, with the values the user confirmed.", [
    ("meal_item_id", "INT", "PK ID"), ("meal_id", "INT", "FK CASCADE", "meals.meal_id"), ("food_name", "NVARCHAR(100)", ""),
    ("quantity_g", "DECIMAL(7,1)", ""), ("calories", "DECIMAL(7,1)", ""), ("protein_g", "DECIMAL(6,1)", ""),
    ("carbs_g", "DECIMAL(6,1)", ""), ("fat_g", "DECIMAL(6,1)", "")],
    ["quantity_g > 0", "calories >= 0 AND protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0"])
table("recovery_logs", "Daily sleep and water, with the recovery score.", [
    ("recovery_id", "INT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"), ("log_date", "DATE", ""),
    ("sleep_hours", "DECIMAL(3,1)", ""), ("water_ml", "INT", ""), ("streak_days", "INT", ""),
    ("score", "TINYINT", "", "", "0 to 100, saved as calculated that day")],
    ["sleep_hours BETWEEN 0 AND 24", "water_ml >= 0", "streak_days >= 0", "score BETWEEN 0 AND 100"], ["user_id, log_date"])
table("chat_messages", "Conversation between the user and the AI coach.", [
    ("message_id", "BIGINT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"), ("sender", "NVARCHAR(10)", "", "", "user or coach"),
    ("content", "NVARCHAR(MAX)", ""), ("sent_at", "DATETIME2", "", "", NOW)], [one_of("sender", "user", "coach")])
table("coach_memories", "Facts the coach remembers about the user.", [
    ("memory_id", "INT", "PK ID"), ("user_id", "INT", "FK", "users.user_id"),
    ("source_message_id", "BIGINT", "FK NULL", "chat_messages.message_id"), ("fact", "NVARCHAR(500)", ""), ("created_at", "DATETIME2", "", "", NOW)])

VERB = {("users","profiles"):"has",("users","injuries"):"reports",("users","workout_splits"):"owns",("users","workout_sessions"):"performs",
 ("users","form_checks"):"takes",("users","meals"):"eats",("users","recovery_logs"):"logs",("users","chat_messages"):"exchanges",("users","coach_memories"):"is described by",
 ("exercises","exercise_muscles"):"trains",("muscle_groups","exercise_muscles"):"is trained in",("exercises","exercise_joints"):"loads",("joints","exercise_joints"):"is loaded in",
 ("joints","injuries"):"is affected by",("workout_splits","split_days"):"contains",("split_days","split_exercises"):"contains",("exercises","split_exercises"):"is planned in",
 ("split_days","workout_sessions"):"is trained in",("workout_sessions","workout_sets"):"contains",("exercises","workout_sets"):"is logged in",("exercises","form_checks"):"is checked in",
 ("workout_sessions","form_checks"):"may include",("form_checks","form_check_errors"):"lists",("meals","meal_items"):"contains",("chat_messages","coach_memories"):"is source of"}

def relations():
    out = []
    for child, t in T.items():
        for n, ty, fl, ref, note in t["cols"]:
            if ref:
                parent = ref.split(".")[0]
                f = fl.split()
                one = "|o" if "NULL" in f else "||"
                many = "||" if child == "profiles" else "|{" if child == "meal_items" else "o{"
                out.append((parent, child, one, many, VERB[parent, child]))
    return out

def erd(tables=None, attrs=True):
    keep = tables or list(T)
    s = ["erDiagram"]
    for p, c, o, m, v in relations():
        if p in keep and c in keep: s.append(f'    {p} {o}--{m} {c} : "{v}"')
    for n in keep:
        if not attrs: s.append(f"    {n}"); continue
        s.append(f"    {n} {{")
        for c, ty, fl, ref, note in T[n]["cols"]:
            keys = ", ".join(k if k != "UQ" else "UK" for k in ("PK", "FK", "UQ") if k in fl.split())
            s.append(f"        {ty.split('(')[0].lower()} {c}" + (f" {keys}" if keys else ""))
        s.append("    }")
    return "\n".join(s)

def sql():
    s = ["-- FitMate database, Microsoft SQL Server (T-SQL).", "-- Run in an empty database. Tables are in foreign-key order.", ""]
    for n, t in T.items():
        L = []
        for c, ty, fl, ref, note in t["cols"]:
            f = fl.split()
            d = ""
            if note.startswith("DEFAULT"):
                d = " " + note.split(". ")[0]
            L.append(f"    {c} {ty}" + (" IDENTITY(1,1)" if "ID" in f else "") + (" NULL" if "NULL" in f else " NOT NULL") + d)
        pk = [c[0] for c in t["cols"] if "PK" in c[2].split()]
        L.append(f"    CONSTRAINT pk_{n} PRIMARY KEY ({', '.join(pk)})")
        for c in t["cols"]:
            f = c[2].split()
            if "UQ" in f: L.append(f"    CONSTRAINT uq_{n}_{c[0]} UNIQUE ({c[0]})")
            if c[3]:
                rt, rc = c[3].split(".")
                L.append(f"    CONSTRAINT fk_{n}_{c[0]} FOREIGN KEY ({c[0]}) REFERENCES {rt}({rc})" + (" ON DELETE CASCADE" if "CASCADE" in f else ""))
        for i, u in enumerate(t["uniques"], 1): L.append(f"    CONSTRAINT uq_{n}_{i} UNIQUE ({u})")
        for i, k in enumerate(t["checks"], 1): L.append(f"    CONSTRAINT ck_{n}_{i} CHECK ({k})")
        s += [f"-- {t['purpose']}", f"CREATE TABLE {n} (", ",\n".join(L), ");"] + t["extra"] + [""]
    return "\n".join(s)
