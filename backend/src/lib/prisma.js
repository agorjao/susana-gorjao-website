// One shared database connection, reused by every route file instead of
// each one opening its own — opening a fresh connection per request would
// slow things down and can exhaust the database's connection limit.
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

module.exports = prisma;
