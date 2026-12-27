import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { session } from '../core/session.js';
import { money, fmtDate, monthLabel } from '../core/format.js';
import { EXPENSE_CATEGORIES } from '../core/constants.js';
import { topbar } from '../components/topbar.js';
import { card } from '../components/card.js';
import { button } from '../components/button.js';
import { reportActions } from '../components/reportActions.js';
import { lockedPlanCards } from '../components/planOptions.js';

// Weekly summary. On Free, it explains that the feature is part of Plus and offers the plans to subscribe to.
export async function render() {
  const cur = session.user.currency;
  const data = await api('/api/summary');
  const week = data.week;

  const m = week.month;
  const monthCard = card({ tone: 'white' },
    h('h2', { textContent: `This month · ${monthLabel(m.month)}` }),
    h('div', { className: 'cat-head' }, h('span', { textContent: 'Income' }), h('span', { textContent: money(m.income, cur) })),
    h('div', { className: 'cat-head' }, h('span', { textContent: 'Spending' }), h('span', { textContent: money(m.spending, cur) })),
    h('div', { className: 'cat-head' },
      h('span', { textContent: 'Balance' }),
      h('span', { className: m.balance < 0 ? 'neg' : 'pos', textContent: money(m.balance, cur) })));

  const totals = card({ tone: 'white' },
    h('h2', { textContent: 'Last 7 days' }),
    h('div', { className: 'cat-head' }, h('span', { textContent: 'Income' }), h('span', { textContent: money(week.income, cur) })),
    h('div', { className: 'cat-head' }, h('span', { textContent: 'Spending' }), h('span', { textContent: money(week.spending, cur) })),
    ...(EXPENSE_CATEGORIES.filter((c) => week.by_category[c] > 0)
      .sort((a, b) => week.by_category[b] - week.by_category[a])
      .map((c) => h('div', { className: 'cat-head' },
        h('span', { textContent: c }), h('span', { textContent: money(week.by_category[c], cur) })))));

  const heading = h('span', { className: 'label', textContent: `Last 7 days · ${fmtDate(week.from)} to ${fmtDate(week.to)}` });

  if (!data.ai_enabled) {
    return { tab: null, nodes: [h('section', { className: 'stack-lg' },
      topbar('Weekly summary', '#/home'),
      card({ tone: 'lilac' },
        heading,
        h('h2', { textContent: 'Weekly summaries are part of the Plus plan' }),
        h('p', { className: 'muted', textContent: 'Plus includes AI weekly summaries, unlimited goals and weekly reports. Subscribe below to unlock them.' })),
      monthCard,
      totals,
      h('h2', { textContent: 'Choose a plan' }),
      ...(await lockedPlanCards('weeklyAi', data.current_plan_key)),
    )] };
  }

  const text = h('p', { className: 'summary-text', textContent: data.summary ? data.summary.text : 'Your weekly summary will appear here.' });
  const meta = h('span', {
    className: 'muted',
    textContent: data.summary ? `Updated ${fmtDate(data.summary.generated_at.slice(0, 10))}` : '',
  });
  const error = h('p', { className: 'error', role: 'alert' });

  async function refreshSummary() {
    error.textContent = '';
    refreshButton.disabled = true;
    text.textContent = 'Writing your summary…';
    try {
      const result = await api('/api/summary/refresh', { method: 'POST' });
      text.textContent = result.summary.text;
      meta.textContent = `Updated ${fmtDate(result.summary.generated_at.slice(0, 10))}`;
    } catch (err) {
      if (err instanceof SessionExpiredError) { location.hash = '#/login'; return; }
      error.textContent = err.message;
      text.textContent = data.summary ? data.summary.text : 'Your weekly summary will appear here.';
    } finally {
      refreshButton.disabled = false;
    }
  }

  const refreshButton = button({ label: 'Refresh summary', variant: 'secondary', onClick: refreshSummary, block: false });

  const screenNodes = h('section', { className: 'stack-lg' },
    topbar('Weekly summary', '#/home'),
    card({ tone: 'lilac' }, heading, text, meta, error, refreshButton),
    monthCard,
    totals,
    reportActions('weekly'));

  if (data.stale) setTimeout(refreshSummary, 0);
  return { tab: null, nodes: [screenNodes] };
}

