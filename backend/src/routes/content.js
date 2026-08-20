const express = require("express");
const prisma = require("../lib/prisma");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

// GET /api/content -> all blocks, as a { "home.hero.headline": "...", ... } map
// (easier for the front end to consume than an array)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const blocks = await prisma.contentBlock.findMany();
    const map = {};
    for (const block of blocks) {
      map[block.key] = block.type === "JSON" ? JSON.parse(block.value) : block.value;
    }
    res.json(map);
  })
);

module.exports = router;
