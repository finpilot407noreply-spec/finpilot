const express = require('express');
const reportLog = require('../db/reports');
const summaries = require('../db/summaries');
const { requireAuth } = require('../middleware/auth');
const { HttpError } = require('../lib/httpError');
const { EMAIL_RE } = require('../lib/constants');
const { todayISO } = require('../lib/dates');
const { buildSavingsData, buildWeekTotals } = require('../services/dashboards');
const { buildWeeklyPdf, buildSavingsPdf } = require('../services/reportPdf');
const { sendReport } = require('../services/mailer');
const { limitsFor, upgradeMessage } = require('../lib/plans');
const asyncRoute = require('../lib/asyncRoute');

const router = express.Router();
const EMAILS_PER_HOUR = 10;

const KINDS = {
  savings: {
    feature: null,
    build: async (user, today) => buildSavingsPdf(user, await buildSavingsData(user, today)),
    subject: 'Your FinPilot savings report',
    body: 'Your savings report from FinPilot is attached.',
  },
  weekly: {
    feature: 'weeklyReport',
    build: async (user, today) => buildWeeklyPdf(user, await summaries.latest(user.id), await buildWeekTotals(user, today)),
    subject: 'Your FinPilot weekly summary',
    body: 'Your weekly summary from FinPilot is attached.',
  },
};

function kindOrThrow(kind, user) {
  const spec = KINDS[kind];
  if (!spec) throw new HttpError(404, 'That report does not exist.');
  if (spec.feature && !limitsFor(user)[spec.feature]) throw new HttpError(403, upgradeMessage(spec.feature));
  return spec;
}

router.get('/reports/:kind/pdf', requireAuth, asyncRoute(async (req, res) => {
  const spec = kindOrThrow(req.params.kind, req.user);
  const pdf = await spec.build(req.user, req.today);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="finpilot-${req.params.kind}-${todayISO()}.pdf"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(pdf);
}));

router.post('/reports/:kind/email', requireAuth, asyncRoute(async (req, res) => {
  const spec = kindOrThrow(req.params.kind, req.user);
  const to = String((req.body || {}).email || req.user.email).trim().toLowerCase();
  if (!EMAIL_RE.test(to)) throw new HttpError(400, 'Please enter a valid email address.');
  if ((await reportLog.countLastHour(req.user.id)) >= EMAILS_PER_HOUR) {
    throw new HttpError(429, 'You have sent several reports recently. Please try again in an hour.');
  }

  const pdf = await spec.build(req.user, req.today);
  const result = await sendReport({
    to,
    subject: spec.subject,
    text: `${spec.body}\n\nSent from FinPilot.`,
    pdf,
    filename: `finpilot-${req.params.kind}-${todayISO()}.pdf`,
  });
  await reportLog.log(req.user.id, {
    kind: req.params.kind,
    recipient: to,
    status: result.dryRun ? 'dry_run' : 'sent',
  });
  res.json({ ok: true, sentTo: to, dryRun: result.dryRun });
}));

module.exports = router;
