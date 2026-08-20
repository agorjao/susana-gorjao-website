/*
  product-page.js
  Renders a single PDP from the ?slug= query param, fetched live from the
  backend (GET /api/products/:slug), which also returns related products
  in the same category — nothing here is hardcoded to one item.
*/
document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(location.search);
  const slug = params.get("slug");
  const root = document.getElementById("pdp-root");

  let product, related;
  try {
    const data = await Catalog.fetchProduct(slug);
    product = data.product;
    related = data.related;
  } catch (err) {
    root.innerHTML = `<p class="no-results">Couldn't load this product: ${err.message}</p>`;
    return;
  }
  const breadcrumbName = document.getElementById("pdp-breadcrumb-name");
  document.title = `${product.name} — SUSANA GORJÃO`;
  breadcrumbName.textContent = product.name;

  const priceLabel = product.price > 0 ? "$" + product.price.toLocaleString() : "Price on request";
  const soldOut = product.availability === "sold-out";
  const angles = [productArt(product.category, 0, product.name), productArt(product.category, 1, product.name)];

  root.innerHTML = `
    <div class="pdp-gallery">
      <div class="pdp-main-media" id="pdp-main-media" tabindex="0" role="img" aria-label="${product.name}, enlarged view">${angles[0]}</div>
      <div class="pdp-thumbs" role="tablist" aria-label="Product image thumbnails">
        <button type="button" class="pdp-thumb is-active" data-angle="0" aria-label="View angle 1">${angles[0]}</button>
        <button type="button" class="pdp-thumb" data-angle="1" aria-label="View angle 2">${angles[1]}</button>
      </div>
    </div>
    <div class="pdp-info">
      <span class="eyebrow">${product.category}${product.oneOfKind ? " · One of a Kind" : ""}</span>
      <h1 style="margin:0.5rem 0;">${product.name}</h1>
      <p class="price">${priceLabel}</p>
      <p class="lede" style="margin-bottom:1rem;">${product.description}</p>

      <dl class="spec-list">
        <div><dt>Material</dt><dd>${product.material}</dd></div>
        <div><dt>Gemstone</dt><dd>${product.gemstone}</dd></div>
        <div><dt>Availability</dt><dd>${product.availability.replace("-", " ")}</dd></div>
      </dl>

      <div>
        <span class="eyebrow">Size</span>
        <div class="size-row" id="size-row" role="group" aria-label="Select size">
          ${product.sizes.map((s, i) => `<button type="button" class="size-btn ${i === 0 ? "is-selected" : ""}" data-size="${s}">${s}</button>`).join("")}
        </div>
      </div>

      <div class="pdp-actions">
        <button type="button" class="btn ${soldOut ? "" : ""}" id="add-to-cart-btn" ${soldOut ? "disabled" : ""}>${soldOut ? "Sold Out" : "Add to Cart"}</button>
        <button type="button" class="icon-btn media-icon-btn" id="pdp-wishlist-btn" aria-label="Add to wishlist" style="width:52px;height:52px;">
          <svg viewBox="0 0 24 24"><path d="M12 21s-7-4.35-9.5-8.5C.8 8.8 2.5 5 6 5c2 0 3.3 1.2 4 2.3C10.7 6.2 12 5 14 5c3.5 0 5.2 3.8 3.5 7.5C19 16.65 12 21 12 21z"/></svg>
        </button>
        <a href="booking.html?service=design-consultation&product=${product.slug}" class="btn btn-outline">Book a Fitting</a>
      </div>

      <div class="accordion" style="margin-top:2rem;border-top:1px solid var(--border);">
        <details class="accordion-item">
          <summary>Care Instructions</summary>
          <p>${product.care}</p>
        </details>
        <details class="accordion-item">
          <summary>Shipping &amp; Returns</summary>
          <p>Ready-to-ship pieces arrive within 3–5 business days, fully insured. Made-to-order and custom pieces ship on completion, with timelines noted at checkout. See our <a href="shipping-returns.html" style="text-decoration:underline;">full shipping &amp; returns policy</a>.</p>
        </details>
      </div>
    </div>
  `;

  // Thumbnail swap + hover-zoom modal
  const mainMedia = document.getElementById("pdp-main-media");
  root.querySelectorAll(".pdp-thumb").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll(".pdp-thumb").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      mainMedia.innerHTML = angles[Number(btn.dataset.angle)];
    });
  });
  const zoomBackdrop = document.getElementById("zoom-backdrop");
  const zoomContent = document.getElementById("zoom-content");
  const zoomClose = document.getElementById("zoom-close");
  function openZoom() {
    zoomContent.innerHTML = mainMedia.innerHTML;
    zoomBackdrop.hidden = false;
    requestAnimationFrame(() => zoomBackdrop.classList.add("is-open"));
    document.body.classList.add("no-scroll");
    zoomClose.focus();
  }
  function closeZoom() {
    zoomBackdrop.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    setTimeout(() => { zoomBackdrop.hidden = true; }, 400);
    mainMedia.focus();
  }
  mainMedia.addEventListener("click", openZoom);
  mainMedia.addEventListener("keydown", (e) => { if (e.key === "Enter") openZoom(); });
  zoomClose.addEventListener("click", closeZoom);
  zoomBackdrop.addEventListener("click", (e) => { if (e.target === zoomBackdrop) closeZoom(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !zoomBackdrop.hidden) closeZoom(); });

  // Size selection
  let selectedSize = product.sizes[0];
  root.querySelectorAll(".size-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      selectedSize = btn.dataset.size;
    });
  });

  // Wishlist
  const wishBtn = document.getElementById("pdp-wishlist-btn");
  function syncWish() {
    const active = Wishlist.has(product.slug);
    wishBtn.classList.toggle("is-active", active);
    wishBtn.setAttribute("aria-pressed", String(active));
    wishBtn.setAttribute("aria-label", active ? "Remove from wishlist" : "Add to wishlist");
  }
  syncWish();
  wishBtn.addEventListener("click", () => {
    const active = Wishlist.toggle(product.slug);
    syncWish();
    Toast.show(active ? "Added to wishlist" : "Removed from wishlist");
  });

  // Add to cart
  const addBtn = document.getElementById("add-to-cart-btn");
  if (addBtn && !soldOut) {
    addBtn.addEventListener("click", () => {
      Cart.add(product.slug, selectedSize, 1);
      Toast.show(`${product.name} added to your bag.`);
    });
  }

  // Related products (already same-category, self excluded, by the backend)
  const relatedGrid = document.getElementById("related-grid");
  relatedGrid.innerHTML = related.map((p) => {
    const rPriceLabel = p.price > 0 ? "$" + p.price.toLocaleString() : "Price on request";
    return `
    <article class="product-card">
      <div class="product-media">
        <a href="product.html?slug=${p.slug}" aria-label="View ${p.name}">${productArt(p.category, 0, p.name)}</a>
      </div>
      <div class="product-info">
        <a href="product.html?slug=${p.slug}"><span class="product-name">${p.name}</span></a>
        <span class="product-meta">${p.material}</span>
        <span class="product-price">${rPriceLabel}</span>
      </div>
    </article>`;
  }).join("");
});
