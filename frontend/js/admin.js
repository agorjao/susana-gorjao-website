/*
  admin.js
  The Studio Admin dashboard: gates on a real signed-in ADMIN account (via
  auth.js talking to the backend), then lets the jeweler manage products,
  services, and order statuses through forms — every change goes straight
  to the real database via api/admin.js, and shows up on the live site
  immediately (no separate "publish" step).
*/
document.addEventListener("DOMContentLoaded", async () => {
  const signedOutView = document.getElementById("signed-out-view");
  const notAdminView = document.getElementById("not-admin-view");
  const adminView = document.getElementById("admin-view");

  if (!Auth.isLoggedIn()) { signedOutView.hidden = false; return; }
  const user = await Auth.refresh();
  if (!user) { signedOutView.hidden = false; return; }
  if (user.role !== "ADMIN") { notAdminView.hidden = false; return; }

  adminView.hidden = false;
  document.getElementById("welcome-msg").textContent = `Signed in as ${user.email} (Admin)`;
  document.getElementById("logout-btn").addEventListener("click", () => {
    Auth.logout();
    Toast.show("Signed out.");
    window.location.href = "index.html";
  });

  // --- Tabs ---
  const tabs = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".tab-panel");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.setAttribute("aria-selected", "false"));
      panels.forEach((p) => p.classList.remove("is-active"));
      tab.setAttribute("aria-selected", "true");
      document.getElementById(`panel-${tab.dataset.tab}`).classList.add("is-active");
    });
  });

  // --- Shared modal (reused for both product and service forms) ---
  const modalBackdrop = document.getElementById("admin-modal-backdrop");
  const modal = document.getElementById("admin-modal");
  let lastFocused = null;
  function openModal(html) {
    lastFocused = document.activeElement;
    modal.innerHTML = html;
    modalBackdrop.hidden = false;
    requestAnimationFrame(() => modalBackdrop.classList.add("is-open"));
    document.body.classList.add("no-scroll");
    document.addEventListener("keydown", modalKeydown);
    const firstInput = modal.querySelector("input, textarea, select");
    if (firstInput) firstInput.focus();
  }
  function closeModal() {
    modalBackdrop.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", modalKeydown);
    setTimeout(() => { modalBackdrop.hidden = true; modal.innerHTML = ""; }, 400);
    if (lastFocused) lastFocused.focus();
  }
  function modalKeydown(e) { if (e.key === "Escape") closeModal(); }
  modalBackdrop.addEventListener("click", (e) => { if (e.target === modalBackdrop) closeModal(); });

  const CATEGORY_OPTIONS = [
    { value: "RING", label: "Ring" },
    { value: "NECKLACE", label: "Necklace" },
    { value: "EARRING", label: "Earring" },
    { value: "BRACELET", label: "Bracelet" },
    { value: "CUSTOM", label: "Custom" },
  ];

  function parseCommaList(value) {
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }

  // ============== OVERVIEW ==============
  async function loadOverview() {
    const panel = document.getElementById("panel-overview");
    panel.innerHTML = '<p class="small">Loading…</p>';
    try {
      const stats = await Admin.stats();
      panel.innerHTML = `
        <div class="grid grid-3" style="margin:1.5rem 0 2rem;">
          <div class="stat-card"><span class="stat-value">$${stats.revenue.toLocaleString()}</span><span class="stat-label">Revenue (paid orders)</span></div>
          <div class="stat-card"><span class="stat-value">${stats.orderCount}</span><span class="stat-label">Paid Orders</span></div>
          <div class="stat-card"><span class="stat-value">${stats.productCount}</span><span class="stat-label">Products</span></div>
        </div>
        <h2 style="font-size:1.1rem;margin-bottom:1rem;">Top Products</h2>
        ${stats.topProducts.length
          ? stats.topProducts.map((t) => `<div class="admin-row"><span>${t.name}</span><span class="small">${t.quantity} sold</span></div>`).join("")
          : '<p class="small">No sales yet.</p>'}
      `;
    } catch (err) {
      panel.innerHTML = `<p class="small">Couldn't load overview: ${err.message}</p>`;
    }
  }

  // ============== PRODUCTS ==============
  let productsCache = [];

  function productFormHTML(p) {
    const sizes = p ? p.sizes : [{ label: "", stock: 0 }];
    return `
      <button type="button" class="icon-btn modal-close" aria-label="Close" id="admin-modal-close">
        <svg viewBox="0 0 24 24"><line x1="4" y1="4" x2="20" y2="20"/><line x1="20" y1="4" x2="4" y2="20"/></svg>
      </button>
      <form id="product-form" style="padding:2rem;">
        <h2 style="font-size:1.2rem;margin-bottom:1.25rem;">${p ? "Edit Product" : "Add Product"}</h2>
        <div class="field"><label for="p-name">Name</label><input type="text" id="p-name" required value="${p ? p.name : ""}" /></div>
        <div class="field"><label for="p-category">Category</label>
          <select id="p-category">${CATEGORY_OPTIONS.map((c) => `<option value="${c.value}" ${p && p.category === c.value ? "selected" : ""}>${c.label}</option>`).join("")}</select>
        </div>
        <div class="field"><label for="p-materials">Materials (comma-separated)</label><input type="text" id="p-materials" value="${p ? p.materials.join(", ") : ""}" placeholder="18k Yellow Gold" /></div>
        <div class="field"><label for="p-gemstones">Gemstones (comma-separated, optional)</label><input type="text" id="p-gemstones" value="${p ? p.gemstones.join(", ") : ""}" /></div>
        <div class="field"><label for="p-description">Description</label><textarea id="p-description" required>${p ? p.description : ""}</textarea></div>
        <div class="field"><label for="p-care">Care Instructions</label><textarea id="p-care">${p ? (p.care || "") : ""}</textarea></div>
        <div class="grid grid-2">
          <div class="field"><label for="p-price">Price ($)</label><input type="number" id="p-price" min="0" step="0.01" required value="${p ? p.price : ""}" /></div>
          <div class="field"><label for="p-compare">Compare-at Price ($, optional)</label><input type="number" id="p-compare" min="0" step="0.01" value="${p && p.compareAtPrice ? p.compareAtPrice : ""}" /></div>
        </div>

        <div class="checkbox-row"><input type="checkbox" id="p-unique" ${p && p.isUnique ? "checked" : ""} /><label for="p-unique">One of a kind</label></div>
        <div class="checkbox-row"><input type="checkbox" id="p-available" ${!p || p.isAvailable ? "checked" : ""} /><label for="p-available">Available for sale</label></div>
        <div class="checkbox-row"><input type="checkbox" id="p-featured" ${p && p.featured ? "checked" : ""} /><label for="p-featured">Featured on homepage</label></div>
        <div class="checkbox-row"><input type="checkbox" id="p-madetoorder" ${p && p.stock === null ? "checked" : ""} /><label for="p-madetoorder">Made to order (no tracked stock)</label></div>

        <label style="font-size:0.8rem;letter-spacing:0.04em;text-transform:uppercase;color:var(--muted);display:block;margin-bottom:0.5rem;">Sizes &amp; Stock</label>
        <div id="size-rows">
          ${sizes.map((s) => sizeRowHTML(s.label, s.stock)).join("")}
        </div>
        <button type="button" class="btn-ghost small" id="add-size-row" style="margin-bottom:1.5rem;">+ Add Size</button>

        <button type="submit" class="btn btn-block">${p ? "Save Changes" : "Create Product"}</button>
      </form>
    `;
  }
  function sizeRowHTML(label = "", stock = 0) {
    return `
      <div class="size-input-row">
        <input type="text" placeholder="Size (e.g. 7, One Size)" class="size-label" value="${label}" />
        <input type="number" placeholder="Stock" min="0" class="size-stock" value="${stock}" style="max-width:100px;" />
        <button type="button" class="icon-btn" aria-label="Remove size" data-remove-size>
          <svg viewBox="0 0 24 24"><line x1="4" y1="4" x2="20" y2="20"/><line x1="20" y1="4" x2="4" y2="20"/></svg>
        </button>
      </div>`;
  }

  function wireProductForm(existingId) {
    document.getElementById("admin-modal-close").addEventListener("click", closeModal);
    document.getElementById("add-size-row").addEventListener("click", () => {
      document.getElementById("size-rows").insertAdjacentHTML("beforeend", sizeRowHTML());
    });
    document.getElementById("size-rows").addEventListener("click", (e) => {
      if (e.target.closest("[data-remove-size]")) e.target.closest(".size-input-row").remove();
    });
    document.getElementById("product-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const sizeRows = [...document.querySelectorAll("#size-rows .size-input-row")];
      const sizes = sizeRows
        .map((row) => ({ label: row.querySelector(".size-label").value.trim(), stock: Number(row.querySelector(".size-stock").value) || 0 }))
        .filter((s) => s.label);

      const payload = {
        name: document.getElementById("p-name").value.trim(),
        category: document.getElementById("p-category").value,
        materials: parseCommaList(document.getElementById("p-materials").value),
        gemstones: parseCommaList(document.getElementById("p-gemstones").value),
        description: document.getElementById("p-description").value.trim(),
        care: document.getElementById("p-care").value.trim(),
        price: Number(document.getElementById("p-price").value),
        compareAtPrice: document.getElementById("p-compare").value ? Number(document.getElementById("p-compare").value) : null,
        isUnique: document.getElementById("p-unique").checked,
        isAvailable: document.getElementById("p-available").checked,
        featured: document.getElementById("p-featured").checked,
        madeToOrder: document.getElementById("p-madetoorder").checked,
        sizes,
      };

      try {
        if (existingId) {
          await Admin.updateProduct(existingId, payload);
          Toast.show("Product updated.");
        } else {
          await Admin.createProduct(payload);
          Toast.show("Product created.");
        }
        closeModal();
        loadProducts();
        loadOverview();
      } catch (err) {
        Toast.show(err.message);
      }
    });
  }

  async function loadProducts() {
    const list = document.getElementById("admin-products-list");
    list.innerHTML = '<p class="small">Loading…</p>';
    try {
      productsCache = await Admin.products();
    } catch (err) {
      list.innerHTML = `<p class="small">Couldn't load products: ${err.message}</p>`;
      return;
    }
    list.innerHTML = productsCache.map((p) => {
      const stockLabel = p.stock === null ? "Made to order" : `${p.stock} in stock`;
      const availLabel = p.isAvailable ? stockLabel : "Sold out";
      return `
      <div class="admin-row">
        <div>
          <strong>${p.name}</strong><br />
          <span class="small">${p.category.charAt(0) + p.category.slice(1).toLowerCase()} · $${p.price.toLocaleString()} · ${availLabel}${p.isUnique ? " · One of a Kind" : ""}</span>
        </div>
        <div class="admin-row-actions">
          <button type="button" class="btn-outline small" data-edit-product="${p.id}">Edit</button>
          <button type="button" class="btn-ghost small" data-delete-product="${p.id}">Delete</button>
        </div>
      </div>`;
    }).join("") || '<p class="small">No products yet.</p>';

    list.querySelectorAll("[data-edit-product]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const product = productsCache.find((p) => p.id === btn.dataset.editProduct);
        openModal(productFormHTML(product));
        wireProductForm(product.id);
      });
    });
    list.querySelectorAll("[data-delete-product]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const product = productsCache.find((p) => p.id === btn.dataset.deleteProduct);
        if (!confirm(`Delete "${product.name}"? This can't be undone.`)) return;
        try {
          await Admin.deleteProduct(product.id);
          Toast.show("Product deleted.");
          loadProducts();
          loadOverview();
        } catch (err) {
          Toast.show(err.message);
        }
      });
    });
  }

  document.getElementById("add-product-btn").addEventListener("click", () => {
    openModal(productFormHTML(null));
    wireProductForm(null);
  });

  // ============== SERVICES ==============
  let servicesCache = [];

  function serviceFormHTML(s) {
    return `
      <button type="button" class="icon-btn modal-close" aria-label="Close" id="admin-modal-close">
        <svg viewBox="0 0 24 24"><line x1="4" y1="4" x2="20" y2="20"/><line x1="20" y1="4" x2="4" y2="20"/></svg>
      </button>
      <form id="service-form" style="padding:2rem;">
        <h2 style="font-size:1.2rem;margin-bottom:1.25rem;">${s ? "Edit Service" : "Add Service"}</h2>
        <div class="field"><label for="s-name">Name</label><input type="text" id="s-name" required value="${s ? s.name : ""}" /></div>
        <div class="field"><label for="s-description">Description</label><textarea id="s-description" required>${s ? s.description : ""}</textarea></div>
        <div class="grid grid-2">
          <div class="field"><label for="s-duration-label">Duration (display text)</label><input type="text" id="s-duration-label" placeholder="e.g. 60 min, 3–5 business days" required value="${s ? s.durationLabel || "" : ""}" /></div>
          <div class="field"><label for="s-duration-minutes">Duration (minutes, for scheduling)</label><input type="number" id="s-duration-minutes" min="0" value="${s ? s.durationMinutes : 30}" /></div>
        </div>
        <div class="field"><label for="s-price">Starting Price ($)</label><input type="number" id="s-price" min="0" step="0.01" required value="${s ? s.startingPrice : ""}" /></div>

        <div class="checkbox-row"><input type="checkbox" id="s-active" ${!s || s.isActive ? "checked" : ""} /><label for="s-active">Active (visible on site)</label></div>
        <div class="checkbox-row"><input type="checkbox" id="s-deposit" ${s && s.requiresDeposit ? "checked" : ""} /><label for="s-deposit">Requires a deposit to book</label></div>
        <div class="field"><label for="s-deposit-amount">Deposit Amount ($, if required)</label><input type="number" id="s-deposit-amount" min="0" step="0.01" value="${s && s.depositAmount ? s.depositAmount : ""}" /></div>

        <button type="submit" class="btn btn-block">${s ? "Save Changes" : "Create Service"}</button>
      </form>
    `;
  }

  function wireServiceForm(existingId) {
    document.getElementById("admin-modal-close").addEventListener("click", closeModal);
    document.getElementById("service-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById("s-name").value.trim(),
        description: document.getElementById("s-description").value.trim(),
        durationLabel: document.getElementById("s-duration-label").value.trim(),
        durationMinutes: Number(document.getElementById("s-duration-minutes").value) || 0,
        startingPrice: Number(document.getElementById("s-price").value),
        isActive: document.getElementById("s-active").checked,
        requiresDeposit: document.getElementById("s-deposit").checked,
        depositAmount: document.getElementById("s-deposit-amount").value ? Number(document.getElementById("s-deposit-amount").value) : null,
      };
      try {
        if (existingId) {
          await Admin.updateService(existingId, payload);
          Toast.show("Service updated.");
        } else {
          await Admin.createService(payload);
          Toast.show("Service created.");
        }
        closeModal();
        loadServices();
      } catch (err) {
        Toast.show(err.message);
      }
    });
  }

  async function loadServices() {
    const list = document.getElementById("admin-services-list");
    list.innerHTML = '<p class="small">Loading…</p>';
    try {
      servicesCache = await Admin.services();
    } catch (err) {
      list.innerHTML = `<p class="small">Couldn't load services: ${err.message}</p>`;
      return;
    }
    list.innerHTML = servicesCache.map((s) => `
      <div class="admin-row">
        <div>
          <strong>${s.name}</strong><br />
          <span class="small">${s.durationLabel || s.durationMinutes + " min"} · From $${s.startingPrice.toLocaleString()}${s.isActive ? "" : " · Inactive"}</span>
        </div>
        <div class="admin-row-actions">
          <button type="button" class="btn-outline small" data-edit-service="${s.id}">Edit</button>
          <button type="button" class="btn-ghost small" data-delete-service="${s.id}">Delete</button>
        </div>
      </div>`).join("") || '<p class="small">No services yet.</p>';

    list.querySelectorAll("[data-edit-service]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const service = servicesCache.find((s) => s.id === btn.dataset.editService);
        openModal(serviceFormHTML(service));
        wireServiceForm(service.id);
      });
    });
    list.querySelectorAll("[data-delete-service]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const service = servicesCache.find((s) => s.id === btn.dataset.deleteService);
        if (!confirm(`Delete "${service.name}"? This can't be undone.`)) return;
        try {
          await Admin.deleteService(service.id);
          Toast.show("Service deleted.");
          loadServices();
        } catch (err) {
          Toast.show(err.message);
        }
      });
    });
  }

  document.getElementById("add-service-btn").addEventListener("click", () => {
    openModal(serviceFormHTML(null));
    wireServiceForm(null);
  });

  // ============== ORDERS ==============
  const ORDER_STATUSES = ["PENDING", "PAID", "FULFILLED", "SHIPPED", "CANCELLED", "REFUNDED"];

  async function loadOrders() {
    const list = document.getElementById("admin-orders-list");
    list.innerHTML = '<p class="small">Loading…</p>';
    let orders;
    try {
      orders = await Admin.orders();
    } catch (err) {
      list.innerHTML = `<p class="small">Couldn't load orders: ${err.message}</p>`;
      return;
    }
    list.innerHTML = orders.length ? orders.map((o) => `
      <div class="admin-row">
        <div>
          <strong>${o.id}</strong><br />
          <span class="small">${o.user ? o.user.email : o.guestEmail || "Guest"} · ${new Date(o.createdAt).toLocaleDateString()}</span><br />
          <span class="small">${o.items.map((i) => `${i.nameSnapshot} x${i.quantity}`).join(", ")}</span>
        </div>
        <div class="admin-row-actions">
          <span>$${o.total.toLocaleString()}</span>
          <select data-order-status="${o.id}">
            ${ORDER_STATUSES.map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </div>
      </div>`).join("") : '<p class="small">No orders yet.</p>';

    list.querySelectorAll("[data-order-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        try {
          await Admin.updateOrderStatus(sel.dataset.orderStatus, sel.value);
          Toast.show("Order status updated.");
        } catch (err) {
          Toast.show(err.message);
        }
      });
    });
  }

  // ============== BOOKINGS ==============
  const BOOKING_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"];

  async function loadBookings() {
    const list = document.getElementById("admin-bookings-list");
    list.innerHTML = '<p class="small">Loading…</p>';
    let bookings;
    try {
      bookings = await Admin.bookings();
    } catch (err) {
      list.innerHTML = `<p class="small">Couldn't load bookings: ${err.message}</p>`;
      return;
    }
    list.innerHTML = bookings.length ? bookings.map((b) => `
      <div class="admin-row">
        <div>
          <strong>${b.service.name}</strong><br />
          <span class="small">${new Date(b.date).toLocaleDateString()} at ${b.startTime}–${b.endTime}</span><br />
          <span class="small">${b.user ? b.user.email : b.contactEmail} · ${b.contactName}${b.depositPaid ? " · Deposit paid" : ""}</span>
        </div>
        <div class="admin-row-actions">
          <select data-booking-status="${b.id}">
            ${BOOKING_STATUSES.map((s) => `<option value="${s}" ${b.status === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </div>
      </div>`).join("") : '<p class="small">No bookings yet.</p>';

    list.querySelectorAll("[data-booking-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        try {
          await Admin.updateBookingStatus(sel.dataset.bookingStatus, sel.value);
          Toast.show("Booking status updated.");
        } catch (err) {
          Toast.show(err.message);
        }
      });
    });
  }

  async function loadBlocks() {
    const list = document.getElementById("admin-blocks-list");
    list.innerHTML = '<p class="small">Loading…</p>';
    let blocks;
    try {
      blocks = await Admin.availabilityBlocks();
    } catch (err) {
      list.innerHTML = `<p class="small">Couldn't load blocked dates: ${err.message}</p>`;
      return;
    }
    list.innerHTML = blocks.length ? blocks.map((b) => `
      <div class="admin-row">
        <div>
          <strong>${new Date(b.date).toLocaleDateString()}</strong>
          <span class="small">${b.startTime ? ` · ${b.startTime}–${b.endTime}` : " · Entire day"}${b.service ? ` · ${b.service.name} only` : " · All services"}</span>
        </div>
        <div class="admin-row-actions">
          <button type="button" class="btn-ghost small" data-unblock="${b.id}">Remove</button>
        </div>
      </div>`).join("") : '<p class="small">No dates blocked.</p>';

    list.querySelectorAll("[data-unblock]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await Admin.unblockAvailability(btn.dataset.unblock);
          Toast.show("Date unblocked.");
          loadBlocks();
        } catch (err) {
          Toast.show(err.message);
        }
      });
    });
  }

  function blockFormHTML() {
    return `
      <button type="button" class="icon-btn modal-close" aria-label="Close" id="admin-modal-close">
        <svg viewBox="0 0 24 24"><line x1="4" y1="4" x2="20" y2="20"/><line x1="20" y1="4" x2="4" y2="20"/></svg>
      </button>
      <form id="block-form" style="padding:2rem;">
        <h2 style="font-size:1.2rem;margin-bottom:1.25rem;">Block a Date</h2>
        <div class="field"><label for="block-date">Date</label><input type="date" id="block-date" required /></div>
        <p class="small" style="margin-bottom:1.5rem;">This blocks the entire day for every service. To block a specific time slot, remove the date and re-add it once time-slot blocking is built out.</p>
        <button type="submit" class="btn btn-block">Block Date</button>
      </form>
    `;
  }

  document.getElementById("block-day-btn").addEventListener("click", () => {
    openModal(blockFormHTML());
    document.getElementById("admin-modal-close").addEventListener("click", closeModal);
    document.getElementById("block-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const date = document.getElementById("block-date").value;
      if (!date) return;
      try {
        await Admin.blockAvailability({ date });
        Toast.show("Date blocked.");
        closeModal();
        loadBlocks();
      } catch (err) {
        Toast.show(err.message);
      }
    });
  });

  loadOverview();
  loadProducts();
  loadServices();
  loadOrders();
  loadBookings();
  loadBlocks();
});
