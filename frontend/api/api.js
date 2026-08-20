/*
  api.js
  Small shared helper for talking to the real backend (Express + Postgres)
  running separately at API_BASE. This is the one place that knows the
  backend's address and how to attach the login token, so every other
  script just calls `Api.get(...)` / `Api.post(...)` etc.

  API_BASE picks itself automatically: on your Mac (localhost) it talks to
  the local backend; anywhere else (the real deployed site) it talks to
  PRODUCTION_API_BASE below. Once the backend is actually deployed
  (Railway/Render/etc.), replace the placeholder URL on the next line with
  its real address — that's the only edit needed to go live.
*/
const PRODUCTION_API_BASE = "https://REPLACE-WITH-YOUR-DEPLOYED-BACKEND-URL.example.com/api";

const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const API_BASE = isLocal ? "http://localhost:4000/api" : PRODUCTION_API_BASE;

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
