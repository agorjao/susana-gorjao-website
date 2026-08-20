/*
  search.js
  Live-suggestions search overlay over PRODUCTS + SERVICES, debounced input.
*/
document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("search-overlay");
  const openBtns = document.querySelectorAll("[data-search-open]");
  const closeBtn = document.querySelector("[data-search-close]");
  const input = document.getElementById("search-input");
  const results = document.getElementById("search-results");
  if (!overlay || !input) return;

  let lastFocused = null;
  function open() {
    lastFocused = document.activeElement;
    overlay.classList.add("is-open");
    overlay.removeAttribute("hidden");
    document.body.classList.add("no-scroll");
    input.value = "";
    renderResults("");
    setTimeout(() => input.focus(), 50);
    document.addEventListener("keydown", onKeydown);
  }
  function close() {
    overlay.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", onKeydown);
    setTimeout(() => overlay.setAttribute("hidden", ""), 400);
    if (lastFocused) lastFocused.focus();
  }
  function onKeydown(e) { if (e.key === "Escape") close(); }

  openBtns.forEach((b) => b.addEventListener("click", open));
  closeBtn && closeBtn.addEventListener("click", close);

  function renderResults(query) {
    const q = query.trim().toLowerCase();
    if (!q) { results.innerHTML = '<p class="search-empty">Start typing to search products and services.</p>'; return; }
    const productMatches = (typeof PRODUCTS !== "undefined" ? PRODUCTS : []).filter((p) =>
      p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.material.toLowerCase().includes(q)
    ).map((p) => ({ label: p.name, meta: p.category, href: `product.html?slug=${p.slug}` }));
    const serviceMatches = (typeof SERVICES !== "undefined" ? SERVICES : []).filter((s) =>
      s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    ).map((s) => ({ label: s.name, meta: "Service", href: `booking.html?service=${s.slug}` }));

    const all = [...productMatches, ...serviceMatches];
    if (!all.length) { results.innerHTML = '<p class="search-empty">No results found.</p>'; return; }
    results.innerHTML = all.map((r) => `<a class="search-result" href="${r.href}"><span>${r.label}</span><span class="small">${r.meta}</span></a>`).join("");
  }

  let debounceTimer;
  input.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => renderResults(input.value), 220);
  });
});
