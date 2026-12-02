/* Referral Directory — partner confirmation mode (Coordinator decision, 2 Dec 2026).
   Opens when the Referral Directory form is called with ?confirm=<token>. One link per organisation,
   sent by the coordination team. The page reads that organisation's proposed services from
   directory_validation/<token> (no contacts stored there) and sends the answers, create-only, to
   directory_validation_responses. No sign-in. Nothing is published until the hub coordinator approves.
   The 12 service codes come from the link itself (snapshot of hub codes.js DIRECTORY_SERVICES when the
   link was made). English for now; Nepali after native review. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search), TOKEN = q.get("confirm");
  if (TOKEN === null) return;
  var PROJ = "projects/mhpss-nepal-hub/databases/(default)/documents",
      FS = "https://firestore.googleapis.com/v1/" + PROJ,
      KEY = "AIzaSyBa0Z1SPwkP-vwA6-icqmC1gIfI0aLOaI8",
      OUT = "dv-outbox-v1", DRAFT = "dv-draft-v1:" + TOKEN,
      METHOD = ["7", "11", "12"],
      DELIVERY = [["atplace", "At the place (centre, facility, school)"], ["outreach", "Outreach (visits, camps, mobile team)"], ["remote", "Remote (telephone, helpline, online)"]],
      STILL = [["yes", "Yes"], ["no", "No longer"], ["unsure", "Not sure"]];
  var L = null, A = {}, ADDED = [], busy = false;
  document.documentElement.classList.add("confirm-mode");
  var css = document.createElement("style");
  css.textContent = [
    "html.confirm-mode #tab-form,html.confirm-mode #tab-about,html.confirm-mode #tab-dir,html.confirm-mode #tab-gaps,html.confirm-mode .tabs,html.confirm-mode header p{display:none!important}",
    "#tab-confirm{max-width:860px;margin:0 auto;padding:16px}",
    "#tab-confirm,#tab-confirm p,#tab-confirm .help,#tab-confirm .lead{text-align:left;hyphens:none}",
    ".dv-note{display:inline-block;margin-left:10px;font-size:13.5px;color:var(--danger)}",
    ".dv-row h3{margin:2px 0 6px;font-size:17px;color:var(--brand)}",
    ".dv-id{display:inline-block;font-size:12px;font-weight:700;color:var(--muted);background:var(--soft);border-radius:6px;padding:1px 7px}",
    ".dv-code{display:inline-block;margin:2px 6px 2px 0;padding:3px 9px;border-radius:999px;background:var(--soft);color:var(--brand);font-size:13px}",
    ".dv-code.main{background:var(--brand);color:#fff}",
    ".dv-q{margin:14px 0 4px;font-weight:600;font-size:14.5px}",
    ".dv-q .req{color:var(--danger)}",
    ".dv-row select,.dv-row input[type=text],.dv-row textarea,#tab-confirm input[type=text],#tab-confirm textarea,#tab-confirm select{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:#fff}",
    ".dv-also{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;margin-top:6px}",
    ".dv-also label{font-size:13.5px;display:flex;gap:6px;align-items:flex-start}",
    ".dv-sub{border-left:3px solid var(--soft);padding-left:12px;margin-top:8px}",
    ".dv-miss{outline:2px solid var(--danger);outline-offset:3px;border-radius:12px}",
    ".dv-sticky{position:sticky;bottom:0;background:var(--bg);padding:10px 0;z-index:5}",
    "#dvStatus:focus{outline:none}",
    "@media (max-width:520px){#tab-confirm{padding:10px}.pill label{padding:8px 11px}}"
  ].join("\n");
  document.head.appendChild(css);

  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "text") e.textContent = attrs[k]; else if (k === "html") e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); }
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
    if ("nullValue" in v) return null;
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
  function codeName(c) { var s = (L.codes || []).find(function (x) { return x.code === c; }); return s ? c + ". " + s.name : c; }
  function needsMethod(codes) { return codes.some(function (c) { return METHOD.indexOf(c) >= 0; }); }

  var root = h("section", { id: "tab-confirm" });
  var main = document.querySelector("main") || document.body;
  main.insertBefore(root, main.firstChild);
  var h1 = document.querySelector("header h1");
  if (h1) { h1.removeAttribute("data-i18n"); h1.textContent = "Referral Directory — confirm your organisation’s services"; }
  var status = h("div", { id: "dvStatus", class: "banner info", tabindex: "-1", role: "status", text: "Loading your organisation’s services…" });
  root.appendChild(status);
  function say(t, cls) { status.className = "banner " + (cls || "info"); status.textContent = t; status.classList.remove("hidden"); }

  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify({ A: A, ADDED: ADDED, who: val("dvName"), role: val("dvRole"), part5w: val("dvPart5w"), comment: val("dvComment") })); } catch (e) {} }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ""; }

  function pills(name, opts, cur, onpick) {
    var w = h("div", { class: "pill", role: "radiogroup" });
    opts.forEach(function (o) {
      var i = h("input", { type: "radio", name: name, value: o[0] }); if (cur === o[0]) i.checked = true;
      i.addEventListener("change", function () { onpick(o[0]); });
      w.appendChild(h("label", {}, [i, o[1]]));
    });
    return w;
  }
  function codeEditor(state, prefix) {
    var box = h("div", { class: "dv-sub" });
    var sel = h("select", { "aria-label": "Main service code" });
    sel.appendChild(h("option", { value: "", text: "Choose the main code…" }));
    L.codes.forEach(function (c) { var o = h("option", { value: c.code, text: c.code + ". " + c.name }); if (state.main === c.code) o.selected = true; sel.appendChild(o); });
    sel.addEventListener("change", function () { state.main = sel.value; state.also = (state.also || []).filter(function (x) { return x !== sel.value; }); rerender(); });
    box.appendChild(h("div", { class: "dv-q" }, ["Main service code ", h("span", { class: "req", text: "*" })]));
    box.appendChild(sel);
    var hint = (L.codes.find(function (c) { return c.code === state.main; }) || {}).covers;
    if (hint) box.appendChild(h("p", { class: "help", text: hint }));
    box.appendChild(h("div", { class: "dv-q", text: "Also covers (optional)" }));
    var g = h("div", { class: "dv-also" });
    L.codes.forEach(function (c) {
      if (c.code === state.main) return;
      var i = h("input", { type: "checkbox", value: c.code }); if ((state.also || []).indexOf(c.code) >= 0) i.checked = true;
      i.addEventListener("change", function () { state.also = Array.from(g.querySelectorAll("input:checked")).map(function (x) { return x.value; }); rerender(); });
      g.appendChild(h("label", {}, [i, c.code + ". " + c.name]));
    });
    box.appendChild(g);
    return box;
  }
  function deliveryBox(state) {
    var w = h("div", { class: "dv-also" });
    DELIVERY.forEach(function (d) {
      var i = h("input", { type: "checkbox", value: d[0] }); if ((state.delivery || []).indexOf(d[0]) >= 0) i.checked = true;
      i.addEventListener("change", function () { state.delivery = Array.from(w.querySelectorAll("input:checked")).map(function (x) { return x.value; }); saveDraft(); });
      w.appendChild(h("label", {}, [i, d[1]]));
    });
    return w;
  }
  function textInput(state, key, ph, max, area) {
    var e = h(area ? "textarea" : "input", area ? { maxlength: String(max), rows: "2", placeholder: ph } : { type: "text", maxlength: String(max), placeholder: ph });
    e.value = state[key] || "";
    e.addEventListener("input", function () { state[key] = e.value; saveDraft(); });
    return e;
  }
  function currentCodes(row, st) {
    if (st.codes === "change") return [st.main].concat(st.also || []).filter(Boolean);
    return [row.main].concat(row.also || []).filter(Boolean);
  }

  function rowCard(row) {
    var st = A[row.id] || (A[row.id] = { codes: row.main ? "" : "change", main: row.main || "", also: (row.also || []).slice() });
    var c = h("div", { class: "card dv-row", id: "dv-" + row.id });
    c.appendChild(h("span", { class: "dv-id", text: row.id }));
    c.appendChild(h("h3", { text: row.activity }));
    if (row.wording && row.wording !== "—") c.appendChild(h("p", { class: "help", text: "As written in the records: " + row.wording }));
    if (row.where) c.appendChild(h("p", { class: "help", text: "Where recorded: " + row.where }));
    var codes = h("p", {});
    if (row.main) { codes.appendChild(document.createTextNode("Proposed code: ")); codes.appendChild(h("span", { class: "dv-code main", text: codeName(row.main) }));
      (row.also || []).forEach(function (a) { codes.appendChild(h("span", { class: "dv-code", text: "also " + codeName(a) })); }); }
    else codes.appendChild(h("span", { class: "dv-code", text: "No code proposed — please choose one" }));
    c.appendChild(codes);
    if (row.basis) c.appendChild(h("p", { class: "help", text: "Why: " + row.basis }));
    c.appendChild(h("div", { class: "dv-q" }, ["Is this service still offered (December 2026)? ", h("span", { class: "req", text: "*" })]));
    c.appendChild(pills("still-" + row.id, STILL, st.still, function (v) { st.still = v; rerender(); }));
    if (st.still && st.still !== "no") {
      if (row.main) {
        c.appendChild(h("div", { class: "dv-q" }, ["Is the proposed code right? ", h("span", { class: "req", text: "*" })]));
        c.appendChild(pills("codes-" + row.id, [["agree", "Yes, agree"], ["change", "Change the code"]], st.codes, function (v) { st.codes = v; if (v === "change" && !st.main) st.main = row.main; rerender(); }));
      }
      if (st.codes === "change") c.appendChild(codeEditor(st));
      c.appendChild(h("div", { class: "dv-q" }, ["How is it delivered? ", h("span", { class: "req", text: "*" })]));
      c.appendChild(deliveryBox(st));
      if (needsMethod(currentCodes(row, st))) {
        c.appendChild(h("div", { class: "dv-q" }, ["Type or method of counselling or intervention ", h("span", { class: "req", text: "*" })]));
        c.appendChild(h("p", { class: "help", text: "For example individual, family or group counselling, PFA, Problem Management Plus (PM+). For a helpline, say what it offers, its hours and which networks can call it." }));
        c.appendChild(textInput(st, "method", "", 300));
      }
    }
    c.appendChild(h("div", { class: "dv-q", text: "Comment (optional)" }));
    c.appendChild(textInput(st, "comment", "Anything the coordination team should know", 600, true));
    return c;
  }
  function addedCard(st, i) {
    var c = h("div", { class: "card dv-row", id: "dv-add-" + i });
    c.appendChild(h("span", { class: "dv-id", text: "New service " + (i + 1) }));
    c.appendChild(h("div", { class: "dv-q" }, ["Service ", h("span", { class: "req", text: "*" })]));
    c.appendChild(textInput(st, "activity", "e.g. Group counselling for adolescents", 200));
    c.appendChild(codeEditor(st));
    c.appendChild(h("div", { class: "dv-q" }, ["Where (district and palika) ", h("span", { class: "req", text: "*" })]));
    c.appendChild(textInput(st, "where", "e.g. Nuwakot, Bidur Municipality", 300));
    c.appendChild(h("div", { class: "dv-q" }, ["How is it delivered? ", h("span", { class: "req", text: "*" })]));
    c.appendChild(deliveryBox(st));
    if (needsMethod([st.main].concat(st.also || []))) {
      c.appendChild(h("div", { class: "dv-q" }, ["Type or method of counselling or intervention ", h("span", { class: "req", text: "*" })]));
      c.appendChild(textInput(st, "method", "", 300));
    }
    c.appendChild(h("div", { class: "dv-q", text: "Comment (optional)" }));
    c.appendChild(textInput(st, "comment", "", 600, true));
    var rm = h("button", { type: "button", class: "btn warn", text: "Remove this service" });
    rm.addEventListener("click", function () { ADDED.splice(i, 1); rerender(); });
    c.appendChild(h("div", { style: "margin-top:10px" }, [rm]));
    return c;
  }

  var body = h("div", {});
  root.appendChild(body);
  function rerender() {
    var y = window.scrollY, keepWho = val("dvName"), keepRole = val("dvRole"), keep5 = val("dvPart5w"), keepC = val("dvComment");
    body.innerHTML = "";
    body.appendChild(h("div", { class: "card" }, [
      h("h2", { text: L.orgName }),
      h("p", { class: "lead", text: "These are the MHPSS services the coordination team found for your organisation in the EDCD activity records and other written sources, with a proposed service code. Please check each one. Nothing is published until the coordination team has reviewed your answers." }),
      h("p", { class: "help", text: "It takes about 10 minutes. Your answers are kept on this device while you fill in, so you can come back to this link. The codes follow the MHPSS service directory list of the IASC Minimum Service Package toolkit (Tool 3B), plus two Nepal additions: 11 PFA / basic psychosocial support and 12 psychosocial counselling." })
    ]));
    body.appendChild(h("h2", { style: "margin:18px 4px 8px;color:var(--brand)", text: "1. Services people can be referred to" }));
    L.rows.forEach(function (r) { body.appendChild(rowCard(r)); });
    body.appendChild(h("h2", { style: "margin:18px 4px 8px;color:var(--brand)", text: "2. Services we missed" }));
    ADDED.forEach(function (s, i) { body.appendChild(addedCard(s, i)); });
    if (ADDED.length < 10) { var add = h("button", { type: "button", class: "btn ghost", text: "+ Add a service that is not listed" });
      add.addEventListener("click", function () { ADDED.push({ main: "", also: [] }); rerender(); }); body.appendChild(h("div", { class: "card" }, [add])); }
    if ((L.part5w || []).length) {
      var ul = h("ul", { class: "help" }); L.part5w.forEach(function (p) { ul.appendChild(h("li", { text: p.activity + (p.where ? " — " + p.where : "") })); });
      body.appendChild(h("div", { class: "card" }, [
        h("h2", { text: "3. Recorded for reporting only" }),
        h("p", { class: "lead", text: "These activities are counted in 5W reporting but are not services a person can be referred to, so they are not proposed for the directory." }), ul,
        h("div", { class: "dv-q", text: "Should any of them be in the directory? Tell us which and why (optional)" }),
        (function () { var t = h("textarea", { id: "dvPart5w", maxlength: "2000", rows: "2" }); t.value = keep5; t.addEventListener("input", saveDraft); return t; })()
      ]));
    }
    var who = h("input", { type: "text", id: "dvName", maxlength: "120", autocomplete: "name" }); who.value = keepWho; who.addEventListener("input", saveDraft);
    var role = h("input", { type: "text", id: "dvRole", maxlength: "120", autocomplete: "organization-title" }); role.value = keepRole; role.addEventListener("input", saveDraft);
    var com = h("textarea", { id: "dvComment", maxlength: "2000", rows: "2" }); com.value = keepC; com.addEventListener("input", saveDraft);
    body.appendChild(h("div", { class: "card", id: "dv-who" }, [
      h("h2", { text: "4. Who is confirming" }),
      h("div", { class: "dv-q" }, ["Your name ", h("span", { class: "req", text: "*" })]), who,
      h("div", { class: "dv-q" }, ["Your role in the organisation ", h("span", { class: "req", text: "*" })]), role,
      h("div", { class: "dv-q", text: "Anything else (optional)" }), com,
      h("p", { class: "help", text: "Your name and role are seen only by the coordination team and are never shown on the website." })
    ]));
    var send = h("button", { type: "button", class: "btn", id: "dvSend", text: "Send confirmation" });
    send.addEventListener("click", submit);
    body.appendChild(h("div", { class: "dv-sticky" }, [send, h("span", { class: "dv-note", id: "dvNote", "aria-live": "polite" })]));
    saveDraft();
    window.scrollTo(0, y);
  }

  function missing() {
    var m = [];
    L.rows.forEach(function (r) {
      var st = A[r.id] || {};
      if (!st.still) return m.push(r.id);
      if (st.still === "no") return;
      if (r.main && !st.codes) return m.push(r.id);
      if (st.codes === "change" && !st.main) return m.push(r.id);
      if (!(st.delivery || []).length) return m.push(r.id);
      if (needsMethod(currentCodes(r, st)) && !(st.method || "").trim()) return m.push(r.id);
    });
    ADDED.forEach(function (s, i) {
      if (!(s.activity || "").trim() || !s.main || !(s.where || "").trim() || !(s.delivery || []).length || (needsMethod([s.main].concat(s.also || [])) && !(s.method || "").trim())) m.push("add-" + i);
    });
    if (val("dvName").length < 2 || val("dvRole").length < 2) m.push("who");
    return m;
  }
  function clean(s, n) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, n); }
  function record() {
    var answers = {};
    L.rows.forEach(function (r) {
      var st = A[r.id] || {}, o = { still: st.still || "" };
      if (st.still !== "no") {
        o.codes = r.main ? st.codes : "change";
        if (o.codes === "change") { o.main = st.main || ""; o.also = (st.also || []).slice(0, 12); }
        o.delivery = (st.delivery || []).slice(0, 3);
        if (needsMethod(currentCodes(r, st))) o.method = clean(st.method, 300);
      }
      if ((st.comment || "").trim()) o.comment = clean(st.comment, 600);
      answers[r.id] = o;
    });
    var added = ADDED.map(function (s) { var o = { activity: clean(s.activity, 200), main: s.main, also: (s.also || []).slice(0, 12), where: clean(s.where, 300), delivery: (s.delivery || []).slice(0, 3) };
      if (needsMethod([s.main].concat(s.also || []))) o.method = clean(s.method, 300); if ((s.comment || "").trim()) o.comment = clean(s.comment, 600); return o; });
    var r = { token: TOKEN, orgId: L.orgId, round: L.round, answers: answers, name: clean(val("dvName"), 120), role: clean(val("dvRole"), 120),
      lang: document.documentElement.lang === "ne" ? "ne" : "en", clientId: rid(), ua: navigator.userAgent.slice(0, 200) };
    if (added.length) r.added = added;
    if (val("dvPart5w")) r.part5w = clean(val("dvPart5w"), 2000);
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
    for (var i = 0; i < q.length; i++) { try { var st = await post(q[i]); if (st === 200 || st === 409) continue; if (st === 403) continue; left.push(q[i]); } catch (e) { left.push(q[i]); } }
    setOutbox(left); if (!left.length && status.dataset.state === "queued") done();
  }
  function done() {
    status.dataset.state = "sent";
    say("Thank you. Your confirmation has been received. The coordination team will review it and contact your organisation if anything is unclear. If you need to correct something, change it below and send again: the latest answer counts.", "ok");
    status.focus();
  }
  async function submit() {
    if (busy) return;
    document.querySelectorAll(".dv-miss").forEach(function (e) { e.classList.remove("dv-miss"); });
    var m = missing();
    if (m.length) {
      m.forEach(function (id) { var e = document.getElementById(id === "who" ? "dv-who" : "dv-" + id); if (e) e.classList.add("dv-miss"); });
      var note = document.getElementById("dvNote"); if (note) note.textContent = m.length + (m.length === 1 ? " item" : " items") + " still to complete (marked in red)";
      say("Please complete the marked items (" + m.map(function (x) { return x === "who" ? "who is confirming" : x.replace("add-", "new service "); }).join(", ") + ").", "warn");
      var first = document.querySelector(".dv-miss"); if (first) first.scrollIntoView({ block: "center" });
      return;
    }
    var nt = document.getElementById("dvNote"); if (nt) nt.textContent = "";
    busy = true; var rec = record(); say("Sending…", "info");
    try {
      var st = await post(rec);
      if (st === 200) done();
      else if (st >= 500 || st === 429) { setOutbox(outbox().concat([rec])); status.dataset.state = "queued"; say("No connection to the server right now. Your answers are kept on this device and will be sent when the connection returns. Please keep this page open or open the link again later.", "warn"); }
      else if (st === 403) say("This link is closed or has been replaced. Please contact the MHPSS coordination team.", "warn");
      else say("It could not be sent (" + st + "). Please check your answers and try again.", "warn");
    } catch (e) { setOutbox(outbox().concat([rec])); status.dataset.state = "queued"; say("No internet connection. Your answers are kept on this device and will be sent when the connection returns.", "warn"); }
    busy = false; status.focus();
  }

  async function load() {
    if (!/^[A-Za-z0-9_-]{32}$/.test(TOKEN)) return say("This link is not complete. Please open the full link you received from the MHPSS coordination team.", "warn");
    try {
      var res = await fetch(FS + "/directory_validation/" + TOKEN + "?key=" + KEY);
      if (res.status === 404 || res.status === 403) return say("This link is not valid or has been replaced. Please contact the MHPSS coordination team.", "warn");
      if (!res.ok) return say("The list could not be loaded (" + res.status + "). Please check the internet connection and reload the page.", "warn");
      var doc = await res.json(), f = doc.fields || {}; L = {}; for (var k in f) L[k] = dec(f[k]);
    } catch (e) { return say("The list could not be loaded. Please check the internet connection and reload the page.", "warn"); }
    if (!L.open) return say("This confirmation round is closed. Thank you. Please contact the MHPSS coordination team if something has changed.", "warn");
    try { var d = JSON.parse(localStorage.getItem(DRAFT) || "null"); if (d) { A = d.A || {}; ADDED = d.ADDED || []; } } catch (e) {}
    status.classList.add("hidden");
    rerender();
    if (d) { var set = function (id, v) { var e = document.getElementById(id); if (e && v) e.value = v; }; set("dvName", d.who); set("dvRole", d.role); set("dvPart5w", d.part5w); set("dvComment", d.comment); saveDraft(); }
    if (L.test) say("Test link: answers sent from here are marked as a test and deleted by the coordination team.", "warn");
    if (!L.openedAt) fetch(FS + ":commit?key=" + KEY, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ writes: [{ update: { name: PROJ + "/directory_validation/" + TOKEN, fields: {} }, updateMask: { fieldPaths: [] },
        updateTransforms: [{ fieldPath: "openedAt", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: true } }] }) }).catch(function () {});
  }
  window.addEventListener("online", flush); setInterval(flush, 60000); flush();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load); else load();
})();
