// Command line: npm run db:migrate
require('dotenv').config();
const { migrate } = require('./migrate');
const { pool } = require('./pool');

migrate()
  .then(() => pool.end())
  .catch((err) => {
    console.error('[db]', err.message);
    pool.end().finally(() => process.exit(1));
  });
