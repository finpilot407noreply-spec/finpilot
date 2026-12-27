import { h } from '../core/dom.js';

// Pastel card. tone: white | yellow | mint | peach | lilac | sky
export function card({ tone = 'white', onClick, className = '' } = {}, ...children) {
  return h('div', {
    className: `card card--${tone}${onClick ? ' card--link' : ''} ${className}`.trim(),
    role: onClick ? 'button' : undefined,
    tabIndex: onClick ? 0 : undefined,
    on: onClick ? { click: onClick } : undefined,
  }, ...children);
}
