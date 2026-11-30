"""Locks decisions Q2A and Q4 of 30 Nov 2026 on the Grief Early Assessment form.

A name and phone number are read only by the recording organisation and the system administrators;
the coordination team sees totals. The person hears this before agreeing (consent.grief.script.03),
the worker reads it above the name field (consent.grief.staffNote), and the form never takes a GPS
position. consent.* keys are never machine-translated, so they carry no Nepali until a native
reviewer supplies it.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FORM = (ROOT / 'preview' / 'grief-early-assessment.html').read_text(encoding='utf-8')
STRINGS = ROOT.parent / 'hub' / 'assets' / 'i18n-strings.js'


class GriefIdentifierNotice(unittest.TestCase):
    def test_spoken_line_on_who_sees_and_deletion(self):
        i02 = FORM.index('data-i18n="consent.grief.script.02"')
        i03 = FORM.index('data-i18n="consent.grief.script.03"')
        self.assertLess(i02, i03)
        self.assertLess(i03, FORM.index('name="consent" value="yes"'))  # heard before agreeing
        self.assertIn('only our organisation can see them', FORM)
        self.assertIn('deleted when the follow-up is finished', FORM)

    def test_staff_note_names_organisation_and_administrators_only(self):
        self.assertIn('data-i18n="consent.grief.staffNote"', FORM)
        self.assertIn('Only your organisation and the system administrators can see them', FORM)
        self.assertIn('the coordination team sees totals only', FORM)
        self.assertNotIn('coordination team can also see them', FORM)
        self.assertNotIn('data-i18n="grief.029"', FORM)

    def test_no_gps_on_the_grief_form(self):
        for token in ('geolocation', 'getCurrentPosition', 'watchPosition'):
            self.assertNotIn(token, FORM, token)

    @unittest.skipUnless(STRINGS.exists(), 'sibling hub repository not checked out')
    def test_new_consent_keys_are_english_only(self):
        s = STRINGS.read_text(encoding='utf-8')
        for key in ('consent.grief.script.03', 'consent.grief.staffNote'):
            self.assertEqual(len(re.findall(r'"%s":' % re.escape(key), s)), 1, key)


if __name__ == '__main__':
    unittest.main()
