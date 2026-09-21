CREATE TABLE IF NOT EXISTS activity_configurations (
  activity_id TEXT PRIMARY KEY,
  components JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_activity_results (
  activity_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total_score INTEGER NOT NULL,
  answers JSONB NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (activity_id, user_id)
);

CREATE INDEX IF NOT EXISTS student_activity_results_user_id_idx
  ON student_activity_results (user_id);

CREATE TABLE IF NOT EXISTS activity_assignments (
  activity_id TEXT NOT NULL,
  student_user_id TEXT NOT NULL,
  teacher_user_id TEXT NOT NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  PRIMARY KEY (activity_id, student_user_id)
);

CREATE INDEX IF NOT EXISTS activity_assignments_student_user_id_idx
  ON activity_assignments (student_user_id);