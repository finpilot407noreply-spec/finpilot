const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { answer } = require('../services/assistant');
const { limitsFor, upgradeMessage } = require('../lib/plans');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

// Chat with the AI assistant (Pro and above). The browser sends the recent conversation each time.
router.post('/assistant/chat', requireAuth, asyncRoute(async (req, res) => {
  if (!limitsFor(req.user).assistant) throw new HttpError(403, upgradeMessage('assistant'));
  const reply = await answer(req.user, (req.body || {}).messages, req.today);
  res.json({ reply });
}));

module.exports = router;
