// Payments and the activation of a paid plan. Activation runs in one transaction and is idempotent:
// a repeated signature check or webhook for the same payment changes nothing the second time.
const { pool } = require('./pool');
const { mapUser } = require('./users');

async function createRecord(userId, { plan, orderId, amountMinor, currency }) {
  await pool.query(
    `INSERT INTO payments (user_id, plan, provider_order_id, amount_minor, currency)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, plan, orderId, amountMinor, currency]
  );
}

async function findByOrder(orderId) {
  const { rows } = await pool.query('SELECT * FROM payments WHERE provider_order_id = $1', [orderId]);
  return rows[0] || null;
}

// Returns { user, alreadyPaid } and sets the user's plan for one year.
async function activatePaidPlan(orderId, paymentId, expiresAt) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT * FROM payments WHERE provider_order_id = $1 FOR UPDATE',
      [orderId]
    );
    const payment = rows[0];
    if (!payment) {
      await client.query('ROLLBACK');
      return { user: null, alreadyPaid: false };
    }
    if (payment.status === 'paid') {
      await client.query('COMMIT');
      const u = await client.query('SELECT * FROM users WHERE id = $1', [payment.user_id]);
      return { user: mapUser(u.rows[0]), alreadyPaid: true };
    }

    await client.query(
      `UPDATE payments SET status = 'paid', provider_payment_id = $2, paid_at = now() WHERE id = $1`,
      [payment.id, paymentId]
    );
    const updated = await client.query(
      `UPDATE users SET plan = $2, plan_expires_at = $3, updated_at = now() WHERE id = $1 RETURNING *`,
      [payment.user_id, payment.plan, expiresAt]
    );
    await client.query(
      `INSERT INTO subscriptions (user_id, plan, source, ends_at) VALUES ($1, $2, 'payment', $3)`,
      [payment.user_id, payment.plan, expiresAt]
    );
    await client.query('COMMIT');
    return { user: mapUser(updated.rows[0]), alreadyPaid: false, userId: payment.user_id };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createRecord, findByOrder, activatePaidPlan };
