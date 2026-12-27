const express = require('express');
const path = require('path');
const { HttpError } = require('./lib/httpError');
const { ready } = require('./db/migrate');

const authRoutes = require('./routes/auth');
const homeRoutes = require('./routes/home');
const transactionRoutes = require('./routes/transactions');
const budgetRoutes = require('./routes/budget');
const goalRoutes = require('./routes/goals');
const savingsRoutes = require('./routes/savings');
const summaryRoutes = require('./routes/summary');
const receiptRoutes = require('./routes/receipts');
const profileRoutes = require('./routes/profile');
const reportRoutes = require('./routes/reports');
const subscriptionRoutes = require('./routes/subscription');
const payments = require('./routes/payments');
const assistantRoutes = require('./routes/assistant');

const app = express();

// Razorpay webhook: needs the raw body for its signature check, so it is handled before the JSON parser.
app.post('/api/payments/webhook', express.raw({ type: '*/*', limit: '1mb' }), payments.webhook);

app.use(express.json({ limit: '6mb' })); // receipt photos are sent as base64
app.use(express.static(path.join(__dirname, '..', 'public')));

// Health check for Docker and hosting platforms. Does not touch the database, so it answers while the app starts.
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Every API request waits until the database is ready (migrations applied). Costs nothing after the first time.
app.use('/api', (req, res, next) => { ready().then(() => next(), next); });

app.use('/api', authRoutes, homeRoutes, transactionRoutes, budgetRoutes, goalRoutes,
  savingsRoutes, summaryRoutes, receiptRoutes, profileRoutes, reportRoutes, subscriptionRoutes, payments.router, assistantRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Single place that turns errors into JSON responses.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That file is too large.' });
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

module.exports = { app };
