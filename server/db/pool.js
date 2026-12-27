// One connection pool per server instance. Reads DATABASE_URL from the environment.
const { Pool, types } = require('pg');

// bigint (amounts in minor units) comes back as a number. Safe up to about 90 trillion minor units.
types.setTypeParser(20, (value) => parseInt(value, 10));
// date comes back as 'YYYY-MM-DD' text, so there are no timezone shifts.
types.setTypeParser(1082, (value) => value);

const url = process.env.DATABASE_URL;
// SSL is off for local databases, and whenever DATABASE_SSL=false (for example the Postgres container in Docker Compose).
const isLocal = !url || /localhost|127\.0\.0\.1/.test(url);
const sslOff = isLocal || process.env.DATABASE_SSL === 'false';

const pool = new Pool({
  connectionString: url,
  // Hosted databases (Neon, Supabase, Vercel Postgres) need TLS. Local Docker does not.
  ssl: sslOff ? false : { rejectUnauthorized: process.env.DATABASE_SSL_VERIFY !== 'false' },
  max: 5,
  idleTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

module.exports = { pool };
