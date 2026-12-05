#!/usr/bin/env python3
"""Partner confirmation mode of the Referral Directory form (Coordinator decision, 2 Dec 2026).

One tool: the confirmation link is the directory form opened with ?confirm=<token>. Locks:
the form loads the module; the module only reads its own link document and writes create-only
answers (never reads other answers); the token is the 32-character form the rules accept;
a method is asked for codes 7, 11 and 12; per place: running, hours, phone with consent to publish; the page states that nothing is published before
review and that the name and role stay internal; the module is in the offline precache."""
import re, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
JS = (ROOT / 'lib' / 'directory-confirm.js').read_text(encoding='utf-8')
FORM = (ROOT / 'preview' / 'referral-directory.html').read_text(encoding='utf-8')
SW = (ROOT / 'sw.js').read_text(encoding='utf-8')


class Confirm(unittest.TestCase):
    def test_form_loads_the_module(self):
        self.assertRegex(FORM, r'<script src="\.\./lib/directory-confirm\.js\?v=\w+"></script>')
        self.assertRegex(SW, r'"lib/directory-confirm\.js\?v=\w+"')

    def test_only_inert_without_token(self):
        self.assertIn('if (TOKEN === null) return;', JS)

    def test_reads_own_link_writes_create_only(self):
        self.assertIn('"/directory_validation/" + TOKEN', JS)
        self.assertIn('"/directory_validation_responses/" + rec.id', JS)
        self.assertIn('currentDocument: { exists: false }', JS)
        self.assertNotRegex(JS, r'directory_validation_responses\?|runQuery|listDocuments')
        self.assertIn('/^[A-Za-z0-9_-]{32}$/', JS)

    def test_open_stamp_touches_only_openedAt(self):
        self.assertIn('updateMask: { fieldPaths: [] }', JS)
        self.assertIn('fieldPath: "openedAt"', JS)

    def test_method_for_7_11_12(self):
        self.assertIn('METHOD = ["7", "11", "12"]', JS)

    def test_reassurances_on_the_page(self):
        self.assertIn('Nothing is published until the coordination team has checked your answers', JS)
        self.assertIn('never shown on the website', JS)

    def test_simple_version_2dec2026(self):
        # Adib 2 Dec 2026: per place, still running or not, days and hours, referral phone (if any)
        # with permission to publish; type of service with agreed definition and MSP activity.
        self.assertIn('["running", "Still running"], ["stopped", "Stopped"], ["unsure", "Not sure"]', JS)
        self.assertIn('if (p.status === "running" && (!timeText(p) || (!(p.days || []).length && NODAYS.indexOf(p.time) < 0))) return false;', JS)
        self.assertIn('This number may be shown on the public directory', JS)
        self.assertIn('"MSP activity "', JS)
        self.assertNotRegex(JS, r'type: "email"')


    def test_other_needs_a_description(self):
        self.assertIn('(c !== OTHER || (st.other || "").trim())', JS)


    def test_clicks_not_typing_2dec2026(self):
        # Adib 2 Dec 2026: method, days and hours are chosen by clicking; Other opens a text field;
        # service cards and section bands carry the MSP group colours.
        self.assertIn('DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]', JS)
        self.assertIn('"When the team visits", "Other"]', JS)
        self.assertIn('chips(((L.methods || {})[c] || []).concat(["Other"])', JS)
        self.assertIn('function paint(el, c)', JS)
        self.assertIn('class: "dv-sec"', JS)


    def test_status_row_3dec2026(self):
        # Adib 3 Dec 2026: running green, stopped red, not sure yellow; the three choices sit
        # on the same row as the place name so the list of places stays short.
        self.assertIn('function statusPick(name, cur, onpick)', JS)
        self.assertIn('h("div", { class: "dv-lochead" }, [placeName(loc.label), pick])', JS)
        self.assertIn('".dv-st .s-running{--c:#2e7d32}"', JS)
        self.assertIn('".dv-st .s-stopped{--c:#c62828}"', JS)
        self.assertIn('background:#f5c542', JS)


    def test_titles_and_steps_3dec2026(self):
        # Adib 3 Dec 2026: titles with capitals; "Psychological First Aid (PFA)" written out with the
        # acronym everywhere; three larger, coloured, simpler step cards.
        self.assertIn('function titleCase(t)', JS)
        self.assertIn('"Psychological First Aid (PFA)"', JS)
        self.assertIn('h("h3", { text: titleCase(row.activity) })', JS)
        self.assertIn('text: pfa(x)', JS)
        for step in ('"Check each service"', '"Mark where it runs"', '"About 10 minutes"'):
            self.assertIn(step, JS)


    def test_role_and_groups_3dec2026(self):
        # Adib 3 Dec 2026 (Service Directory): per service, does it receive referrals or is it a first
        # contact that refers on, and who it is for (same TG-* codes as the full directory form). Both required.
        self.assertIn('ROLES = [["receives", "Yes, we receive referrals"], ["first", "No, we only refer people on"]]', JS)
        self.assertIn('["TG-COM", "Everyone in the area"]', JS)
        self.assertIn('function whoOk(st)', JS)
        self.assertIn('o.role = st.role || ""; o.groups =', JS)
        self.assertIn('&& whoOk(st)', JS)
        self.assertIn('&& whoOk(s)', JS)
        self.assertIn('"MHPSS Service Directory — check your services"', JS)
        self.assertNotIn('EDCD activity records', JS)  # partner-facing wording, 3 Dec 2026


    def test_colours_per_choice_3dec2026(self):
        # Adib 3 Dec 2026: each chip in a row has its own colour (Other grey); yes green, "choose another
        # type" orange, "only refer people on" red.
        self.assertIn('var CHIP_COLOURS = [', JS)
        self.assertIn('x === "Other" ? "#5f6b76"', JS)
        # Adib 3 Dec 2026 (correction): before choosing, a chip is outlined in its colour; chosen = filled.
        self.assertIn('border:1.5px solid var(--cc,#d6dde5)', JS)
        self.assertIn('var YN = { ok: "y-green", other: "y-orange", receives: "y-green", first: "y-red", yes: "y-green", no: "y-orange", unsure: "y-orange" };', JS)


    def test_coordinator_preview_3dec2026(self):
        # Adib 3 Dec 2026: the hub links page opens a link with &look=1; that view must not stamp openedAt,
        # keep a draft or send.
        self.assertIn('LOOK = q.get("look") === "1"', JS)
        self.assertIn('if (LOOK) return say("Coordinator preview', JS)
        self.assertLess(JS.index('if (LOOK) return say("Coordinator preview'), JS.index('if (!L.openedAt) fetch('))
        self.assertIn('if (LOOK) send.disabled = true; else send.addEventListener("click", submit);', JS)
        self.assertIn('function saveDraft() { if (LOOK) return;', JS)



class MspCard5Dec2026(unittest.TestCase):
    """Adib 5 Dec 2026: one code base (Toolkit Tool 4 keys), MSP numbers shown, PFA as a first contact point,
    who provides each service, one organisation card. Codes come from the link document; no rules change."""
    def test_codes_from_link(self):
        self.assertIn('if (L.methodCodes) METHOD = L.methodCodes; if (L.otherCode) OTHER = L.otherCode;', JS)
        self.assertIn('DRAFT = "dv-draft-v3:" + TOKEN', JS)
    def test_msp_shown_not_key(self):
        self.assertIn('s.badge || (s.show !== undefined ? (s.show || "–") : s.code)', JS)
        self.assertIn('var head = c.show !== undefined ? (c.show ? c.show + " · " : "") : c.code + ". ";', JS)
        self.assertIn('if (L.pickerHeadings && g.id !== lastG)', JS)
    def test_first_contact_row(self):
        self.assertIn('var fc = c === "FC", out;', JS)
        self.assertIn('if (fc) { st.role = "first";', JS)
        self.assertIn('whoFields(st, chosen(row, st) || row.main)', JS)
    def test_who_provides_it(self):
        self.assertIn('["CPSY", "Clinical psychologist"], ["PSY", "Psychologist"]', JS)
        self.assertIn('(st.cadres || []).length > 0', JS)
        self.assertIn('o.cadres = (st.cadres || []).slice(0, 12);', JS)
    def test_organisation_card(self):
        self.assertIn('function orgCard()', JS)
        self.assertIn('answers._org = { type: ORG.type || "", pfa: ORG.pfa || ""', JS)
        self.assertIn('These two answers are for the coordination team and are not shown on the website.', JS)
        self.assertIn('m.push("org")', JS)

if __name__ == '__main__':
    unittest.main()
