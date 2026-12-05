"""Workshop entry page archived (owner decision, 5 Dec 2026).

The page of the 24 Nov 2026 review workshop (no sign-in, write-only holding area, open until 30 Nov) is
archived in archive/2026-12-form-workshop-24nov/ as inert .txt files, byte-identical to main before
archiving (commit 75046e5). Its address shows a notice only: no form, no sending path. Entries already
sent stay on the server."""
import hashlib, pathlib, subprocess, unittest

HERE = pathlib.Path(__file__).resolve().parent
ARCH = HERE / "archive" / "2026-12-form-workshop-24nov"
BEFORE = "75046e5"
ORIGINAL = {"referral-directory-workshop.archived.html.txt": "preview/referral-directory-workshop.html",
            "workshop-send.archived.js.txt": "lib/workshop-send.js"}
SENDING = ("<form", "workshop-send.js", "form-send.js", "current-auth.js", "access-api.js", "fb-config.js",
           "/intake", "fetch(", "localStorage", "FORM_SEND")


class WorkshopPageArchived(unittest.TestCase):
    def test_old_address_shows_a_notice_and_nothing_else(self):
        html = (HERE / "preview" / "referral-directory-workshop.html").read_text(encoding="utf-8")
        self.assertIn("The workshop entry page is closed", html)
        self.assertIn('href="../index.html"', html)
        self.assertIn('content="noindex,nofollow"', html)
        for bad in SENDING:
            self.assertNotIn(bad, html, bad)

    def test_archive_is_byte_identical_to_the_originals(self):
        readme = (ARCH / "README.md").read_text(encoding="utf-8")
        have_git = subprocess.run(["git", "-C", str(HERE), "cat-file", "-e", BEFORE + "^{commit}"],
                                  capture_output=True).returncode == 0
        for archived, original in ORIGINAL.items():
            data = (ARCH / archived).read_bytes()
            self.assertIn(hashlib.sha256(data).hexdigest(), readme, archived)
            if have_git:
                old = subprocess.run(["git", "-C", str(HERE), "show", BEFORE + ":" + original],
                                     capture_output=True, check=True).stdout
                self.assertEqual(data, old, archived)

    def test_sender_is_gone_from_lib_and_from_the_offline_copy(self):
        self.assertFalse((HERE / "lib" / "workshop-send.js").exists())
        self.assertNotIn("workshop-send.js", (HERE / "sw.js").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
