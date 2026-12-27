const express = require('express');
const users = require('../db/users');
const { requireAuth } = require('../middleware/auth');
const { config } = require('../config');
const razorpay = require('../services/razorpay');
const { PLANS, PLAN_KEYS, YEAR_MS, currentPlan } = require('../lib/plans');
const { publicUser } = require('../lib/publicShape');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

// The plan list, with the user's current plan and which payment options are live.
router.get('/plans', requireAuth, (req, res) => {
  res.json({
    current: currentPlan(req.user),
    payments_enabled: razorpay.enabled(),
    test_switch: config.testPlanSwitch,
    plans: PLAN_KEYS.map((key) => ({
      key,
      name: PLANS[key].name,
      price_year: PLANS[key].priceYear,
      tagline: PLANS[key].tagline,
      features: PLANS[key].features,
    })),
  });
});

// Test build only. Lets testers switch plans without a payment.
router.post('/subscription/test-activate', requireAuth, asyncRoute(async (req, res) => {
  if (!config.testPlanSwitch) throw new HttpError(403, 'Plan payments are coming soon.');
  const plan = String((req.body || {}).plan || '');
  if (!PLANS[plan]) throw new HttpError(400, 'Please choose a plan.');

  const expiresAt = plan === 'free' ? null : new Date(Date.now() + YEAR_MS).toISOString();
  const updated = await users.setPlan(req.user.id, { plan, expiresAt, source: 'test' });
  res.json({ user: publicUser(updated) });
}));

module.exports = router;
