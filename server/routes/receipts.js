const express = require('express');
const { extractReceipt } = require('../services/receipts');
const { requireAuth } = require('../middleware/auth');
const { limitsFor, upgradeMessage } = require('../lib/plans');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

router.post('/receipts/extract', requireAuth, asyncRoute(async (req, res) => {
  if (!limitsFor(req.user).receiptAi) throw new HttpError(403, upgradeMessage('receiptAi'));
  res.json(await extractReceipt((req.body || {}).image));
}));

module.exports = router;
