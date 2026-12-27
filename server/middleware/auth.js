const { findUserByToken } = require('../db/sessions');
const { resolveToday } = require('../lib/dates');

// Lets a request through only if it carries a valid, unexpired session token.
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const user = await findUserByToken(token);
    if (!user) return res.status(401).json({ error: 'Please log in again.' });
    req.user = user;
    req.token = token;
    req.today = resolveToday(req.headers['x-client-date']);
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAuth };
