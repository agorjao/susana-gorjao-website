/*
  theme.js
  Light/dark theme toggle, persisted to localStorage, defaulting to OS
  preference (prefers-color-scheme) when nothing is stored yet.
*/
(function () {
  const STORAGE_KEY = "atelier:theme";
  const root = document.documentElement;

  function getStored() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }
  function apply(theme) {
    if (theme === "dark" || theme === "light") {
      root.setAttribute("data-theme", theme);
    } else {
      root.removeAttribute("data-theme");
    }
    updateToggleIcons(theme);
  }
  function effectiveTheme() {
    const stored = getStored();
    if (stored) return stored;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function updateToggleIcons(theme) {
    const isDark = effectiveTheme() === "dark";
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(isDark));
      btn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    });
  }

  apply(getStored());

  document.addEventListener("DOMContentLoaded", () => {
    updateToggleIcons();
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = effectiveTheme() === "dark" ? "light" : "dark";
        try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
        apply(next);
      });
    });
  });

  // Keep in sync with OS changes if user hasn't chosen explicitly
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!getStored()) apply(null);
  });
})();
