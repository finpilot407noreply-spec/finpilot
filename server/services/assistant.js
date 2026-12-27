// AI assistant: answers questions using the user's own figures, and nothing else.
const { callClaude } = require('./claude');
const { HttpError } = require('../lib/httpError');
const { major } = require('../lib/money');
const { addDaysISO, previousMonth } = require('../lib/dates');
const transactions = require('../db/transactions');
const budgets = require('../db/budgets');
const goals = require('../db/goals');
const { monthTotals, monthSpendByCategory, periodTotals, goalProgress } = require('./analytics');

const ASSISTANT_MODEL = process.env.ASSISTANT_MODEL || 'claude-haiku-5-5';
const MAX_TURNS = 10;
const MAX_CHARS = 1000;

const SYSTEM_PROMPT = [
  'You are the FinPilot assistant, a helpful guide inside a personal money app.',
  'Answer the user using only the figures in the <finances> section. All amounts are in the currency given there.',
  'If the figures do not answer the question, say what extra information would help. Never invent figures.',
  'You can explain the figures, point out where spending could be reduced, and suggest next steps.',
  'Do not give investment, tax or legal advice. For those, suggest a qualified professional.',
  'Keep answers under 120 words, plain and friendly.',
].join(' ');

// The figures the assistant may use. Built fresh for every question.
async function buildFinances(user, today) {
  const txns = await transactions.listForUser(user.id);
  const budget = await budgets.getBudget(user.id);
  const goalList = await goals.listForUser(user.id);
  const month = today.slice(0, 7);
  const thisMonth = monthTotals(txns, month);
  const lastMonth = monthTotals(txns, previousMonth(month));
  const week = periodTotals(txns, addDaysISO(today, -6), today);
  const spent = monthSpendByCategory(txns, today);

  const [y, m, d] = today.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const daysRemaining = daysInMonth - d + 1;
  const leftTodayMinor = budget.monthly_total != null
    ? Math.floor((budget.monthly_total - thisMonth.expense) / daysRemaining)
    : null;

  const nonZero = (map) => Object.fromEntries(Object.entries(map).filter(([, v]) => v > 0).map(([k, v]) => [k, major(v)]));

  return {
    currency: user.currency,
    today,
    this_month: {
      month,
      income: major(thisMonth.income),
      spending: major(thisMonth.expense),
      balance: major(thisMonth.balance),
      spending_by_category: nonZero(spent),
    },
    last_month: {
      income: major(lastMonth.income),
      spending: major(lastMonth.expense),
      balance: major(lastMonth.balance),
    },
    last_7_days: { income: major(week.income), spending: major(week.spending) },
    budget: budget.monthly_total == null ? null : {
      monthly_limit: major(budget.monthly_total),
      left_to_spend_today: leftTodayMinor == null ? null : major(Math.max(0, leftTodayMinor)),
      days_remaining_this_month: daysRemaining,
      categories: budget.lines.map((l) => ({
        category: l.category,
        limit: major(l.limit),
        spent: major(spent[l.category] || 0),
        note: l.note || undefined,
      })),
    },
    goals: goalList.map((g) => {
      const p = goalProgress(g, today);
      return {
        name: g.name,
        target: major(g.target_amount),
        saved: major(g.saved_amount),
        target_date: g.target_date,
        save_per_month: major(p.monthly_needed),
        reached: p.reached,
      };
    }),
  };
}

// Keeps the last few turns, starting with the user, and caps each message's length.
function cleanConversation(messages) {
  const turns = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .slice(-MAX_TURNS);
  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== 'user') {
    throw new HttpError(400, 'Please type a question.');
  }
  return turns;
}

async function answer(user, messages, today) {
  const conversation = cleanConversation(messages);
  const finances = await buildFinances(user, today);
  const system = `${SYSTEM_PROMPT}\n\n<finances>\n${JSON.stringify(finances)}\n</finances>`;
  const reply = await callClaude({
    model: ASSISTANT_MODEL,
    maxTokens: 400,
    label: 'assistant',
    system,
    messages: conversation,
    unavailableMessage: 'The assistant is not available right now.',
    failedMessage: 'The assistant could not answer right now. Please try again.',
  });
  if (!reply) throw new HttpError(503, 'The assistant could not answer right now. Please try again.');
  return reply.slice(0, 2000);
}

module.exports = { answer, buildFinances };
