/* Referral Directory — partner confirmation (Coordinator decisions, 2 Dec 2026; simpler version same day).
   Opens when the Referral Directory form is called with ?confirm=<token>. One link per organisation, sent by
   the coordination team. For each service the organisation checks: the type of service (code, agreed
   definition, MSP activity), and for each place: still running or not, days and hours, and a referral phone
   number with permission to show it publicly. Services missed can be added. Reads only its own link
   (directory_validation/<token>, no contacts stored there); answers are create-only in
   directory_validation_responses. No sign-in. Nothing is published until the hub coordinator approves.
   English for now; Nepali after native review. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search), TOKEN = q.get("confirm"),
      // Coordinator preview (Adib, 3 Dec 2026): opened from the hub links page with &look=1, the page does not
      // mark the link as opened, keeps no draft and cannot send, so the partner's own opening still shows.
      LOOK = q.get("look") === "1";
  if (TOKEN === null) return;
  var PROJ = "projects/mhpss-nepal-hub/databases/(default)/documents",
      FS = "https://firestore.googleapis.com/v1/" + PROJ,
      KEY = "AIzaSyBa0Z1SPwkP-vwA6-icqmC1gIfI0aLOaI8",
      OUT = "dv-outbox-v1", DRAFT = "dv-draft-v3:" + TOKEN,
      // Codes come from the link document (Adib 5 Dec 2026: one code base, MSP shown to partners); the old
      // numbers stay as defaults for links written before that day.
      METHOD = ["7", "11", "12"], OTHER = "10",
      STATUS = [["running", "Still running"], ["stopped", "Stopped"], ["unsure", "Not sure"]],
      STATUS_SHORT = { running: "Running", stopped: "Stopped", unsure: "Not sure" },
      // Adib 3 Dec 2026: two light questions per service. Role: does the service receive referrals, or is it a
      // first contact that refers people on (e.g. school health nurses, PFA volunteers)? Who it is for: the same
      // target-group codes as the full directory form (TG-*), so answers line up with the register and 5Ws.
      ROLES = [["receives", "Yes, we receive referrals"], ["first", "No, we only refer people on"]],
      GROUPS = [["TG-COM", "Everyone in the area"], ["TG-CHI", "Children and adolescents"], ["TG-BER", "Families of missing or deceased people"],
        ["TG-DIS", "Displaced households (holding centres, shelters)"], ["TG-OLD", "Older people"], ["TG-PWD", "Persons with disabilities"],
        ["TG-PEX", "People with a mental health condition"], ["TG-PRG", "Pregnant, postpartum and lactating women"],
        ["TG-RES", "Frontline responders"], ["TG-OTH", "Other"]],
      DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      PRESETS = [["Sun–Fri", ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]], ["Mon–Fri", ["Mon", "Tue", "Wed", "Thu", "Fri"]], ["Every day", DAYS]],
      TIMES = ["10:00–17:00", "9:00–17:00", "10:00–16:00", "24 hours", "By appointment", "When the team visits", "Other"],
      NODAYS = ["By appointment", "When the team visits"],
      // Who provides the service: the cadre list of the 5Ws, so clinical psychologist and psychologist stay apart.
      CADRES = [["PSYT", "Psychiatrist"], ["CPSY", "Clinical psychologist"], ["PSY", "Psychologist"], ["PNUR", "Psychiatric or mental health nurse"],
        ["MO", "Medical officer (mhGAP-trained)"], ["HW", "Health worker (nurse, ANM, AHW, HA)"], ["PSC", "Psychosocial counsellor"],
        ["CPSW", "Community psychosocial worker"], ["SW", "Social worker"], ["FCHV", "Female community health volunteer"],
        ["VOL", "Trained volunteer"], ["OTH", "Other"]],
      PROVIDERS = [["NAT", "National MHPSS organisation"], ["CHILD", "Child-focused organisation"], ["RC", "Red Cross movement"],
        ["GOVH", "Government health service"], ["LG", "Local government"], ["PROG", "Programme delivered through government health staff"],
        ["INT", "Organisation with psychosocial support in its other work"], ["ACAD", "Academic or teaching hospital"], ["OTH", "Other"]];
  var L = null, A = {}, ADDED = [], ORG = {}, busy = false;
  document.documentElement.classList.add("confirm-mode");
  var css = document.createElement("style");
  css.textContent = [
    "html.confirm-mode #tab-form,html.confirm-mode #tab-about,html.confirm-mode #tab-dir,html.confirm-mode #tab-gaps,html.confirm-mode .tabs,html.confirm-mode header p{display:none!important}",
    "#tab-confirm{max-width:820px;margin:0 auto;padding:16px}",
    "#tab-confirm,#tab-confirm p,#tab-confirm .help,#tab-confirm .lead{text-align:left;hyphens:none}",
    ".dv-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0 8px;padding:0;list-style:none}",
    ".dv-steps li{display:flex;flex-direction:column;align-items:flex-start;gap:6px;background:var(--st-t);border:1px solid var(--st-l);border-top:4px solid var(--st);border-radius:14px;padding:12px 14px}",
    ".dv-steps li,.dv-steps strong,.dv-steps span{text-align:left;hyphens:none}",
    ".dv-steps .n{width:34px;height:34px;border-radius:50%;background:var(--st);color:#fff;display:grid;place-items:center;font-size:18px;font-weight:800}",
    ".dv-steps strong{font-size:17px;line-height:1.25;color:#17324d}",
    ".dv-steps span{font-size:14px;line-height:1.35;color:#41556a}",
    ".dv-steps .s1{--st:#1f6fb2;--st-t:#eef5fc;--st-l:#cfe1f3}",
    ".dv-steps .s2{--st:#0f8a7e;--st-t:#ecf7f5;--st-l:#c6e6e1}",
    ".dv-steps .s3{--st:#c2571a;--st-t:#fdf2ea;--st-l:#f2d3bf}",
    ".dv-count{font-size:12.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}",
    ".dv-row h3{margin:2px 0 10px;font-size:18px;color:var(--brand)}",
    ".dv-type{display:flex;gap:12px;align-items:flex-start;background:var(--gt,#f4f8fc);border:1px solid var(--line);border-radius:12px;padding:12px}",
    ".dv-row{border-left:6px solid var(--g,#62828b)}",
    ".dv-sec{margin:24px 0 10px;padding:12px 14px;border-radius:12px;color:#fff;background:var(--g)}",
    ".dv-sec b{display:block;font-size:17px}",
    ".dv-sec small{display:block;opacity:.92;font-size:12.5px;margin-top:2px}",
    ".dv-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}",
    ".dv-chip{display:inline-flex;align-items:center;gap:7px;border:1.5px solid var(--cc,#d6dde5);background:#fff;border-radius:999px;padding:7px 12px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;color:var(--cc,var(--ink))}",
    ".dv-chip:not(.preset)::before{content:'';flex:0 0 auto;width:9px;height:9px;border-radius:50%;background:var(--cc,#62828b)}",
    ".dv-chip:not(.preset):hover{background:#f7f9fb}",
    ".dv-chip[aria-pressed=true],.dv-chip[aria-pressed=true]:hover{background:var(--cc,var(--accent));border-color:var(--cc,var(--accent));color:#fff}",
    ".dv-chip[aria-pressed=true]::before{background:#fff}",
    ".dv-yn{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}",
    ".dv-yn label{position:relative;display:inline-flex;align-items:center;gap:8px;border:1.5px solid var(--c);color:var(--c);background:#fff;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:600;cursor:pointer;margin:0}",
    ".dv-yn label::before{content:'';flex:0 0 auto;width:10px;height:10px;border-radius:50%;border:2px solid var(--c);box-sizing:border-box}",
    ".dv-yn input{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}",
    ".dv-yn label:has(input:checked){background:var(--c);color:#fff}",
    ".dv-yn label:has(input:checked)::before{background:#fff;border-color:#fff}",
    ".dv-yn label:has(input:focus-visible){outline:2px solid var(--brand);outline-offset:2px}",
    ".dv-yn .y-green{--c:#2e7d32}",
    ".dv-yn .y-orange{--c:#c2571a}",
    ".dv-yn .y-red{--c:#c62828}",
    ".dv-chip.preset{border-style:dashed;color:var(--g,var(--accent))}",
    ".dv-num{flex:0 0 auto;width:42px;height:42px;border-radius:12px;background:var(--g,var(--brand));color:#fff;font-weight:800;font-size:18px;display:grid;place-items:center}",
    ".dv-num.none{background:#fff;color:var(--muted);border:1px dashed var(--line)}",
    ".dv-type b{display:block;font-size:15px;color:var(--ink)}",
    ".dv-type small{display:block;color:var(--muted);font-size:13px;margin-top:2px}",
    ".dv-msp{display:block;margin-top:6px;font-size:12.5px;color:var(--g,var(--accent));font-weight:600}",
    ".dv-q{margin:14px 0 6px;font-weight:600;font-size:14.5px}",
    ".dv-q .req{color:var(--danger)}",
    ".dv-pick{display:grid;gap:6px;margin-top:8px}",
    ".dv-pick label{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:12px;padding:10px;background:#fff;cursor:pointer}",
    ".dv-pick label:has(input:checked){border-color:var(--accent);background:#f4f8fc}",
    ".dv-pick input{margin-top:4px}",
    ".dv-pick label{border-left:5px solid var(--g)}",
    ".dv-loc{border:1px solid var(--line);border-left:5px solid #c9d6e2;border-radius:12px;padding:8px 10px;margin-top:8px;background:#fff}",
    ".dv-loc.st-running{border-left-color:#2e7d32}",
    ".dv-loc.st-stopped{border-left-color:#c62828;background:#fbf7f7}",
    ".dv-loc.st-unsure{border-left-color:#e0a800}",
    ".dv-lochead{display:flex;align-items:center;gap:10px}",
    ".dv-loc .where{flex:1 1 auto;min-width:0;font-weight:600;font-size:14.5px;line-height:1.25;overflow-wrap:break-word;hyphens:none}",
    ".dv-loc .where small{font-weight:400;font-size:13px;color:var(--muted)}",
    ".dv-st{flex:0 0 auto;display:flex;gap:5px}",
    ".dv-st label{position:relative;display:flex;align-items:center;gap:6px;white-space:nowrap;border:1.5px solid var(--c);color:var(--c);background:#fff;border-radius:999px;padding:6px 11px;font-size:13px;font-weight:600;line-height:1.1;cursor:pointer;margin:0}",
    ".dv-st label::before{content:'';flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--c)}",
    ".dv-st input{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}",
    ".dv-st label:has(input:checked){background:var(--c);color:#fff}",
    ".dv-st label:has(input:checked)::before{background:#fff}",
    ".dv-st label:has(input:focus-visible){outline:2px solid var(--brand);outline-offset:2px}",
    ".dv-st .s-running{--c:#2e7d32}",
    ".dv-st .s-stopped{--c:#c62828}",
    ".dv-st .s-unsure{--c:#946200}",
    ".dv-st .s-unsure:has(input:checked){background:#f5c542;border-color:#e0a800;color:#3a2a00}",
    ".dv-st .s-unsure:has(input:checked)::before{background:#3a2a00}",
    ".dv-st .short{display:none}",
    ".dv-bulk{display:flex;flex-wrap:wrap;gap:4px 14px;margin:4px 0 2px}",
    ".dv-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}",
    "#tab-confirm input[type=text],#tab-confirm input[type=tel],#tab-confirm textarea{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:#fff}",
    ".dv-small{font-size:12.5px;color:var(--muted);display:block;margin-bottom:3px}",
    ".dv-ok{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin-top:6px}",
    ".dv-link{display:inline-block;background:none;border:0;color:var(--accent);font:inherit;font-size:14px;padding:6px 0;margin-right:16px;cursor:pointer;text-decoration:underline}",
    ".dv-miss{outline:2px solid var(--danger);outline-offset:3px;border-radius:12px}",
    ".dv-sticky{position:sticky;bottom:0;background:var(--bg);padding:10px 0;z-index:5}",
    ".dv-note{display:inline-block;margin-left:10px;font-size:13.5px;color:var(--danger)}",
    "#dvStatus:focus{outline:none}",
    "@media (max-width:560px){#tab-confirm{padding:10px 0}.dv-row{padding-left:12px;padding-right:12px}.dv-steps{grid-template-columns:1fr;gap:6px}.dv-steps li{display:grid;grid-template-columns:auto 1fr;column-gap:12px;row-gap:1px;align-items:center;padding:9px 12px;border-top-width:1px;border-left:5px solid var(--st)}.dv-steps .n{grid-row:span 2;width:32px;height:32px;font-size:17px}.dv-steps strong{font-size:16px}.dv-steps span{font-size:13.5px}.dv-grid{grid-template-columns:1fr}.dv-loc{padding:7px 8px}.dv-lochead{gap:6px}.dv-loc .where{font-size:13px}.dv-loc .where small{display:block;font-size:12px}.dv-loc .where .sep{display:none}.dv-st{gap:0}.dv-st label{padding:7px 5.5px;font-size:12px;gap:0;border-radius:0;margin-left:-1.5px}.dv-st label:first-child{border-radius:999px 0 0 999px;margin-left:0}.dv-st label:last-child{border-radius:0 999px 999px 0}.dv-st label:has(input:checked){z-index:1}.dv-st label::before{display:none}.dv-st .full{display:none}.dv-st .short{display:inline}}",
    "@media (max-width:400px){.dv-loc{padding:7px 6px}.dv-loc .where{font-size:12.5px}.dv-st label{padding:7px 4.5px;font-size:11.5px}}"
  ].join("\n");
  document.head.appendChild(css);

  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function dec(v) {
    if (!v) return null;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return +v.integerValue;
    if ("doubleValue" in v) return v.doubleValue;
    if ("timestampValue" in v) return v.timestampValue;
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
    if ("mapValue" in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = dec(f[k]); return o; }
    return null;
  }
  function enc(x) {
    if (typeof x === "string") return { stringValue: x };
    if (typeof x === "boolean") return { booleanValue: x };
    if (typeof x === "number") return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
    if (Array.isArray(x)) return { arrayValue: { values: x.map(enc) } };
    if (x && typeof x === "object") { var f = {}; for (var k in x) f[k] = enc(x[k]); return { mapValue: { fields: f } }; }
    return { nullValue: null };
  }
  function rid() { var a = new Uint8Array(9); crypto.getRandomValues(a); return Array.from(a, function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }
  function code(c) { return (L.codes || []).find(function (x) { return x.code === c; }); }
  // Titles (Adib, 3 Dec 2026): every main word starts with a capital, and "psychological first aid" is
  // always written "Psychological First Aid (PFA)" so later mentions of PFA are clear. Words that already
  // carry capitals or digits (PFA, OCMC, MSP, 1810) are left as they are. Display only: stored values keep their wording.
  var SMALL = { a: 1, an: 1, and: 1, as: 1, at: 1, but: 1, by: 1, for: 1, from: 1, in: 1, of: 1, on: 1, or: 1, per: 1, the: 1, to: 1, via: 1, with: 1 };
  function pfa(t) { return String(t || "").replace(/psychological first aid(\s*\(PFA\))?/gi, "Psychological First Aid (PFA)"); }
  function titleCase(t) {
    var words = pfa(t).split(" "), prev = "";
    return words.map(function (w, i) {
      var m = w.match(/^([^A-Za-z]*)([A-Za-z].*)$/); if (!m) { prev = w; return w; }
      var core = m[2], lower = core.toLowerCase().replace(/[^a-z]+$/, "");
      var keep = /[A-Z0-9]/.test(core.slice(1)) || /\d/.test(core) || /^e\.g\./i.test(core);
      var after = i === 0 || /[:\/(—–-]$/.test(prev) || prev === "/" || prev === "·";
      prev = w;
      if (keep) return w;
      if (SMALL[lower] && !after) return m[1] + core.toLowerCase();
      return m[1] + core.split("-").map(function (x) { return x ? x.charAt(0).toUpperCase() + x.slice(1) : x; }).join("-");
    }).join(" ");
  }
  function clean(s, n) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, n); }
  function latinDigits(s) { return String(s || "").replace(/[०-९]/g, function (d) { return String("०१२३४५६७८९".indexOf(d)); }); }
  function groupOf(c) { return (L.groups || []).find(function (g) { return g.codes.indexOf(c) >= 0; }) || { id: "none", short: "Type not known yet", title: "Please choose the type", colour: "#62828b", tint: "#eef2f3", msp: "" }; }
  function paint(el, c) { var g = groupOf(c); el.style.setProperty("--g", g.colour); el.style.setProperty("--gt", g.tint); return el; }
  // Adib 3 Dec 2026: every choice in a row of chips has its own colour, so the first, second, third
  // choices are easy to tell apart at a glance; "Other" is always grey.
  var CHIP_COLOURS = ["#1f6fb2", "#0f8a7e", "#7b3fa0", "#c2571a", "#2e7d32", "#b0306a", "#3949ab", "#8a6d00", "#00838f", "#6d4c41", "#5c6bc0", "#9e2a2b"];
  function chips(list, sel, multi, onchange, presets) {
    var w = h("div", { class: "dv-chips" });
    (presets || []).forEach(function (p) {
      var b = h("button", { type: "button", class: "dv-chip preset", text: p[0] });
      b.addEventListener("click", function () { onchange(p[1].slice()); }); w.appendChild(b);
    });
    list.forEach(function (x) {
      var on = multi ? (sel || []).indexOf(x) >= 0 : sel === x;
      var b = h("button", { type: "button", class: "dv-chip", "aria-pressed": on ? "true" : "false", text: pfa(x) });
      b.style.setProperty("--cc", x === "Other" ? "#5f6b76" : CHIP_COLOURS[list.indexOf(x) % CHIP_COLOURS.length]);
      b.addEventListener("click", function () {
        if (!multi) return onchange(on ? "" : x);
        var v = (sel || []).slice(), i = v.indexOf(x); if (i >= 0) v.splice(i, 1); else v.push(x); onchange(v);
      });
      w.appendChild(b);
    });
    return w;
  }
  function dayText(d) {
    d = DAYS.filter(function (x) { return (d || []).indexOf(x) >= 0; });
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i][1].join() === d.join()) return PRESETS[i][0];
    return d.join(", ");
  }
  function timeText(p) { return p.time === "Other" ? clean(p.timeOther, 80) : (p.time || ""); }
  function methodOk(st, c) { var m = (st.methods || []).filter(function (x) { return x === "Other" || ((L.methods || {})[c] || []).indexOf(x) >= 0; });
    return m.some(function (x) { return x !== "Other"; }) || (m.indexOf("Other") >= 0 && (st.methodOther || "").trim()); }
  function methodText(st, c) { var opts = (L.methods || {})[c] || [], m = (st.methods || []).filter(function (x) { return opts.indexOf(x) >= 0; });
    if ((st.methods || []).indexOf("Other") >= 0 && (st.methodOther || "").trim()) m.push(clean(st.methodOther, 200)); return m.join("; ").slice(0, 300); }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ""; }

  var root = h("section", { id: "tab-confirm" });
  var main = document.querySelector("main") || document.body;
  main.insertBefore(root, main.firstChild);
  var h1 = document.querySelector("header h1");
  if (h1) { h1.removeAttribute("data-i18n"); h1.textContent = "MHPSS Service Directory — check your services"; document.title = "MHPSS Service Directory — check your services · MHPSS Nepal"; }
  var status = h("div", { id: "dvStatus", class: "banner info", tabindex: "-1", role: "status", text: "Loading your services…" });
  root.appendChild(status);
  function say(t, cls) { status.className = "banner " + (cls || "info"); status.textContent = t; status.classList.remove("hidden"); }
  function saveDraft() { if (LOOK) return; try { localStorage.setItem(DRAFT, JSON.stringify({ A: A, ADDED: ADDED, ORG: ORG, who: val("dvName"), role: val("dvRole"), comment: val("dvComment") })); } catch (e) {} }

  function typeBox(c, note) {
    var s = c ? code(c) : null;
    if (!s) return h("div", { class: "dv-type" }, [h("div", { class: "dv-num none", text: "?" }), h("div", {}, [h("b", { text: note || "Type of service not known yet" }), h("small", { text: "Please choose the type below." })])]);
    var msp = (s.msp || []).length ? "MSP activity " + s.msp.map(function (m, i) { return m + " — " + ((s.mspTitles || [])[i] || ""); }).join("; ") : (s.mspNote || "No MSP activity matches this service exactly");
    return h("div", { class: "dv-type" }, [h("div", { class: "dv-num", text: s.badge || (s.show !== undefined ? (s.show || "–") : s.code) }), h("div", {}, [h("b", { text: titleCase(s.name) }), h("small", { text: s.covers }), h("span", { class: "dv-msp", text: msp })])]);
  }
  // Yes / no choices in colour (Adib 3 Dec 2026): yes green; "choose another type" orange; "only refer on" red.
  var YN = { ok: "y-green", other: "y-orange", receives: "y-green", first: "y-red", yes: "y-green", no: "y-orange", unsure: "y-orange" };
  function pills(name, opts, cur, onpick) {
    var w = h("div", { class: "dv-yn", role: "radiogroup" });
    opts.forEach(function (o) {
      var i = h("input", { type: "radio", name: name, value: o[0] }); if (cur === o[0]) i.checked = true;
      i.addEventListener("change", function () { onpick(o[0]); });
      w.appendChild(h("label", { class: YN[o[0]] || "y-green" }, [i, o[1]]));
    });
    return w;
  }
  // Status of a place (Adib, 3 Dec 2026): coloured choices (running green, stopped red, not sure yellow)
  // on the same row as the place name, so the list of places stays short.
  function statusPick(name, cur, onpick) {
    var w = h("div", { class: "dv-st", role: "radiogroup", "aria-label": "Is the service still running here?" });
    STATUS.forEach(function (o) {
      var i = h("input", { type: "radio", name: name, value: o[0] }); if (cur === o[0]) i.checked = true;
      i.addEventListener("change", function () { onpick(o[0]); });
      w.appendChild(h("label", { class: "s-" + o[0] }, [i, h("span", { class: "full", text: o[1] }), h("span", { class: "short", text: STATUS_SHORT[o[0]] })]));
    });
    return w;
  }
  function placeName(label) {
    var k = String(label || "").lastIndexOf(", ");
    if (k < 0) return h("div", { class: "where", text: label });
    return h("div", { class: "where" }, [label.slice(0, k), h("small", {}, [h("span", { class: "sep", text: ", " }), label.slice(k + 2)])]);
  }
  function typePicker(name, cur, onpick) {
    var w = h("div", { class: "dv-pick", role: "radiogroup" });
    // Choices in the order of the MSP blocks, each block under its own heading (Adib 5 Dec 2026).
    var order = (L.groups || []).reduce(function (a, g) { return a.concat(g.codes); }, []), lastG = null;
    L.codes.slice().sort(function (a, b) { var x = order.indexOf(a.code), y = order.indexOf(b.code); return (x < 0 ? 999 : x) - (y < 0 ? 999 : y); }).forEach(function (c) {
      var g = groupOf(c.code);
      if (L.pickerHeadings && g.id !== lastG) { lastG = g.id; w.appendChild(h("div", { class: "dv-small", style: "margin:8px 0 0;font-weight:700;color:" + g.colour, text: g.title + (g.msp ? " · " + g.msp : "") })); }
      var i = h("input", { type: "radio", name: name, value: c.code }); if (cur === c.code) i.checked = true;
      i.addEventListener("change", function () { onpick(c.code); });
      var msp = (c.msp || []).length ? "MSP " + c.msp.join(", ") : (c.mspNote || "No exact MSP activity");
      var head = c.show !== undefined ? (c.show ? c.show + " · " : "") : c.code + ". ";
      w.appendChild(paint(h("label", {}, [i, h("span", {}, [h("b", { text: head + titleCase(c.name) }), h("small", { class: "dv-small", text: c.covers + (c.show ? "" : " · " + msp) })])]), c.code));
    });
    return w;
  }
  function input(state, key, attrs, fix) {
    var e = h("input", Object.assign({ type: "text" }, attrs)); e.value = state[key] || "";
    e.addEventListener("input", function () { if (fix) { var v = fix(e.value); if (v !== e.value) e.value = v; } state[key] = e.value; saveDraft(); });
    return e;
  }
  function locBlock(loc, st, removable, onRemove) {
    var box = h("div", { class: "dv-loc" + (st.status ? " st-" + st.status : "") });
    var pick = statusPick("st-" + loc.id, st.status, function (v) { st.status = v; rerender(); });
    if (removable) {
      box.appendChild(h("span", { class: "dv-small", text: "Place (district, palika and name of the place)" }));
      box.appendChild(input(st, "label", { maxlength: "200", placeholder: "e.g. Nuwakot, Bidur Municipality, CMC field office" }));
      box.appendChild(h("div", { class: "dv-lochead", style: "margin-top:8px" }, [h("div", { class: "where" }, [h("small", { text: "Still running?" })]), pick]));
    } else box.appendChild(h("div", { class: "dv-lochead" }, [placeName(loc.label), pick]));
    if (st.status === "running") {
      var tel = input(st, "phone", { type: "tel", maxlength: "40", inputmode: "tel", placeholder: "e.g. 01-4102037 or 9851000000" }, function (v) { return latinDigits(v).replace(/[^0-9+()\/. -]/g, ""); });
      var ok = h("input", { type: "checkbox" }); ok.checked = !!st.publishPhone;
      ok.addEventListener("change", function () { st.publishPhone = ok.checked; saveDraft(); });
      box.appendChild(h("div", { class: "dv-q" }, ["Days ", h("span", { class: "req", text: "*" })]));
      box.appendChild(chips(DAYS, st.days || [], true, function (v) { st.days = v; rerender(); }, PRESETS));
      box.appendChild(h("div", { class: "dv-q" }, ["Hours ", h("span", { class: "req", text: "*" })]));
      box.appendChild(chips(TIMES, st.time || "", false, function (v) { st.time = v; rerender(); }));
      if (st.time === "Other") box.appendChild(input(st, "timeOther", { maxlength: "80", placeholder: "e.g. 7:00–10:00 and 14:00–17:00" }));
      box.appendChild(h("label", { style: "display:block;margin-top:10px" }, [h("span", { class: "dv-small", text: "Phone for referrals (if any)" }), tel]));
      box.appendChild(h("label", { class: "dv-ok" }, [ok, "This number may be shown on the public directory (an office or service number, not a personal one)."]));
    }
    if (removable) { var rm = h("button", { type: "button", class: "dv-link", text: "Remove this place" }); rm.addEventListener("click", onRemove); box.appendChild(rm); }
    return box;
  }
  function methodField(st, c) {
    var out = [h("div", { class: "dv-q" }, ["Which method or type? Tick all that apply ", h("span", { class: "req", text: "*" })]),
      chips(((L.methods || {})[c] || []).concat(["Other"]), st.methods || [], true, function (v) { st.methods = v; rerender(); })];
    if ((st.methods || []).indexOf("Other") >= 0) out.push(input(st, "methodOther", { maxlength: "200", placeholder: "Name the method" }));
    return out;
  }
  function otherField(st) {
    return [h("div", { class: "dv-q" }, ["Describe the service ", h("span", { class: "req", text: "*" })]), input(st, "other", { maxlength: "300" })];
  }
  function whoFields(st, c) {
    var fc = c === "FC", out;
    if (fc) { st.role = "first"; out = [h("p", { class: "help", text: "Under the MHPSS Minimum Service Package, psychological first aid is part of the work of frontline staff and volunteers, so it is listed as a first contact point: people meet your team here and are linked to other services." })]; }
    else out = [h("div", { class: "dv-q" }, ["Can people be referred to this service? ", h("span", { class: "req", text: "*" })]),
      pills("role-" + (st._k || ""), ROLES, st.role, function (v) { st.role = v; rerender(); }),
      h("p", { class: "help", text: "\u201cWe only refer people on\u201d is for first contact points, such as school health nurses or PFA volunteers, who notice distress and link people to other services." })];
    out = out.concat([
      h("div", { class: "dv-q" }, ["Who is it for? Tick all that apply ", h("span", { class: "req", text: "*" })]),
      chips(GROUPS.map(function (g) { return g[1]; }), (st.groups || []).map(groupLabel), true, function (v) {
        var codes = v.map(groupCode);
        if (codes.indexOf("TG-COM") >= 0 && (st.groups || []).indexOf("TG-COM") < 0) codes = ["TG-COM"];
        else if (codes.length > 1) codes = codes.filter(function (c) { return c !== "TG-COM"; });
        st.groups = codes; rerender(); })]);
    if ((st.groups || []).indexOf("TG-OTH") >= 0) out.push(input(st, "groupsOther", { maxlength: "120", placeholder: "e.g. only students of this school" }));
    out.push(h("div", { class: "dv-q" }, ["Who provides it? Tick all that apply ", h("span", { class: "req", text: "*" })]),
      chips(CADRES.map(function (x) { return x[1]; }), (st.cadres || []).map(function (k) { return pairLabel(CADRES, k); }), true, function (v) {
        st.cadres = v.map(function (l) { return pairCode(CADRES, l); }); rerender(); }));
    return out;
  }
  function pairLabel(list, k) { var x = list.find(function (p) { return p[0] === k; }); return x ? x[1] : k; }
  function pairCode(list, l) { var x = list.find(function (p) { return p[1] === l; }); return x ? x[0] : l; }
  function groupLabel(c) { var g = GROUPS.find(function (x) { return x[0] === c; }); return g ? g[1] : c; }
  function groupCode(l) { var g = GROUPS.find(function (x) { return x[1] === l; }); return g ? g[0] : l; }
  function whoOk(st) { return !!st.role && (st.groups || []).length > 0 && (st.cadres || []).length > 0 && ((st.groups || []).indexOf("TG-OTH") < 0 || (st.groupsOther || "").trim()); }
  function chosen(row, st) { return st.type === "ok" ? row.main : st.type === "other" ? st.code : ""; }

  function serviceCard(row, i) {
    var st = A[row.id] || (A[row.id] = { type: row.main ? "" : "other", code: "", loc: {}, extra: [] });
    var c = paint(h("div", { class: "card dv-row", id: "dv-" + row.id }), chosen(row, st) || row.main);
    c.appendChild(h("span", { class: "dv-count", text: "Service " + (i + 1) + " of " + L.rows.length }));
    c.appendChild(h("h3", { text: titleCase(row.activity) }));
    c.appendChild(typeBox(row.main, "No type proposed"));
    if (row.main) {
      c.appendChild(h("div", { class: "dv-q" }, ["Is this the right type of service? ", h("span", { class: "req", text: "*" })]));
      c.appendChild(pills("type-" + row.id, [["ok", "Yes"], ["other", "No, choose another type"]], st.type, function (v) { st.type = v; rerender(); }));
    }
    if (st.type === "other") c.appendChild(typePicker("code-" + row.id, st.code, function (v) { st.code = v; rerender(); }));
    if (METHOD.indexOf(chosen(row, st)) >= 0) methodField(st, chosen(row, st)).forEach(function (e) { c.appendChild(e); });
    if (chosen(row, st) === OTHER) otherField(st).forEach(function (e) { c.appendChild(e); });
    st._k = row.id; whoFields(st, chosen(row, st) || row.main).forEach(function (e) { c.appendChild(e); });
    c.appendChild(h("div", { class: "dv-q" }, ["Where is it offered? ", h("span", { class: "req", text: "*" })]));
    c.appendChild(h("p", { class: "help", text: "These are the places where the records show this service. Tell us for each whether it still runs." }));
    if ((row.locations || []).length > 1) {
      var all = h("button", { type: "button", class: "dv-link", text: "Mark all as still running" });
      all.addEventListener("click", function () { row.locations.forEach(function (l) { (st.loc[l.id] = st.loc[l.id] || {}).status = "running"; }); rerender(); });
      var copy = h("button", { type: "button", class: "dv-link", text: "Copy the first days, hours and phone to all running places" });
      copy.addEventListener("click", function () { var f = null; row.locations.forEach(function (l) { var x = st.loc[l.id] || {}; if (!f && x.status === "running" && x.time) f = x; });
        if (!f) return; row.locations.forEach(function (l) { var x = st.loc[l.id]; if (x && x.status === "running" && x !== f) { x.days = (f.days || []).slice(); x.time = f.time; x.timeOther = f.timeOther; if (f.phone && !x.phone) { x.phone = f.phone; x.publishPhone = f.publishPhone; } } }); rerender(); });
      c.appendChild(h("div", { class: "dv-bulk" }, [all, copy]));
    }
    (row.locations || []).forEach(function (loc) { c.appendChild(locBlock(loc, st.loc[loc.id] || (st.loc[loc.id] = {}), false)); });
    st.extra.forEach(function (x, j) { c.appendChild(locBlock({ id: row.id + "-X" + j }, x, true, function () { st.extra.splice(j, 1); rerender(); })); });
    var add = h("button", { type: "button", class: "dv-link", text: "+ Add another place" });
    add.addEventListener("click", function () { st.extra.push({}); rerender(); }); c.appendChild(add);
    if (st.showNote || st.comment) { var t = h("textarea", { maxlength: "600", rows: "2", placeholder: "Note for the coordination team" }); t.value = st.comment || ""; t.addEventListener("input", function () { st.comment = t.value; saveDraft(); }); c.appendChild(t); }
    else { var n = h("button", { type: "button", class: "dv-link", text: "Add a note" }); n.addEventListener("click", function () { st.showNote = true; rerender(); }); c.appendChild(n); }
    return c;
  }
  function addedCard(s, i) {
    if (!s.places) s.places = [{}];
    var c = paint(h("div", { class: "card dv-row", id: "dv-add-" + i }), s.code);
    c.appendChild(h("span", { class: "dv-count", text: "New service " + (i + 1) }));
    c.appendChild(h("div", { class: "dv-q" }, ["Name of the service ", h("span", { class: "req", text: "*" })]));
    c.appendChild(input(s, "activity", { maxlength: "200", placeholder: "e.g. Group counselling for adolescents" }));
    c.appendChild(h("div", { class: "dv-q" }, ["Type of service ", h("span", { class: "req", text: "*" })]));
    c.appendChild(typePicker("add-code-" + i, s.code, function (v) { s.code = v; rerender(); }));
    if (METHOD.indexOf(s.code) >= 0) methodField(s, s.code).forEach(function (e) { c.appendChild(e); });
    if (s.code === OTHER) otherField(s).forEach(function (e) { c.appendChild(e); });
    s._k = "add" + i; whoFields(s, s.code).forEach(function (e) { c.appendChild(e); });
    c.appendChild(h("div", { class: "dv-q" }, ["Where is it offered? ", h("span", { class: "req", text: "*" })]));
    s.places.forEach(function (p, j) { if (!p.status) p.status = "running"; c.appendChild(locBlock({ id: "add" + i + "-" + j }, p, true, function () { s.places.splice(j, 1); rerender(); })); });
    var more = h("button", { type: "button", class: "dv-link", text: "+ Add another place" });
    more.addEventListener("click", function () { s.places.push({ status: "running" }); rerender(); }); c.appendChild(more);
    var rm = h("button", { type: "button", class: "btn warn", text: "Remove this service" });
    rm.addEventListener("click", function () { ADDED.splice(i, 1); rerender(); });
    c.appendChild(h("div", { style: "margin-top:10px" }, [rm]));
    return c;
  }

  var body = h("div", {});
  root.appendChild(body);
  function rerender() {
    var y = window.scrollY, keep = { who: val("dvName"), role: val("dvRole"), comment: val("dvComment") };
    body.innerHTML = "";
    body.appendChild(h("div", { class: "card" }, [
      h("h2", { text: L.orgName }),
      h("p", { class: "lead", text: "These are the MHPSS services we found for your organisation in the response activity records. Please check them, so that people are only sent to services that really run." }),
      h("ol", { class: "dv-steps" }, [
        h("li", { class: "s1" }, [h("b", { class: "n", text: "1" }), h("strong", { text: "Check each service" }), h("span", { text: "Type, who it is for and who provides it" })]),
        h("li", { class: "s2" }, [h("b", { class: "n", text: "2" }), h("strong", { text: "Mark where it runs" }), h("span", { text: "Days, hours and phone" })]),
        h("li", { class: "s3" }, [h("b", { class: "n", text: "3" }), h("strong", { text: "Send" }), h("span", { text: "About 10 minutes" })])
      ]),
      h("p", { class: "help", text: "Nothing is published until the coordination team has checked your answers. Your answers are kept on this device while you fill in, so you can come back to this link." })
    ]));
    var n = 0, seen = {};
    (L.groups || []).concat([{ id: "none" }]).forEach(function (g) {
      var rows = L.rows.filter(function (r) { return !seen[r.id] && groupOf(r.main).id === g.id; });
      if (!rows.length) return;
      var gg = groupOf(rows[0].main);
      body.appendChild(paint(h("div", { class: "dv-sec" }, [h("b", { text: titleCase(gg.short) + (gg.msp ? " · " + gg.msp : "") }), h("small", { text: gg.title })]), rows[0].main));
      rows.forEach(function (r) { seen[r.id] = 1; body.appendChild(serviceCard(r, n++)); });
    });
    if (ADDED.length) body.appendChild(h("div", { class: "dv-sec", style: "--g:#27457f" }, [h("b", { text: "Services you added" })]));
    ADDED.forEach(function (s, i) { body.appendChild(addedCard(s, i)); });
    if (ADDED.length < 10) { var add = h("button", { type: "button", class: "btn ghost", text: "+ Add a service we missed" });
      add.addEventListener("click", function () { ADDED.push({ code: "", places: [{ status: "running" }] }); rerender(); }); body.appendChild(h("div", { class: "card" }, [add])); }
    var org = orgCard(); if (org) body.appendChild(org);
    var who = h("input", { type: "text", id: "dvName", maxlength: "120", autocomplete: "name" }); who.value = keep.who; who.addEventListener("input", saveDraft);
    var role = h("input", { type: "text", id: "dvRole", maxlength: "120", autocomplete: "organization-title" }); role.value = keep.role; role.addEventListener("input", saveDraft);
    var com = h("textarea", { id: "dvComment", maxlength: "2000", rows: "2" }); com.value = keep.comment; com.addEventListener("input", saveDraft);
    body.appendChild(h("div", { class: "card", id: "dv-who" }, [
      h("h2", { text: "Who is confirming" }),
      h("div", { class: "dv-grid" }, [h("label", {}, [h("span", { class: "dv-small", text: "Your name *" }), who]), h("label", {}, [h("span", { class: "dv-small", text: "Your role *" }), role])]),
      h("div", { class: "dv-q", text: "Anything else (optional)" }), com,
      h("p", { class: "help", text: "Your name and role are seen only by the coordination team and are never shown on the website." })
    ]));
    var send = h("button", { type: "button", class: "btn", id: "dvSend", text: "Send" });
    if (LOOK) send.disabled = true; else send.addEventListener("click", submit);
    body.appendChild(h("div", { class: "dv-sticky" }, [send, h("span", { class: "dv-note", id: "dvNote", "aria-live": "polite" })]));
    saveDraft();
    window.scrollTo(0, y);
  }

  // One card per organisation (Adib 5 Dec 2026): type of organisation, and whether staff or volunteers were
  // oriented in PFA (MSP 3.2). For coordination only; not shown on the website.
  function orgCard() {
    if (!L.orgQuestions) return null;
    var PT = L.providerTypes || PROVIDERS;
    if (ORG.type === undefined && L.providerType) ORG.type = L.providerType;
    var c = h("div", { class: "card", id: "dv-org" }, [h("h2", { text: "About your organisation" }),
      h("div", { class: "dv-q" }, ["Type of organisation ", h("span", { class: "req", text: "*" })]),
      chips(PT.map(function (x) { return x[1]; }), ORG.type ? pairLabel(PT, ORG.type) : "", false, function (v) { ORG.type = v ? pairCode(PT, v) : ""; rerender(); }),
      h("div", { class: "dv-q" }, ["Have your staff or volunteers been oriented in psychological first aid (PFA) or basic psychosocial support? ", h("span", { class: "req", text: "*" })]),
      pills("org-pfa", [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]], ORG.pfa, function (v) { ORG.pfa = v; rerender(); })]);
    if (ORG.pfa === "yes") c.appendChild(h("div", { class: "dv-grid" }, [
      h("label", {}, [h("span", { class: "dv-small", text: "Who ran the orientation? *" }), input(ORG, "pfaBy", { maxlength: "120", placeholder: "e.g. our own trainers, or the organisation that trained you" })]),
      h("label", {}, [h("span", { class: "dv-small", text: "Month of the most recent orientation" }), input(ORG, "pfaWhen", { maxlength: "40", placeholder: "e.g. October 2026" })])]));
    c.appendChild(h("p", { class: "help", text: "These two answers are for the coordination team and are not shown on the website." }));
    return c;
  }
  function placeOk(p, needLabel) {
    if (needLabel && !(p.label || "").trim()) return false;
    if (!p.status) return false;
    if (p.status === "running" && (!timeText(p) || (!(p.days || []).length && NODAYS.indexOf(p.time) < 0))) return false;
    if ((p.phone || "").trim() && !/^[0-9+()\/. -]{4,40}$/.test(p.phone.trim())) return false;
    return true;
  }
  function missing() {
    var m = [];
    L.rows.forEach(function (r) {
      var st = A[r.id] || {}, c = chosen(r, st);
      var ok = !!c && (METHOD.indexOf(c) < 0 || methodOk(st, c)) && (c !== OTHER || (st.other || "").trim()) && whoOk(st)
        && (r.locations || []).every(function (l) { return placeOk((st.loc || {})[l.id] || {}, false); })
        && (st.extra || []).every(function (p) { return placeOk(p, true); })
        && ((r.locations || []).length + (st.extra || []).length) > 0;
      if (!ok) m.push(r.id);
    });
    ADDED.forEach(function (s, i) {
      var ok = (s.activity || "").trim() && s.code && (METHOD.indexOf(s.code) < 0 || methodOk(s, s.code)) && (s.code !== OTHER || (s.other || "").trim()) && whoOk(s) && (s.places || []).length && s.places.every(function (p) { return placeOk(p, true); });
      if (!ok) m.push("add-" + i);
    });
    if (L.orgQuestions && (!ORG.type || !ORG.pfa || (ORG.pfa === "yes" && !(ORG.pfaBy || "").trim()))) m.push("org");
    if (val("dvName").length < 2 || val("dvRole").length < 2) m.push("who");
    return m;
  }
  function place(p, label) {
    var o = { status: p.status }; if (label) o.place = clean(label, 200);
    if (p.status === "running") { o.days = DAYS.filter(function (d) { return (p.days || []).indexOf(d) >= 0; }); o.time = timeText(p);
      o.hours = [dayText(p.days), o.time].filter(Boolean).join(" · ").slice(0, 120);
      if ((p.phone || "").trim()) { o.phone = clean(p.phone, 40); o.publishPhone = !!p.publishPhone; } }
    return o;
  }
  function who(o, st) { o.role = st.role || ""; o.groups = (st.groups || []).slice(0, 10);
    if (o.groups.indexOf("TG-OTH") >= 0) o.groupsOther = clean(st.groupsOther, 120);
    o.cadres = (st.cadres || []).slice(0, 12); }
  function record() {
    var answers = {};
    L.rows.forEach(function (r) {
      var st = A[r.id] || {}, o = { type: st.type || "other", code: chosen(r, st), places: {} };
      if (METHOD.indexOf(o.code) >= 0) o.method = methodText(st, o.code);
      if (o.code === OTHER) o.other = clean(st.other, 300);
      who(o, st);
      (r.locations || []).forEach(function (l) { o.places[l.id] = place(st.loc[l.id] || {}); });
      if ((st.extra || []).length) o.newPlaces = st.extra.map(function (p) { return place(p, p.label); });
      if ((st.comment || "").trim()) o.comment = clean(st.comment, 600);
      answers[r.id] = o;
    });
    if (L.orgQuestions) answers._org = { type: ORG.type || "", pfa: ORG.pfa || "", pfaBy: clean(ORG.pfaBy, 120), pfaWhen: clean(ORG.pfaWhen, 40) };
    var added = ADDED.map(function (s) { var o = { activity: clean(s.activity, 200), code: s.code, places: s.places.map(function (p) { return place(p, p.label); }) };
      if (METHOD.indexOf(s.code) >= 0) o.method = methodText(s, s.code); if (s.code === OTHER) o.other = clean(s.other, 300); who(o, s); return o; });
    var r = { token: TOKEN, orgId: L.orgId, round: L.round, answers: answers, name: clean(val("dvName"), 120), role: clean(val("dvRole"), 120),
      lang: document.documentElement.lang === "ne" ? "ne" : "en", clientId: rid(), ua: navigator.userAgent.slice(0, 200) };
    if (added.length) r.added = added;
    if (val("dvComment")) r.comment = clean(val("dvComment"), 2000);
    return { id: Date.now().toString(36) + "-" + rid(), data: r };
  }
  async function post(rec) {
    var f = {}; for (var k in rec.data) f[k] = enc(rec.data[k]);
    var res = await fetch(FS + ":commit?key=" + KEY, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ writes: [{ update: { name: PROJ + "/directory_validation_responses/" + rec.id, fields: f },
        updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }] }) });
    return res.status;
  }
  function outbox() { try { return JSON.parse(localStorage.getItem(OUT) || "[]"); } catch (e) { return []; } }
  function setOutbox(x) { try { localStorage.setItem(OUT, JSON.stringify(x)); } catch (e) {} }
  async function flush() {
    var q = outbox(); if (!q.length) return; var left = [];
    for (var i = 0; i < q.length; i++) { try { var st = await post(q[i]); if (st === 200 || st === 409 || st === 403) continue; left.push(q[i]); } catch (e) { left.push(q[i]); } }
    setOutbox(left); if (!left.length && status.dataset.state === "queued") done();
  }
  function done() {
    status.dataset.state = "sent";
    say("Thank you. Your answers have been received. The coordination team will check them and contact your organisation if anything is unclear. To correct something, change it below and send again: the latest answer counts.", "ok");
    status.focus();
  }
  async function submit() {
    if (busy) return;
    document.querySelectorAll(".dv-miss").forEach(function (e) { e.classList.remove("dv-miss"); });
    var m = missing(), note = document.getElementById("dvNote");
    if (m.length) {
      m.forEach(function (id) { var e = document.getElementById(id === "who" ? "dv-who" : "dv-" + id); if (e) e.classList.add("dv-miss"); });
      if (note) note.textContent = m.length + (m.length === 1 ? " part" : " parts") + " still to complete (marked in red)";
      var first = document.querySelector(".dv-miss"); if (first) first.scrollIntoView({ block: "center" });
      return;
    }
    if (note) note.textContent = "";
    busy = true; var rec = record(); say("Sending…", "info");
    try {
      var st = await post(rec);
      if (st === 200) done();
      else if (st >= 500 || st === 429) { setOutbox(outbox().concat([rec])); status.dataset.state = "queued"; say("No connection to the server right now. Your answers are kept on this device and will be sent when the connection returns. Please keep this page open or open the link again later.", "warn"); }
      else if (st === 403) say("This link is closed or has been replaced. Please contact the MHPSS coordination team.", "warn");
      else say("It could not be sent (" + st + "). Please check your answers and try again.", "warn");
    } catch (e) { setOutbox(outbox().concat([rec])); status.dataset.state = "queued"; say("No internet connection. Your answers are kept on this device and will be sent when the connection returns.", "warn"); }
    busy = false; status.scrollIntoView({ block: "center" }); status.focus();
  }

  async function load() {
    if (!/^[A-Za-z0-9_-]{32}$/.test(TOKEN)) return say("This link is not complete. Please open the full link you received from the MHPSS coordination team.", "warn");
    try {
      var res = await fetch(FS + "/directory_validation/" + TOKEN + "?key=" + KEY);
      if (res.status === 404 || res.status === 403) return say("This link is not valid or has been replaced. Please contact the MHPSS coordination team.", "warn");
      if (!res.ok) return say("The list could not be loaded (" + res.status + "). Please check the internet connection and reload the page.", "warn");
      var doc = await res.json(), f = doc.fields || {}; L = {}; for (var k in f) L[k] = dec(f[k]);
      if (L.methodCodes) METHOD = L.methodCodes; if (L.otherCode) OTHER = L.otherCode;
    } catch (e) { return say("The list could not be loaded. Please check the internet connection and reload the page.", "warn"); }
    if (!L.open) return say("This confirmation round is closed. Thank you. Please contact the MHPSS coordination team if something has changed.", "warn");
    var d = null; try { d = JSON.parse(localStorage.getItem(DRAFT) || "null"); if (d) { A = d.A || {}; ADDED = d.ADDED || []; ORG = d.ORG || {}; } } catch (e) {}
    status.classList.add("hidden");
    rerender();
    if (d) { [["dvName", d.who], ["dvRole", d.role], ["dvComment", d.comment]].forEach(function (p) { var e = document.getElementById(p[0]); if (e && p[1]) e.value = p[1]; }); saveDraft(); }
    if (L.test) say("Test link: answers sent from here are marked as a test and deleted by the coordination team.", "warn");
    if (LOOK) return say("Coordinator preview: this view does not mark the link as opened, and Send is turned off.", "warn");
    if (!L.openedAt) fetch(FS + ":commit?key=" + KEY, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ writes: [{ update: { name: PROJ + "/directory_validation/" + TOKEN, fields: {} }, updateMask: { fieldPaths: [] },
        updateTransforms: [{ fieldPath: "openedAt", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: true } }] }) }).catch(function () {});
  }
  window.addEventListener("online", flush); setInterval(flush, 60000); flush();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load); else load();
})();
