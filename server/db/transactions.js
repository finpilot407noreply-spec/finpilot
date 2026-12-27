// Monthly income and expense entries.
const { pool } = require('./pool');

const iso = (value) => (value ? new Date(value).toISOString() : null);

// Shape used by the app and the API (kept the same as before the database).
function mapTxn(row) {
  return {
    id: row.id,
    type: row.kind,
    amount: row.amount_minor,
    currency: row.currency,
    date: row.txn_date,
    category: row.category_code,
    merchant: row.merchant || '',
    note: row.note || '',
    receipt_image: row.receipt_thumbnail || null,
    created_at: iso(row.created_at),
  };
}

async function listForUser(userId) {
  const { rows } = await pool.query(
    `SELECT * FROM transactions WHERE user_id = $1
     ORDER BY txn_date DESC, created_at DESC`,
    [userId]
  );
  return rows.map(mapTxn);
}

async function findForUser(userId, id) {
  const { rows } = await pool.query(
    'SELECT * FROM transactions WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return rows[0] ? mapTxn(rows[0]) : null;
}

async function create(userId, currency, v) {
  const { rows } = await pool.query(
    `INSERT INTO transactions
       (user_id, kind, amount_minor, currency, txn_date, category_code, merchant, note, receipt_thumbnail)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [userId, v.type, v.amount, currency, v.date, v.category, v.merchant || null, v.note || null, v.receipt_image]
  );
  return mapTxn(rows[0]);
}

async function update(userId, id, v) {
  const { rows } = await pool.query(
    `UPDATE transactions SET
       kind = $3, amount_minor = $4, txn_date = $5, category_code = $6,
       merchant = $7, note = $8, receipt_thumbnail = $9, updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING *`,
    [id, userId, v.type, v.amount, v.date, v.category, v.merchant || null, v.note || null, v.receipt_image]
  );
  return rows[0] ? mapTxn(rows[0]) : null;
}

async function remove(userId, id) {
  const { rowCount } = await pool.query(
    'DELETE FROM transactions WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return rowCount > 0;
}

module.exports = { mapTxn, listForUser, findForUser, create, update, remove };
