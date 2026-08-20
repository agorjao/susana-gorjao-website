// Guards a route so only requests carrying a valid "ID badge" get through.
// The browser is expected to send it as: Authorization: Bearer <token>
const { verifyToken } = require("../utils/jwt");

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "You must be signed in to do that." });
  }

  try {
    req.user = verifyToken(token); // { sub, email, role }
    next();
  } catch (err) {
    return res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
}

module.exports = requireAuth;
