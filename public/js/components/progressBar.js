import { h } from '../core/dom.js';

// Spent against a limit. Green up to 80%, amber above 80%, red at or over 100%.
export function progressBar(spent, limit) {
  const percent = limit > 0 ? (spent / limit) * 100 : 0;
  const tone = percent >= 100 ? 'danger' : percent > 80 ? 'warn' : 'primary';
  return h('div', { className: 'bar' },
    h('div', { className: `fill fill--${tone}`, style: { width: `${Math.min(100, percent)}%` } }));
}

// A simple share bar (no warning colours).
export function plainBar(percent) {
  return h('div', { className: 'bar' },
    h('div', { className: 'fill', style: { width: `${Math.min(100, percent)}%` } }));
}
