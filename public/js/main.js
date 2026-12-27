// App entry point: registers every screen with the router, restores the login, then starts routing.
import { route, start } from './core/router.js';
import { session } from './core/session.js';
import { api } from './core/api.js';
import { renderSignup, renderLogin } from './screens/auth.js';
import { render as renderHome } from './screens/home.js';
import { render as renderActivity } from './screens/activity.js';
import { renderNew, renderEdit } from './screens/transactionForm.js';
import { render as renderBudget } from './screens/budget.js';
import { render as renderGoals } from './screens/goals.js';
import { render as renderSavings } from './screens/savings.js';
import { render as renderWeekly } from './screens/weekly.js';
import { render as renderProfile } from './screens/profile.js';
import { render as renderProfileEdit } from './screens/profileEdit.js';
import { render as renderPlans } from './screens/plans.js';
import { render as renderAssistant } from './screens/assistant.js';

// Order matters: '/transactions/new' must come before '/transactions/:id'.
route('/', { auth: false, render: renderLogin }); // the landing page is the login page
route('/signup', { auth: false, render: renderSignup });
route('/login', { auth: false, render: renderLogin });
route('/home', { render: renderHome });
route('/activity', { render: renderActivity });
route('/transactions/new', { render: renderNew });
route('/transactions/:id', { render: renderEdit });
route('/budget', { render: renderBudget });
route('/goals', { render: renderGoals });
route('/savings', { render: renderSavings });
route('/weekly', { render: renderWeekly });
route('/profile', { render: renderProfile });
route('/profile/edit', { render: renderProfileEdit });
route('/plans', { render: renderPlans });
route('/assistant', { render: renderAssistant });

async function boot() {
  if (session.token) {
    try {
      session.user = (await api('/api/me')).user;
    } catch (_) {
      session.clear();
    }
  }
  start();
}

boot();
