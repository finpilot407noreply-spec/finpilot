// Data behind the Savings dashboard and the Weekly summary. Used by the screens, the PDFs and the emails.
const { addDaysISO, monthsBetween, previousMonth } = require('../lib/dates');
const { pct, major } = require('../lib/money');
const transactions = require('../db/transactions');
const budgets = require('../db/budgets');
const goals = require('../db/goals');
const summaries = require('../db/summaries');
const {
  summariseMonth, monthTotals, startMonthFor, buildSuggestions, weekRange, periodTotals,
} = require('./analytics');
const { describeForAI, generateWeeklyText } = require('./summary');

async function buildSavingsData(user, today) {
  const txns = await transactions.listForUser(user.id);
  const budget = await budgets.getBudget(user.id);
  const goalSaved = await goals.totalSaved(user.id);

  const current = today.slice(0, 7);
  const startMonth = startMonthFor(user, txns);
  const months = monthsBetween(startMonth, current).map((m) => summariseMonth(txns, m));
  const currentData = summariseMonth(txns, current);
  const previousData = summariseMonth(txns, previousMonth(current));

  const income = months.reduce((total, m) => total + m.income, 0);
  const expense = months.reduce((total, m) => total + m.expense, 0);
  const saved = income - expense;

  const suggestions = buildSuggestions(currentData, previousData, budget.category_limits);
  const potentialSaving = suggestions
    .filter((s) => s.kind === 'over_limit')
    .reduce((total, s) => total + s.amount, 0);

  return {
    currency: user.currency,
    start_month: startMonth,
    current_month: current,
    overall: {
      income,
      expense,
      saved,
      savings_rate: income > 0 ? pct(saved, income) : null,
      goal_saved: goalSaved,
    },
    months: months.slice().reverse(),
    current: currentData,
    suggestions,
    potential_saving: potentialSaving,
  };
}

// Totals for the last 7 days (no AI call).
// Last 7 days, plus the whole current month. Income in a week can be zero even when the month has income,
// so both are shown.
async function buildWeekTotals(user, today) {
  const txns = await transactions.listForUser(user.id);
  const range = weekRange(today);
  const totals = periodTotals(txns, range.start, range.end);
  const month = monthTotals(txns, today.slice(0, 7));
  return {
    from: range.start,
    to: range.end,
    income: totals.income,
    spending: totals.spending,
    by_category: totals.by_category,
    month: { month: today.slice(0, 7), income: month.income, spending: month.expense, balance: month.balance },
  };
}

function isStale(summary) {
  return !summary || Date.now() - Date.parse(summary.generated_at) > 7 * 86400000;
}

// Asks Claude for a new weekly summary and saves it. Makes no AI call when there is nothing to summarise.
async function refreshWeeklySummary(user, today) {
  const txns = await transactions.listForUser(user.id);
  const range = weekRange(today);
  const month = monthTotals(txns, today.slice(0, 7));
  const prevStart = addDaysISO(range.start, -7);
  const prevEnd = addDaysISO(range.start, -1);
  const thisWeek = periodTotals(txns, range.start, range.end);
  const lastWeek = periodTotals(txns, prevStart, prevEnd);

  let text;
  if (thisWeek.count === 0) {
    text = 'There were no income or expenses in the last 7 days, so there is nothing to summarise yet.';
  } else {
    text = await generateWeeklyText({
      currency: user.currency,
      this_week: describeForAI(thisWeek, range.start, range.end),
      previous_week: lastWeek.count > 0 ? describeForAI(lastWeek, prevStart, prevEnd) : null,
      this_month: { month: today.slice(0, 7), total_income: major(month.income), total_spending: major(month.expense), balance: major(month.balance) },
    });
  }

  return summaries.save(user.id, { weekStart: range.start, weekEnd: range.end, text });
}

module.exports = { buildSavingsData, buildWeekTotals, isStale, refreshWeeklySummary };
