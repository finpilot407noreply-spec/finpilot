// Weekly summary: builds the data for Claude and asks for a short plain-English summary.
const { callClaude } = require('./claude');
const { HttpError } = require('../lib/httpError');
const { major } = require('../lib/money');

const SUMMARY_MODEL = process.env.SUMMARY_MODEL || 'claude-haiku-5-5';
const SUMMARY_PROMPT = [
  'You write a short weekly money summary for a personal finance app user.',
  'Use only the numbers in the data provided. Do not invent numbers.',
  'Write 4 or 5 plain English sentences, with no headings and no bullet points.',
  'Cover: the total spending for the week, the top spending category,',
  'one thing that changed compared with the previous week (only if previous_week is not null,',
  'otherwise do not mention a comparison), and one practical suggestion.',
  'Do not give investment advice or tax advice.',
].join(' ');

// Turns period totals into the plain decimal strings sent to the AI.
function describeForAI(p, from, to) {
  const nonZero = {};
  Object.entries(p.by_category).forEach(([cat, amount]) => {
    if (amount > 0) nonZero[cat] = major(amount);
  });
  return {
    from,
    to,
    entries: p.count,
    total_income: major(p.income),
    total_spending: major(p.spending),
    spending_by_category: nonZero,
    largest_expense: p.largest_expense
      ? { ...p.largest_expense, amount: major(p.largest_expense.amount) }
      : null,
  };
}

async function generateWeeklyText(data) {
  const text = await callClaude({
    model: SUMMARY_MODEL,
    maxTokens: 400,
    label: 'summary',
    content: `${SUMMARY_PROMPT}\n\nData:\n${JSON.stringify(data)}`,
    unavailableMessage: 'The weekly summary is not available right now.',
    failedMessage: 'The weekly summary could not be generated. Please try again.',
  });
  if (!text) throw new HttpError(503, 'The summary came back empty. Please try again.');
  return text.slice(0, 1200);
}

module.exports = { describeForAI, generateWeeklyText };
