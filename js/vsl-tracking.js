// VSL retention tracking (added 19 Nov 2026).
// The VSL autoplays muted on a loop, so plain "seconds played" would be
// meaningless. This records two things per page view, anonymously (a random
// id, no cookie, no name):
//   1. muted: how far the silent autoplay got on its first pass while the
//      visitor stayed on the page;
//   2. sound: which 5 second marks were actually watched WITH SOUND after the
//      visitor unmuted or pressed play. This is the real retention curve.
// One record per page view goes to the Apps Script webhook when the visitor
// leaves or switches away (updated in place if they come back).
(function vslTracking() {
  const video = document.querySelector(".vsl-video");
  if (!video || typeof SHEET_WEBHOOK_URL === "undefined" || !SHEET_WEBHOOK_URL) return;

  const BUCKET = 5; // seconds
  const viewId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const params = new URLSearchParams(window.location.search);
  const src = (params.get("src") || params.get("utm_source") || "direct").slice(0, 80);

  let mutedFurthest = 0;      // furthest second of the silent first pass
  let firstLoopDone = false;
  let soundStartAt = null;    // video second when sound was first turned on
  let soundStartMs = null;    // page time when sound was first turned on
  const soundBuckets = new Set();
  let soundFurthest = 0;
  let completed = false;
  let lastTime = 0;
  let seeks = 0;
  let sent = false;
  const pixelMarks = new Set();

  const hasSound = () => !video.muted && video.volume > 0;

  video.addEventListener("volumechange", () => {
    if (hasSound() && soundStartAt === null) {
      soundStartAt = Math.floor(video.currentTime);
      soundStartMs = Date.now();
      if (typeof track === "function") track("vsl_sound_on", {});
    }
  });

  video.addEventListener("seeking", () => { if (soundStartAt !== null) seeks += 1; });

  video.addEventListener("timeupdate", () => {
    const t = video.currentTime || 0;
    const d = video.duration || 0;
    // a jump back to the start of a looping video means one pass finished
    if (t + 1 < lastTime && lastTime > d - 2) {
      if (!hasSound()) firstLoopDone = true;
      else completed = true;
    }
    lastTime = t;

    if (video.paused) return;
    if (hasSound()) {
      soundBuckets.add(Math.floor(t / BUCKET) * BUCKET);
      if (t > soundFurthest) soundFurthest = t;
      if (d && t >= d - 1) completed = true;
      // Ad-pixel milestones: share of the video watched with sound on.
      if (d && typeof track === "function") {
        [25, 50, 75, 100].forEach((m) => {
          if (t >= (m === 100 ? d - 1 : (d * m) / 100) && !pixelMarks.has(m)) {
            pixelMarks.add(m);
            track("vsl_sound_progress", { percent: m });
          }
        });
      }
    } else if (!firstLoopDone && soundStartAt === null) {
      if (t > mutedFurthest) mutedFurthest = t;
    }
  });

  function send() {
    if (sent) return;
    sent = true;
    const data = new URLSearchParams({
      type: "vsl",
      viewId,
      src,
      duration: String(Math.round(video.duration || 0)),
      mutedFurthest: String(Math.round(mutedFurthest)),
      soundOn: soundStartAt === null ? "No" : "Yes",
      soundStartAt: soundStartAt === null ? "" : String(soundStartAt),
      soundSeconds: soundStartMs === null ? "" : String(Math.round((Date.now() - soundStartMs) / 1000)),
      soundFurthest: String(Math.round(soundFurthest)),
      completed: completed ? "Yes" : "No",
      seeks: String(seeks),
      buckets: Array.from(soundBuckets).sort((a, b) => a - b).join(" "),
      device: window.matchMedia("(max-width: 640px)").matches ? "mobile" : "desktop",
    });
    if (navigator.sendBeacon) navigator.sendBeacon(SHEET_WEBHOOK_URL, data);
    else fetch(SHEET_WEBHOOK_URL, { method: "POST", body: data, keepalive: true }).catch(() => {});
  }

  // pagehide covers closing the tab and navigating away; visibilitychange
  // covers mobile, where pagehide often never fires when switching apps.
  window.addEventListener("pagehide", send);
  // If the visitor comes back and keeps watching, send again later: the
  // sheet updates the same row (matched on viewId), so nothing is counted twice.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send();
    else sent = false;
  });
})();
