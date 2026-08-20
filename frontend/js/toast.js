/*
  toast.js
  Shared toast notification system. Call Toast.show("message") from any page.
  Auto-dismisses after ~4s; stacks multiple toasts in a fixed container.
*/
const Toast = (function () {
  let container;
  function ensureContainer() {
    if (container) return container;
    container = document.querySelector(".toast-container");
    if (!container) {
      container = document.createElement("div");
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      container.setAttribute("role", "status");
      document.body.appendChild(container);
    }
    return container;
  }

  function show(message, opts = {}) {
    const el = ensureContainer();
    const toast = document.createElement("div");
    toast.className = "toast";
    const text = document.createElement("span");
    text.textContent = message;
    const close = document.createElement("button");
    close.setAttribute("aria-label", "Dismiss notification");
    close.innerHTML = "&times;";
    toast.appendChild(text);
    toast.appendChild(close);
    el.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("is-visible"));

    const duration = opts.duration || 4000;
    const timer = setTimeout(() => dismiss(toast), duration);
    close.addEventListener("click", () => { clearTimeout(timer); dismiss(toast); });
  }

  function dismiss(toast) {
    toast.classList.remove("is-visible");
    setTimeout(() => toast.remove(), 300);
  }

  return { show };
})();
