import { h } from '../core/dom.js';

// variant: primary | secondary | danger | ghost
export function button({ label, onClick, variant = 'primary', type = 'button', disabled = false, block = true }) {
  return h('button', {
    type,
    className: `btn btn--${variant}${block ? ' btn--block' : ''}`,
    textContent: label,
    disabled,
    on: onClick ? { click: onClick } : undefined,
  });
}

// Same look as a button, but a link (for navigation).
export function linkButton({ label, href, variant = 'primary', block = true }) {
  return h('a', {
    href,
    className: `btn btn--${variant}${block ? ' btn--block' : ''}`,
    textContent: label,
  });
}
