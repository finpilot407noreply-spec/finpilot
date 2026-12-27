import { h, svg } from '../core/dom.js';

const TABS = [
  { key: 'home', label: 'Home', href: '#/home',
    icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { key: 'activity', label: 'Activity', href: '#/activity',
    icon: '<path d="M5 6h14M5 12h14M5 18h9"/>' },
  { key: 'budget', label: 'Budget', href: '#/budget',
    icon: '<path d="M5 20V11M12 20V5M19 20v-7"/>' },
  { key: 'goals', label: 'Goals', href: '#/goals',
    icon: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>' },
];

// The floating bottom tab bar. Highlights the tab for the current screen.
export function renderTabBar(active) {
  return h('nav', { className: 'tabbar__inner', 'aria-label': 'Main' },
    ...TABS.map((t) => h('a', {
      href: t.href,
      className: `tab${t.key === active ? ' tab--on' : ''}`,
      'aria-current': t.key === active ? 'page' : undefined,
    }, svg(t.icon), h('span', { textContent: t.label }))));
}
