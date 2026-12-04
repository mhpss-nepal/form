#!/usr/bin/env python3
"""School status page as a second way in (owner decision, 3 Dec 2026).

Unity in Health may share either each school's own link (or QR code) or this one page: a nurse finds
the school and taps "Confirm this school", which opens the same pre-filled school form. Both ways stay."""
import unittest
from pathlib import Path

PAGE = (Path(__file__).resolve().parent / 'school-status.html').read_text(encoding='utf-8')


class SchoolStatusEntry(unittest.TestCase):
    def test_every_row_links_to_its_school_form(self):
        self.assertIn('href="school.html?s=\'+encodeURIComponent(i)+\'"', PAGE)
        self.assertIn("'Confirm this school'", PAGE)
        # 5 Dec 2026 (option B): a confirmed school is locked; its row no longer invites a second confirmation
        self.assertIn("'Already confirmed'", PAGE)
        self.assertNotIn("'Check again'", PAGE)

    def test_page_tells_nurses_what_to_do(self):
        self.assertIn('find your school and tap “Confirm this school”', PAGE)
        self.assertIn('both ways lead to the same form', PAGE)

    def test_still_no_contact_details(self):
        self.assertIn('It shows no contact details.', PAGE)


    def test_button_colours(self):
        # not yet confirmed = grey, confirmed = green (Adib, 3 Dec 2026)
        self.assertIn(".go{display:inline-block", PAGE)
        self.assertIn("background:#5f6b72", PAGE)
        self.assertIn(".go.again{background:#0f7a55", PAGE)

if __name__ == '__main__':
    unittest.main()
