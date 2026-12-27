// Calculations on the data. Each function receives the user's rows (loaded from the database),
// so this file has no database access and is easy to test.
const { EXPENSE_CATEGORIES } = require('../lib/constants');
const { pct } = require('../lib/money');
const { addDaysISO } = require('../lib/dates');

function emptyByCategory() {
  const totals = {};
  EXPENSE_CATEGORIES.forEach((c) => { totals[c] = 0; });
  return totals;
}

// This month's expense totals per category.
function monthSpendByCategory(txns, today) {
  const month = today.slice(0, 7);
  const totals = emptyByCategory();
  txns
    .filter((t) => t.type === 'expense' && t.date.startsWith(month))
    .forEach((t) => { totals[t.category] += t.amount; });
  return totals;
}

// Income, spending and balance (income minus spending) for one month.
function monthTotals(txns, month) {
  let income = 0;
  let expense = 0;
  txns.forEach((t) => {
    if (!t.date.startsWith(month)) return;
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  });
  return { income, expense, balance: income - expense };
}

function summariseMonth(txns, month) {
  const byCategory = emptyByCategory();
  let income = 0;
  let expense = 0;
  txns
    .filter((t) => t.date.startsWith(month))
    .forEach((t) => {
      if (t.type === 'income') { income += t.amount; return; }
      expense += t.amount;
      byCategory[t.category] += t.amount;
    });
  const saved = income - expense;
  return {
    month,
    income,
    expense,
    saved,
    savings_rate: income > 0 ? pct(saved, income) : null,
    by_category: byCategory,
  };
}

// Tracking starts at the account creation month, or earlier if older entries were added.
function startMonthFor(user, txns) {
  let start = user.created_at.slice(0, 7);
  txns.forEach((t) => {
    if (t.date.slice(0, 7) < start) start = t.date.slice(0, 7);
  });
  return start;
}

// Last 7 days including today.
function weekRange(today) {
  return { start: addDaysISO(today, -6), end: today };
}

// Totals for entries dated between start and end (inclusive).
function periodTotals(txns, start, end) {
  const byCategory = emptyByCategory();
  let income = 0;
  let spending = 0;
  let count = 0;
  let largest = null;
  txns.forEach((t) => {
    if (t.date < start || t.date > end) return;
    count += 1;
    if (t.type === 'income') { income += t.amount; return; }
    spending += t.amount;
    byCategory[t.category] += t.amount;
    if (!largest || t.amount > largest.amount) {
      largest = { amount: t.amount, category: t.category, merchant: t.merchant || null, date: t.date };
    }
  });
  return { income, spending, count, by_category: byCategory, largest_expense: largest };
}

// Rule-based suggestions built only from the user's own numbers.
function buildSuggestions(cur, prev, limits) {
  const deficit = [];
  const overLimit = [];
  const rising = [];
  const other = [];

  if (cur.income > 0 && cur.saved < 0) {
    deficit.push({ kind: 'deficit', amount: -cur.saved });
  }

  EXPENSE_CATEGORIES.forEach((cat) => {
    const amount = cur.by_category[cat];
    const limit = limits[cat];
    if (limit && amount > limit) {
      overLimit.push({ kind: 'over_limit', category: cat, amount: amount - limit, percent: pct(amount - limit, limit) });
    }
    const before = prev.by_category[cat];
    if (before > 0 && amount > before * 1.2) {
      rising.push({ kind: 'rising', category: cat, amount: amount - before, percent: pct(amount - before, before) });
    }
  });

  if (cur.expense > 0) {
    const discretionary = cur.by_category.Shopping + cur.by_category.Entertainment;
    const share = pct(discretionary, cur.expense);
    if (share >= 25) other.push({ kind: 'discretionary', amount: discretionary, percent: share });
    const [topCat, topAmount] = EXPENSE_CATEGORIES
      .map((c) => [c, cur.by_category[c]])
      .sort((a, b) => b[1] - a[1])[0];
    if (topAmount > 0) other.push({ kind: 'top', category: topCat, amount: topAmount, percent: pct(topAmount, cur.expense) });
  }

  return [...deficit, ...overLimit, ...rising, ...other].slice(0, 6);
}

// Rough monthly saving needed to reach a goal by its target date.
function goalProgress(goal, today) {
  const [y, m, d] = goal.target_date.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  const daysLeft = Math.ceil((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
  const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30.44));
  const remaining = Math.max(0, goal.target_amount - goal.saved_amount);
  return {
    months_left: monthsLeft,
    monthly_needed: remaining === 0 ? 0 : Math.ceil(remaining / monthsLeft),
    reached: remaining === 0,
  };
}

module.exports = {
  monthTotals,
  monthSpendByCategory,
  summariseMonth,
  startMonthFor,
  weekRange,
  periodTotals,
  buildSuggestions,
  goalProgress,
};
