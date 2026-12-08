#!/usr/bin/env python3
"""School page: the form is hidden until the school's status is known (5 Dec 2026, after a 2-second
slow-status measurement showed the form and Send for about 2 s before a locked school's notice).
Three outcomes are locked: status present -> locked notice; 404 or a failed check -> form (offline
answers still go to the outbox; the server rules decide); no answer within 6 s -> form."""
import re
import unittest
from pathlib import Path

PAGE = (Path(__file__).resolve().parent / 'school.html').read_text(encoding='utf-8')
SHOW = re.search(r'function showSchool\(id\)\{.*', PAGE).group(0)


class SchoolCheckBeforeForm(unittest.TestCase):
    def test_selection_hides_the_form_and_says_it_is_checking(self):
        self.assertIn("form.hidden=true;by('checking').hidden=false;", SHOW)
        self.assertNotIn("form.hidden=false", SHOW.split('function openForm')[0])
        self.assertIn('checking:{en:"Checking this school…",ne:"', PAGE)
        self.assertIn('id="checking"', PAGE)

    def test_status_present_locks(self):
        self.assertIn('if(res.status!==200)return false;', PAGE)
        # 8 Dec 2026: the withdrawn check runs beside the status check; a withdrawn school shows its notice
        self.assertIn('Promise.all([withdrawn(id),confirmed(id)]).then(([w,c])=>{if(active!==id)return;if(w)outForm();else if(c)lockForm()})', PAGE)
        self.assertIn("function lockForm(){lockedId=active;by('checking').hidden=true;", PAGE)
        self.assertIn('lockedId===id', PAGE)          # a locked school never reopens the form

    def test_not_found_or_failed_check_shows_the_form(self):
        # confirmed() answers false both for 404 and for a network error (catch), and the check
        # always ends by opening the form unless the school was locked
        self.assertRegex(PAGE, r'async function confirmed\(id\)\{try\{.*\}catch\(e\)\{return false\}\}')
        self.assertIn('.finally(()=>{clearTimeout(wait);openForm(id)})', PAGE)
        self.assertIn("openedId=id;by('checking').hidden=true;form.hidden=false;", PAGE)

    def test_no_answer_within_six_seconds_shows_the_form(self):
        self.assertIn('const CHECK_MS=6000;', PAGE)
        self.assertIn('const wait=setTimeout(()=>openForm(id),CHECK_MS);', PAGE)

    def test_sending_and_outbox_unchanged(self):
        self.assertIn("catch(e){save(load().concat([r]));showStatus('queued','')}", PAGE)
        self.assertIn("window.addEventListener('online',flush);setInterval(flush,60000);flush();", PAGE)


if __name__ == '__main__':
    unittest.main()
