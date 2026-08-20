// Creates and checks the signed "ID badge" (JWT) described above.
// Anyone can read what's inside a JWT (it's just base64, not encrypted),
// but only someone with JWT_SECRET can produce one that verify() accepts —
// so it can't be forged, only read.
const jwt = require("jsonwebtoken");

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = { signToken, verifyToken };
