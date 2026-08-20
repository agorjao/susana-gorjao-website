/*
  api.js
  Small shared helper for talking to the real backend (Express + Postgres)
  running separately at API_BASE. This is the one place that knows the
  backend's address and how to attach the login token, so every other
  script just calls `Api.get(...)` / `Api.post(...)` etc.
*/
const API_BASE = "http://localhost:4000/api";

const Api = {
  async request(path, { method = "GET", body, auth = false } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (auth) {
      const token = Auth.getToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }

    let res;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      // The backend server isn't running / unreachable — a clear message
      // beats a cryptic "Failed to fetch" in the console.
      throw new Error("Can't reach the server right now. Please try again shortly.");
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "Something went wrong.");
    }
    return data;
  },

  get(path, opts) {
    return Api.request(path, { ...opts, method: "GET" });
  },
  post(path, body, opts) {
    return Api.request(path, { ...opts, method: "POST", body });
  },
};
