// Holds the login token (kept in localStorage so a refresh stays logged in) and the signed-in user.
const KEY = 'fp_token';

export const session = {
  token: localStorage.getItem(KEY),
  user: null,
  set(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem(KEY, token);
  },
  clear() {
    this.token = null;
    this.user = null;
    localStorage.removeItem(KEY);
  },
};
