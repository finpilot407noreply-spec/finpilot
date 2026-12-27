import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { session } from '../core/session.js';
import { topbar } from '../components/topbar.js';
import { card } from '../components/card.js';
import { button } from '../components/button.js';
import { lockedPlanCards } from '../components/planOptions.js';

const SUGGESTIONS = [
  'How much did I spend this month?',
  'Where could I cut back?',
  'Am I on track for my goals?',
  'What is my balance this month?',
];

// Chat with the AI assistant. Pro and above. It answers from the user's own figures.
export async function render() {
  const plan = session.user.plan;
  if (!['pro', 'family'].includes(plan)) {
    return {
      tab: null,
      nodes: [h('section', { className: 'stack-lg' },
        topbar('AI assistant', '#/home'),
        card({ tone: 'lilac' },
          h('h2', { textContent: 'The AI assistant is part of the Pro plan' }),
          h('p', { className: 'muted', textContent: 'Ask questions about your spending, budget, savings and goals, and get answers based on your own figures. Subscribe to Pro to use it.' })),
        h('h2', { textContent: 'Choose a plan' }),
        ...(await lockedPlanCards('assistant', plan))),
      ],
    };
  }

  const history = [];
  const log = h('div', { className: 'chat__log', role: 'log', 'aria-live': 'polite' });
  const error = h('p', { className: 'error', role: 'alert' });
  const input = h('textarea', {
    className: 'input chat__input',
    rows: 1,
    maxLength: 1000,
    placeholder: 'Ask about your money',
    'aria-label': 'Your question',
  });

  function bubble(role, text) {
    const node = h('div', { className: `msg msg--${role}`, textContent: text });
    log.append(node);
    node.scrollIntoView({ block: 'end' });
    return node;
  }

  async function send(text) {
    const question = (text ?? input.value).trim();
    if (!question || sendButton.disabled) return;
    input.value = '';
    error.textContent = '';
    bubble('user', question);
    history.push({ role: 'user', content: question });
    const pending = bubble('assistant', 'Thinking…');
    pending.classList.add('msg--pending');
    sendButton.disabled = true;
    try {
      const data = await api('/api/assistant/chat', {
        method: 'POST',
        body: { messages: history.slice(-10) },
      });
      pending.textContent = data.reply;
      pending.classList.remove('msg--pending');
      history.push({ role: 'assistant', content: data.reply });
    } catch (err) {
      pending.remove();
      history.pop();
      if (err instanceof SessionExpiredError) { location.hash = '#/login'; return; }
      error.textContent = err.message;
    } finally {
      sendButton.disabled = false;
    }
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  const sendButton = button({ label: 'Send', onClick: () => send(), block: false });

  bubble('assistant', 'Hi, I can answer questions about your spending, budget, savings and goals. What would you like to know?');

  return {
    tab: null,
    nodes: [h('section', { className: 'stack-lg' },
      topbar('AI assistant', '#/home'),
      h('div', { className: 'chips' },
        ...SUGGESTIONS.map((q) => h('button', { type: 'button', className: 'chip', textContent: q, on: { click: () => send(q) } }))),
      card({ tone: 'white', className: 'chat' }, log),
      error,
      h('div', { className: 'chat__form' }, input, sendButton),
      h('p', { className: 'muted', textContent: 'General information based on your own entries. Not financial, tax or investment advice.' })),
    ],
  };
}
