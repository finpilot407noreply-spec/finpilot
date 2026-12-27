import { h } from '../core/dom.js';

// A label with its control underneath.
export function field(labelText, control) {
  return h('div', { className: 'field' },
    h('label', { className: 'field__label', htmlFor: control.id, textContent: labelText }),
    control);
}

export function input(props = {}) {
  return h('input', { className: 'input', ...props });
}

export function select(props = {}, options = []) {
  return h('select', { className: 'input', ...props }, ...options);
}

export function option(value, label, selected = false) {
  return h('option', { value, textContent: label, selected });
}
