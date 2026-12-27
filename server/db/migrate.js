// Applies the SQL files in /sql in order, once each, at startup.
// A Postgres advisory lock stops two server instances from migrating at the same time.
const fs = require('fs');
const path = require('path');
const { pool } = require('./pool');

const SQL_DIR = path.join(__dirname, '..', '..', 'sql');
const LOCK_ID = 727274;

async function migrate() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Add your Postgres connection string to .env or the hosting settings.');
  }

  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version     text        PRIMARY KEY,
        applied_at  timestamptz NOT NULL DEFAULT now()
      )`);

    const applied = new Set(
      (await client.query('SELECT version FROM schema_migrations')).rows.map((r) => r.version)
    );
    const files = fs.readdirSync(SQL_DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = fs.readFileSync(path.join(SQL_DIR, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`[db] applied ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${file} failed: ${err.message}`);
      }
    }
    if (files.every((f) => applied.has(f))) console.log('[db] schema is up to date');
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
    client.release();
  }
}

// Runs once per process. Every request waits for it, so the first request after a cold start is safe.
let readyPromise = null;
function ready() {
  if (!readyPromise) readyPromise = migrate();
  return readyPromise;
}

module.exports = { migrate, ready };
