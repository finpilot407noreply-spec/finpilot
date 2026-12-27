// Local start: npm start. Reads .env if present (ignored on Vercel, which uses dashboard variables).
require('dotenv').config();
const { app } = require('./app');
const { warnIfMisconfigured } = require('./config');
const { ready } = require('./db/migrate');

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  warnIfMisconfigured();
  if (!process.env.DATABASE_URL) {
    console.error('[db] DATABASE_URL is not set. Add it to your .env file (see .env.example).');
    process.exit(1);
  }
  // Apply the SQL migrations first, then start listening. Listen on all interfaces so a phone on the same Wi-Fi can connect.
  ready()
    .then(() => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`FinPilot running at http://localhost:${PORT} (phone: http://<your-computer-ip>:${PORT})`);
      });
    })
    .catch((err) => {
      console.error('[db]', err.message);
      process.exit(1);
    });
}

module.exports = { app };
