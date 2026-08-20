/*
  nav.js
  Sticky/solid header on scroll, mobile hamburger menu with focus trap + scroll
  lock, and theme-toggle icon wiring shared across every page.
*/
document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".site-header");
  const isHome = document.body.hasAttribute("data-transparent-hero");

  function onScroll() {
    if (!header) return;
    const solid = !isHome || window.scrollY > 40;
    header.classList.toggle("is-solid", solid);
    header.classList.toggle("is-transparent", !solid);
  }
  if (header) {
    if (isHome) { header.classList.add("is-transparent"); } else { header.classList.add("is-solid"); }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Mobile menu
  const menu = document.querySelector(".mobile-menu");
  const openBtn = document.querySelector("[data-menu-open]");
  const closeBtn = document.querySelector("[data-menu-close]");
  let lastFocused = null;

  function openMenu() {
    if (!menu) return;
    lastFocused = document.activeElement;
    menu.classList.add("is-open");
    menu.removeAttribute("hidden");
    document.body.classList.add("no-scroll");
    document.addEventListener("keydown", menuKeydown);
    const first = menu.querySelector("a, button");
    first && first.focus();
  }
  function closeMenu() {
    if (!menu) return;
    menu.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", menuKeydown);
    setTimeout(() => menu.setAttribute("hidden", ""), 400);
    if (lastFocused) lastFocused.focus();
  }
  function menuKeydown(e) {
    if (e.key === "Escape") { closeMenu(); return; }
    if (e.key !== "Tab" || !menu) return;
    const focusables = menu.querySelectorAll('a, button');
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  openBtn && openBtn.addEventListener("click", openMenu);
  closeBtn && closeBtn.addEventListener("click", closeMenu);
  menu && menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeMenu));
});
