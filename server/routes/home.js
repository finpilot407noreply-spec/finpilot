const express = require('express');
const transactions = require('../db/transactions');
const budgets = require('../db/budgets');
const { requireAuth } = require('../middleware/auth');
const { monthTotals } = require('../services/analytics');
const asyncRoute = require('../lib/asyncRoute');

const router = express.Router();

// Figures for the Home screen.
router.get('/home', requireAuth, asyncRoute(async (req, res) => {
  const today = req.today;
  const month = today.slice(0, 7);
  const [y, m, d] = today.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const txns = await transactions.listForUser(req.user.id);
  const expenses = txns.filter((t) => t.type === 'expense');
  const sum = (list) => list.reduce((total, t) => total + t.amount, 0);
  const budget = await budgets.getBudget(req.user.id);
  const totals = monthTotals(txns, month);

  res.json({
    currency: req.user.currency,
    today,
    today_spent: sum(expenses.filter((t) => t.date === today)),
    month_spent: totals.expense,
    income_month: totals.income,
    balance_month: totals.balance,
    days_remaining: daysInMonth - d + 1, // includes today
    budget: budget.monthly_total,
  });
}));

module.exports = router;
