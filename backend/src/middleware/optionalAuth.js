// Like requireAuth, but for routes that work for both guests and signed-in
// users (checkout allows both) — attaches req.user if a valid token is
// present, otherwise just lets the request through as a guest.
const { verifyToken } = require("../utils/jwt");

function optionalAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme === "Bearer" && token) {
    try {
      req.user = verifyToken(token);
    } catch (err) {
      // Invalid/expired token on an optional route — proceed as a guest
      // rather than blocking the request.
    }
  }
  next();
}

module.exports = optionalAuth;
