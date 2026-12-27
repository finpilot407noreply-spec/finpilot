const express = require('express');
const users = require('../db/users');
const { createSession, deleteSession } = require('../db/sessions');
const { EMAIL_RE, CURRENCIES } = require('../lib/constants');
const { hashPassword, verifyPassword } = require('../services/password');
const { publicUser } = require('../lib/publicShape');
const { requireAuth } = require('../middleware/auth');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

router.post('/signup', asyncRoute(async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const currency = String(body.currency || '').toUpperCase();

  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (!CURRENCIES.includes(currency)) throw new HttpError(400, 'Please choose a currency.');

  let user;
  try {
    user = await users.createUser({ name, email, passwordHash: hashPassword(password), currency });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'An account with this email already exists.');
    throw err;
  }
  const token = await createSession(user.id);
  res.status(201).json({ token, user: publicUser(user) });
}));

router.post('/login', asyncRoute(async (req, res) => {
  const body = req.body || {};
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  const user = await users.findByEmail(email);
  // Same message for unknown email and wrong password.
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  const token = await createSession(user.id);
  res.json({ token, user: publicUser(user) });
}));

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post('/logout', requireAuth, asyncRoute(async (req, res) => {
  await deleteSession(req.token);
  res.json({ ok: true });
}));

module.exports = router;
