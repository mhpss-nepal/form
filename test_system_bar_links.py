#!/usr/bin/env python3
"""Field-form pages share the one system bar and name one way out (29 Nov 2026).

The bar itself lives in the hub repository (hub/assets/system-bar.js) and is
tested there with a browser (hub/test_system_bar.py). This file keeps the
form side honest without the hub checked out:

  * every field-form page loads ../hub/assets/system-bar.js as the first
    script in <body>, after the skip link;
  * the forms that keep no draft on the phone ask before leaving
    (data-guard="#f"); the ones that keep drafts do not;
  * form headers no longer carry their own "Dashboard" / "Back to Home"
    links (the bar is the way to the dashboard and the website), and the way
    back to the list is always "All forms" to index.html;
  * the offline copy (service worker) holds the bar.

    python3 -m unittest -v test_system_bar_links.py
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PAGES = ["index.html", "5ws-report.html", "training-report.html", "service-point.html",
         "provider-register.html", "cards.html", "phq9.html", "selfreport.html",
         "preview/referral-directory.html", "preview/grief-early-assessment.html",
         "preview/referral-directory-workshop.html"]
GUARDED = {"training-report.html", "preview/referral-directory.html",
           "preview/grief-early-assessment.html"}  # 5 Dec 2026: the workshop page is a notice now, with no form to guard


def first_body_script(html):
    m = re.search(r"<body[^>]*>", html)
    rest = html[m.end():]
    rest = re.sub(r"^\s*<a class=\"(?:skip|a11y-skip)[^\"]*\"[^>]*>[^<]*</a>", "", rest)
    rest = re.sub(r"^\s*(<!--.*?-->\s*)*", "", rest, flags=re.S)
    s = re.match(r"<script src=\"([^\"]+)\"([^>]*)></script>", rest)
    return (s.group(1) + s.group(2)) if s else None


class SystemBarLinks(unittest.TestCase):
    def test_every_page_loads_the_shared_bar_first(self):
        for p in PAGES:
            with self.subTest(page=p):
                up = "../../" if p.startswith("preview/") else "../"
                want = up + "hub/assets/system-bar.js" + (' data-guard="#f"' if p in GUARDED else "")
                self.assertEqual(first_body_script((ROOT / p).read_text(encoding="utf-8")), want)

    def test_one_way_out_in_the_headers(self):
        for p in PAGES:
            with self.subTest(page=p):
                s = (ROOT / p).read_text(encoding="utf-8")
                self.assertNotIn("Back to Home", s)
                self.assertNotRegex(s, r'<a href="\.\./hub/"')
                self.assertNotIn('href="all-forms.html"', s)
                for a in re.findall(r'<a href="index\.html"[^>]*>([^<]*)</a>', s):
                    self.assertEqual(a, "All forms")

    def test_offline_copy_holds_the_bar(self):
        sw = (ROOT / "sw.js").read_text(encoding="utf-8")
        self.assertIn('"../hub/assets/system-bar.js"', sw)


if __name__ == "__main__":
    unittest.main()
