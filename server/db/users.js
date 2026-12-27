// Users, plans and plan history.
const { pool } = require('./pool');

const iso = (value) => (value ? new Date(value).toISOString() : null);

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    password_hash: row.password_hash,
    currency: row.currency,
    plan: row.plan,
    plan_expires_at: iso(row.plan_expires_at),
    created_at: iso(row.created_at),
  };
}

async function createUser({ name, email, passwordHash, currency }) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, currency)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [name, email, passwordHash, currency]
  );
  return mapUser(rows[0]);
}

async function findByEmail(email) {
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  return mapUser(rows[0]);
}

async function findById(id) {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return mapUser(rows[0]);
}

// Updates name and currency. Changing currency relabels existing entries and goals (no conversion).
async function updateProfile(userId, { name, currency }, currencyChanged) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE users SET name = $2, currency = $3, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [userId, name, currency]
    );
    if (currencyChanged) {
      await client.query('UPDATE transactions SET currency = $2, updated_at = now() WHERE user_id = $1', [userId, currency]);
      await client.query('UPDATE goals SET currency = $2, updated_at = now() WHERE user_id = $1', [userId, currency]);
    }
    await client.query('COMMIT');
    return mapUser(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Sets the plan and records it in the plan history, in one transaction.
async function setPlan(userId, { plan, expiresAt, source }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE users SET plan = $2, plan_expires_at = $3, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [userId, plan, expiresAt]
    );
    await client.query(
      `INSERT INTO subscriptions (user_id, plan, source, ends_at) VALUES ($1, $2, $3, $4)`,
      [userId, plan, source, expiresAt]
    );
    await client.query('COMMIT');
    return mapUser(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { mapUser, createUser, findByEmail, findById, updateProfile, setPlan };
