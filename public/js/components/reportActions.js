import { h } from '../core/dom.js';
import { session } from '../core/session.js';
import { api, apiBlob, SessionExpiredError } from '../core/api.js';
import { navigate } from '../core/router.js';
import { button } from './button.js';
import { card } from './card.js';
import { field, input } from './field.js';

// Download and email actions for a report. kind: 'savings' or 'weekly'.
export function reportActions(kind) {
  const status = h('p', { className: 'muted', role: 'status' });
  const error = h('p', { className: 'error', role: 'alert' });
  const emailInput = input({
    id: `report-email-${kind}`,
    type: 'email',
    inputMode: 'email',
    autocomplete: 'email',
    placeholder: 'name@example.com',
    value: session.user.email,
  });

  // Runs one action, disabling its button while it works and showing any error.
  async function run(button, work) {
    error.textContent = '';
    status.textContent = '';
    button.disabled = true;
    try {
      await work();
    } catch (err) {
      if (err instanceof SessionExpiredError) return navigate('/login');
      error.textContent = err.message;
    } finally {
      button.disabled = false;
    }
  }

  async function downloadPdf() {
    await run(downloadButton, async () => {
      const blob = await apiBlob(`/api/reports/${kind}/pdf`);
      const url = URL.createObjectURL(blob);
      const link = h('a', { href: url, download: `finpilot-${kind}.pdf` });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = 'PDF ready. Check your Downloads, or Files on iPhone.';
    });
  }

  async function sendEmail() {
    await run(sendButton, async () => {
      const result = await api(`/api/reports/${kind}/email`, {
        method: 'POST',
        body: { email: emailInput.value.trim() },
      });
      status.textContent = result.dryRun
        ? `Email is in test mode. Nothing was sent to ${result.sentTo}.`
        : `Sent to ${result.sentTo}.`;
    });
  }

  const downloadButton = button({ label: 'Download PDF', variant: 'secondary', onClick: downloadPdf });
  const sendButton = button({ label: 'Send by email', onClick: sendEmail });

  return card({ tone: 'white' },
    h('h2', { textContent: 'Share this report' }),
    h('p', { className: 'muted', textContent: 'Download a PDF, or send it to an email address.' }),
    downloadButton,
    field('Send to', emailInput),
    sendButton,
    status,
    error);
}
