const express = require('express');
const summaries = require('../db/summaries');
const { requireAuth } = require('../middleware/auth');
const { buildWeekTotals, isStale, refreshWeeklySummary } = require('../services/dashboards');
const { limitsFor, upgradeMessage, currentPlan } = require('../lib/plans');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

// Latest saved summary and this week's totals. Does not call the AI.
router.get('/summary', requireAuth, asyncRoute(async (req, res) => {
  const summary = await summaries.latest(req.user.id);
  res.json({
    summary,
    stale: isStale(summary),
    ai_enabled: limitsFor(req.user).weeklyAi,
    current_plan_key: currentPlan(req.user),
    week: await buildWeekTotals(req.user, req.today),
  });
}));

router.post('/summary/refresh', requireAuth, asyncRoute(async (req, res) => {
  if (!limitsFor(req.user).weeklyAi) throw new HttpError(403, upgradeMessage('weeklyAi'));
  const summary = await refreshWeeklySummary(req.user, req.today);
  res.json({ summary });
}));

module.exports = router;
