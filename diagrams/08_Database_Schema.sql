-- FitMate database, Microsoft SQL Server (T-SQL).
-- Run in an empty database. Tables are in foreign-key order.

-- Login account of a trainee or an admin.
CREATE TABLE users (
    user_id INT IDENTITY(1,1) NOT NULL,
    full_name NVARCHAR(100) NOT NULL,
    email NVARCHAR(255) NOT NULL,
    password_hash NVARCHAR(255) NOT NULL,
    role NVARCHAR(10) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_users PRIMARY KEY (user_id),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT ck_users_1 CHECK (role IN ('trainee', 'admin'))
);

-- Training profile and settings. One row per user, created at registration.
CREATE TABLE profiles (
    user_id INT NOT NULL,
    goal NVARCHAR(20) NULL,
    experience_level NVARCHAR(15) NULL,
    days_per_week TINYINT NULL,
    equipment NVARCHAR(15) NULL,
    height_cm DECIMAL(5,1) NULL,
    weight_kg DECIMAL(5,2) NULL,
    language NCHAR(2) NOT NULL DEFAULT 'ar',
    weight_unit NCHAR(2) NOT NULL DEFAULT 'kg',
    theme NVARCHAR(5) NOT NULL DEFAULT 'dark',
    coach_personality NVARCHAR(10) NOT NULL DEFAULT 'friendly',
    onboarding_completed BIT NOT NULL DEFAULT 0,
    CONSTRAINT pk_profiles PRIMARY KEY (user_id),
    CONSTRAINT fk_profiles_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT ck_profiles_1 CHECK (goal IN ('build_muscle', 'lose_fat', 'gain_strength', 'stay_fit')),
    CONSTRAINT ck_profiles_2 CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
    CONSTRAINT ck_profiles_3 CHECK (days_per_week BETWEEN 1 AND 7),
    CONSTRAINT ck_profiles_4 CHECK (equipment IN ('full_gym', 'dumbbells', 'bodyweight')),
    CONSTRAINT ck_profiles_5 CHECK (language IN ('ar', 'en')),
    CONSTRAINT ck_profiles_6 CHECK (weight_unit IN ('kg', 'lb')),
    CONSTRAINT ck_profiles_7 CHECK (theme IN ('dark', 'light')),
    CONSTRAINT ck_profiles_8 CHECK (coach_personality IN ('friendly', 'strict', 'scientific'))
);

-- Lookup list: chest, back, quads and so on.
CREATE TABLE muscle_groups (
    muscle_group_id INT IDENTITY(1,1) NOT NULL,
    name_en NVARCHAR(50) NOT NULL,
    name_ar NVARCHAR(50) NOT NULL,
    CONSTRAINT pk_muscle_groups PRIMARY KEY (muscle_group_id),
    CONSTRAINT uq_muscle_groups_name_en UNIQUE (name_en),
    CONSTRAINT uq_muscle_groups_name_ar UNIQUE (name_ar)
);

-- Lookup list: knee, shoulder, elbow and so on.
CREATE TABLE joints (
    joint_id INT IDENTITY(1,1) NOT NULL,
    name_en NVARCHAR(50) NOT NULL,
    name_ar NVARCHAR(50) NOT NULL,
    CONSTRAINT pk_joints PRIMARY KEY (joint_id),
    CONSTRAINT uq_joints_name_en UNIQUE (name_en),
    CONSTRAINT uq_joints_name_ar UNIQUE (name_ar)
);

-- Exercise library, managed by the admin.
CREATE TABLE exercises (
    exercise_id INT IDENTITY(1,1) NOT NULL,
    name_en NVARCHAR(100) NOT NULL,
    name_ar NVARCHAR(100) NOT NULL,
    description_en NVARCHAR(1000) NOT NULL,
    description_ar NVARCHAR(1000) NOT NULL,
    equipment NVARCHAR(15) NOT NULL,
    difficulty NVARCHAR(15) NOT NULL,
    media_url NVARCHAR(500) NULL,
    supports_form_check BIT NOT NULL DEFAULT 0,
    is_active BIT NOT NULL DEFAULT 1,
    CONSTRAINT pk_exercises PRIMARY KEY (exercise_id),
    CONSTRAINT uq_exercises_name_en UNIQUE (name_en),
    CONSTRAINT ck_exercises_1 CHECK (equipment IN ('full_gym', 'dumbbells', 'bodyweight')),
    CONSTRAINT ck_exercises_2 CHECK (difficulty IN ('beginner', 'intermediate', 'advanced'))
);

-- Which muscles an exercise trains.
CREATE TABLE exercise_muscles (
    exercise_id INT NOT NULL,
    muscle_group_id INT NOT NULL,
    is_primary BIT NOT NULL DEFAULT 1,
    CONSTRAINT pk_exercise_muscles PRIMARY KEY (exercise_id, muscle_group_id),
    CONSTRAINT fk_exercise_muscles_exercise_id FOREIGN KEY (exercise_id) REFERENCES exercises(exercise_id),
    CONSTRAINT fk_exercise_muscles_muscle_group_id FOREIGN KEY (muscle_group_id) REFERENCES muscle_groups(muscle_group_id)
);

-- Which joints an exercise loads. Used to exclude exercises when a joint is injured.
CREATE TABLE exercise_joints (
    exercise_id INT NOT NULL,
    joint_id INT NOT NULL,
    CONSTRAINT pk_exercise_joints PRIMARY KEY (exercise_id, joint_id),
    CONSTRAINT fk_exercise_joints_exercise_id FOREIGN KEY (exercise_id) REFERENCES exercises(exercise_id),
    CONSTRAINT fk_exercise_joints_joint_id FOREIGN KEY (joint_id) REFERENCES joints(joint_id)
);

-- Joint pain reported by the user. Active while resolved_at is empty.
CREATE TABLE injuries (
    injury_id INT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    joint_id INT NOT NULL,
    severity NVARCHAR(10) NOT NULL,
    note NVARCHAR(300) NULL,
    reported_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    resolved_at DATETIME2 NULL,
    CONSTRAINT pk_injuries PRIMARY KEY (injury_id),
    CONSTRAINT fk_injuries_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT fk_injuries_joint_id FOREIGN KEY (joint_id) REFERENCES joints(joint_id),
    CONSTRAINT ck_injuries_1 CHECK (severity IN ('mild', 'moderate', 'severe'))
);

-- Weekly training plan, built by the user or proposed by the AI.
CREATE TABLE workout_splits (
    split_id INT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    name NVARCHAR(100) NOT NULL,
    source NVARCHAR(10) NOT NULL,
    status NVARCHAR(10) NOT NULL DEFAULT 'draft',
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_workout_splits PRIMARY KEY (split_id),
    CONSTRAINT fk_workout_splits_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT ck_workout_splits_1 CHECK (source IN ('manual', 'ai')),
    CONSTRAINT ck_workout_splits_2 CHECK (status IN ('draft', 'active', 'archived'))
);
CREATE UNIQUE INDEX ux_one_active_split ON workout_splits(user_id) WHERE status = 'active';

-- One training day inside a split.
CREATE TABLE split_days (
    split_day_id INT IDENTITY(1,1) NOT NULL,
    split_id INT NOT NULL,
    day_number TINYINT NOT NULL,
    name NVARCHAR(50) NOT NULL,
    CONSTRAINT pk_split_days PRIMARY KEY (split_day_id),
    CONSTRAINT fk_split_days_split_id FOREIGN KEY (split_id) REFERENCES workout_splits(split_id) ON DELETE CASCADE,
    CONSTRAINT uq_split_days_1 UNIQUE (split_id, day_number),
    CONSTRAINT ck_split_days_1 CHECK (day_number BETWEEN 1 AND 7)
);

-- An exercise planned for a split day, with its targets.
CREATE TABLE split_exercises (
    split_exercise_id INT IDENTITY(1,1) NOT NULL,
    split_day_id INT NOT NULL,
    exercise_id INT NOT NULL,
    position TINYINT NOT NULL,
    target_sets TINYINT NOT NULL,
    min_reps TINYINT NOT NULL,
    max_reps TINYINT NOT NULL,
    rest_seconds SMALLINT NOT NULL DEFAULT 90,
    CONSTRAINT pk_split_exercises PRIMARY KEY (split_exercise_id),
    CONSTRAINT fk_split_exercises_split_day_id FOREIGN KEY (split_day_id) REFERENCES split_days(split_day_id) ON DELETE CASCADE,
    CONSTRAINT fk_split_exercises_exercise_id FOREIGN KEY (exercise_id) REFERENCES exercises(exercise_id),
    CONSTRAINT uq_split_exercises_1 UNIQUE (split_day_id, position),
    CONSTRAINT ck_split_exercises_1 CHECK (target_sets BETWEEN 1 AND 10),
    CONSTRAINT ck_split_exercises_2 CHECK (min_reps >= 1 AND max_reps >= min_reps),
    CONSTRAINT ck_split_exercises_3 CHECK (rest_seconds BETWEEN 60 AND 180)
);

-- One visit to the gym. split_day_id is empty for a free session.
CREATE TABLE workout_sessions (
    session_id INT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    split_day_id INT NULL,
    status NVARCHAR(15) NOT NULL DEFAULT 'in_progress',
    started_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    finished_at DATETIME2 NULL,
    CONSTRAINT pk_workout_sessions PRIMARY KEY (session_id),
    CONSTRAINT fk_workout_sessions_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT fk_workout_sessions_split_day_id FOREIGN KEY (split_day_id) REFERENCES split_days(split_day_id),
    CONSTRAINT ck_workout_sessions_1 CHECK (status IN ('in_progress', 'completed', 'discarded'))
);

-- One logged set. Weight is always stored in kg.
CREATE TABLE workout_sets (
    set_id INT IDENTITY(1,1) NOT NULL,
    session_id INT NOT NULL,
    exercise_id INT NOT NULL,
    set_number TINYINT NOT NULL,
    weight_kg DECIMAL(6,2) NOT NULL,
    reps SMALLINT NOT NULL,
    is_pr BIT NOT NULL DEFAULT 0,
    logged_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_workout_sets PRIMARY KEY (set_id),
    CONSTRAINT fk_workout_sets_session_id FOREIGN KEY (session_id) REFERENCES workout_sessions(session_id) ON DELETE CASCADE,
    CONSTRAINT fk_workout_sets_exercise_id FOREIGN KEY (exercise_id) REFERENCES exercises(exercise_id),
    CONSTRAINT uq_workout_sets_1 UNIQUE (session_id, exercise_id, set_number),
    CONSTRAINT ck_workout_sets_1 CHECK (weight_kg >= 0),
    CONSTRAINT ck_workout_sets_2 CHECK (reps >= 1)
);

-- Result of one camera form check. The video itself is never stored.
CREATE TABLE form_checks (
    form_check_id INT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    exercise_id INT NOT NULL,
    session_id INT NULL,
    total_reps SMALLINT NOT NULL,
    correct_reps SMALLINT NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_form_checks PRIMARY KEY (form_check_id),
    CONSTRAINT fk_form_checks_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT fk_form_checks_exercise_id FOREIGN KEY (exercise_id) REFERENCES exercises(exercise_id),
    CONSTRAINT fk_form_checks_session_id FOREIGN KEY (session_id) REFERENCES workout_sessions(session_id),
    CONSTRAINT ck_form_checks_1 CHECK (total_reps >= 0 AND correct_reps BETWEEN 0 AND total_reps)
);

-- How many reps had each error in a form check.
CREATE TABLE form_check_errors (
    form_check_id INT NOT NULL,
    error_code NVARCHAR(30) NOT NULL,
    rep_count SMALLINT NOT NULL,
    CONSTRAINT pk_form_check_errors PRIMARY KEY (form_check_id, error_code),
    CONSTRAINT fk_form_check_errors_form_check_id FOREIGN KEY (form_check_id) REFERENCES form_checks(form_check_id) ON DELETE CASCADE,
    CONSTRAINT ck_form_check_errors_1 CHECK (rep_count >= 1)
);

-- One meal eaten by the user.
CREATE TABLE meals (
    meal_id INT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    meal_type NVARCHAR(10) NOT NULL,
    source NVARCHAR(10) NOT NULL,
    photo_url NVARCHAR(500) NULL,
    eaten_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_meals PRIMARY KEY (meal_id),
    CONSTRAINT fk_meals_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT ck_meals_1 CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
    CONSTRAINT ck_meals_2 CHECK (source IN ('photo', 'manual'))
);

-- One food inside a meal, with the values the user confirmed.
CREATE TABLE meal_items (
    meal_item_id INT IDENTITY(1,1) NOT NULL,
    meal_id INT NOT NULL,
    food_name NVARCHAR(100) NOT NULL,
    quantity_g DECIMAL(7,1) NOT NULL,
    calories DECIMAL(7,1) NOT NULL,
    protein_g DECIMAL(6,1) NOT NULL,
    carbs_g DECIMAL(6,1) NOT NULL,
    fat_g DECIMAL(6,1) NOT NULL,
    CONSTRAINT pk_meal_items PRIMARY KEY (meal_item_id),
    CONSTRAINT fk_meal_items_meal_id FOREIGN KEY (meal_id) REFERENCES meals(meal_id) ON DELETE CASCADE,
    CONSTRAINT ck_meal_items_1 CHECK (quantity_g > 0),
    CONSTRAINT ck_meal_items_2 CHECK (calories >= 0 AND protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0)
);

-- Daily sleep and water, with the recovery score.
CREATE TABLE recovery_logs (
    recovery_id INT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    log_date DATE NOT NULL,
    sleep_hours DECIMAL(3,1) NOT NULL,
    water_ml INT NOT NULL,
    streak_days INT NOT NULL,
    score TINYINT NOT NULL,
    CONSTRAINT pk_recovery_logs PRIMARY KEY (recovery_id),
    CONSTRAINT fk_recovery_logs_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT uq_recovery_logs_1 UNIQUE (user_id, log_date),
    CONSTRAINT ck_recovery_logs_1 CHECK (sleep_hours BETWEEN 0 AND 24),
    CONSTRAINT ck_recovery_logs_2 CHECK (water_ml >= 0),
    CONSTRAINT ck_recovery_logs_3 CHECK (streak_days >= 0),
    CONSTRAINT ck_recovery_logs_4 CHECK (score BETWEEN 0 AND 100)
);

-- Conversation between the user and the AI coach.
CREATE TABLE chat_messages (
    message_id BIGINT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    sender NVARCHAR(10) NOT NULL,
    content NVARCHAR(MAX) NOT NULL,
    sent_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_chat_messages PRIMARY KEY (message_id),
    CONSTRAINT fk_chat_messages_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT ck_chat_messages_1 CHECK (sender IN ('user', 'coach'))
);

-- Facts the coach remembers about the user.
CREATE TABLE coach_memories (
    memory_id INT IDENTITY(1,1) NOT NULL,
    user_id INT NOT NULL,
    source_message_id BIGINT NULL,
    fact NVARCHAR(500) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_coach_memories PRIMARY KEY (memory_id),
    CONSTRAINT fk_coach_memories_user_id FOREIGN KEY (user_id) REFERENCES users(user_id),
    CONSTRAINT fk_coach_memories_source_message_id FOREIGN KEY (source_message_id) REFERENCES chat_messages(message_id)
);
