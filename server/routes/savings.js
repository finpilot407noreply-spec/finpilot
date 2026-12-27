const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { buildSavingsData } = require('../services/dashboards');
const asyncRoute = require('../lib/asyncRoute');

const router = express.Router();

// Savings dashboard figures.
router.get('/savings', requireAuth, asyncRoute(async (req, res) => {
  res.json(await buildSavingsData(req.user, req.today));
}));

module.exports = router;
