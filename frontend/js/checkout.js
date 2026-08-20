/*
  checkout.js
  Real checkout: Stripe's own secure card form (never our own input fields —
  card numbers should never touch our server), a call to the backend to
  create the order + PaymentIntent with server-calculated pricing, then a
  second call after Stripe confirms payment so the backend can verify with
  Stripe directly before marking the order paid.
*/
document.addEventListener("DOMContentLoaded", () => {
  const lineItemsEl = document.getElementById("checkout-line-items");
  const subtotalEl = document.getElementById("checkout-subtotal");
  const totalEl = document.getElementById("checkout-total");
  const shippingEl = document.getElementById("checkout-shipping");
  const cardErrorEl = document.getElementById("card-error");
  const placeOrderBtn = document.getElementById("place-order-btn");

  // --- Stripe Elements setup ---
  const stripe = Stripe(STRIPE_PUBLISHABLE_KEY);
  const elements = stripe.elements();
  const cardElement = elements.create("card", {
    style: {
      base: {
        fontFamily: "'Inter', -apple-system, sans-serif",
        fontSize: "16px",
        color: "#0A0A0A",
        "::placeholder": { color: "#8A8A8A" },
      },
    },
  });
  cardElement.mount("#stripe-card-element");
  cardElement.on("change", (event) => {
    cardErrorEl.textContent = event.error ? event.error.message : "";
    cardErrorEl.style.display = event.error ? "block" : "none";
  });

  // --- Contact: prefill/lock email if already signed in ---
  const emailField = document.getElementById("c-email");
  const signedInNote = document.getElementById("signed-in-note");
  (async () => {
    if (Auth.isLoggedIn()) {
      const user = await Auth.refresh();
      if (user) {
        emailField.value = user.email;
        emailField.disabled = true;
        signedInNote.textContent = `Ordering as ${user.email}.`;
        signedInNote.style.display = "block";
      }
    }
  })();

  // --- Order summary (still reads local product data for instant display;
  // the backend independently recalculates the real total from the
  // database, which is the number actually charged) ---
  function renderSummary() {
    const items = Cart.getAll();
    lineItemsEl.innerHTML = items.map((i) => {
      const p = PRODUCTS.find((p) => p.slug === i.slug);
      if (!p) return "";
      return `<div class="summary-row"><span>${p.name} (${i.size}) x${i.qty}</span><span>$${(p.price * i.qty).toLocaleString()}</span></div>`;
    }).join("");
    const shippingCost = getShippingCost();
    subtotalEl.textContent = "$" + Cart.subtotal().toLocaleString();
    shippingEl.textContent = shippingCost === 0 ? "Free" : "$" + shippingCost.toLocaleString();
    totalEl.textContent = "$" + (Cart.subtotal() + shippingCost).toLocaleString();
  }
  function getShippingCost() {
    const method = getShippingMethod();
    if (method === "express") return 35;
    if (method === "overnight") return 75;
    return 0;
  }
  function getShippingMethod() {
    const selected = document.querySelector('input[name="shipping"]:checked');
    return selected ? selected.value : "standard";
  }
  document.querySelectorAll('input[name="shipping"]').forEach((r) => r.addEventListener("change", renderSummary));
  renderSummary();

  function validateRequired(id) {
    const field = document.getElementById(`field-${id}`);
    const input = field.querySelector("input");
    const valid = input.value.trim().length > 0;
    field.classList.toggle("has-error", !valid);
    return valid;
  }
  function validateEmail() {
    const field = document.getElementById("field-email");
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailField.value.trim());
    field.classList.toggle("has-error", !valid);
    return valid;
  }

  placeOrderBtn.addEventListener("click", async () => {
    if (Cart.getAll().length === 0) { Toast.show("Your cart is empty."); return; }

    const checks = [
      validateEmail(),
      validateRequired("first"), validateRequired("last"), validateRequired("address"),
      validateRequired("city"), validateRequired("state"), validateRequired("zip"),
    ];
    if (!checks.every(Boolean)) { Toast.show("Please fix the highlighted fields."); return; }

    placeOrderBtn.disabled = true;
    placeOrderBtn.textContent = "Processing…";
    cardErrorEl.style.display = "none";

    try {
      // Step 1: ask the backend to create the order + a Stripe PaymentIntent
      // for the price it calculates itself from the database.
      const payload = {
        items: Cart.getAll().map((i) => ({ slug: i.slug, size: i.size, qty: i.qty })),
        shippingMethod: getShippingMethod(),
        shippingAddress: {
          firstName: document.getElementById("c-first").value.trim(),
          lastName: document.getElementById("c-last").value.trim(),
          line1: document.getElementById("c-address").value.trim(),
          city: document.getElementById("c-city").value.trim(),
          state: document.getElementById("c-state").value.trim(),
          postalCode: document.getElementById("c-zip").value.trim(),
          country: "US",
        },
      };
      if (!Auth.isLoggedIn()) payload.guestEmail = emailField.value.trim();

      const { orderId, clientSecret } = await Api.post("/orders/checkout", payload, { auth: true });

      // Step 2: hand the card details straight to Stripe (never to our
      // backend) to confirm the payment.
      const result = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: `${payload.shippingAddress.firstName} ${payload.shippingAddress.lastName}`,
            email: emailField.value.trim(),
          },
        },
      });

      if (result.error) {
        cardErrorEl.textContent = result.error.message;
        cardErrorEl.style.display = "block";
        placeOrderBtn.disabled = false;
        placeOrderBtn.textContent = "Place Order";
        return;
      }

      // Step 3: tell the backend to double-check with Stripe and finalize
      // the order (mark paid, adjust stock) — never trusted from the
      // browser alone.
      const { order } = await Api.post(`/orders/${orderId}/confirm`, {}, { auth: true });

      document.getElementById("order-ref").textContent = order.id;
      document.getElementById("checkout-view").hidden = true;
      document.getElementById("confirmation-view").hidden = false;
      Cart.clear();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      Toast.show(err.message || "Something went wrong. Please try again.");
      placeOrderBtn.disabled = false;
      placeOrderBtn.textContent = "Place Order";
    }
  });
});
