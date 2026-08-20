/*
  booking.js
  Real multi-step booking flow: services/availability come from the
  backend (GET /api/bookings/services/:id/availability[/month]), and
  submitting actually creates a Booking row in the database via
  POST /api/bookings. Services that require a deposit collect it through
  Stripe's own secure card form before the appointment is confirmed —
  same pattern as checkout.js.
*/
document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(location.search);
  const preselectedService = params.get("service");
  let services = [];
  let state = { service: null, date: null, time: null, name: "", email: "", phone: "", notes: "" };

  const serviceGrid = document.getElementById("service-select-grid");
  serviceGrid.innerHTML = '<p class="small">Loading services…</p>';
  try {
    services = await Catalog.fetchServices();
  } catch (err) {
    serviceGrid.innerHTML = `<p class="small">Couldn't load services: ${err.message}</p>`;
    return;
  }

  // ---- Step 1: service selection ----
  serviceGrid.innerHTML = services.map((s) => `
    <button type="button" class="service-card" style="text-align:left;" data-service="${s.slug}">
      <h3 style="font-family:var(--font-body);font-size:1rem;">${s.name}</h3>
      <p class="small">${s.duration} · From $${s.startingPrice.toLocaleString()}${s.requiresDeposit ? ` · $${s.depositAmount} deposit` : ""}</p>
    </button>
  `).join("");
  function selectService(slug) {
    const service = services.find((s) => s.slug === slug);
    if (!service) return;
    state.service = service;
    state.date = null;
    state.time = null;
    serviceGrid.querySelectorAll("[data-service]").forEach((b) => {
      const active = b.dataset.service === slug;
      b.classList.toggle("is-selected", active);
      b.style.borderColor = active ? "var(--fg)" : "var(--border)";
    });
    renderCalendar();
  }
  serviceGrid.querySelectorAll("[data-service]").forEach((btn) => btn.addEventListener("click", () => selectService(btn.dataset.service)));

  // ---- Step navigation ----
  const steps = document.querySelectorAll(".booking-step");
  const indicators = document.querySelectorAll("[data-step-indicator]");
  function goToStep(n) {
    steps.forEach((s) => s.classList.toggle("is-active", s.id === `step-${n}`));
    indicators.forEach((ind) => {
      const num = Number(ind.dataset.stepIndicator);
      ind.classList.toggle("is-active", num === n);
      ind.classList.toggle("is-done", num < n);
    });
    document.getElementById(`step-${n}`).scrollIntoView({ behavior: "smooth", block: "start" });
  }
  document.querySelectorAll("[data-next]").forEach((btn) => btn.addEventListener("click", () => {
    const n = Number(btn.dataset.next);
    if (n === 3) setUpDepositSection();
    goToStep(n);
  }));
  document.querySelectorAll("[data-prev]").forEach((btn) => btn.addEventListener("click", () => goToStep(Number(btn.dataset.prev))));

  // ---- Step 2: real calendar, backed by the database ----
  const calendarEl = document.getElementById("calendar");
  const timeGrid = document.getElementById("time-grid");
  const toStep3Btn = document.getElementById("to-step-3");
  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth(); // 0-indexed for JS Date, converted to 1-indexed for the API below

  function fmtDate(y, mZeroIndexed, d) {
    return `${y}-${String(mZeroIndexed + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  function fmtTime12h(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${period}`;
  }

  async function renderCalendar() {
    const first = new Date(viewYear, viewMonth, 1);
    const startDow = first.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const monthName = first.toLocaleString(undefined, { month: "long", year: "numeric" });

    let overview = {};
    if (state.service) {
      try {
        const res = await Api.get(`/bookings/services/${state.service.id}/availability/month?year=${viewYear}&month=${viewMonth + 1}`);
        overview = res.dates;
      } catch (err) {
        calendarEl.innerHTML = `<p class="small">Couldn't load availability: ${err.message}</p>`;
        return;
      }
    }

    let cells = "";
    const dows = ["Su","Mo","Tu","We","Th","Fr","Sa"];
    dows.forEach((d) => cells += `<div class="dow">${d}</div>`);
    for (let i = 0; i < startDow; i++) cells += `<div></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(viewYear, viewMonth, d);
      const dateStr = fmtDate(viewYear, viewMonth, d);
      const isPast = dateObj < new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const hasAvailability = overview[dateStr];
      const disabled = isPast || !hasAvailability;
      const cls = disabled ? (isPast ? "calendar-day is-disabled" : "calendar-day is-booked") : "calendar-day is-available";
      cells += `<button type="button" class="${cls}" ${disabled ? "disabled" : ""} data-date="${dateStr}" aria-label="${dateObj.toDateString()}${!isPast && !hasAvailability ? ", fully booked" : ""}">${d}</button>`;
    }

    calendarEl.innerHTML = `
      <div class="calendar-head">
        <button type="button" class="icon-btn" id="cal-prev" aria-label="Previous month">&larr;</button>
        <strong>${monthName}</strong>
        <button type="button" class="icon-btn" id="cal-next" aria-label="Next month">&rarr;</button>
      </div>
      <div class="calendar-grid">${cells}</div>
    `;
    document.getElementById("cal-prev").addEventListener("click", () => { viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } renderCalendar(); });
    document.getElementById("cal-next").addEventListener("click", () => { viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } renderCalendar(); });
    calendarEl.querySelectorAll(".calendar-day.is-available").forEach((btn) => {
      btn.addEventListener("click", () => {
        calendarEl.querySelectorAll(".calendar-day").forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        state.date = btn.dataset.date;
        state.time = null;
        renderTimeSlots();
        toStep3Btn.disabled = true;
      });
    });
  }

  async function renderTimeSlots() {
    timeGrid.innerHTML = '<p class="small">Loading times…</p>';
    let slots;
    try {
      const res = await Api.get(`/bookings/services/${state.service.id}/availability?date=${state.date}`);
      slots = res.slots.filter((s) => s.available);
    } catch (err) {
      timeGrid.innerHTML = `<p class="small">Couldn't load times: ${err.message}</p>`;
      return;
    }
    timeGrid.innerHTML = slots.map((s) => `<button type="button" class="time-slot" data-time="${s.startTime}">${fmtTime12h(s.startTime)}</button>`).join("")
      || '<p class="small">No times available that day.</p>';
    timeGrid.querySelectorAll(".time-slot").forEach((btn) => {
      btn.addEventListener("click", () => {
        timeGrid.querySelectorAll(".time-slot").forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        state.time = btn.dataset.time;
        toStep3Btn.disabled = false;
      });
    });
  }

  // ---- Step 3: deposit (only for services that require one) ----
  const stripe = Stripe(STRIPE_PUBLISHABLE_KEY);
  const elements = stripe.elements();
  const depositCard = elements.create("card", {
    style: { base: { fontFamily: "'Inter', -apple-system, sans-serif", fontSize: "16px", color: "#0A0A0A", "::placeholder": { color: "#8A8A8A" } } },
  });
  depositCard.mount("#stripe-deposit-card-element");
  depositCard.on("change", (event) => {
    const errEl = document.getElementById("deposit-card-error");
    errEl.textContent = event.error ? event.error.message : "";
    errEl.style.display = event.error ? "block" : "none";
  });

  function setUpDepositSection() {
    const section = document.getElementById("deposit-section");
    if (state.service && state.service.requiresDeposit) {
      section.hidden = false;
      document.getElementById("deposit-amount-note").textContent = `This service requires a $${state.service.depositAmount} deposit to confirm your booking, charged now (test mode).`;
    } else {
      section.hidden = true;
    }
  }

  // ---- Step 3: contact form + submit ----
  function validateField(id, testFn) {
    const field = document.getElementById(`field-${id}`);
    const input = document.getElementById(`b-${id}`);
    const valid = testFn(input.value.trim());
    field.classList.toggle("has-error", !valid);
    return valid;
  }

  const submitBtn = document.getElementById("submit-booking");
  const bookingErrorEl = document.getElementById("booking-error");

  submitBtn.addEventListener("click", async () => {
    const nameOk = validateField("name", (v) => v.length > 1);
    const emailOk = validateField("email", (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
    const phoneOk = validateField("phone", (v) => /^[\d()+\-.\s]{7,}$/.test(v));
    if (!(nameOk && emailOk && phoneOk)) return;
    if (!state.date || !state.time) { Toast.show("Please pick a date and time."); goToStep(2); return; }

    state.name = document.getElementById("b-name").value.trim();
    state.email = document.getElementById("b-email").value.trim();
    state.phone = document.getElementById("b-phone").value.trim();
    state.notes = document.getElementById("b-notes").value.trim();

    submitBtn.disabled = true;
    submitBtn.textContent = "Booking…";
    bookingErrorEl.style.display = "none";

    try {
      const result = await Api.post("/bookings", {
        serviceId: state.service.id,
        date: state.date,
        startTime: state.time,
        contactName: state.name,
        contactEmail: state.email,
        contactPhone: state.phone,
        notes: state.notes || undefined,
      }, { auth: true });

      if (result.requiresDeposit) {
        const confirmResult = await stripe.confirmCardPayment(result.clientSecret, {
          payment_method: { card: depositCard, billing_details: { name: state.name, email: state.email } },
        });
        if (confirmResult.error) {
          document.getElementById("deposit-card-error").textContent = confirmResult.error.message;
          document.getElementById("deposit-card-error").style.display = "block";
          submitBtn.disabled = false;
          submitBtn.textContent = "Confirm Booking";
          return;
        }
        await Api.post(`/bookings/${result.bookingId}/confirm-deposit`, {}, { auth: true });
      }

      renderConfirmation(result.bookingId);
      goToStep(4);
    } catch (err) {
      bookingErrorEl.textContent = err.message;
      bookingErrorEl.style.display = "block";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Confirm Booking";
    }
  });

  function renderConfirmation(bookingId) {
    document.getElementById("booking-summary").innerHTML = `
      <div class="summary-row"><span>Service</span><span>${state.service.name}</span></div>
      <div class="summary-row"><span>Date</span><span>${state.date}</span></div>
      <div class="summary-row"><span>Time</span><span>${fmtTime12h(state.time)}</span></div>
      <div class="summary-row"><span>Name</span><span>${state.name}</span></div>
      <div class="summary-row total"><span>Confirmation</span><span>#${bookingId}</span></div>
    `;
    document.getElementById("email-preview-body").innerHTML = `
      <p style="font-family:var(--font-display);font-size:1.3rem;margin-bottom:1rem;">Your appointment is confirmed.</p>
      <p class="small">Hi ${state.name},</p>
      <p class="small" style="margin-top:0.75rem;">This confirms your <strong>${state.service.name}</strong> appointment on <strong>${state.date}</strong> at <strong>${fmtTime12h(state.time)}</strong> at our studio. We'll follow up if anything changes.</p>
      <p class="small" style="margin-top:0.75rem;">${state.notes ? "Notes: " + state.notes : ""}</p>
      <p class="small" style="margin-top:1.5rem;">— SUSANA GORJÃO</p>
    `;
  }

  // Kick things off
  if (preselectedService && services.some((s) => s.slug === preselectedService)) selectService(preselectedService);
  else if (services.length) selectService(services[0].slug);
});
