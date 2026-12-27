import { api } from './api.js';
import { session } from './session.js';

// Ends the login on the server and in the browser, then shows the login page.
export async function logout() {
  try {
    await api('/api/logout', { method: 'POST' });
  } catch (_) {
    // The session may already have expired. Continue to log out locally.
  }
  session.clear();
  location.hash = '#/login';
}
