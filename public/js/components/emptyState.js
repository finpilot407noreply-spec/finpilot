import { h } from '../core/dom.js';

// Friendly message for screens with no data yet, with an optional action.
export function emptyState(message, action = null) {
  return h('div', { className: 'empty' },
    h('p', { textContent: message }),
    action);
}
