#!/usr/bin/env python3
"""Progress tab on the school status page (Adib, 8 Dec 2026: option B, rings per district, MSP palette).

For Unity in Health to follow which schools still need a call. Counts, school names, palikas and
confirmation times only; the progress view never shows contact details. Also locks school shn-118
(Kamaladevi Secondary School, Belkotgadhi, reported missing by Unity in Health on 7 Dec 2026) in both pages."""
import json, re, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGE = (HERE / 'school-status.html').read_text(encoding='utf-8')
FORM = (HERE / 'school.html').read_text(encoding='utf-8')


def schools(t):
    k = 'const SCHOOLS='
    return json.JSONDecoder().raw_decode(t, t.index(k) + len(k))[0]


class Progress(unittest.TestCase):
    def test_tabs_and_direct_link(self):
        self.assertIn('id="tProg"', PAGE)
        self.assertIn('get("view")==="progress"', PAGE)
        self.assertIn('<section id="prog" hidden>', PAGE)

    def test_progress_shows_no_contacts(self):
        prog = PAGE[PAGE.index('function prog()'):PAGE.index('const show=')]
        for word in ('phone', 'tel:', 'email', 'name"'):
            self.assertNotIn(word, prog)
        self.assertIn('No contact details or names of people.', PAGE)

    def test_msp_palette_without_yellow(self):
        for c in ('#0A242D', '#41B7B2', '#CF5C4E', '#66AA6E', '#7C3781'):
            self.assertIn(c, PAGE)
        self.assertNotIn('#E5C158', PAGE.upper())

    def test_open_lists_survive_refresh(self):
        self.assertIn('details[open]', PAGE)
        self.assertIn('data-k=', PAGE)

    def test_school_118_in_both_pages(self):
        a, b = schools(PAGE), schools(FORM)
        self.assertEqual(a, b)
        self.assertEqual(len(a), 118)
        self.assertEqual(a['shn-118']['n'], 'Kamaladevi Secondary School')
        self.assertEqual(a['shn-118']['p'], 'Belkotgadhi')

    def test_copy_link_per_school(self):
        # 8 Dec 2026 (Adib): Unity in Health can copy a school's link to send to a staff member on WhatsApp
        self.assertIn('class="cp" data-i=', PAGE)
        self.assertIn('Copy link', PAGE)
        self.assertIn('new URL("school.html?s="+encodeURIComponent(i),location.href)', PAGE)
        self.assertIn('document.execCommand("copy")', PAGE)  # fallback without the clipboard API

    def test_find_tab_hero_is_rings(self):
        # 8 Dec 2026 (Adib): the boxes at the top of "Find your school" became rings (all schools + one per district)
        self.assertIn('ring("#66AA6E",n,ids.length,"All schools"', PAGE)
        self.assertNotIn('schools received</span>', PAGE)


if __name__ == '__main__':
    unittest.main()
