/* =====================================================================
   MHPSS Nepal -- field forms: one frame for every form (8 Dec 2026)
   Companion to lib/form-shell.css. Two small jobs, no change to what is
   saved or sent:
   1. a form shown inside the Contacts & referrals page is marked, so it
      does not repeat the page's header band;
   2. the training form's sign-in line is said in plain words (the line
      underneath kept the wording of the sync engine).
   ===================================================================== */
(function () {
  "use strict";
  /* grief form keeps its own palette (purple) */
  if (/grief/i.test(location.pathname)) document.documentElement.classList.add("fs-grief");
  try { if (window.self !== window.top) document.documentElement.classList.add("fs-embedded"); }
  catch (e) { document.documentElement.classList.add("fs-embedded"); }

  var PLAIN = [
    [/^Training uses separately approved access\. Pending on this account: (\d+)\./, function (m) {
      var n = +m[1];
      return n ? "You are signed in. " + n + (n === 1 ? " report on this phone is" : " reports on this phone are") +
        " waiting to be sent: press Retry pending training." : "You are signed in. Fill in the event below and press Save and send.";
    }],
    [/^Sign in from Home before sending training\./, function () {
      return "Sign in from the Coordination Hub before you send. What you type here stays on this phone.";
    }],
    [/^Restoring your persistent sign-in\./, function () { return "Checking your sign-in…"; }],
    [/^Verified sign-in required\./, function () {
      return "Please finish signing in from the Coordination Hub before you send. What you type here stays on this phone.";
    }]
  ];
  function plain(el) {
    var t = (el.textContent || "").trim(), i, m;
    for (i = 0; i < PLAIN.length; i++) {
      m = t.match(PLAIN[i][0]);
      if (m) { var s = PLAIN[i][1](m); if (s !== t) el.textContent = s; return; }
    }
  }
  function boot() {
    var el = document.getElementById("trainingStatus");
    if (!el || !window.MutationObserver) return;
    plain(el);
    new MutationObserver(function () { plain(el); }).observe(el, { childList: true, characterData: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
