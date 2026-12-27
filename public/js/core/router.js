// Hash-based router (#/home, #/transactions/123, ...). The browser back button works without extra code.
import { session } from './session.js';
import { SessionExpiredError } from './api.js';
import { h } from './dom.js';
import { renderTabBar } from '../components/tabBar.js';
import { appHeader } from '../components/appHeader.js';

const routes = [];
let sequence = 0;

// Each route: { auth, render }. render({ params, query }) returns { nodes, tab }.
export function route(pattern, options) {
  const keys = [];
  const regex = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, key) => {
    keys.push(key);
    return '([^/]+)';
  }) + '$');
  routes.push({ regex, keys, ...options });
}

export function navigate(path) {
  location.hash = path;
}

// Re-renders the current screen, for example after saving something.
export function refresh() {
  return resolve();
}

function currentLocation() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(query)) };
}

// showBrand: the small logo in the top corner, shown on signed-in screens only.
function mount(nodes, tab, showBrand) {
  document.getElementById('app').replaceChildren(...nodes);
  const brand = document.getElementById('brandbar');
  brand.replaceChildren(...(showBrand ? [appHeader()] : []));
  brand.hidden = !showBrand;
  const bar = document.getElementById('tabbar');
  bar.replaceChildren(...(tab ? [renderTabBar(tab)] : []));
  bar.hidden = !tab;
  window.scrollTo(0, 0);
}

async function resolve() {
  const id = ++sequence; // ignores results from a screen the user has already left
  const { path, query } = currentLocation();

  let match = null;
  for (const r of routes) {
    const m = r.regex.exec(path);
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      match = { ...r, params };
      break;
    }
  }
  if (!match) return navigate('/home');

  if (match.auth !== false && !session.token) return navigate('/login');
  if (match.auth === false && session.user) return navigate('/home');

  try {
    const result = await match.render({ params: match.params, query });
    if (id === sequence) mount(result.nodes, result.tab ?? null, match.auth !== false);
  } catch (err) {
    if (id !== sequence) return;
    if (err instanceof SessionExpiredError) return navigate('/login');
    mount([h('section', { className: 'app-error' }, h('p', { className: 'error', textContent: err.message }))], null, match.auth !== false);
  }
}

export function start() {
  window.addEventListener('hashchange', resolve);
  return resolve();
}
