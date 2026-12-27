import { session } from './session.js';
import { todayISO } from './format.js';

export class SessionExpiredError extends Error {}

// Calls the server API. Throws SessionExpiredError when the login has run out.
export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Client-Date': todayISO() };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && path !== '/api/login') {
    session.clear();
    throw new SessionExpiredError('Please log in again.');
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

// Fetches a file (such as a PDF) with the login attached. Returns a Blob.
export async function apiBlob(path) {
  const headers = { 'X-Client-Date': todayISO() };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const res = await fetch(path, { headers });
  if (res.status === 401) {
    session.clear();
    throw new SessionExpiredError('Please log in again.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'The report could not be created. Please try again.');
  }
  return res.blob();
}
