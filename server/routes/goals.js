const express = require('express');
const goals = require('../db/goals');
const { requireAuth } = require('../middleware/auth');
const { DATE_RE } = require('../lib/constants');
const { parseMoney } = require('../lib/money');
const { isUuid } = require('../lib/ids');
const { goalProgress } = require('../services/analytics');
const { limitsFor, upgradeMessage } = require('../lib/plans');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

const present = (goal, today) => ({ ...goal, ...goalProgress(goal, today) });

async function goalOr404(req) {
  if (!isUuid(req.params.id)) throw new HttpError(404, 'That goal was not found.');
  const goal = await goals.findForUser(req.user.id, req.params.id);
  if (!goal) throw new HttpError(404, 'That goal was not found.');
  return goal;
}

router.get('/goals', requireAuth, asyncRoute(async (req, res) => {
  const list = await goals.listForUser(req.user.id);
  res.json({ goals: list.map((g) => present(g, req.today)) });
}));

router.post('/goals', requireAuth, asyncRoute(async (req, res) => {
  if ((await goals.countActive(req.user.id)) >= limitsFor(req.user).goals) {
    throw new HttpError(403, upgradeMessage('goals'));
  }
  const body = req.body || {};
  const name = String(body.name || '').trim().slice(0, 60);
  if (!name) throw new HttpError(400, 'Please enter a goal name.');

  const target = parseMoney(body.target_amount);
  if (target === null) throw new HttpError(400, 'The target amount must be greater than 0.');

  const targetDate = String(body.target_date || '').trim();
  if (!DATE_RE.test(targetDate) || Number.isNaN(Date.parse(targetDate)) || targetDate <= req.today) {
    throw new HttpError(400, 'Please choose a target date after today.');
  }

  const goal = await goals.create(req.user.id, req.user.currency, { name, target, targetDate });
  res.status(201).json({ goal: present(goal, req.today) });
}));

// Records money as saved toward a goal. Creates a contribution. It does not create an expense.
router.post('/goals/:id/add', requireAuth, asyncRoute(async (req, res) => {
  const goal = await goalOr404(req);
  const amount = parseMoney((req.body || {}).amount);
  if (amount === null) throw new HttpError(400, 'The amount must be greater than 0.');
  const updated = await goals.addContribution(req.user.id, goal.id, amount);
  res.json({ goal: present(updated, req.today) });
}));

// Savings details: the contributions that make up a goal's saved total.
router.get('/goals/:id/contributions', requireAuth, asyncRoute(async (req, res) => {
  const goal = await goalOr404(req);
  res.json({ contributions: await goals.listContributions(req.user.id, goal.id) });
}));

router.delete('/goals/:id/contributions/:contributionId', requireAuth, asyncRoute(async (req, res) => {
  const goal = await goalOr404(req);
  if (!isUuid(req.params.contributionId)
    || !(await goals.removeContribution(req.user.id, goal.id, req.params.contributionId))) {
    throw new HttpError(404, 'That savings entry was not found.');
  }
  res.json({ ok: true });
}));

router.delete('/goals/:id', requireAuth, asyncRoute(async (req, res) => {
  const goal = await goalOr404(req);
  await goals.remove(req.user.id, goal.id);
  res.json({ ok: true });
}));

module.exports = router;
