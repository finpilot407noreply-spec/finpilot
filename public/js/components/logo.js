import { h } from '../core/dom.js';

// FinPilot mark: a navigation arrow (direction) in a teal tile, with a gold coin accent (money).
export function logoMark(size = 40) {
  const template = document.createElement('template');
  template.innerHTML = `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <rect width="48" height="48" rx="14" fill="#14866D"/>
    <path d="M24 10 L34 36 L24 30 L14 36 Z" fill="#FFFFFF"/>
    <circle cx="37" cy="11" r="5" fill="#FFE38A"/>
  </svg>`;
  return template.content.firstElementChild;
}

// Small logo and wordmark for the top corner of signed-in screens.
export function brandBar() {
  return h('a', { href: '#/home', className: 'brandbar__inner', 'aria-label': 'FinPilot home' },
    logoMark(28),
    h('span', { className: 'wordmark', textContent: 'FinPilot' }));
}

// Large logo, title and tagline, centred above the sign-in and sign-up forms.
export function brandLockup() {
  return h('div', { className: 'lockup' },
    logoMark(72),
    h('h1', { className: 'wordmark-xl', textContent: 'FinPilot' }),
    h('p', { className: 'tagline', textContent: 'Your Money, Your Direction' }));
}
