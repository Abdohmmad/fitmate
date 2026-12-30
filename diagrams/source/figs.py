"""Mermaid diagrams."""
import schema
M = {}
# ---------------- ERD
M["erd_overview"] = schema.erd(attrs=False)
M["erd_users"] = schema.erd(["users","profiles","injuries","joints","chat_messages","coach_memories","recovery_logs","meals","meal_items"])
M["erd_library"] = schema.erd(["muscle_groups","exercise_muscles","exercises","exercise_joints","joints","workout_splits","split_days","split_exercises"])
M["erd_training"] = schema.erd(["users","split_days","workout_sessions","workout_sets","exercises","form_checks","form_check_errors"])
# ---------------- classes
M["class_domain"] = """classDiagram
 direction TB
 class User { <<abstract>>\n -int userId\n +String fullName\n +String email\n -String passwordHash\n +Role role\n +DateTime createdAt\n +checkPassword(password) bool\n +setPassword(newPassword) }
 class Trainee { +activeInjuries() Injury[]\n +activeSplit() WorkoutSplit }
 class Admin { +createExercise(data) Exercise }
 class Profile { +Goal goal\n +Level experienceLevel\n +int daysPerWeek\n +Equipment equipment\n +Decimal heightCm\n +Decimal weightKg\n +String language\n +String weightUnit\n +String theme\n +Personality coachPersonality\n +bool onboardingCompleted\n +isComplete() bool }
 class Injury { +String severity\n +String note\n +DateTime reportedAt\n +DateTime resolvedAt\n +isActive() bool\n +resolve() }
 class RecoveryLog { +Date logDate\n +Decimal sleepHours\n +int waterMl\n +int streakDays\n +int score }
 class ChatMessage { +String sender\n +String content\n +DateTime sentAt\n +isFromCoach() bool }
 class CoachMemory { +String fact\n +DateTime createdAt }
 class Meal { +String mealType\n +String source\n +String photoUrl\n +DateTime eatenAt\n +totalCalories() Decimal\n +addItem(item) }
 class MealItem { +String foodName\n +Decimal quantityG\n +Decimal calories\n +Decimal proteinG\n +Decimal carbsG\n +Decimal fatG\n +changeQuantity(grams) }
 class Joint { +String nameEn\n +String nameAr }
 User <|-- Trainee
 User <|-- Admin
 User "1" *-- "1" Profile
 Trainee "1" *-- "0..*" Injury
 Trainee "1" *-- "0..*" RecoveryLog
 Trainee "1" *-- "0..*" ChatMessage
 Trainee "1" *-- "0..*" CoachMemory
 Trainee "1" *-- "0..*" Meal
 Meal "1" *-- "1..*" MealItem
 Injury "0..*" --> "1" Joint
 CoachMemory "0..*" --> "0..1" ChatMessage : source"""
M["class_plan"] = """classDiagram
 direction TB
 class Trainee { -int userId\n +String fullName }
 class WorkoutSplit { +String name\n +String source\n +SplitStatus status\n +DateTime createdAt\n +activate()\n +archive() }
 class SplitDay { +int dayNumber\n +String name }
 class SplitExercise { +int position\n +int targetSets\n +int minReps\n +int maxReps\n +int restSeconds\n +isValid() bool }
 class Exercise { +String nameEn\n +String nameAr\n +String descriptionEn\n +String descriptionAr\n +Equipment equipment\n +Level difficulty\n +String mediaUrl\n +bool supportsFormCheck\n +bool isActive\n +loadsJoint(joint) bool\n +deactivate() }
 class MuscleGroup { +String nameEn\n +String nameAr }
 class Joint { +String nameEn\n +String nameAr }
 Trainee "1" *-- "0..*" WorkoutSplit
 WorkoutSplit "1" *-- "0..7" SplitDay
 SplitDay "1" *-- "0..*" SplitExercise
 SplitExercise "0..*" --> "1" Exercise
 Exercise "0..*" --> "0..*" MuscleGroup : trains
 Exercise "0..*" --> "0..*" Joint : loads"""
M["class_session"] = """classDiagram
 direction TB
 class Trainee { -int userId\n +String fullName }
 class SplitDay { +int dayNumber\n +String name }
 class WorkoutSession { +SessionStatus status\n +DateTime startedAt\n +DateTime finishedAt\n +totalVolume() Decimal\n +finish()\n +discard() }
 class WorkoutSet { +int setNumber\n +Decimal weightKg\n +int reps\n +bool isPr\n +DateTime loggedAt\n +volume() Decimal }
 class Exercise { +String nameEn\n +bool supportsFormCheck }
 class FormCheck { +int totalReps\n +int correctReps\n +DateTime createdAt\n +accuracy() Decimal }
 class FormCheckError { +String errorCode\n +int repCount }
 Trainee "1" *-- "0..*" WorkoutSession
 Trainee "1" *-- "0..*" FormCheck
 WorkoutSession "0..*" --> "0..1" SplitDay
 WorkoutSession "1" *-- "0..*" WorkoutSet
 WorkoutSet "0..*" --> "1" Exercise
 FormCheck "0..*" --> "0..1" WorkoutSession
 FormCheck "0..*" --> "1" Exercise
 FormCheck "1" *-- "0..*" FormCheckError"""
M["class_services_ai"] = """classDiagram
 direction LR
 class PlanService { +generatePlan(userId) WorkoutSplit\n +approvePlan(splitId)\n +rejectPlan(splitId)\n +saveSplit(userId, split) WorkoutSplit\n +activateSplit(splitId)\n -getAllowedExercises(userId) Exercise[]\n -isValid(draft) bool\n -buildRuleBasedPlan(profile) WorkoutSplit }
 class NutritionService { +analyzePhoto(photo) MealItem[]\n +saveMeal(userId, meal) Meal\n +getDailyTotals(userId, date) Totals }
 class CoachService { +reply(userId, text) ChatMessage\n +completeOnboarding(userId, answers)\n -buildContext(userId) Context\n -saveFacts(userId, facts) }
 class LlmClient { <<interface>>\n +complete(prompt) String\n +analyzeImage(photo, prompt) String }
 class GeminiClient { -String apiKey\n +complete(prompt) String\n +analyzeImage(photo, prompt) String }
 LlmClient <|.. GeminiClient
 PlanService ..> LlmClient
 NutritionService ..> LlmClient
 CoachService ..> LlmClient
 CoachService ..> PlanService"""
M["class_services"] = """classDiagram
 direction LR
 class AuthService { +register(name, email, password) User\n +login(email, password) Token\n +changePassword(userId, oldPassword, newPassword) }
 class ProfileService { +updateProfile(userId, changes)\n +deleteAccount(userId) }
 class ExerciseService { +search(filters) Exercise[]\n +saveExercise(data)\n +deactivate(exerciseId) }
 class WorkoutService { +startSession(userId, splitDayId) WorkoutSession\n +logSet(sessionId, exerciseId, weight, reps) WorkoutSet\n +updateSet(setId, weight, reps)\n +deleteSet(setId)\n +finishSession(sessionId)\n +discardSession(sessionId)\n -isPersonalRecord(set) bool }
 class OverloadService { +suggestWeight(userId, splitExerciseId) Decimal }
 class FormCheckService { +saveResult(userId, result) FormCheck }
 class RecoveryService { +logDay(userId, sleep, water) RecoveryLog\n +reportPain(userId, jointId, severity, note)\n +resolveInjury(injuryId)\n -calculateScore(sleep, water, streak) int }
 class ProgressService { +getProgress(userId, period) Progress }
 WorkoutService ..> OverloadService"""
M["class_form"] = """classDiagram
 direction LR
 class FormCheckView { +start()\n +stop()\n -showFeedback(result) }
 class PoseLandmarker { <<MediaPipe>>\n +detectForVideo(frame, time) Landmarks }
 class RepJudge { +int reps\n +int good\n +update(landmarks, aspect, time) Result\n +reset()\n -assess() Assessment\n -finish(time) Rep }
 class SqModel { +bool ready\n +load(url)\n +predictWindow(frames) float }
 FormCheckView --> PoseLandmarker
 FormCheckView --> RepJudge
 RepJudge --> SqModel"""
# ---------------- sequences
M["seq_register"] = """sequenceDiagram
 autonumber
 actor G as Guest
 participant W as FitMate PWA
 participant A as AuthService
 participant D as Database
 G->>W: Enter name, email and password
 W->>A: register(name, email, password)
 A->>A: Check the data
 A->>D: Find user by email
 D-->>A: User or nothing
 alt Data valid and email not used
  A->>A: Hash the password
  A->>D: Insert user and empty profile
  D-->>A: Saved
  A-->>W: Account created
  W-->>G: Open the login screen
 else Data invalid or email used
  A-->>W: Error with the reason
  W-->>G: Show the problem
 end"""
M["seq_admin"] = """sequenceDiagram
 autonumber
 actor A as Admin
 participant W as FitMate PWA
 participant E as ExerciseService
 participant D as Database
 A->>W: Open library management
 W->>E: search(filters)
 E->>D: Read exercises
 D-->>E: Exercises
 E-->>W: Exercise list
 W-->>A: Show the list
 alt Add or edit
  A->>W: Enter exercise, muscles and joints
  W->>E: saveExercise(data)
  E->>D: Find exercise by English name
  D-->>E: Exercise or nothing
  alt Name not used by another exercise
   E->>D: Insert or update exercise
   D-->>E: Saved
   E-->>W: Saved exercise
   W-->>A: Show the updated list
  else Name already used
   E-->>W: Error with the reason
   W-->>A: Show the problem
  end
 else Deactivate
  A->>W: Choose Deactivate
  W->>E: deactivate(exerciseId)
  E->>D: Set is_active to 0
  D-->>E: Saved
  E-->>W: Exercise is inactive
  W-->>A: Show the updated list
 end"""
M["seq_login"] = """sequenceDiagram
 autonumber
 actor T as Guest
 participant W as FitMate PWA
 participant A as AuthService
 participant D as Database
 T->>W: Enter email and password
 W->>A: login(email, password)
 A->>D: Find user by email
 D-->>A: User or nothing
 A->>A: Compare password with stored hash
 alt Correct
  A-->>W: Session token
  W-->>T: Open the app
 else User not found or wrong password
  A-->>W: 401 Unauthorized
  W-->>T: Show wrong email or password
 end"""
M["seq_plan"] = """sequenceDiagram
 autonumber
 actor T as Trainee
 participant W as FitMate PWA
 participant P as PlanService
 participant L as GeminiClient
 participant D as Database
 T->>W: Ask for a workout plan
 W->>P: generatePlan(userId)
 P->>D: Read profile, active injuries, exercises
 D-->>P: Data
 P->>P: getAllowedExercises(userId)
 P->>L: complete(prompt)
 L-->>P: Draft plan or error
 P->>P: isValid(draft)
 opt Error or invalid plan
  P->>P: buildRuleBasedPlan(profile)
 end
 P->>D: Save split with status draft
 P-->>W: Proposed plan
 W-->>T: Show plan
 alt Approve
  T->>W: Approve
  W->>P: approvePlan(splitId)
  P->>D: Archive old split and activate new one
  P-->>W: Split is active
 else Reject
  T->>W: Reject
  W->>P: rejectPlan(splitId)
  P->>D: Delete draft split
  P-->>W: Draft deleted
 end"""
M["seq_set"] = """sequenceDiagram
 autonumber
 actor T as Trainee
 participant W as FitMate PWA
 participant S as WorkoutService
 participant O as OverloadService
 participant D as Database
 T->>W: Start session
 W->>S: startSession(userId, splitDayId)
 S->>D: Insert session, status in_progress
 loop Each planned exercise
  S->>O: suggestWeight(userId, splitExerciseId)
  O->>D: Read last completed session of this exercise
  D-->>O: Sets
  O-->>S: Target weight
 end
 S-->>W: Session with target weights
 loop Each set
  T->>W: Enter weight and reps
  W->>S: logSet(sessionId, exerciseId, weight, reps)
  S->>D: Read best earlier weight
  D-->>S: Best weight
  S->>S: isPersonalRecord(set)
  S->>D: Insert set
  S-->>W: Saved set
  W-->>T: Show set, PR if any, and rest timer
 end
 T->>W: Finish session
 W->>S: finishSession(sessionId)
 S->>D: Set status completed and finished_at
 S-->>W: Summary
 W-->>T: Show total volume and PRs"""
M["seq_form"] = """sequenceDiagram
 autonumber
 actor T as Trainee
 participant V as FormCheckView
 participant P as PoseLandmarker
 participant R as RepJudge
 participant Q as SqModel
 participant S as FormCheckService
 participant D as Database
 T->>V: Start form check
 Note over V,Q: Runs on the device. Video is not uploaded.
 loop Each camera frame
  V->>P: detectForVideo(frame, time)
  P-->>V: Body landmarks
  V->>R: update(landmarks, aspect, time)
  opt Rep in progress
   R->>Q: predictWindow(frames)
   Q-->>R: Probability of correct form
  end
  R-->>V: Live hint, or the result of a finished rep
  V-->>T: Show and speak feedback, show rep count
 end
 T->>V: Stop
 V->>S: saveResult(userId, result)
 S->>D: Insert form check and errors
 S-->>V: Saved
 V-->>T: Show final result"""
M["seq_meal"] = """sequenceDiagram
 autonumber
 actor T as Trainee
 participant W as FitMate PWA
 participant N as NutritionService
 participant L as GeminiClient
 participant D as Database
 T->>W: Take food photo
 W->>N: analyzePhoto(photo)
 N->>L: analyzeImage(photo, prompt)
 L-->>N: Estimate or error
 alt Estimate received
  N-->>W: Foods, quantities and macros
  W-->>T: Show editable estimate
 else Error
  N-->>W: Estimate not available
  W-->>T: Ask to enter the meal manually
 end
 T->>W: Edit if needed, then confirm
 W->>N: saveMeal(userId, meal)
 N->>N: Store the photo file
 N->>D: Insert meal and items
 W->>N: getDailyTotals(userId, date)
 N->>D: Read meals of the day
 D-->>N: Meals
 N-->>W: Daily totals
 W-->>T: Show daily totals"""
M["seq_chat"] = """sequenceDiagram
 autonumber
 actor T as Trainee
 participant W as FitMate PWA
 participant C as CoachService
 participant L as GeminiClient
 participant D as Database
 T->>W: Send message
 W->>C: reply(userId, text)
 Note over W,C: WebSocket connection
 C->>D: Save user message
 C->>C: buildContext(userId)
 C->>D: Read profile, facts, recent messages, sessions, meals, recovery
 D-->>C: Data
 C->>L: complete(prompt)
 L-->>C: Reply and new facts, or error
 alt Reply received
  C->>D: Save coach message
  C->>C: saveFacts(userId, facts)
  C->>D: Insert new facts
  C-->>W: Coach reply
  W-->>T: Show reply
 else Error or timeout
  C-->>W: Coach not available
  W-->>T: Ask to try again
 end"""
# ---------------- states
M["state_split"] = """stateDiagram-v2
 [*] --> draft : split created or AI plan proposed
 draft --> active : trainee approves or activates
 draft --> [*] : trainee rejects, row deleted
 active --> archived : another split is activated
 archived --> active : trainee activates it again
"""
M["state_session"] = """stateDiagram-v2
 [*] --> in_progress : start session
 in_progress --> in_progress : log, edit or delete set
 in_progress --> completed : finish
 in_progress --> discarded : discard
 completed --> [*]
 discarded --> [*]"""
M["state_rep"] = """stateDiagram-v2
 state "Standing" as S
 state "Rep in progress" as R
 state "Rep finished" as F
 state "Correct" as C
 state "Incorrect" as I
 state "Not judged" as U
 state check <<choice>>
 [*] --> S
 S --> R : both legs fold below the standing line
 R --> S : body lost, foot lifted, or over 10 s
 R --> F : both legs straight again
 F --> S : too shallow or too short to count
 F --> check : real rep
 check --> I : knees in or not deep enough
 check --> C : no error, facing camera
 check --> U : depth fine, not facing camera
 C --> S
 I --> S
 U --> S
 S --> [*] : trainee stops"""
M["state_meal"] = """stateDiagram-v2
 state "Entering manually" as E
 state "Analyzing photo" as A
 state "Waiting for confirmation" as W
 state "Saved" as S
 [*] --> A : photo taken
 [*] --> E : manual entry
 A --> W : estimate received
 A --> E : estimate failed
 E --> W : foods entered
 W --> W : edit values
 W --> S : confirm
 W --> [*] : cancel
 S --> [*]"""
