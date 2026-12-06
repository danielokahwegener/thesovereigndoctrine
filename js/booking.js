// ---------------------------------------------------------
// Initialize the Calendly inline widget, prefilled with the
// name/email/phone passed via URL from the application form.
// ---------------------------------------------------------
// The cohort counts as full when taken reaches size in js/config.js: the
// page then shows a waitlist form instead of Calendly.
const COHORT_FULL = !!(window.cohortState && window.cohortState.full);

(function initCalendlyBooking() {
  const container = document.getElementById("calendly-embed");
  const params = new URLSearchParams(window.location.search);
  const name = params.get("name") || "";
  const email = params.get("email") || "";
  const phone = params.get("phone") || "";

  if (COHORT_FULL) {
    showWaitlist(container, params);
    return;
  }
  if (!container || !window.Calendly) return;

  window.Calendly.initInlineWidget({
    url: "https://calendly.com/thesovereigndoctrine/strategy",
    parentElement: container,
    prefill: {
      name: name,
      email: email,
      // Maps to the first custom question on the Calendly event.
      // Adjust (or remove) if the event doesn't have a matching question.
      customAnswers: phone ? { a1: phone } : {},
    },
  });

  // Calendly posts a message to the parent window once a booking is
  // actually confirmed. Send the visitor to the confirmation page from
  // there so it only loads after a real scheduling event (useful for
  // firing a conversion pixel on that page).
  window.addEventListener("message", (event) => {
    if (event.origin !== "https://calendly.com") return;
    if (!event.data?.event || event.data.event !== "calendly.event_scheduled") return;

    // Ping the same Apps Script webhook the application form uses, so a
    // booked call also triggers an instant notification. SHEET_WEBHOOK_URL
    // is declared in main.js, loaded before this script on booking.html.
    if (typeof SHEET_WEBHOOK_URL !== "undefined" && SHEET_WEBHOOK_URL) {
      const bookingData = new URLSearchParams({ type: "booking", name, email, phone });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(SHEET_WEBHOOK_URL, bookingData);
      } else {
        fetch(SHEET_WEBHOOK_URL, { method: "POST", body: bookingData, keepalive: true }).catch(() => {});
      }
    }

    const confirmationParams = new URLSearchParams({ name, email });
    window.location.href = `confirmation.html?${confirmationParams.toString()}`;
  });
})();

// ---------------------------------------------------------
// Waitlist (cohort full): replaces Calendly, logs the man to the
// "Waitlist" tab of the Sheet and sends a Telegram alert.
// ---------------------------------------------------------
function showWaitlist(container, params) {
  const box = document.getElementById("waitlist");
  const form = document.getElementById("waitlistForm");
  if (!box || !form) return;
  if (container) container.hidden = true;
  if (container) container.style.display = "none";
  document.querySelectorAll(".booking-slots").forEach((el) => { el.hidden = true; });
  const eyebrow = document.querySelector(".booking-section .eyebrow");
  const title = document.querySelector(".booking-section .section-title");
  const sub = document.querySelector(".booking-section .section-subtitle");
  if (eyebrow) eyebrow.textContent = "This Cohort Is Full";
  if (title) title.textContent = "Join the Waitlist";
  const size = window.cohortState ? window.cohortState.size : "";
  if (sub) sub.textContent = `All ${size} spots in the current cohort are taken. Join the waitlist and I'll reach out personally when a spot opens.`;
  const lead = window.sdLead ? window.sdLead.load() : {};
  form.name.value = lead.name || params.get("name") || "";
  form.email.value = lead.email || params.get("email") || "";
  box.hidden = false;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    // Qualified applicants only reach this page's waitlist, so qualified = yes.
    window.sdJoinWaitlist({
      name: form.name.value,
      email: form.email.value,
      qualified: true,
      fallback: { phone: params.get("phone"), score: params.get("score"), bottleneck: params.get("bottleneck") },
    });
    form.hidden = true;
    document.getElementById("waitlistDone").hidden = false;
  });
}
