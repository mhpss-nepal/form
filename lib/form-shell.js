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

  /* 3. owner rule, both ways (8 Dec 2026): text that runs past three lines is
     justified, also where the form set it flush left; three lines or fewer stay
     flush left (lib/refine-form.js already does that half). Measured, because the
     same sentence is two lines on a laptop and six on a phone. */
  var SEL = "p, .help, .lede, .banner, .note, .src, li, footer, .lead, .script";
  var SKIP = ".phqi, select, option, label, .chk, .steps, nav, button, .tabs, .pill, th, td";
  function align() {
    var els = document.querySelectorAll(SEL), i, el, cs, lh, h, n, longs = [], shorts = [];
    for (i = 0; i < els.length; i++) els[i].classList.remove("fs-long");
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (!el.offsetHeight || (el.closest && el.closest(SKIP))) continue;
      cs = getComputedStyle(el);
      if (cs.textAlign === "center" || cs.textAlign === "right" || cs.textAlign === "end") continue;
      lh = parseFloat(cs.lineHeight); if (!lh) lh = parseFloat(cs.fontSize) * 1.4;
      h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      n = Math.round(h / lh);
      if (n > 3) longs.push(el); else shorts.push(el);
    }
    for (i = 0; i < longs.length; i++) { longs[i].classList.remove("rf-left"); longs[i].classList.add("fs-long"); }
    for (i = 0; i < shorts.length; i++) shorts[i].classList.add("rf-left");
  }
  var t2;
  function later() { clearTimeout(t2); t2 = setTimeout(function () { try { align(); } catch (e) {} }, 260); }
  function bootAlign() {
    document.addEventListener("i18n:changed", later);
    window.addEventListener("resize", later);
    window.addEventListener("load", later);
    document.addEventListener("click", later);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
    later();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootAlign); else bootAlign();
})();
