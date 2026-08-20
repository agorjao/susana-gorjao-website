const express = require("express");
const prisma = require("../lib/prisma");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

// Prisma returns money fields as a special "Decimal" object, not a plain
// number — this turns a product (and its nested images/sizes) into plain
// JSON-friendly numbers before it's sent to the browser.
function serializeProduct(product) {
  return {
    ...product,
    price: Number(product.price),
    compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice) : null,
  };
}

// GET /api/products?category=ring&material=Gold&available=true&sort=price-asc
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { category, material, available, sort, minPrice, maxPrice } = req.query;

    const where = {};
    if (category) where.category = String(category).toUpperCase();
    if (available === "true") where.isAvailable = true;
    if (material) where.materials = { has: String(material) };
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = Number(minPrice);
      if (maxPrice) where.price.lte = Number(maxPrice);
    }

    let orderBy = { createdAt: "desc" };
    if (sort === "price-asc") orderBy = { price: "asc" };
    if (sort === "price-desc") orderBy = { price: "desc" };

    const products = await prisma.product.findMany({
      where,
      orderBy,
      include: { images: true, sizes: true },
    });

    res.json(products.map(serializeProduct));
  })
);

// GET /api/products/:slug
router.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { slug: req.params.slug },
      include: { images: true, sizes: true },
    });

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    const related = await prisma.product.findMany({
      where: { category: product.category, id: { not: product.id } },
      take: 4,
      include: { images: true, sizes: true },
    });

    res.json({
      product: serializeProduct(product),
      related: related.map(serializeProduct),
    });
  })
);

module.exports = router;
