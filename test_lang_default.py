"""One language choice for website, dashboard and forms (owner decision, 5 Dec 2026).
No form page declares Nepali as its own default any more: a form opens in the language the person
chose last anywhere on the site (shared key mhpss-np-lang), and in English the first time."""
import pathlib, re, subprocess, unittest
ROOT = pathlib.Path(__file__).resolve().parent


class LangDefault(unittest.TestCase):
    def test_no_page_declares_nepali_default(self):
        out = subprocess.run(["git", "ls-files", "*.html"], cwd=ROOT, capture_output=True, text=True).stdout.split()
        for p in out:
            if p.startswith(("archive/", "drafts/", "review/")):
                continue
            with self.subTest(page=p):
                self.assertNotIn('data-i18n-default="ne"', (ROOT / p).read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
