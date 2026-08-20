// Computes bookable time slots for a service on a given date.
//
// Business hours are fixed for now (single-location studio, one
// timezone) rather than fully timezone-aware — dates/times are plain
// "YYYY-MM-DD" / "HH:MM" strings, matching the atelier's local time.
// A slot is available when it: falls inside business hours, isn't on a
// closed day, isn't admin-blocked (whole day or that specific time), and
// isn't already taken by another non-cancelled booking.
const prisma = require("../lib/prisma");

const OPEN_HOUR = 10; // 10:00
const CLOSE_HOUR = 17; // 17:00
const CLOSED_WEEKDAYS = [0, 1]; // Sunday, Monday
const SLOT_INTERVAL_MINUTES = 30;

function minutesToHHMM(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function generateDaySlots(dateStr, durationMinutes) {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  if (CLOSED_WEEKDAYS.includes(day)) return [];
  const slots = [];
  for (let mins = OPEN_HOUR * 60; mins + durationMinutes <= CLOSE_HOUR * 60; mins += SLOT_INTERVAL_MINUTES) {
    slots.push({ startTime: minutesToHHMM(mins), endTime: minutesToHHMM(mins + durationMinutes) });
  }
  return slots;
}

async function getAvailableSlots(dateStr, service) {
  const allSlots = generateDaySlots(dateStr, service.durationMinutes);
  if (!allSlots.length) return [];

  const dateObj = new Date(`${dateStr}T00:00:00.000Z`);
  const [blockedRows, bookings] = await Promise.all([
    prisma.availabilitySlot.findMany({
      where: { date: dateObj, isBlocked: true, OR: [{ serviceId: null }, { serviceId: service.id }] },
    }),
    prisma.booking.findMany({
      where: { date: dateObj, status: { not: "CANCELLED" } },
    }),
  ]);

  if (blockedRows.some((r) => !r.startTime)) {
    // A row with no startTime means the whole day is blocked.
    return allSlots.map((s) => ({ ...s, available: false }));
  }

  const blockedTimes = new Set(blockedRows.map((r) => r.startTime));
  const bookedTimes = new Set(bookings.map((b) => b.startTime));
  return allSlots.map((s) => ({ ...s, available: !blockedTimes.has(s.startTime) && !bookedTimes.has(s.startTime) }));
}

async function isSlotAvailable(dateStr, startTime, service) {
  const slots = await getAvailableSlots(dateStr, service);
  const slot = slots.find((s) => s.startTime === startTime);
  return Boolean(slot && slot.available);
}

// For calendar UIs: which dates in a month have at least one open slot.
async function getMonthOverview(year, month, service) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const result = {};
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const slots = await getAvailableSlots(dateStr, service);
    result[dateStr] = slots.some((s) => s.available);
  }
  return result;
}

module.exports = { getAvailableSlots, isSlotAvailable, getMonthOverview, generateDaySlots };
