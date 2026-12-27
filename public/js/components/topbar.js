import { h } from '../core/dom.js';

// Screen title with an optional back link.
export function topbar(title, backHref = null) {
  return h('header', { className: 'topbar' },
    backHref ? h('a', { href: backHref, className: 'back', textContent: '‹ Back' }) : null,
    h('h1', { className: 'display', textContent: title }));
}
