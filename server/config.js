// All configuration comes from environment variables. Only the Razorpay key ID is ever sent to the browser.
const config = {
  databaseUrl: process.env.DATABASE_URL || '',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',

  // Email. Brevo (free API key, no domain needed) or SendGrid.
  mailProvider: (process.env.EMAIL_PROVIDER || 'brevo').toLowerCase(),
  brevoKey: process.env.BREVO_API_KEY || '',
  sendgridKey: process.env.SENDGRID_API_KEY || '',
  mailFrom: process.env.MAIL_FROM || 'finpilot407.noreply@gmail.com',
  mailFromName: process.env.MAIL_FROM_NAME || 'FinPilot',
  // Local testing only: logs emails instead of sending them when no provider key is set.
  mailDryRun: process.env.MAIL_DRY_RUN === 'true',

  // Online payments (Razorpay). The key secret and webhook secret never leave the server.
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },

  // Test build only: lets testers switch plans without a payment. Never enable in production.
  testPlanSwitch: process.env.ENABLE_TEST_PLAN_SWITCH === 'true',
};

// Logs clear warnings at startup, so missing settings are not a mystery later.
function warnIfMisconfigured() {
  if (!config.anthropicKey) {
    console.warn('[config] ANTHROPIC_API_KEY is not set. Receipt reading and weekly summaries are off.');
  }
  const emailKey = config.mailProvider === 'sendgrid' ? config.sendgridKey : config.brevoKey;
  if (!emailKey && !config.mailDryRun) {
    console.warn(`[config] No ${config.mailProvider} API key set. Emailing reports is off.`);
  }
  if (!config.razorpay.keyId || !config.razorpay.keySecret) {
    console.warn('[config] RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set. Online payments are off.');
  }
  if (config.testPlanSwitch) {
    console.warn('[config] ENABLE_TEST_PLAN_SWITCH is on. Plans can be switched without payment. Turn this off for production.');
  }
}

module.exports = { config, warnIfMisconfigured };
