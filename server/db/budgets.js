// Monthly budget: one total per user, plus one plan line per expense category.
const { pool } = require('./pool');

// Returns the plan in the shape the rest of the app uses.
async function getBudget(userId) {
  const total = await pool.query('SELECT monthly_total_minor FROM budgets WHERE user_id = $1', [userId]);
  const lines = await pool.query(
    `SELECT id, category_code, limit_minor, note FROM budget_lines
     WHERE user_id = $1 ORDER BY category_code`,
    [userId]
  );
  const category_limits = {};
  const planLines = lines.rows.map((r) => {
    category_limits[r.category_code] = r.limit_minor;
    return { id: r.id, category: r.category_code, limit: r.limit_minor, note: r.note || '' };
  });
  return {
    monthly_total: total.rows[0] ? total.rows[0].monthly_total_minor : null,
    lines: planLines,
    category_limits,
  };
}

// Saves the whole plan in one transaction: the total, then the lines replace the old ones.
async function savePlan(userId, monthlyTotal, lines) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO budgets (user_id, monthly_total_minor) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE
         SET monthly_total_minor = EXCLUDED.monthly_total_minor, updated_at = now()`,
      [userId, monthlyTotal]
    );
    await client.query('DELETE FROM budget_lines WHERE user_id = $1', [userId]);
    for (const line of lines) {
      await client.query(
        `INSERT INTO budget_lines (user_id, category_code, limit_minor, note) VALUES ($1, $2, $3, $4)`,
        [userId, line.category, line.limit, line.note || null]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { getBudget, savePlan };
