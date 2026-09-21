import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30000,
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error', error);
});

export const getStoredComponents = async (activityId) => {
  const result = await pool.query(
    'SELECT components, updated_at FROM activity_configurations WHERE activity_id = $1',
    [activityId],
  );
  return result.rows[0] || null;
};

export const upsertStoredComponents = async (activityId, components) => {
  const result = await pool.query(
    `INSERT INTO activity_configurations (activity_id, components)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (activity_id) DO UPDATE
       SET components = EXCLUDED.components,
           updated_at = NOW()
     RETURNING components, updated_at`,
    [activityId, JSON.stringify(components)],
  );
  return result.rows[0];
};

export const getStoredStudentResult = async (activityId, userId) => {
  const result = await pool.query(
    `SELECT score, total_score, answers, completed_at, updated_at
     FROM student_activity_results
     WHERE activity_id = $1 AND user_id = $2`,
    [activityId, userId],
  );
  return result.rows[0] || null;
};

export const getStoredActivityResults = async (activityId) => {
  const result = await pool.query(
    `SELECT user_id, score, total_score, answers, completed_at, updated_at
     FROM student_activity_results
     WHERE activity_id = $1
     ORDER BY completed_at DESC, user_id ASC`,
    [activityId],
  );
  return result.rows;
};

export const upsertStoredStudentResult = async ({
  activityId,
  userId,
  score,
  totalScore,
  answers,
}) => {
  const result = await pool.query(
    `INSERT INTO student_activity_results
       (activity_id, user_id, score, total_score, answers)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (activity_id, user_id) DO UPDATE
       SET score = EXCLUDED.score,
           total_score = EXCLUDED.total_score,
           answers = EXCLUDED.answers,
           completed_at = NOW(),
           updated_at = NOW()
     RETURNING score, total_score, answers, completed_at, updated_at`,
    [activityId, userId, score, totalScore, JSON.stringify(answers)],
  );
  return result.rows[0];
};

export const replaceActivityAssignments = async ({
  activityId,
  teacherUserId,
  studentUserIds,
  dueAt,
}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `DELETE FROM activity_assignments
       WHERE activity_id = $1
         AND NOT (student_user_id = ANY($2::text[]))`,
      [activityId, studentUserIds],
    );
    for (const studentUserId of studentUserIds) {
      await client.query(
        `INSERT INTO activity_assignments
           (activity_id, student_user_id, teacher_user_id, due_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (activity_id, student_user_id) DO UPDATE
           SET teacher_user_id = EXCLUDED.teacher_user_id,
               due_at = EXCLUDED.due_at`,
        [activityId, studentUserId, teacherUserId, dueAt],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const getActivityAssignments = async (activityId) => {
  const result = await pool.query(
    `SELECT
       assignment.student_user_id,
       assignment.assigned_at,
       assignment.due_at,
       assignment.started_at,
       result.score,
       result.total_score,
       result.completed_at
     FROM activity_assignments assignment
     LEFT JOIN student_activity_results result
       ON result.activity_id = assignment.activity_id
      AND result.user_id = assignment.student_user_id
     WHERE assignment.activity_id = $1
     ORDER BY assignment.assigned_at, assignment.student_user_id`,
    [activityId],
  );
  return result.rows;
};

export const getAssignedActivityIds = async (studentUserId) => {
  const result = await pool.query(
    'SELECT activity_id FROM activity_assignments WHERE student_user_id = $1',
    [studentUserId],
  );
  return result.rows.map(({ activity_id: activityId }) => activityId);
};

export const isStudentAssigned = async (activityId, studentUserId) => {
  const result = await pool.query(
    `SELECT EXISTS (
       SELECT 1 FROM activity_assignments
       WHERE activity_id = $1 AND student_user_id = $2
     ) AS assigned`,
    [activityId, studentUserId],
  );
  return Boolean(result.rows[0]?.assigned);
};

export const markAssignmentStarted = async (activityId, studentUserId) => {
  await pool.query(
    `UPDATE activity_assignments
     SET started_at = COALESCE(started_at, NOW())
     WHERE activity_id = $1 AND student_user_id = $2`,
    [activityId, studentUserId],
  );
};

export const deleteStoredActivityData = async (activityId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM student_activity_results WHERE activity_id = $1', [activityId]);
    await client.query('DELETE FROM activity_assignments WHERE activity_id = $1', [activityId]);
    await client.query('DELETE FROM activity_configurations WHERE activity_id = $1', [activityId]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const renameStoredActivityData = async (activityId, nextActivityId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'UPDATE activity_configurations SET activity_id = $2, updated_at = NOW() WHERE activity_id = $1',
      [activityId, nextActivityId],
    );
    await client.query(
      `UPDATE student_activity_results
       SET activity_id = $2, updated_at = NOW()
       WHERE activity_id = $1`,
      [activityId, nextActivityId],
    );
    await client.query(
      `UPDATE activity_assignments
       SET activity_id = $2
       WHERE activity_id = $1`,
      [activityId, nextActivityId],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};