const express = require("express");
const { z } = require("zod");
const prisma = require("../lib/prisma");
const asyncHandler = require("../utils/asyncHandler");
const requireAuth = require("../middleware/requireAuth");
const requireAdmin = require("../middleware/requireAdmin");
const slugify = require("../utils/slugify");

const router = express.Router();

// Every route below requires a signed-in admin — checked once here rather
// than repeated on each route.
router.use(requireAuth, requireAdmin);

function serializeProduct(product) {
  return {
    ...product,
    price: Number(product.price),
    compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice) : null,
  };
}
function serializeService(service) {
  return {
    ...service,
    startingPrice: Number(service.startingPrice),
    depositAmount: service.depositAmount ? Number(service.depositAmount) : null,
  };
}

const CATEGORY_TO_ART_KEY = { RING: "rings", NECKLACE: "necklaces", EARRING: "earrings", BRACELET: "bracelets", CUSTOM: "custom" };

async function uniqueSlug(name, excludeId) {
  const base = slugify(name);
  let slug = base;
  let n = 2;
  while (true) {
    const existing = await prisma.product.findUnique({ where: { slug } });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base}-${n++}`;
  }
}

// ---------- Products ----------

const productSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  care: z.string().trim().optional().default(""),
  category: z.enum(["RING", "NECKLACE", "EARRING", "BRACELET", "CUSTOM"]),
  materials: z.array(z.string().trim().min(1)).default([]),
  gemstones: z.array(z.string().trim().min(1)).default([]),
  price: z.number().min(0),
  compareAtPrice: z.number().min(0).nullable().optional(),
  isUnique: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  featured: z.boolean().default(false),
  sizes: z.array(z.object({ label: z.string().trim().min(1), stock: z.number().int().min(0) })).default([]),
  madeToOrder: z.boolean().default(false), // maps to Product.stock === null
});

router.get(
  "/products",
  asyncHandler(async (req, res) => {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: { images: true, sizes: true },
    });
    res.json(products.map(serializeProduct));
  })
);

router.post(
  "/products",
  asyncHandler(async (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const data = parsed.data;

    const slug = await uniqueSlug(data.name);
    const artKey = CATEGORY_TO_ART_KEY[data.category];
    const totalStock = data.sizes.reduce((sum, s) => sum + s.stock, 0);

    const product = await prisma.product.create({
      data: {
        slug,
        name: data.name,
        description: data.description,
        care: data.care,
        category: data.category,
        materials: data.materials,
        gemstones: data.gemstones,
        price: data.price,
        compareAtPrice: data.compareAtPrice ?? null,
        isUnique: data.isUnique,
        isAvailable: data.isAvailable,
        featured: data.featured,
        stock: data.madeToOrder ? null : totalStock,
        images: {
          create: [{ urlLight: `/placeholders/${artKey}-light.svg`, urlDark: `/placeholders/${artKey}-dark.svg`, altText: data.name, sortOrder: 0 }],
        },
        sizes: { create: data.sizes },
      },
      include: { images: true, sizes: true },
    });
    res.status(201).json(serializeProduct(product));
  })
);

router.patch(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const data = parsed.data;

    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: "Product not found." });

    const fields = {};
    if (data.name !== undefined) {
      fields.name = data.name;
      if (data.name !== existing.name) fields.slug = await uniqueSlug(data.name, existing.id);
    }
    if (data.description !== undefined) fields.description = data.description;
    if (data.care !== undefined) fields.care = data.care;
    if (data.category !== undefined) fields.category = data.category;
    if (data.materials !== undefined) fields.materials = data.materials;
    if (data.gemstones !== undefined) fields.gemstones = data.gemstones;
    if (data.price !== undefined) fields.price = data.price;
    if (data.compareAtPrice !== undefined) fields.compareAtPrice = data.compareAtPrice;
    if (data.isUnique !== undefined) fields.isUnique = data.isUnique;
    if (data.isAvailable !== undefined) fields.isAvailable = data.isAvailable;
    if (data.featured !== undefined) fields.featured = data.featured;

    if (data.sizes !== undefined) {
      await prisma.productSize.deleteMany({ where: { productId: existing.id } });
      await prisma.productSize.createMany({ data: data.sizes.map((s) => ({ ...s, productId: existing.id })) });
      const totalStock = data.sizes.reduce((sum, s) => sum + s.stock, 0);
      fields.stock = data.madeToOrder ? null : totalStock;
    } else if (data.madeToOrder !== undefined) {
      fields.stock = data.madeToOrder ? null : existing.stock;
    }

    const product = await prisma.product.update({
      where: { id: existing.id },
      data: fields,
      include: { images: true, sizes: true },
    });
    res.json(serializeProduct(product));
  })
);

router.delete(
  "/products/:id",
  asyncHandler(async (req, res) => {
    await prisma.product.delete({ where: { id: req.params.id } }).catch(() => {
      throw Object.assign(new Error("Product not found."), { status: 404 });
    });
    res.status(204).end();
  })
);

// ---------- Services ----------

const serviceSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  durationLabel: z.string().trim().min(1),
  durationMinutes: z.number().int().min(0).default(30),
  startingPrice: z.number().min(0),
  isActive: z.boolean().default(true),
  requiresDeposit: z.boolean().default(false),
  depositAmount: z.number().min(0).nullable().optional(),
});

router.get(
  "/services",
  asyncHandler(async (req, res) => {
    const services = await prisma.service.findMany({ orderBy: { name: "asc" } });
    res.json(services.map(serializeService));
  })
);

router.post(
  "/services",
  asyncHandler(async (req, res) => {
    const parsed = serviceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const data = parsed.data;

    const base = slugify(data.name);
    let slug = base, n = 2;
    while (await prisma.service.findUnique({ where: { slug } })) slug = `${base}-${n++}`;

    const service = await prisma.service.create({
      data: { ...data, slug, depositAmount: data.depositAmount ?? null },
    });
    res.status(201).json(serializeService(service));
  })
);

router.patch(
  "/services/:id",
  asyncHandler(async (req, res) => {
    const parsed = serviceSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const service = await prisma.service
      .update({ where: { id: req.params.id }, data: parsed.data })
      .catch(() => {
        throw Object.assign(new Error("Service not found."), { status: 404 });
      });
    res.json(serializeService(service));
  })
);

router.delete(
  "/services/:id",
  asyncHandler(async (req, res) => {
    await prisma.service.delete({ where: { id: req.params.id } }).catch(() => {
      throw Object.assign(new Error("Service not found."), { status: 404 });
    });
    res.status(204).end();
  })
);

// ---------- Orders ----------

router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: { items: true, user: { select: { name: true, email: true } } },
    });
    res.json(
      orders.map((o) => ({
        ...o,
        subtotal: Number(o.subtotal),
        shipping: Number(o.shipping),
        tax: Number(o.tax),
        total: Number(o.total),
      }))
    );
  })
);

const orderStatusSchema = z.object({
  status: z.enum(["PENDING", "PAID", "FULFILLED", "SHIPPED", "CANCELLED", "REFUNDED"]),
});

router.patch(
  "/orders/:id/status",
  asyncHandler(async (req, res) => {
    const parsed = orderStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const order = await prisma.order
      .update({ where: { id: req.params.id }, data: { status: parsed.data.status } })
      .catch(() => {
        throw Object.assign(new Error("Order not found."), { status: 404 });
      });
    res.json(order);
  })
);

// ---------- Bookings ----------

router.get(
  "/bookings",
  asyncHandler(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      orderBy: { date: "desc" },
      include: { service: true, user: { select: { name: true, email: true } } },
    });
    res.json(bookings);
  })
);

const bookingStatusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"]),
});

router.patch(
  "/bookings/:id/status",
  asyncHandler(async (req, res) => {
    const parsed = bookingStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const booking = await prisma.booking
      .update({ where: { id: req.params.id }, data: { status: parsed.data.status } })
      .catch(() => {
        throw Object.assign(new Error("Booking not found."), { status: 404 });
      });
    res.json(booking);
  })
);

// ---------- Availability blocking (admin calendar management) ----------

router.get(
  "/availability/blocks",
  asyncHandler(async (req, res) => {
    const blocks = await prisma.availabilitySlot.findMany({
      where: { isBlocked: true },
      orderBy: { date: "asc" },
      include: { service: { select: { name: true } } },
    });
    res.json(blocks);
  })
);

const blockSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date."),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(), // omit/null = block the whole day
  serviceId: z.string().nullable().optional(), // omit/null = blocks every service
});

router.post(
  "/availability/blocks",
  asyncHandler(async (req, res) => {
    const parsed = blockSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const { date, startTime, serviceId } = parsed.data;

    const block = await prisma.availabilitySlot.create({
      data: {
        date: new Date(`${date}T00:00:00.000Z`),
        startTime: startTime || null,
        endTime: startTime || null,
        isBlocked: true,
        serviceId: serviceId || null,
      },
    });
    res.status(201).json(block);
  })
);

router.delete(
  "/availability/blocks/:id",
  asyncHandler(async (req, res) => {
    await prisma.availabilitySlot.delete({ where: { id: req.params.id } }).catch(() => {
      throw Object.assign(new Error("Block not found."), { status: 404 });
    });
    res.status(204).end();
  })
);

// ---------- Overview stats ----------

router.get(
  "/stats",
  asyncHandler(async (req, res) => {
    const [orderCount, revenueAgg, productCount, topItems] = await Promise.all([
      prisma.order.count({ where: { status: { in: ["PAID", "FULFILLED", "SHIPPED"] } } }),
      prisma.order.aggregate({
        where: { status: { in: ["PAID", "FULFILLED", "SHIPPED"] } },
        _sum: { total: true },
      }),
      prisma.product.count(),
      prisma.orderItem.groupBy({
        by: ["nameSnapshot"],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
    ]);

    res.json({
      orderCount,
      revenue: Number(revenueAgg._sum.total || 0),
      productCount,
      topProducts: topItems.map((t) => ({ name: t.nameSnapshot, quantity: t._sum.quantity })),
    });
  })
);

module.exports = router;
