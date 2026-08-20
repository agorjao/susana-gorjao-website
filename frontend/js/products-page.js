/*
  products-page.js
  Catalog filter/sort/view-toggle/quick-view logic for products.html.
  Product data is fetched once from the live backend (GET /api/products)
  on load, then filtering/sorting happens client-side against that.
*/
document.addEventListener("DOMContentLoaded", async () => {
  const grid = document.getElementById("product-grid");
  const countEl = document.getElementById("results-count");
  const catSel = document.getElementById("f-category");
  const matSel = document.getElementById("f-material");
  const priceSel = document.getElementById("f-price");
  const availSel = document.getElementById("f-availability");
  const sortSel = document.getElementById("f-sort");
  const viewGridBtn = document.getElementById("view-grid");
  const viewListBtn = document.getElementById("view-list");

  let LIVE_PRODUCTS = [];

  // Pre-select category from ?category= query param
  const params = new URLSearchParams(location.search);
  if (params.get("category")) catSel.value = params.get("category");

  function skeletonGrid() {
    grid.innerHTML = Array.from({ length: 8 }).map(() => `
      <div class="skeleton-card"><div class="skeleton-block"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div>
    `).join("");
  }

  function getFiltered() {
    let items = [...LIVE_PRODUCTS];
    if (catSel.value) items = items.filter((p) => p.category === catSel.value);
    if (matSel.value) items = items.filter((p) => p.material === matSel.value);
    if (priceSel.value) items = items.filter((p) => p.price <= Number(priceSel.value) && p.price > 0);
    if (availSel.value) items = items.filter((p) => p.availability === availSel.value);

    switch (sortSel.value) {
      case "price-asc": items.sort((a, b) => a.price - b.price); break;
      case "price-desc": items.sort((a, b) => b.price - a.price); break;
      default: items.sort((a, b) => (b.isNew === a.isNew) ? 0 : (b.isNew ? 1 : -1));
    }
    return items;
  }

  function cardHTML(p) {
    const wished = Wishlist.has(p.slug);
    const soldOut = p.availability === "sold-out";
    const priceLabel = p.price > 0 ? "$" + p.price.toLocaleString() : "Price on request";
    return `
    <article class="product-card ${soldOut ? "product-sold-out" : ""}" data-slug="${p.slug}">
      <div class="product-media">
        ${p.isNew ? '<span class="product-badge">New</span>' : (p.oneOfKind ? '<span class="product-badge">One of a Kind</span>' : "")}
        <div class="product-media-actions">
          <div class="media-icon-btn wishlist-btn ${wished ? "is-active" : ""}" role="button" tabindex="0" aria-pressed="${wished}" aria-label="${wished ? "Remove from wishlist" : "Add to wishlist"}" data-wishlist-toggle="${p.slug}">
            <svg viewBox="0 0 24 24"><path d="M12 21s-7-4.35-9.5-8.5C.8 8.8 2.5 5 6 5c2 0 3.3 1.2 4 2.3C10.7 6.2 12 5 14 5c3.5 0 5.2 3.8 3.5 7.5C19 16.65 12 21 12 21z"/></svg>
          </div>
          <div class="media-icon-btn" role="button" tabindex="0" aria-label="Quick view ${p.name}" data-quickview="${p.slug}">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/></svg>
          </div>
        </div>
        <a href="product.html?slug=${p.slug}" aria-label="View ${p.name}">${productArt(p.category, 0, p.name).replace('class="placeholder-svg"', 'class="placeholder-svg angle-1"')}${productArt(p.category, 1, p.name).replace('class="placeholder-svg"', 'class="placeholder-svg angle-2"')}</a>
      </div>
      <div class="product-info">
        <a href="product.html?slug=${p.slug}"><span class="product-name">${p.name}</span></a>
        <span class="product-meta">${p.material}</span>
        <span class="product-price">${priceLabel}</span>
      </div>
    </article>`;
  }

  function render() {
    const items = getFiltered();
    countEl.textContent = `${items.length} piece${items.length === 1 ? "" : "s"}`;
    grid.innerHTML = items.length ? items.map(cardHTML).join("") : '<p class="no-results">No pieces match those filters. Try widening your search.</p>';
    wireCardActions();
  }

  function wireCardActions() {
    grid.querySelectorAll("[data-wishlist-toggle]").forEach((btn) => {
      const activate = () => {
        const slug = btn.dataset.wishlistToggle;
        const isNow = Wishlist.toggle(slug);
        btn.classList.toggle("is-active", isNow);
        btn.setAttribute("aria-pressed", String(isNow));
        Toast.show(isNow ? "Added to wishlist" : "Removed from wishlist");
      };
      btn.addEventListener("click", activate);
      btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); } });
    });
    grid.querySelectorAll("[data-quickview]").forEach((btn) => {
      const activate = () => openQuickView(btn.dataset.quickview);
      btn.addEventListener("click", activate);
      btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); } });
    });
  }

  [catSel, matSel, priceSel, availSel, sortSel].forEach((el) => el.addEventListener("change", render));

  viewGridBtn.addEventListener("click", () => {
    grid.classList.remove("list-view");
    viewGridBtn.setAttribute("aria-pressed", "true");
    viewListBtn.setAttribute("aria-pressed", "false");
  });
  viewListBtn.addEventListener("click", () => {
    grid.classList.add("list-view");
    viewGridBtn.setAttribute("aria-pressed", "false");
    viewListBtn.setAttribute("aria-pressed", "true");
  });

  // Quick view modal
  const qvBackdrop = document.getElementById("quickview-backdrop");
  const qvModal = document.getElementById("quickview-modal");
  let qvLastFocused = null;

  function openQuickView(slug) {
    const p = LIVE_PRODUCTS.find((p) => p.slug === slug);
    if (!p) return;
    qvLastFocused = document.activeElement;
    const priceLabel = p.price > 0 ? "$" + p.price.toLocaleString() : "Price on request";
    qvModal.innerHTML = `
      <button type="button" class="icon-btn modal-close" aria-label="Close quick view" id="qv-close">
        <svg viewBox="0 0 24 24"><line x1="4" y1="4" x2="20" y2="20"/><line x1="20" y1="4" x2="4" y2="20"/></svg>
      </button>
      <div class="modal-grid">
        <div class="product-media" style="aspect-ratio:1/1;">${productArt(p.category, 0, p.name)}</div>
        <div>
          <span class="eyebrow">${p.category}</span>
          <h3 style="margin:0.5rem 0;">${p.name}</h3>
          <p class="price" style="font-size:1.2rem;font-weight:600;">${priceLabel}</p>
          <p class="small" style="margin:1rem 0;">${p.description}</p>
          <dl class="spec-list">
            <div><dt>Material</dt><dd>${p.material}</dd></div>
            <div><dt>Gemstone</dt><dd>${p.gemstone}</dd></div>
            <div><dt>Availability</dt><dd>${p.availability.replace("-", " ")}</dd></div>
          </dl>
          <a href="product.html?slug=${p.slug}" class="btn btn-block">View Full Details</a>
        </div>
      </div>`;
    qvBackdrop.hidden = false;
    requestAnimationFrame(() => qvBackdrop.classList.add("is-open"));
    document.body.classList.add("no-scroll");
    document.getElementById("qv-close").addEventListener("click", closeQuickView);
    document.addEventListener("keydown", qvKeydown);
    document.getElementById("qv-close").focus();
  }
  function closeQuickView() {
    qvBackdrop.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", qvKeydown);
    setTimeout(() => { qvBackdrop.hidden = true; }, 400);
    if (qvLastFocused) qvLastFocused.focus();
  }
  function qvKeydown(e) {
    if (e.key === "Escape") { closeQuickView(); return; }
    if (e.key !== "Tab") return;
    const focusables = qvModal.querySelectorAll('button, a[href]');
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  qvBackdrop.addEventListener("click", (e) => { if (e.target === qvBackdrop) closeQuickView(); });

  // Real loading state while the catalog is fetched from the backend.
  skeletonGrid();
  try {
    LIVE_PRODUCTS = await Catalog.fetchProducts();
  } catch (err) {
    grid.innerHTML = `<p class="no-results">Couldn't load the catalog: ${err.message}</p>`;
    return;
  }

  // Populate material filter now that real data has arrived.
  const materials = [...new Set(LIVE_PRODUCTS.map((p) => p.material))].filter(Boolean).sort();
  materials.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m; opt.textContent = m;
    matSel.appendChild(opt);
  });

  render();
});
