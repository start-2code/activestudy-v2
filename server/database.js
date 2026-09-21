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

export const deleteStoredActivityData = async (activityId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM student_activity_results WHERE activity_id = $1', [activityId]);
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
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};