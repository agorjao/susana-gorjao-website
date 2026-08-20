/*
  catalog.js
  Fetches products/services from the real backend and reshapes them into
  the same plain-object format the page scripts already expect (the shape
  originally defined by the static js/data.js) — so products-page.js,
  product-page.js, and services.html's script barely had to change, they
  just ask Catalog for data instead of reading a hardcoded array.
*/
const CATEGORY_FROM_API = { RING: "rings", NECKLACE: "necklaces", EARRING: "earrings", BRACELET: "bracelets", CUSTOM: "custom" };

function transformProduct(p) {
  let availability = "in-stock";
  if (!p.isAvailable) availability = "sold-out";
  else if (p.stock === null) availability = "made-to-order";
  return {
    slug: p.slug,
    name: p.name,
    category: CATEGORY_FROM_API[p.category] || String(p.category).toLowerCase(),
    material: (p.materials && p.materials[0]) || "",
    gemstone: p.gemstones && p.gemstones.length ? p.gemstones.join(", ") : "None",
    price: p.price,
    sizes: (p.sizes || []).map((s) => s.label),
    availability,
    isNew: p.featured,
    oneOfKind: p.isUnique,
    description: p.description,
    care: p.care || "Care instructions available upon request.",
  };
}

function transformService(s) {
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    description: s.description,
    duration: s.durationLabel || `${s.durationMinutes} min`,
    startingPrice: s.startingPrice,
    requiresDeposit: s.requiresDeposit,
    depositAmount: s.depositAmount,
  };
}

const Catalog = {
  async fetchProducts() {
    const raw = await Api.get("/products");
    return raw.map(transformProduct);
  },
  async fetchProduct(slug) {
    const raw = await Api.get(`/products/${encodeURIComponent(slug)}`);
    return { product: transformProduct(raw.product), related: raw.related.map(transformProduct) };
  },
  async fetchServices() {
    const raw = await Api.get("/services");
    return raw.map(transformService);
  },
};
