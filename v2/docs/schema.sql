-- FitMate v2, PostgreSQL. Made by tools/schema.py from server/models.py. The app makes these tables itself when it starts.

CREATE TABLE exercises (
	id VARCHAR(80) NOT NULL, 
	name_en VARCHAR(100) NOT NULL, 
	name_ar VARCHAR(100) NOT NULL, 
	description_en VARCHAR(1000), 
	description_ar VARCHAR(1000), 
	steps_en TEXT, 
	steps_ar TEXT, 
	muscle_group VARCHAR(20) NOT NULL, 
	equipment VARCHAR(20) NOT NULL, 
	level VARCHAR(15) NOT NULL, 
	unit VARCHAR(10) NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	is_custom BOOLEAN NOT NULL, 
	is_edited BOOLEAN NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (muscle_group IN ('Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full body', 'Cardio', 'Stretching')), 
	CHECK (equipment IN ('Bodyweight', 'Dumbbell', 'Barbell', 'Machine', 'Cable', 'Kettlebell', 'Band', 'Bars and rings', 'Cardio machine', 'Other')), 
	CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')), 
	CHECK (unit IN ('reps', 'seconds', 'minutes'))
);

CREATE TABLE users (
	id SERIAL NOT NULL, 
	full_name VARCHAR(100) NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	role VARCHAR(10) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (role IN ('trainee', 'admin')), 
	UNIQUE (email)
);

CREATE TABLE ai_use (
	user_id INTEGER NOT NULL, 
	day DATE NOT NULL, 
	requests INTEGER NOT NULL, 
	PRIMARY KEY (user_id, day), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE body_weights (
	user_id INTEGER NOT NULL, 
	day DATE NOT NULL, 
	weight_kg FLOAT NOT NULL, 
	PRIMARY KEY (user_id, day), 
	CHECK (weight_kg BETWEEN 25 AND 350), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE chat_messages (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	sender VARCHAR(10) NOT NULL, 
	content TEXT NOT NULL, 
	action VARCHAR(20), 
	about_pain BOOLEAN NOT NULL, 
	by_ai BOOLEAN NOT NULL, 
	sent_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (sender IN ('me', 'coach')), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_chat_messages_user_id ON chat_messages (user_id);

CREATE TABLE coach_memories (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	fact VARCHAR(300) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_coach_memories_user_id ON coach_memories (user_id);

CREATE TABLE exercise_joints (
	exercise_id VARCHAR(80) NOT NULL, 
	joint VARCHAR(15) NOT NULL, 
	PRIMARY KEY (exercise_id, joint), 
	CHECK (joint IN ('knee', 'hip', 'lower_back', 'shoulder', 'elbow', 'wrist', 'ankle', 'neck')), 
	FOREIGN KEY(exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
);

CREATE TABLE exercise_muscles (
	exercise_id VARCHAR(80) NOT NULL, 
	muscle VARCHAR(20) NOT NULL, 
	is_primary BOOLEAN NOT NULL, 
	PRIMARY KEY (exercise_id, muscle), 
	CHECK (muscle IN ('Chest', 'Shoulders', 'Biceps', 'Forearms', 'Core', 'Quads', 'Inner thighs', 'Back', 'Traps', 'Triceps', 'Lower back', 'Glutes', 'Hamstrings', 'Calves')), 
	FOREIGN KEY(exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
);

CREATE TABLE form_checks (
	id VARCHAR(36) NOT NULL, 
	user_id INTEGER NOT NULL, 
	exercise_id VARCHAR(80) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	total_reps INTEGER NOT NULL, 
	judged_reps INTEGER NOT NULL, 
	correct_reps INTEGER NOT NULL, 
	knees_in INTEGER NOT NULL, 
	shallow INTEGER NOT NULL, 
	leaning INTEGER NOT NULL, 
	score INTEGER, 
	PRIMARY KEY (id), 
	CHECK (correct_reps >= 0 AND correct_reps <= judged_reps AND judged_reps <= total_reps), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(exercise_id) REFERENCES exercises (id)
);

CREATE INDEX ix_form_checks_user_id ON form_checks (user_id);

CREATE TABLE injuries (
	id VARCHAR(36) NOT NULL, 
	user_id INTEGER NOT NULL, 
	joint VARCHAR(15) NOT NULL, 
	severity VARCHAR(10) NOT NULL, 
	note VARCHAR(300), 
	reported_on DATE NOT NULL, 
	resolved_on DATE, 
	PRIMARY KEY (id), 
	CHECK (joint IN ('knee', 'hip', 'lower_back', 'shoulder', 'elbow', 'wrist', 'ankle', 'neck')), 
	CHECK (severity IN ('mild', 'moderate', 'severe')), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_injuries_user_id ON injuries (user_id);

CREATE TABLE login_sessions (
	token_hash VARCHAR(64) NOT NULL, 
	user_id INTEGER NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (token_hash), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_login_sessions_user_id ON login_sessions (user_id);

CREATE TABLE meals (
	id VARCHAR(36) NOT NULL, 
	user_id INTEGER NOT NULL, 
	day DATE NOT NULL, 
	slot VARCHAR(10) NOT NULL, 
	source VARCHAR(10) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (slot IN ('Breakfast', 'Lunch', 'Dinner', 'Snack')), 
	CHECK (source IN ('photo', 'label', 'manual', 'foods', 'recipe')), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_meals_day ON meals (day);

CREATE INDEX ix_meals_user_id ON meals (user_id);

CREATE TABLE password_resets (
	user_id INTEGER NOT NULL, 
	code_hash VARCHAR(255) NOT NULL, 
	attempts INTEGER NOT NULL, 
	expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE profiles (
	user_id INTEGER NOT NULL, 
	gender VARCHAR(10), 
	birth_year INTEGER, 
	height_cm FLOAT, 
	weight_kg FLOAT, 
	goal VARCHAR(20), 
	level VARCHAR(15), 
	days_per_week INTEGER, 
	equipment VARCHAR(15), 
	kcal INTEGER, 
	protein_g INTEGER, 
	carbs_g INTEGER, 
	fat_g INTEGER, 
	language VARCHAR(2) NOT NULL, 
	weight_unit VARCHAR(2) NOT NULL, 
	theme VARCHAR(5) NOT NULL, 
	color VARCHAR(10) NOT NULL, 
	coach_personality VARCHAR(10) NOT NULL, 
	voice_on BOOLEAN NOT NULL, 
	voice_language VARCHAR(2) NOT NULL, 
	photo TEXT, 
	onboarded BOOLEAN NOT NULL, 
	PRIMARY KEY (user_id), 
	CHECK (gender IN ('Man', 'Woman')), 
	CHECK (goal IN ('Build muscle', 'Lose fat', 'Get stronger', 'Stay fit')), 
	CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')), 
	CHECK (equipment IN ('full_gym', 'dumbbells', 'bodyweight')), 
	CHECK (language IN ('ar', 'en')), 
	CHECK (voice_language IN ('ar', 'en')), 
	CHECK (weight_unit IN ('kg', 'lb')), 
	CHECK (theme IN ('dark', 'light')), 
	CHECK (color IN ('lime', 'ocean', 'violet', 'orange', 'rose', 'mono')), 
	CHECK (coach_personality IN ('friendly', 'strict', 'scientific')), 
	CHECK (days_per_week BETWEEN 1 AND 7), 
	CHECK (height_cm BETWEEN 100 AND 250), 
	CHECK (weight_kg BETWEEN 25 AND 350), 
	CHECK (birth_year BETWEEN 1900 AND 2100), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE recovery_logs (
	user_id INTEGER NOT NULL, 
	day DATE NOT NULL, 
	sleep_hours FLOAT, 
	water_ml INTEGER NOT NULL, 
	streak_days INTEGER NOT NULL, 
	score INTEGER NOT NULL, 
	PRIMARY KEY (user_id, day), 
	CHECK (sleep_hours BETWEEN 0 AND 24), 
	CHECK (water_ml BETWEEN 0 AND 15000), 
	CHECK (score BETWEEN 0 AND 100), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE shopping_items (
	id VARCHAR(36) NOT NULL, 
	user_id INTEGER NOT NULL, 
	position INTEGER NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	note VARCHAR(60), 
	done BOOLEAN NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_shopping_items_user_id ON shopping_items (user_id);

CREATE TABLE splits (
	id VARCHAR(36) NOT NULL, 
	user_id INTEGER NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	source VARCHAR(10) NOT NULL, 
	status VARCHAR(10) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (source IN ('manual', 'ai', 'rules')), 
	CHECK (status IN ('active', 'archived')), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_splits_user_id ON splits (user_id);

CREATE UNIQUE INDEX ux_one_active_split ON splits (user_id) WHERE status = 'active';

CREATE TABLE meal_items (
	meal_id VARCHAR(36) NOT NULL, 
	position INTEGER NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	grams FLOAT, 
	kcal FLOAT NOT NULL, 
	protein_g FLOAT NOT NULL, 
	carbs_g FLOAT NOT NULL, 
	fat_g FLOAT NOT NULL, 
	PRIMARY KEY (meal_id, position), 
	CHECK (kcal >= 0 AND protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0), 
	FOREIGN KEY(meal_id) REFERENCES meals (id) ON DELETE CASCADE
);

CREATE TABLE split_days (
	id VARCHAR(36) NOT NULL, 
	split_id VARCHAR(36) NOT NULL, 
	position INTEGER NOT NULL, 
	weekday INTEGER NOT NULL, 
	name VARCHAR(50) NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (weekday BETWEEN 0 AND 6), 
	FOREIGN KEY(split_id) REFERENCES splits (id) ON DELETE CASCADE
);

CREATE INDEX ix_split_days_split_id ON split_days (split_id);

CREATE TABLE split_exercises (
	split_day_id VARCHAR(36) NOT NULL, 
	position INTEGER NOT NULL, 
	exercise_id VARCHAR(80) NOT NULL, 
	target_sets INTEGER NOT NULL, 
	min_reps INTEGER NOT NULL, 
	max_reps INTEGER NOT NULL, 
	rest_seconds INTEGER NOT NULL, 
	PRIMARY KEY (split_day_id, position), 
	CHECK (target_sets BETWEEN 1 AND 10), 
	CHECK (min_reps >= 1 AND max_reps >= min_reps), 
	CHECK (rest_seconds BETWEEN 60 AND 180), 
	FOREIGN KEY(split_day_id) REFERENCES split_days (id) ON DELETE CASCADE, 
	FOREIGN KEY(exercise_id) REFERENCES exercises (id)
);

CREATE TABLE workout_sessions (
	id VARCHAR(36) NOT NULL, 
	user_id INTEGER NOT NULL, 
	split_day_id VARCHAR(36), 
	name VARCHAR(100) NOT NULL, 
	day DATE NOT NULL, 
	status VARCHAR(15) NOT NULL, 
	feel VARCHAR(10), 
	started_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	finished_at TIMESTAMP WITH TIME ZONE, 
	PRIMARY KEY (id), 
	CHECK (status IN ('in_progress', 'completed', 'discarded')), 
	CHECK (feel IN ('Easy', 'Just right', 'Hard')), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(split_day_id) REFERENCES split_days (id) ON DELETE SET NULL
);

CREATE INDEX ix_workout_sessions_user_id ON workout_sessions (user_id);

CREATE TABLE session_exercises (
	session_id VARCHAR(36) NOT NULL, 
	position INTEGER NOT NULL, 
	exercise_id VARCHAR(80) NOT NULL, 
	target_sets INTEGER NOT NULL, 
	min_reps INTEGER NOT NULL, 
	max_reps INTEGER NOT NULL, 
	rest_seconds INTEGER NOT NULL, 
	PRIMARY KEY (session_id, position), 
	FOREIGN KEY(session_id) REFERENCES workout_sessions (id) ON DELETE CASCADE, 
	FOREIGN KEY(exercise_id) REFERENCES exercises (id)
);

CREATE TABLE workout_sets (
	id VARCHAR(36) NOT NULL, 
	session_id VARCHAR(36) NOT NULL, 
	exercise_id VARCHAR(80) NOT NULL, 
	set_number INTEGER NOT NULL, 
	weight_kg FLOAT NOT NULL, 
	reps INTEGER NOT NULL, 
	is_pr BOOLEAN NOT NULL, 
	form_score INTEGER, 
	logged_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (weight_kg >= 0), 
	CHECK (reps >= 1), 
	CHECK (form_score BETWEEN 0 AND 100), 
	FOREIGN KEY(session_id) REFERENCES workout_sessions (id) ON DELETE CASCADE, 
	FOREIGN KEY(exercise_id) REFERENCES exercises (id)
);

CREATE INDEX ix_workout_sets_session_id ON workout_sets (session_id);
