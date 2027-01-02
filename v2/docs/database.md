# The database

23 tables, made by `tools/schema.py` from `server/models.py`. GitHub draws the picture below. The same tables as SQL are in `schema.sql`.

```mermaid
erDiagram
  exercises {
    varchar id PK
    varchar name_en
    varchar name_ar
    varchar description_en
    varchar description_ar
    text steps_en
    text steps_ar
    varchar muscle_group
    varchar equipment
    varchar level
    varchar unit
    boolean is_active
    boolean is_custom
    boolean is_edited
  }
  users {
    integer id PK
    varchar full_name
    varchar email
    varchar password_hash
    varchar role
    datetime created_at
  }
  ai_use {
    integer user_id PK, FK
    date day PK
    integer requests
  }
  users ||--o{ ai_use : "user_id"
  body_weights {
    integer user_id PK, FK
    date day PK
    float weight_kg
  }
  users ||--o{ body_weights : "user_id"
  chat_messages {
    integer id PK
    integer user_id FK
    varchar sender
    text content
    varchar action
    boolean about_pain
    boolean by_ai
    datetime sent_at
  }
  users ||--o{ chat_messages : "user_id"
  coach_memories {
    integer id PK
    integer user_id FK
    varchar fact
    datetime created_at
  }
  users ||--o{ coach_memories : "user_id"
  exercise_joints {
    varchar exercise_id PK, FK
    varchar joint PK
  }
  exercises ||--o{ exercise_joints : "exercise_id"
  exercise_muscles {
    varchar exercise_id PK, FK
    varchar muscle PK
    boolean is_primary
  }
  exercises ||--o{ exercise_muscles : "exercise_id"
  form_checks {
    varchar id PK
    integer user_id FK
    varchar exercise_id FK
    datetime created_at
    integer total_reps
    integer judged_reps
    integer correct_reps
    integer knees_in
    integer shallow
    integer leaning
    integer score
  }
  users ||--o{ form_checks : "user_id"
  exercises ||--o{ form_checks : "exercise_id"
  injuries {
    varchar id PK
    integer user_id FK
    varchar joint
    varchar severity
    varchar note
    date reported_on
    date resolved_on
  }
  users ||--o{ injuries : "user_id"
  login_sessions {
    varchar token_hash PK
    integer user_id FK
    datetime created_at
    datetime expires_at
  }
  users ||--o{ login_sessions : "user_id"
  meals {
    varchar id PK
    integer user_id FK
    date day
    varchar slot
    varchar source
    datetime created_at
  }
  users ||--o{ meals : "user_id"
  password_resets {
    integer user_id PK, FK
    varchar code_hash
    integer attempts
    datetime expires_at
  }
  users ||--o| password_resets : "user_id"
  profiles {
    integer user_id PK, FK
    varchar gender
    integer birth_year
    float height_cm
    float weight_kg
    varchar goal
    varchar level
    integer days_per_week
    varchar equipment
    integer kcal
    integer protein_g
    integer carbs_g
    integer fat_g
    varchar language
    varchar weight_unit
    varchar theme
    varchar color
    varchar coach_personality
    boolean voice_on
    varchar voice_language
    text photo
    boolean onboarded
  }
  users ||--o| profiles : "user_id"
  recovery_logs {
    integer user_id PK, FK
    date day PK
    float sleep_hours
    integer water_ml
    integer streak_days
    integer score
  }
  users ||--o{ recovery_logs : "user_id"
  shopping_items {
    varchar id PK
    integer user_id FK
    integer position
    varchar name
    varchar note
    boolean done
  }
  users ||--o{ shopping_items : "user_id"
  splits {
    varchar id PK
    integer user_id FK
    varchar name
    varchar source
    varchar status
    datetime created_at
  }
  users ||--o{ splits : "user_id"
  meal_items {
    varchar meal_id PK, FK
    integer position PK
    varchar name
    float grams
    float kcal
    float protein_g
    float carbs_g
    float fat_g
  }
  meals ||--o{ meal_items : "meal_id"
  split_days {
    varchar id PK
    varchar split_id FK
    integer position
    integer weekday
    varchar name
  }
  splits ||--o{ split_days : "split_id"
  split_exercises {
    varchar split_day_id PK, FK
    integer position PK
    varchar exercise_id FK
    integer target_sets
    integer min_reps
    integer max_reps
    integer rest_seconds
  }
  split_days ||--o{ split_exercises : "split_day_id"
  exercises ||--o{ split_exercises : "exercise_id"
  workout_sessions {
    varchar id PK
    integer user_id FK
    varchar split_day_id FK
    varchar name
    date day
    varchar status
    varchar feel
    datetime started_at
    datetime finished_at
  }
  users ||--o{ workout_sessions : "user_id"
  split_days ||--o{ workout_sessions : "split_day_id"
  session_exercises {
    varchar session_id PK, FK
    integer position PK
    varchar exercise_id FK
    integer target_sets
    integer min_reps
    integer max_reps
    integer rest_seconds
  }
  workout_sessions ||--o{ session_exercises : "session_id"
  exercises ||--o{ session_exercises : "exercise_id"
  workout_sets {
    varchar id PK
    varchar session_id FK
    varchar exercise_id FK
    integer set_number
    float weight_kg
    integer reps
    boolean is_pr
    integer form_score
    datetime logged_at
  }
  workout_sessions ||--o{ workout_sets : "session_id"
  exercises ||--o{ workout_sets : "exercise_id"
```
