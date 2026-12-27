// Sends report emails through Brevo or SendGrid. API keys are read from the environment on the server only.
const { config } = require('../config');
const { HttpError } = require('../lib/httpError');

function providerKey() {
  return config.mailProvider === 'sendgrid' ? config.sendgridKey : config.brevoKey;
}

async function postEmail(url, options) {
  try {
    return await fetch(url, options);
  } catch (err) {
    console.error('[mail] network error:', err.message);
    throw new HttpError(502, 'The email could not be sent. Please try again.');
  }
}

async function sendViaBrevo({ to, subject, text, pdf, filename }) {
  return postEmail('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': config.brevoKey, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: config.mailFrom, name: config.mailFromName },
      to: [{ email: to }],
      subject,
      textContent: text,
      attachment: [{ name: filename, content: pdf.toString('base64') }],
    }),
  });
}

async function sendViaSendgrid({ to, subject, text, pdf, filename }) {
  return postEmail('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.sendgridKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: config.mailFrom, name: config.mailFromName },
      subject,
      content: [{ type: 'text/plain', value: text }],
      attachments: [{ content: pdf.toString('base64'), filename, type: 'application/pdf', disposition: 'attachment' }],
    }),
  });
}

async function sendReport(message) {
  if (!providerKey()) {
    if (config.mailDryRun) {
      console.log(`[mail] dry run: "${message.subject}" to ${message.to} (${message.pdf.length} bytes, not sent)`);
      return { dryRun: true };
    }
    throw new HttpError(503, 'Email is not set up yet. Please try again later.');
  }

  const response = config.mailProvider === 'sendgrid'
    ? await sendViaSendgrid(message)
    : await sendViaBrevo(message);

  if (!response.ok) {
    const body = await response.text();
    console.error(`[mail] ${config.mailProvider} returned ${response.status}:`, body.slice(0, 300));
    throw new HttpError(502, 'The email could not be sent. Please try again.');
  }
  return { dryRun: false };
}

module.exports = { sendReport };
