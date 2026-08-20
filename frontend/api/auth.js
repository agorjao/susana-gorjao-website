/*
  auth.js
  Handles the "ID badge" (JWT) the backend hands back after signup/login:
  stores it in localStorage, attaches it to future API calls (via api.js),
  and removes it on logout. Nothing here is a real security boundary on
  its own — the backend re-checks the token on every protected request —
  this is just bookkeeping on the browser side.
*/
const Auth = {
  TOKEN_KEY: "atelier:auth_token",
  USER_KEY: "atelier:auth_user",

  getToken() {
    return localStorage.getItem(Auth.TOKEN_KEY);
  },

  getUser() {
    const raw = localStorage.getItem(Auth.USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  isLoggedIn() {
    return Boolean(Auth.getToken());
  },

  setSession(token, user) {
    localStorage.setItem(Auth.TOKEN_KEY, token);
    localStorage.setItem(Auth.USER_KEY, JSON.stringify(user));
  },

  logout() {
    localStorage.removeItem(Auth.TOKEN_KEY);
    localStorage.removeItem(Auth.USER_KEY);
  },

  async signup(name, email, password) {
    const data = await Api.post("/auth/signup", { name, email, password });
    Auth.setSession(data.token, data.user);
    return data.user;
  },

  async login(email, password) {
    const data = await Api.post("/auth/login", { email, password });
    Auth.setSession(data.token, data.user);
    return data.user;
  },

  // Confirms the saved token is still valid with the server and refreshes
  // the cached profile (e.g. in case the name/email changed elsewhere).
  async refresh() {
    if (!Auth.getToken()) return null;
    try {
      const data = await Api.get("/auth/me", { auth: true });
      localStorage.setItem(Auth.USER_KEY, JSON.stringify(data.user));
      return data.user;
    } catch (err) {
      Auth.logout();
      return null;
    }
  },
};
