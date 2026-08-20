const express = require("express");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");
const prisma = require("../lib/prisma");
const stripe = require("../lib/stripe");
const asyncHandler = require("../utils/asyncHandler");
const requireAuth = require("../middleware/requireAuth");
const optionalAuth = require("../middleware/optionalAuth");

const router = express.Router();

const checkoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please wait a few minutes and try again." },
});

// Server-trusted shipping prices — the browser only sends *which* method
// was picked, never the cost, so it can't be tampered with.
const SHIPPING_METHODS = {
  standard: { label: "Standard (5–7 days)", cost: 0 },
  express: { label: "Express (2–3 days)", cost: 35 },
  overnight: { label: "Overnight", cost: 75 },
};

const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string(),
        size: z.string(),
        qty: z.number().int().min(1).max(20),
      })
    )
    .min(1, "Your cart is empty."),
  shippingMethod: z.enum(["standard", "express", "overnight"]).default("standard"),
  shippingAddress: z.object({
    firstName: z.string().trim().min(1),
    lastName: z.string().trim().min(1),
    line1: z.string().trim().min(1),
    city: z.string().trim().min(1),
    state: z.string().trim().min(1),
    postalCode: z.string().trim().min(1),
    country: z.string().trim().min(1).default("US"),
  }),
  guestEmail: z.string().trim().toLowerCase().email().optional(),
});

// POST /api/orders/checkout
// Looks up real prices/stock from the database (never trusts the browser's
// numbers), creates a PENDING order, and opens a Stripe PaymentIntent for
// the server-calculated total.
router.post(
  "/checkout",
  checkoutLimiter,
  optionalAuth,
  asyncHandler(async (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const { items, shippingMethod, shippingAddress, guestEmail } = parsed.data;

    if (!req.user && !guestEmail) {
      return res.status(400).json({ error: "An email address is required for guest checkout." });
    }

    const slugs = [...new Set(items.map((i) => i.slug))];
    const products = await prisma.product.findMany({
      where: { slug: { in: slugs } },
      include: { sizes: true },
    });
    const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));

    const orderItemsData = [];
    let subtotal = 0;

    for (const item of items) {
      const product = bySlug[item.slug];
      if (!product || !product.isAvailable) {
        return res.status(409).json({ error: `"${item.slug}" is no longer available.` });
      }
      const size = product.sizes.find((s) => s.label === item.size);
      if (!size) {
        return res.status(409).json({ error: `Size "${item.size}" isn't available for ${product.name}.` });
      }
      // "made to order" pieces are seeded with 0 tracked stock but are
      // still purchasable — only block when the product/size is explicitly
      // out of stock for ready-to-wear items.
      const isMadeToOrder = product.stock === null;
      if (!isMadeToOrder && size.stock < item.qty) {
        return res.status(409).json({ error: `Not enough stock for ${product.name} (size ${item.size}).` });
      }

      const price = Number(product.price);
      subtotal += price * item.qty;
      orderItemsData.push({
        productId: product.id,
        nameSnapshot: product.name,
        priceSnapshot: price,
        sizeLabel: item.size,
        quantity: item.qty,
      });
    }

    const shipping = SHIPPING_METHODS[shippingMethod].cost;
    const tax = 0; // Not yet implemented — see backend README.
    const total = subtotal + shipping + tax;

    const order = await prisma.order.create({
      data: {
        userId: req.user ? req.user.sub : null,
        guestEmail: req.user ? null : guestEmail,
        subtotal,
        shipping,
        tax,
        total,
        status: "PENDING",
        shippingAddress,
        items: { create: orderItemsData },
      },
    });

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(total * 100), // Stripe wants the smallest currency unit (cents)
      currency: "usd",
      metadata: { orderId: order.id },
      payment_method_types: ["card"],
    });

    await prisma.order.update({
      where: { id: order.id },
      data: { paymentIntentId: paymentIntent.id },
    });

    res.status(201).json({
      orderId: order.id,
      clientSecret: paymentIntent.client_secret,
      total,
    });
  })
);

// POST /api/orders/:id/confirm
// Called by the browser right after Stripe confirms the card payment.
// We don't just trust that — we ask Stripe directly whether this
// PaymentIntent really succeeded before marking anything paid.
router.post(
  "/:id/confirm",
  checkoutLimiter,
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { items: true },
    });
    if (!order || !order.paymentIntentId) {
      return res.status(404).json({ error: "Order not found." });
    }
    if (order.status === "PAID") {
      return res.json({ order }); // already confirmed, e.g. a repeated request
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(order.paymentIntentId);
    if (paymentIntent.status !== "succeeded") {
      return res.status(402).json({ error: `Payment not completed (status: ${paymentIntent.status}).` });
    }

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        if (!item.productId) continue;
        const product = await tx.product.findUnique({ where: { id: item.productId }, include: { sizes: true } });
        if (!product) continue;

        if (product.isUnique) {
          await tx.product.update({ where: { id: product.id }, data: { isAvailable: false } });
          continue;
        }

        const size = product.sizes.find((s) => s.label === item.sizeLabel);
        if (size && product.stock !== null) {
          const newStock = Math.max(0, size.stock - item.quantity);
          await tx.productSize.update({ where: { id: size.id }, data: { stock: newStock } });

          const remainingSizes = product.sizes.filter((s) => s.id !== size.id);
          const allOtherSizesEmpty = remainingSizes.every((s) => s.stock <= 0);
          if (newStock <= 0 && allOtherSizesEmpty) {
            await tx.product.update({ where: { id: product.id }, data: { isAvailable: false } });
          }
        }
      }

      return tx.order.update({
        where: { id: order.id },
        data: { status: "PAID" },
        include: { items: true },
      });
    });

    // A real deployment would send a confirmation email here — see
    // backend README for what's still mocked.
    res.json({ order: updated });
  })
);

// GET /api/orders/mine — order history for the signed-in user.
router.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { userId: req.user.sub },
      orderBy: { createdAt: "desc" },
      include: { items: true },
    });
    res.json(orders);
  })
);

module.exports = router;
