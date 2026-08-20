// Stacks on top of requireAuth: confirms the signed-in user is an admin,
// not just any signed-in customer. The role is already embedded in the
// JWT (see utils/jwt.js), so this is just a check, no extra DB lookup.
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

module.exports = requireAdmin;
