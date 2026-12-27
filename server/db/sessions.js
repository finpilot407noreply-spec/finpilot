// Login sessions. The browser holds the token. The database holds only its SHA-256 hash.
const crypto = require('crypto');
const { pool } = require('./pool');
const { mapUser } = require('./users');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO sessions (token_hash, user_id) VALUES ($1, $2)', [hashToken(token), userId]);
  return token;
}

async function findUserByToken(token) {
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT u.* FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)]
  );
  return mapUser(rows[0]);
}

async function deleteSession(token) {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

module.exports = { createSession, findUserByToken, deleteSession };
