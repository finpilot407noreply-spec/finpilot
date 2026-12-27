// Financial goals and the savings contributions made toward them.
const { pool } = require('./pool');

const iso = (value) => (value ? new Date(value).toISOString() : null);

// A goal in the shape the app uses. saved_amount is the sum of its contributions.
function mapGoal(row) {
  return {
    id: row.id,
    name: row.name,
    target_amount: row.target_minor,
    saved_amount: Number(row.saved_minor || 0),
    target_date: row.target_date,
    currency: row.currency,
    created_at: iso(row.created_at),
  };
}

const GOAL_SELECT = `
  SELECT g.id, g.name, g.target_minor, g.target_date, g.currency, g.created_at,
         COALESCE(SUM(c.amount_minor), 0)::bigint AS saved_minor
  FROM goals g
  LEFT JOIN goal_contributions c ON c.goal_id = g.id
  WHERE g.user_id = $1 AND g.status = 'active'`;

async function listForUser(userId) {
  const { rows } = await pool.query(
    `${GOAL_SELECT} GROUP BY g.id ORDER BY g.created_at`,
    [userId]
  );
  return rows.map(mapGoal);
}

async function findForUser(userId, id) {
  const { rows } = await pool.query(
    `${GOAL_SELECT.replace('WHERE g.user_id = $1', 'WHERE g.id = $2 AND g.user_id = $1')} GROUP BY g.id`,
    [userId, id]
  );
  return rows[0] ? mapGoal(rows[0]) : null;
}

async function countActive(userId) {
  const { rows } = await pool.query(
    "SELECT COUNT(*)::int AS n FROM goals WHERE user_id = $1 AND status = 'active'",
    [userId]
  );
  return rows[0].n;
}

async function create(userId, currency, { name, target, targetDate }) {
  const { rows } = await pool.query(
    `INSERT INTO goals (user_id, name, target_minor, currency, target_date)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [userId, name, target, currency, targetDate]
  );
  return findForUser(userId, rows[0].id);
}

// Adds one contribution (a savings entry) to a goal.
async function addContribution(userId, goalId, amount) {
  await pool.query(
    'INSERT INTO goal_contributions (goal_id, user_id, amount_minor) VALUES ($1, $2, $3)',
    [goalId, userId, amount]
  );
  return findForUser(userId, goalId);
}

async function listContributions(userId, goalId) {
  const { rows } = await pool.query(
    `SELECT id, amount_minor, contributed_on, created_at FROM goal_contributions
     WHERE goal_id = $1 AND user_id = $2 ORDER BY contributed_on DESC, created_at DESC`,
    [goalId, userId]
  );
  return rows.map((r) => ({ id: r.id, amount: r.amount_minor, date: r.contributed_on, created_at: iso(r.created_at) }));
}

async function removeContribution(userId, goalId, contributionId) {
  const { rowCount } = await pool.query(
    'DELETE FROM goal_contributions WHERE id = $1 AND goal_id = $2 AND user_id = $3',
    [contributionId, goalId, userId]
  );
  return rowCount > 0;
}

async function remove(userId, id) {
  const { rowCount } = await pool.query('DELETE FROM goals WHERE id = $1 AND user_id = $2', [id, userId]);
  return rowCount > 0;
}

// Total saved toward active goals (used by the savings dashboard).
async function totalSaved(userId) {
  const { rows } = await pool.query(
    `SELECT COALESCE(SUM(c.amount_minor), 0)::bigint AS total
     FROM goal_contributions c JOIN goals g ON g.id = c.goal_id
     WHERE c.user_id = $1 AND g.status = 'active'`,
    [userId]
  );
  return Number(rows[0].total);
}

module.exports = {
  listForUser, findForUser, countActive, create, addContribution,
  listContributions, removeContribution, remove, totalSaved,
};
