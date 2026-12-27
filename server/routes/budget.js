const express = require('express');
const transactions = require('../db/transactions');
const budgets = require('../db/budgets');
const { requireAuth } = require('../middleware/auth');
const { EXPENSE_CATEGORIES } = require('../lib/constants');
const { parseMoney } = require('../lib/money');
const { monthSpendByCategory } = require('../services/analytics');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

router.get('/budget', requireAuth, asyncRoute(async (req, res) => {
  const budget = await budgets.getBudget(req.user.id);
  const spent = monthSpendByCategory(await transactions.listForUser(req.user.id), req.today);
  res.json({
    budget,
    spent_by_category: spent,
    month_spent: Object.values(spent).reduce((total, amount) => total + amount, 0),
  });
}));

// Saves the whole plan. body: { monthly_total, lines: [{ category, limit, note }] }
router.put('/budget', requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};

  let monthlyTotal = null;
  if (body.monthly_total !== undefined && body.monthly_total !== null && body.monthly_total !== '') {
    monthlyTotal = parseMoney(body.monthly_total);
    if (monthlyTotal === null) throw new HttpError(400, 'The monthly budget must be greater than 0.');
  }

  const lines = [];
  const seen = new Set();
  for (const line of Array.isArray(body.lines) ? body.lines : []) {
    const category = String((line || {}).category || '');
    if (!EXPENSE_CATEGORIES.includes(category)) throw new HttpError(400, 'Please choose a category from the list.');
    if (seen.has(category)) throw new HttpError(400, `${category} is already in your budget plan.`);
    const limit = parseMoney(line.limit);
    if (limit === null) throw new HttpError(400, `The limit for ${category} must be greater than 0.`);
    seen.add(category);
    lines.push({ category, limit, note: String(line.note || '').trim().slice(0, 120) });
  }

  await budgets.savePlan(req.user.id, monthlyTotal, lines);
  res.json({ ok: true });
}));

module.exports = router;
