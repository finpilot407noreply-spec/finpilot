import { h } from '../core/dom.js';
import { logoMark } from './logo.js';
import { accountMenu } from './accountMenu.js';

// Header on every signed-in screen: logo and name on the left, account button on the right.
export function appHeader() {
  return h('div', { className: 'appbar' },
    h('a', { href: '#/home', className: 'brandbar__inner', 'aria-label': 'FinPilot home' },
      logoMark(28),
      h('span', { className: 'wordmark', textContent: 'FinPilot' })),
    accountMenu());
}
