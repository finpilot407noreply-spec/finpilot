import { h } from '../core/dom.js';
import { api } from '../core/api.js';
import { session } from '../core/session.js';
import { navigate } from '../core/router.js';
import { CURRENCY_OPTIONS } from '../core/constants.js';
import { defaultCurrency } from '../core/format.js';
import { button } from '../components/button.js';
import { field, input, select, option } from '../components/field.js';
import { brandLockup } from '../components/logo.js';

// Shared layout for the sign-in and account creation pages.
function authPage(heading, form, footer) {
  return {
    tab: null,
    nodes: [
      h('section', { className: 'auth' },
        brandLockup(),
        heading ? h('h2', { className: 'auth__heading', textContent: heading }) : null,
        form,
        footer),
    ],
  };
}

// Landing page: sign in to an existing account.
export function renderLogin() {
  const error = h('p', { className: 'error', role: 'alert' });
  const emailInput = input({ id: 'email', type: 'email', autocomplete: 'email', placeholder: 'name@example.com', required: true });
  const passwordInput = input({ id: 'password', type: 'password', autocomplete: 'current-password', placeholder: 'Enter your password', required: true });
  const submit = button({ label: 'Log in', type: 'submit' });

  const form = h('form', {
    className: 'stack auth__form',
    on: {
      submit: async (e) => {
        e.preventDefault();
        error.textContent = '';
        submit.disabled = true;
        try {
          const data = await api('/api/login', {
            method: 'POST',
            body: { email: emailInput.value, password: passwordInput.value },
          });
          session.set(data.token, data.user);
          navigate('/home');
        } catch (err) {
          error.textContent = err.message;
          submit.disabled = false;
        }
      },
    },
  },
    field('Email', emailInput),
    field('Password', passwordInput),
    error,
    submit);

  return authPage(null, form,
    h('p', { className: 'auth__switch' },
      'New to FinPilot? ',
      h('a', { href: '#/signup', className: 'link', textContent: 'Create an account' })));
}

// Account creation page.
export function renderSignup() {
  const error = h('p', { className: 'error', role: 'alert' });
  const nameInput = input({ id: 'name', autocomplete: 'name', placeholder: 'Your full name', required: true });
  const emailInput = input({ id: 'email', type: 'email', autocomplete: 'email', placeholder: 'name@example.com', required: true });
  const passwordInput = input({ id: 'password', type: 'password', autocomplete: 'new-password', placeholder: 'At least 8 characters', minLength: 8, required: true });
  const currencySelect = select({ id: 'currency' },
    CURRENCY_OPTIONS.map(([code, label]) => option(code, label, code === defaultCurrency())));
  const submit = button({ label: 'Create account', type: 'submit' });

  const form = h('form', {
    className: 'stack auth__form',
    on: {
      submit: async (e) => {
        e.preventDefault();
        error.textContent = '';
        submit.disabled = true;
        try {
          const data = await api('/api/signup', {
            method: 'POST',
            body: {
              name: nameInput.value,
              email: emailInput.value,
              password: passwordInput.value,
              currency: currencySelect.value,
            },
          });
          session.set(data.token, data.user);
          navigate('/home');
        } catch (err) {
          error.textContent = err.message;
          submit.disabled = false;
        }
      },
    },
  },
    field('Full name', nameInput),
    field('Email', emailInput),
    field('Password', passwordInput),
    field('Default currency', currencySelect),
    error,
    submit,
    h('p', { className: 'note', textContent: 'Test build: your data may reset.' }));

  return authPage('Create your account', form,
    h('p', { className: 'auth__switch' },
      'Already have an account? ',
      h('a', { href: '#/', className: 'link', textContent: 'Log in' })));
}
