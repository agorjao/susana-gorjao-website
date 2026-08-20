const express = require("express");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");
const prisma = require("../lib/prisma");
const stripe = require("../lib/stripe");
const asyncHandler = require("../utils/asyncHandler");
const requireAuth = require("../middleware/requireAuth");
const optionalAuth = require("../middleware/optionalAuth");
const { getAvailableSlots, isSlotAvailable, getMonthOverview } = require("../services/availability");

const router = express.Router();

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please wait a few minutes and try again." },
});

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date.");

// GET /api/bookings/services/:serviceId/availability?date=YYYY-MM-DD
router.get(
  "/services/:serviceId/availability",
  asyncHandler(async (req, res) => {
    const service = await prisma.service.findUnique({ where: { id: req.params.serviceId } });
    if (!service) return res.status(404).json({ error: "Service not found." });

    const parsed = dateSchema.safeParse(req.query.date);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const slots = await getAvailableSlots(parsed.data, service);
    res.json({ date: parsed.data, slots });
  })
);

// GET /api/bookings/services/:serviceId/availability/month?year=2026&month=8
router.get(
  "/services/:serviceId/availability/month",
  asyncHandler(async (req, res) => {
    const service = await prisma.service.findUnique({ where: { id: req.params.serviceId } });
    if (!service) return res.status(404).json({ error: "Service not found." });

    const year = Number(req.query.year);
    const month = Number(req.query.month);
    if (!year || !month || month < 1 || month > 12) {
      return res.status(400).json({ error: "Invalid year/month." });
    }

    const overview = await getMonthOverview(year, month, service);
    res.json({ year, month, dates: overview });
  })
);

const createBookingSchema = z.object({
  serviceId: z.string(),
  date: dateSchema,
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  contactName: z.string().trim().min(1),
  contactEmail: z.string().trim().toLowerCase().email(),
  contactPhone: z.string().trim().optional(),
  notes: z.string().trim().max(2000).optional(),
});

// POST /api/bookings
// Re-validates availability server-side (never trusts that the browser's
// calendar UI was accurate) before creating the appointment. If the
// service requires a deposit, this opens a Stripe PaymentIntent the same
// way checkout does, and the booking stays PENDING until it's confirmed
// paid; otherwise it's CONFIRMED immediately.
router.post(
  "/",
  bookingLimiter,
  optionalAuth,
  asyncHandler(async (req, res) => {
    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const data = parsed.data;

    const service = await prisma.service.findUnique({ where: { id: data.serviceId } });
    if (!service || !service.isActive) return res.status(404).json({ error: "Service not found." });

    const available = await isSlotAvailable(data.date, data.startTime, service);
    if (!available) {
      return res.status(409).json({ error: "That time is no longer available. Please pick another slot." });
    }

    const [h, m] = data.startTime.split(":").map(Number);
    const endMinutes = h * 60 + m + service.durationMinutes;
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;

    const booking = await prisma.booking.create({
      data: {
        userId: req.user ? req.user.sub : null,
        serviceId: service.id,
        date: new Date(`${data.date}T00:00:00.000Z`),
        startTime: data.startTime,
        endTime,
        status: service.requiresDeposit ? "PENDING" : "CONFIRMED",
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone || null,
        notes: data.notes || null,
      },
    });

    if (!service.requiresDeposit) {
      return res.status(201).json({ bookingId: booking.id, requiresDeposit: false, status: booking.status });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(Number(service.depositAmount) * 100),
      currency: "usd",
      metadata: { bookingId: booking.id },
      payment_method_types: ["card"],
    });

    await prisma.booking.update({ where: { id: booking.id }, data: { paymentIntentId: paymentIntent.id } });

    res.status(201).json({
      bookingId: booking.id,
      requiresDeposit: true,
      clientSecret: paymentIntent.client_secret,
      depositAmount: Number(service.depositAmount),
    });
  })
);

// POST /api/bookings/:id/confirm-deposit
// Mirrors orders' /confirm — double-checks the deposit payment really
// succeeded with Stripe directly before confirming the appointment.
router.post(
  "/:id/confirm-deposit",
  bookingLimiter,
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking || !booking.paymentIntentId) return res.status(404).json({ error: "Booking not found." });
    if (booking.status === "CONFIRMED") return res.json({ booking });

    const paymentIntent = await stripe.paymentIntents.retrieve(booking.paymentIntentId);
    if (paymentIntent.status !== "succeeded") {
      return res.status(402).json({ error: `Deposit payment not completed (status: ${paymentIntent.status}).` });
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CONFIRMED", depositPaid: true },
    });
    res.json({ booking: updated });
  })
);

// GET /api/bookings/mine
router.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user.sub },
      orderBy: { date: "desc" },
      include: { service: true },
    });
    res.json(bookings);
  })
);

module.exports = router;
