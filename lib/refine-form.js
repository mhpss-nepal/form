/* =====================================================================
   MHPSS Nepal -- field forms: alignment (4 Dec 2026)
   ---------------------------------------------------------------------
   Text is justified only where it runs past three lines. Measured, because
   the same sentence is two lines on a laptop and six on a phone. Runs on
   load, on resize, on a change of language, and after a tap (tabs and
   notices that open on a tap). It reads layout and toggles one class; it
   changes no wording and no form behaviour. Choice lists (palika, school)
   are not measured: only paragraphs, help text, notices, the three
   sharing tips on the form door and the lead line of the QR sheet.
   ===================================================================== */
(function () {
  "use strict";
  var SEL = "p, .help, .lede, .banner, .note, .how, .ofw-n, .ml-note li, .pbar > span";
  var SKIP = ".phqi, .script, select, datalist, option";
  function align() {
    var els = document.querySelectorAll(SEL);
    var i, el, cs, lh, h, short = [];
    for (i = 0; i < els.length; i++) els[i].classList.remove("rf-left");
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (el.closest && el.closest(SKIP)) continue;
      if (!el.offsetHeight || !el.clientHeight) continue;
      cs = getComputedStyle(el);
      if (cs.textAlign !== "justify") continue;
      lh = parseFloat(cs.lineHeight);
      if (!lh) lh = parseFloat(cs.fontSize) * 1.2;
      h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (Math.round(h / lh) <= 3) short.push(el);
    }
    for (i = 0; i < short.length; i++) short[i].classList.add("rf-left");
  }
  var timer;
  function later() { clearTimeout(timer); timer = setTimeout(function () { try { align(); } catch (e) {} }, 150); }
  function boot() {
    document.addEventListener("i18n:changed", later);
    window.addEventListener("resize", later);
    window.addEventListener("load", later);
    document.addEventListener("click", later);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
    later();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
