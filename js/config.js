// ---------------------------------------------------------
// Cohort settings. This is the ONE place to edit the numbers
// shown on the site.
//
//   size  = spots in each cohort
//   taken = spots already given to accepted men
//
// Spots left on the page = size minus taken. When taken reaches
// size, the cohort counts as full: applicants are offered the
// waitlist instead of a call.
//
// After changing a number, deploy from this folder:
//   npx wrangler deploy
// ---------------------------------------------------------
window.COHORT = { size: 5, taken: 0 };
