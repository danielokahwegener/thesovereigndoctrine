// ---------------------------------------------------------
// Meta Pixel + funnel events (added 25 Nov 2026).
//
// Load this in the <head> of every funnel page, BEFORE main.js.
// It loads the pixel, sends PageView, and turns the site's own
// track() events (window.dataLayer) into Meta events, so the
// funnel lives in one place.
//
// Funnel, in order (Events Manager names):
//   PageView              every page
//   VSL_SoundOn           visitor unmuted / played the VSL with sound
//   VSL_25 .. VSL_100     how far he watched WITH sound
//   Scorecard_Start       first answer in the scorecard
//   Scorecard_Step_02..20 each scorecard step reached (once per visit)
//   Lead                  scorecard submitted (standard event)
//   Lead_Qualified        ... and qualified for a call
//   Lead_Unqualified      ... and not qualified
//   Booking_Click         qualified lead pressed "Book My Free Call"
//   Booking_View          booking page loaded (Calendly shown)
//   Schedule              call booked (standard event, confirmation page)
// ---------------------------------------------------------
(function metaPixel() {
  const PIXEL_ID = "1127652290135498"; // Events Manager > Data sources > your pixel
  if (!/^\d{10,20}$/.test(PIXEL_ID)) return; // no ID yet: do nothing

  /* Meta base code */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
  n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
  document,'script','https://connect.facebook.net/en_US/fbevents.js');

  // Advanced matching: email, phone and first name. The pixel hashes them in
  // the browser before anything is sent to Meta. Kept in sessionStorage for
  // this visit so the booking and confirmation pages can be matched too.
  const norm = (d) => {
    const out = {};
    if (d.em) out.em = String(d.em).trim().toLowerCase();
    if (d.ph) { const p = String(d.ph).replace(/\D/g, ""); if (p.length >= 7) out.ph = p; }
    if (d.fn) out.fn = String(d.fn).trim().split(/\s+/)[0].toLowerCase();
    return out;
  };
  const save = (u) => { try { sessionStorage.setItem("sd_am", JSON.stringify(u)); } catch (e) {} };
  let stored = {};
  try { stored = JSON.parse(sessionStorage.getItem("sd_am") || "{}") || {}; } catch (e) {}
  const q = new URLSearchParams(location.search);
  const user = Object.assign({}, stored, norm({ em: q.get("email"), ph: q.get("phone"), fn: q.get("name") }));
  save(user);
  fbq("init", PIXEL_ID, user);
  window.metaSetUser = (d) => {
    Object.assign(user, norm(d));
    save(user);
    fbq("init", PIXEL_ID, user);
  };
  fbq("track", "PageView");

  const custom = (name, params) => fbq("trackCustom", name, params || {});
  const sent = new Set();
  const once = (key, fn) => { if (!sent.has(key)) { sent.add(key); fn(); } };

  // Page-level funnel steps
  const page = location.pathname.split("/").pop() || "index.html";
  if (page.startsWith("booking")) custom("Booking_View");
  if (page.startsWith("confirmation")) fbq("track", "Schedule");

  // Site events pushed by track() in main.js / vsl-tracking.js
  function handle(e) {
    if (!e || typeof e !== "object") return;
    switch (e.event) {
      case "vsl_sound_on":
        once("sound", () => custom("VSL_SoundOn"));
        break;
      case "vsl_sound_progress":
        once("vsl" + e.percent, () => custom("VSL_" + e.percent));
        break;
      case "scorecard_start":
        once("start", () => custom("Scorecard_Start"));
        break;
      case "form_step_view":
        if (e.step > 1) {
          const n = String(e.step).padStart(2, "0");
          once("step" + n, () => custom("Scorecard_Step_" + n, { step_name: e.step_name }));
        }
        break;
      case "form_submitted":
        once("lead", () => {
          fbq("track", "Lead", { content_name: "Attraction Scorecard" });
          custom(e.qualified ? "Lead_Qualified" : "Lead_Unqualified");
        });
        break;
      case "scorecard_cta_click":
        if (e.qualified) once("bookclick", () => custom("Booking_Click"));
        break;
    }
  }

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.forEach(handle);
  const push = window.dataLayer.push.bind(window.dataLayer);
  window.dataLayer.push = function (...items) {
    items.forEach(handle);
    return push(...items);
  };
})();
