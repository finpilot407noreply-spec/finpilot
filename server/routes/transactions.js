const express = require('express');
const transactions = require('../db/transactions');
const { requireAuth } = require('../middleware/auth');
const { validateTransaction } = require('../lib/validation');
const { isUuid } = require('../lib/ids');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();

// Foreign keys reject a category that does not match the kind (income or expense).
function categoryError(err) {
  return err.code === '23503' ? new HttpError(400, 'Please choose a category.') : err;
}

router.get('/transactions', requireAuth, asyncRoute(async (req, res) => {
  res.json({ transactions: await transactions.listForUser(req.user.id) });
}));

router.post('/transactions', requireAuth, asyncRoute(async (req, res) => {
  const result = validateTransaction(req.body, req.today);
  if (result.error) throw new HttpError(400, result.error);
  try {
    const txn = await transactions.create(req.user.id, req.user.currency, result.values);
    res.status(201).json({ transaction: txn });
  } catch (err) {
    throw categoryError(err);
  }
}));

router.put('/transactions/:id', requireAuth, asyncRoute(async (req, res) => {
  if (!isUuid(req.params.id)) throw new HttpError(404, 'That transaction was not found.');
  const result = validateTransaction(req.body, req.today);
  if (result.error) throw new HttpError(400, result.error);
  let txn;
  try {
    txn = await transactions.update(req.user.id, req.params.id, result.values);
  } catch (err) {
    throw categoryError(err);
  }
  if (!txn) throw new HttpError(404, 'That transaction was not found.');
  res.json({ transaction: txn });
}));

router.delete('/transactions/:id', requireAuth, asyncRoute(async (req, res) => {
  if (!isUuid(req.params.id) || !(await transactions.remove(req.user.id, req.params.id))) {
    throw new HttpError(404, 'That transaction was not found.');
  }
  res.json({ ok: true });
}));

module.exports = router;
