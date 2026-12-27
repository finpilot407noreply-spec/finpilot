// Log of emailed reports. Used for the hourly sending limit.
const { pool } = require('./pool');

async function countLastHour(userId) {
  const { rows } = await pool.query(
    "SELECT COUNT(*)::int AS n FROM report_emails WHERE user_id = $1 AND sent_at > now() - interval '1 hour'",
    [userId]
  );
  return rows[0].n;
}

async function log(userId, { kind, recipient, status }) {
  await pool.query(
    'INSERT INTO report_emails (user_id, report_kind, recipient, status) VALUES ($1, $2, $3, $4)',
    [userId, kind, recipient, status]
  );
}

module.exports = { countLastHour, log };
