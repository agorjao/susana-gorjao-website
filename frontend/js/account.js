/*
  account.js
  Gates the page on real sign-in state (via auth.js/api.js talking to the
  Express + Postgres backend). Signed out -> Sign In / Create Account
  prompt. Signed in -> real name/email and real payment history, both
  fetched live from the backend.
*/
document.addEventListener("DOMContentLoaded", async () => {
  const signedOutView = document.getElementById("signed-out-view");
  const signedInView = document.getElementById("signed-in-view");

  if (!Auth.isLoggedIn()) {
    signedOutView.hidden = false;
    return;
  }

  const user = await Auth.refresh();
  if (!user) {
    // Token was rejected by the server (expired/invalid) — treat as signed out.
    signedOutView.hidden = false;
    return;
  }

  signedInView.hidden = false;
  document.getElementById("welcome-msg").textContent = `Signed in as ${user.email}`;

  document.getElementById("logout-btn").addEventListener("click", () => {
    Auth.logout();
    Toast.show("Signed out.");
    window.location.href = "index.html";
  });

  const tabs = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".tab-panel");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.setAttribute("aria-selected", "false"));
      panels.forEach((p) => p.classList.remove("is-active"));
      tab.setAttribute("aria-selected", "true");
      document.getElementById(`panel-${tab.dataset.tab}`).classList.add("is-active");
    });
  });

  renderProfile(user);
  renderPayments();

  function renderProfile(user) {
    const panel = document.getElementById("panel-profile");
    panel.innerHTML = `
      <div style="max-width:480px;">
        <div class="field"><label>Name</label><input type="text" value="${user.name || ""}" disabled /></div>
        <div class="field"><label>Email</label><input type="email" value="${user.email}" disabled /></div>
        <p class="small">Profile editing isn't available yet — this is read straight from your account.</p>
      </div>
    `;
  }

  async function renderPayments() {
    const panel = document.getElementById("panel-payments");
    panel.innerHTML = '<p class="small">Loading…</p>';
    let orders = [];
    try {
      orders = await Api.get("/orders/mine", { auth: true });
    } catch (err) {
      panel.innerHTML = `<p class="small">Couldn't load payments: ${err.message}</p>`;
      return;
    }
    panel.innerHTML = orders.length
      ? orders.map((o) => `
        <div class="order-row">
          <div><strong>${o.id}</strong><br /><span class="small">${new Date(o.createdAt).toLocaleDateString()}</span></div>
          <div class="small">${o.items.map((i) => i.nameSnapshot).join(", ")}</div>
          <div>$${Number(o.total).toLocaleString()}</div>
          <div>${o.status}</div>
        </div>
      `).join("")
      : '<p class="small">No payments yet.</p>';
  }
});
