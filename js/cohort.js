// ---------------------------------------------------------
// Cohort scarcity lines, live waitlist count, and the waitlist
// sign-up used by thank-you.html and booking.html.
//
// Needs js/config.js (window.COHORT) and js/main.js
// (SHEET_WEBHOOK_URL, track) loaded before it.
//
// Both numbers shown to visitors are real:
//   spots left     = COHORT.size minus COHORT.taken (js/config.js)
//   waitlist count = unique emails on the "Waitlist" tab of the
//                    Sheet, read through the Apps Script web app.
// If the count cannot be read, or is 0, its line stays hidden.
// ---------------------------------------------------------
(function cohortAndWaitlist() {
  const cfg = window.COHORT || {};
  const size = Number.isInteger(cfg.size) && cfg.size > 0 ? cfg.size : 0;
  const taken = Number.isInteger(cfg.taken) && cfg.taken > 0 ? cfg.taken : 0;
  const left = Math.max(0, size - taken);
  const full = size > 0 && left === 0;
  window.cohortState = { size, taken, left, full };

  // ---------- spots-left lines ----------
  // Without a valid cohort size the lines stay hidden rather than guess.
  if (size) {
    document.querySelectorAll("[data-cohort-line]").forEach((el) => {
      const handPicked = el.hasAttribute("data-handpicked") ? ", hand-picked" : "";
      el.textContent = full
        ? `${size} spots per cohort${handPicked}. All taken.`
        : `${size} spots per cohort${handPicked}. ${left} left.`;
      el.hidden = false;
    });
  }

  // ---------- live waitlist count ----------
  const countEls = Array.from(document.querySelectorAll("[data-waitlist-count]"));
  if (countEls.length && typeof SHEET_WEBHOOK_URL !== "undefined" && SHEET_WEBHOOK_URL) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 6000);
    fetch(`${SHEET_WEBHOOK_URL}?type=waitlistCount`, ctrl ? { signal: ctrl.signal } : {})
      .then((res) => res.json())
      .then((data) => {
        const n = data && data.count;
        if (!Number.isInteger(n) || n < 1) return;
        countEls.forEach((el) => {
          el.textContent = `${n} ${n === 1 ? "man" : "men"} on the waitlist`;
          el.hidden = false;
        });
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
  }

  // ---------- lead hand-off between pages ----------
  // sessionStorage, not the URL, so the email stays out of the address bar.
  const LEAD_KEY = "sd_lead";
  window.sdLead = {
    save(lead) {
      try { sessionStorage.setItem(LEAD_KEY, JSON.stringify(lead)); } catch (e) {}
    },
    load() {
      try { return JSON.parse(sessionStorage.getItem(LEAD_KEY) || "null") || {}; } catch (e) { return {}; }
    },
  };

  // ---------- join the waitlist ----------
  // qualified: true when he passed the application screening, false when not.
  window.sdJoinWaitlist = function sdJoinWaitlist({ name, email, qualified, fallback }) {
    const lead = window.sdLead.load();
    const pick = (key) => lead[key] || (fallback && fallback[key]) || "";
    if (typeof SHEET_WEBHOOK_URL !== "undefined" && SHEET_WEBHOOK_URL) {
      const data = new URLSearchParams({
        type: "waitlist",
        name,
        email,
        phone: pick("phone"),
        country: pick("country"),
        qualified: qualified ? "Yes" : "No",
        score: pick("score"),
        bottleneck: pick("bottleneck"),
      });
      if (navigator.sendBeacon) navigator.sendBeacon(SHEET_WEBHOOK_URL, data);
      else fetch(SHEET_WEBHOOK_URL, { method: "POST", body: data, keepalive: true }).catch(() => {});
    }
    if (typeof track === "function") track("waitlist_join", { qualified: !!qualified });
  };
})();
