const express = require("express");
const prisma = require("../lib/prisma");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

function serializeService(service) {
  return {
    ...service,
    startingPrice: Number(service.startingPrice),
    depositAmount: service.depositAmount ? Number(service.depositAmount) : null,
  };
}

// GET /api/services
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const services = await prisma.service.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    res.json(services.map(serializeService));
  })
);

// GET /api/services/:slug
router.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const service = await prisma.service.findUnique({ where: { slug: req.params.slug } });
    if (!service) {
      return res.status(404).json({ error: "Service not found" });
    }
    res.json(serializeService(service));
  })
);

module.exports = router;
