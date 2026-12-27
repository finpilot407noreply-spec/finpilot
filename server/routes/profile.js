const express = require('express');
const users = require('../db/users');
const { requireAuth } = require('../middleware/auth');
const { CURRENCIES } = require('../lib/constants');
const { publicUser } = require('../lib/publicShape');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

router.put('/profile', requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim().slice(0, 60);
  if (!name) throw new HttpError(400, 'Please enter your name.');

  const currency = String(body.currency || '').toUpperCase();
  if (!CURRENCIES.includes(currency)) throw new HttpError(400, 'Please choose a currency.');

  const updated = await users.updateProfile(req.user.id, { name, currency }, currency !== req.user.currency);
  res.json({ user: publicUser(updated) });
}));

module.exports = router;
