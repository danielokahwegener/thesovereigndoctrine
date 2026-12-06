// ---------------------------------------------------------
// Waitlist opt-in for applicants who are not a fit for this
// cohort. Name and email are prefilled from the application
// (kept in sessionStorage by js/main.js, not in the URL).
// ---------------------------------------------------------
(function waitlistOptIn() {
  const form = document.getElementById("waitlistForm");
  const done = document.getElementById("waitlistDone");
  const headline = document.getElementById("thankYouHeadline");
  if (!form || !done) return;

  const lead = window.sdLead ? window.sdLead.load() : {};
  // Older links carried the name in the URL; still honor it.
  const urlName = new URLSearchParams(window.location.search).get("name") || "";
  const name = lead.name || urlName;
  form.name.value = name;
  form.email.value = lead.email || "";
  if (headline && name) headline.textContent = `Thanks, ${name}!`;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    window.sdJoinWaitlist({
      name: form.name.value,
      email: form.email.value,
      // This page is where applicants who did not pass screening land.
      qualified: false,
    });
    form.hidden = true;
    done.hidden = false;
  });
})();
