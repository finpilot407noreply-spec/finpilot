// Subscription plans, taken from the FinPilot pricing in the product sheet (cell B4).
// Prices are in INR per year. A plan includes everything in the plans below it.
// "soon" marks features that are not built yet, so they are shown honestly.
const PLANS = {
  free: {
    name: 'Free', priceYear: 0, rank: 0,
    tagline: 'For starting your financial management journey.',
    limits: { goals: 1, weeklyAi: false, receiptAi: false, weeklyReport: false, assistant: false },
    features: [
      'Basic financial dashboard',
      'Manual income and expense tracking',
      'Monthly budget management',
      'One financial goal',
      'Basic monthly reports (savings PDF)',
      'Limited financial insights',
      { text: 'Basic loan and EMI tracking', soon: true },
      { text: 'Basic net worth calculation', soon: true },
    ],
  },
  plus: {
    name: 'Plus', priceYear: 999, rank: 1,
    tagline: 'For individuals who want complete financial visibility.',
    limits: { goals: Infinity, weeklyAi: true, receiptAi: false, weeklyReport: true, assistant: false },
    features: [
      'Everything in Free',
      'Unlimited financial goals',
      'AI spending insights (weekly summary)',
      'Weekly summary reports',
      { text: 'Investment portfolio tracking', soon: true },
      { text: 'Advanced financial reports', soon: true },
      { text: 'Financial health score', soon: true },
      { text: 'Cash-flow forecasting', soon: true },
      { text: 'Tax and retirement planning tools', soon: true },
      { text: 'Financial reminders', soon: true },
    ],
  },
  pro: {
    name: 'Pro', priceYear: 1999, rank: 2,
    tagline: 'For users who want intelligent financial planning.',
    limits: { goals: Infinity, weeklyAi: true, receiptAi: true, weeklyReport: true, assistant: true },
    features: [
      'Everything in Plus',
      'Receipt AI extraction (auto-fill from photos)',
      'Personalised financial suggestions',
      { text: 'AI Financial Copilot', soon: true },
      { text: 'Conversational financial analysis', soon: true },
      { text: 'What-if financial simulator', soon: true },
      { text: 'Advanced debt repayment scenarios', soon: true },
      { text: 'Predictive financial planning', soon: true },
      { text: 'Statement AI extraction', soon: true },
      { text: 'Detailed financial projections', soon: true },
    ],
  },
  family: {
    name: 'Family', priceYear: 2999, rank: 3,
    tagline: 'For households managing finances together.',
    limits: { goals: Infinity, weeklyAi: true, receiptAi: true, weeklyReport: true, assistant: true },
    features: [
      'Everything in Pro',
      { text: 'Up to 4 family members', soon: true },
      { text: 'Combined household dashboard', soon: true },
      { text: 'Shared financial goals', soon: true },
      { text: 'Household expense management', soon: true },
      { text: 'Individual and combined net worth', soon: true },
      { text: 'Family financial reports', soon: true },
      { text: 'Configurable data-sharing permissions', soon: true },
    ],
  },
};

const PLAN_KEYS = Object.keys(PLANS);
const YEAR_MS = 365 * 86400000;

// The plan a user is on right now. Expired paid plans fall back to Free.
function currentPlan(user) {
  const key = user.plan && PLANS[user.plan] ? user.plan : 'free';
  if (key === 'free') return 'free';
  if (!user.plan_expires_at || Date.parse(user.plan_expires_at) < Date.now()) return 'free';
  return key;
}

function limitsFor(user) {
  return PLANS[currentPlan(user)].limits;
}

// Human-readable reason for a locked feature, used in error messages.
function upgradeMessage(feature) {
  switch (feature) {
    case 'goals': return 'The Free plan includes one financial goal. Upgrade to Plus for unlimited goals.';
    case 'weeklyAi': return 'Weekly AI summaries are part of the Plus plan. You can upgrade from the Plans screen.';
    case 'receiptAi': return 'Receipt reading is part of the Pro plan. You can upgrade from the Plans screen.';
    case 'weeklyReport': return 'Weekly summary reports are part of the Plus plan.';
    case 'assistant': return 'The AI assistant is part of the Pro plan. You can subscribe from the Plans screen.';
    default: return 'This feature is part of a higher plan.';
  }
}

module.exports = { PLANS, PLAN_KEYS, YEAR_MS, currentPlan, limitsFor, upgradeMessage };
