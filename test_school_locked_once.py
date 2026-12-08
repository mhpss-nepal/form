#!/usr/bin/env python3
"""One confirmation per school (owner decision 5 Dec 2026, option B; Firestore rules v14).
The status stamp names the confirmation written in the same commit (via), the page checks the public status before
showing the form and after a refusal, and the message points to channels already named on the page."""
import re
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGE = (HERE / 'school.html').read_text(encoding='utf-8')
STATUS = (HERE / 'school-status.html').read_text(encoding='utf-8')


class SchoolLockedOnce(unittest.TestCase):
    def test_status_write_points_to_its_confirmation(self):
        self.assertIn('fields:{event:S(EVENT),school:S(r.school),via:S(r.id)}', PAGE)
        self.assertIn('PROJ+"/shn_confirmations/"+r.id', PAGE)

    def test_page_checks_status_before_and_after_sending(self):
        self.assertIn('async function confirmed(id)', PAGE)
        self.assertIn('Promise.all([withdrawn(id),confirmed(id)]).then(([w,c])=>{if(active!==id)return;if(w)outForm();else if(c)lockForm()})', PAGE)   # 8 Dec 2026: withdrawn check beside it
        self.assertIn("else if(await confirmed(r.school))lockForm();else showStatus('failed','err')", PAGE)

    def test_locked_message_uses_only_contacts_already_on_the_page(self):
        # 5 Dec 2026 (coordinator): the locked notice is a bold line ("already") and a plain line
        # ("alreadyFix"); the channel is named in the second, so the check reads both.
        m = re.search(r'already:\{en:"([^"]+)"', PAGE)
        f = re.search(r'alreadyFix:\{en:"([^"]+)"', PAGE)
        self.assertIsNotNone(m)
        self.assertIsNotNone(f)
        text = m.group(1) + " " + f.group(1)
        self.assertIn('coordination team', text)
        self.assertIn('Unity in Health Nepal', text)
        self.assertIn('with Unity in Health Nepal', PAGE)     # the page header already names it
        self.assertIsNone(re.search(r'[0-9]{6,}|@', text))   # no invented phone number or email

    def test_switching_school_re_enables_the_form(self):
        self.assertIn("form.reset();form.querySelectorAll('input,select,button').forEach(x=>x.disabled=false);", PAGE)

    def test_status_page_offers_no_second_confirmation(self):
        self.assertIn("'Already confirmed'", STATUS)
        self.assertNotIn("'Check again'", STATUS)


if __name__ == '__main__':
    unittest.main()
