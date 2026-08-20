/*
  contact.js
  Client-side validation + success toast for the contact form.
  No real submission endpoint — a real backend would POST this to an
  email-sending service (e.g. SendGrid/Postmark) or a support ticket API.
*/
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contact-form");
  if (!form) return;

  function validate(id, testFn) {
    const field = document.getElementById(`field-${id}`);
    const input = document.getElementById(`ct-${id}`);
    const valid = testFn(input.value.trim());
    field.classList.toggle("has-error", !valid);
    return valid;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nameOk = validate("name", (v) => v.length > 1);
    const emailOk = validate("email", (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
    const subjectOk = validate("subject", (v) => v.length > 1);
    const messageOk = validate("message", (v) => v.length > 4);
    if (!(nameOk && emailOk && subjectOk && messageOk)) return;
    Toast.show("Message sent. We'll be in touch shortly.");
    form.reset();
  });
});
