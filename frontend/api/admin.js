/*
  admin.js (connector)
  Thin wrapper around the /api/admin/* endpoints — every call passes
  auth: true so api.js attaches the signed-in admin's token. The backend
  independently re-checks that the token really belongs to an admin on
  every request; nothing here is trusted on its own.
*/
const Admin = {
  stats: () => Api.get("/admin/stats", { auth: true }),

  products: () => Api.get("/admin/products", { auth: true }),
  createProduct: (data) => Api.post("/admin/products", data, { auth: true }),
  updateProduct: (id, data) => Api.request(`/admin/products/${id}`, { method: "PATCH", body: data, auth: true }),
  deleteProduct: (id) => Api.request(`/admin/products/${id}`, { method: "DELETE", auth: true }),

  services: () => Api.get("/admin/services", { auth: true }),
  createService: (data) => Api.post("/admin/services", data, { auth: true }),
  updateService: (id, data) => Api.request(`/admin/services/${id}`, { method: "PATCH", body: data, auth: true }),
  deleteService: (id) => Api.request(`/admin/services/${id}`, { method: "DELETE", auth: true }),

  orders: () => Api.get("/admin/orders", { auth: true }),
  updateOrderStatus: (id, status) => Api.request(`/admin/orders/${id}/status`, { method: "PATCH", body: { status }, auth: true }),

  bookings: () => Api.get("/admin/bookings", { auth: true }),
  updateBookingStatus: (id, status) => Api.request(`/admin/bookings/${id}/status`, { method: "PATCH", body: { status }, auth: true }),

  availabilityBlocks: () => Api.get("/admin/availability/blocks", { auth: true }),
  blockAvailability: (data) => Api.post("/admin/availability/blocks", data, { auth: true }),
  unblockAvailability: (id) => Api.request(`/admin/availability/blocks/${id}`, { method: "DELETE", auth: true }),
};
