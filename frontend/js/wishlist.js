/*
  wishlist.js
  Wishlist CRUD backed by localStorage. Array of product slugs.
  A real backend would sync this to a user's account record.
*/
const Wishlist = (function () {
  const KEY = "atelier:wishlist";

  function getAll() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function save(list) {
    localStorage.setItem(KEY, JSON.stringify(list));
    document.dispatchEvent(new CustomEvent("wishlist:change", { detail: list }));
  }
  function has(slug) { return getAll().includes(slug); }
  function toggle(slug) {
    const list = getAll();
    const idx = list.indexOf(slug);
    if (idx > -1) { list.splice(idx, 1); } else { list.push(slug); }
    save(list);
    return list.includes(slug);
  }
  function remove(slug) {
    save(getAll().filter((s) => s !== slug));
  }

  return { getAll, has, toggle, remove };
})();
