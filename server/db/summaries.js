// Weekly AI summaries. One row per user per week, replaced when regenerated.
const { pool } = require('./pool');

const iso = (value) => (value ? new Date(value).toISOString() : null);

async function latest(userId) {
  const { rows } = await pool.query(
    `SELECT week_start, week_end, summary_text, generated_at FROM weekly_summaries
     WHERE user_id = $1 ORDER BY generated_at DESC LIMIT 1`,
    [userId]
  );
  if (!rows[0]) return null;
  return {
    week_start: rows[0].week_start,
    week_end: rows[0].week_end,
    text: rows[0].summary_text,
    generated_at: iso(rows[0].generated_at),
  };
}

async function save(userId, { weekStart, weekEnd, text }) {
  const { rows } = await pool.query(
    `INSERT INTO weekly_summaries (user_id, week_start, week_end, summary_text)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, week_end) DO UPDATE
       SET week_start = EXCLUDED.week_start, summary_text = EXCLUDED.summary_text, generated_at = now()
     RETURNING week_start, week_end, summary_text, generated_at`,
    [userId, weekStart, weekEnd, text]
  );
  return {
    week_start: rows[0].week_start,
    week_end: rows[0].week_end,
    text: rows[0].summary_text,
    generated_at: iso(rows[0].generated_at),
  };
}

module.exports = { latest, save };
