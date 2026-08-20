/*
  cart.js
  Cart CRUD in localStorage + the shared slide-in drawer used on every page.
  In a real backend, checkout.js would POST this cart to Stripe/an order API
  instead of just clearing localStorage.
*/
const Cart = (function () {
  const KEY = "atelier:cart";

  function getAll() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function save(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
    document.dispatchEvent(new CustomEvent("cart:change", { detail: items }));
    renderBadge();
    renderDrawer();
  }
  function add(slug, size, qty = 1) {
    const items = getAll();
    const existing = items.find((i) => i.slug === slug && i.size === size);
    if (existing) { existing.qty += qty; } else { items.push({ slug, size, qty }); }
    save(items);
  }
  function updateQty(slug, size, qty) {
    let items = getAll();
    if (qty <= 0) {
      items = items.filter((i) => !(i.slug === slug && i.size === size));
    } else {
      const item = items.find((i) => i.slug === slug && i.size === size);
      if (item) item.qty = qty;
    }
    save(items);
  }
  function remove(slug, size) {
    save(getAll().filter((i) => !(i.slug === slug && i.size === size)));
  }
  function clear() { save([]); }
  function count() { return getAll().reduce((n, i) => n + i.qty, 0); }
  function subtotal() {
    return getAll().reduce((sum, i) => {
      const p = (typeof PRODUCTS !== "undefined") ? PRODUCTS.find((p) => p.slug === i.slug) : null;
      return sum + (p ? p.price * i.qty : 0);
    }, 0);
  }

  function renderBadge() {
    const n = count();
    document.querySelectorAll("[data-cart-badge]").forEach((el) => {
      el.textContent = String(n);
      el.hidden = n === 0;
    });
  }

  function lineMedia(product) {
    if (typeof productArt === "function" && product) {
      return productArt(product.category, 0, product.name);
    }
    return "";
  }

  function renderDrawer() {
    const body = document.querySelector("#cart-drawer .drawer-body");
    const footTotal = document.querySelector("#cart-drawer [data-cart-subtotal]");
    if (!body) return;
    const items = getAll();
    if (items.length === 0) {
      body.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
    } else {
      body.innerHTML = items.map((i) => {
        const p = (typeof PRODUCTS !== "undefined") ? PRODUCTS.find((p) => p.slug === i.slug) : null;
        if (!p) return "";
        return `
        <div class="cart-line" data-slug="${i.slug}" data-size="${i.size}">
          <div class="cart-line-media">${lineMedia(p)}</div>
          <div class="cart-line-body">
            <span class="cart-line-title">${p.name}</span>
            <span class="small">Size: ${i.size}</span>
            <span class="small">$${p.price.toLocaleString()}</span>
            <div class="flex-between" style="margin-top:0.5rem;">
              <div class="qty-control">
                <button type="button" aria-label="Decrease quantity" data-cart-decrease>&minus;</button>
                <span>${i.qty}</span>
                <button type="button" aria-label="Increase quantity" data-cart-increase>&plus;</button>
              </div>
              <button type="button" class="btn-ghost small" data-cart-remove>Remove</button>
            </div>
          </div>
        </div>`;
      }).join("");
    }
    if (footTotal) footTotal.textContent = "$" + subtotal().toLocaleString();

    body.querySelectorAll("[data-cart-increase]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const line = e.target.closest(".cart-line");
        const item = getAll().find((i) => i.slug === line.dataset.slug && i.size === line.dataset.size);
        if (item) updateQty(item.slug, item.size, item.qty + 1);
      });
    });
    body.querySelectorAll("[data-cart-decrease]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const line = e.target.closest(".cart-line");
        const item = getAll().find((i) => i.slug === line.dataset.slug && i.size === line.dataset.size);
        if (item) updateQty(item.slug, item.size, item.qty - 1);
      });
    });
    body.querySelectorAll("[data-cart-remove]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const line = e.target.closest(".cart-line");
        remove(line.dataset.slug, line.dataset.size);
      });
    });

    // Also refresh full cart page table if present
    if (typeof renderCartPage === "function") renderCartPage();
  }

  function injectDrawer() {
    if (document.getElementById("cart-drawer")) return;
    const backdrop = document.createElement("div");
    backdrop.className = "drawer-backdrop";
    backdrop.id = "cart-drawer-backdrop";
    const drawer = document.createElement("aside");
    drawer.className = "drawer";
    drawer.id = "cart-drawer";
    drawer.setAttribute("aria-label", "Shopping cart");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.hidden = true;
    drawer.innerHTML = `
      <div class="drawer-head">
        <h2 style="font-size:1.1rem;font-family:var(--font-body);">Your Bag</h2>
        <button type="button" class="icon-btn" aria-label="Close cart" data-cart-close>
          <svg viewBox="0 0 24 24"><line x1="4" y1="4" x2="20" y2="20"/><line x1="20" y1="4" x2="4" y2="20"/></svg>
        </button>
      </div>
      <div class="drawer-body"></div>
      <div class="drawer-foot">
        <div class="summary-row total"><span>Subtotal</span><span data-cart-subtotal>$0</span></div>
        <a href="cart.html" class="btn btn-outline btn-block" style="margin-top:0.75rem;">View Cart</a>
        <a href="checkout.html" class="btn btn-block" style="margin-top:0.6rem;">Checkout</a>
      </div>`;
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    let lastFocused = null;
    function openDrawer() {
      lastFocused = document.activeElement;
      drawer.hidden = false;
      requestAnimationFrame(() => { drawer.classList.add("is-open"); backdrop.classList.add("is-open"); });
      document.body.classList.add("no-scroll");
      const closeBtn = drawer.querySelector("[data-cart-close]");
      closeBtn && closeBtn.focus();
      document.addEventListener("keydown", trapKeydown);
    }
    function closeDrawer() {
      drawer.classList.remove("is-open");
      backdrop.classList.remove("is-open");
      document.body.classList.remove("no-scroll");
      document.removeEventListener("keydown", trapKeydown);
      setTimeout(() => { drawer.hidden = true; }, 400);
      if (lastFocused) lastFocused.focus();
    }
    function trapKeydown(e) {
      if (e.key === "Escape") { closeDrawer(); return; }
      if (e.key !== "Tab") return;
      const focusables = drawer.querySelectorAll('button, a[href]');
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    backdrop.addEventListener("click", closeDrawer);
    drawer.querySelector("[data-cart-close]").addEventListener("click", closeDrawer);
    document.querySelectorAll("[data-cart-open]").forEach((btn) => btn.addEventListener("click", openDrawer));

    window.CartDrawer = { open: openDrawer, close: closeDrawer };
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectDrawer();
    renderBadge();
    renderDrawer();
  });

  return { getAll, add, updateQty, remove, clear, count, subtotal, renderBadge, renderDrawer };
})();
