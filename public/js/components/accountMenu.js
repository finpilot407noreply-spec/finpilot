import { h } from '../core/dom.js';
import { session } from '../core/session.js';
import { logout } from '../core/actions.js';

// Top-right account button. Opens a menu with profile, plan and log out options.
export function accountMenu() {
  const initial = ((session.user && session.user.name) || '?').charAt(0).toUpperCase();

  const trigger = h('button', {
    type: 'button',
    className: 'avatar-btn',
    textContent: initial,
    'aria-label': 'Account menu',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
    on: { click: (e) => { e.stopPropagation(); toggle(); } },
  });

  const panel = h('div', { className: 'menu', role: 'menu', hidden: true },
    h('a', { href: '#/profile', className: 'menu__item', role: 'menuitem', textContent: 'View profile' }),
    h('a', { href: '#/profile/edit', className: 'menu__item', role: 'menuitem', textContent: 'Update profile' }),
    h('a', { href: '#/assistant', className: 'menu__item', role: 'menuitem', textContent: 'AI assistant' }),
    h('a', { href: '#/plans', className: 'menu__item', role: 'menuitem', textContent: 'Subscription plan' }),
    h('button', { type: 'button', className: 'menu__item menu__item--danger', role: 'menuitem', textContent: 'Log out', on: { click: logout } }));

  const wrap = h('div', { className: 'account' }, trigger, panel);

  function close() {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', onOutside);
  }

  function onOutside(event) {
    if (!wrap.contains(event.target)) close();
  }

  function toggle() {
    if (panel.hidden) {
      panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      document.addEventListener('click', onOutside);
    } else {
      close();
    }
  }

  // Choosing a menu item closes the menu. The link or action then runs.
  panel.addEventListener('click', (event) => {
    if (event.target.closest('a, button')) close();
  });

  return wrap;
}
