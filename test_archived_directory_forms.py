#!/usr/bin/env python3
"""September directory forms archived (owner decision, 4 Dec 2026, 18:38).

provider-register.html and service-point.html now show a notice only: no form, no sending path.
Their original content sits in archive/2026-12-form-direktori-lama/ as inert .txt files, byte-identical
to the pages on main before archiving (commit da60fd5, the last main that held them). The comparison
uses the recorded SHA-256 always, and git as well when that commit is available."""
import hashlib
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ARCH = ROOT / 'archive' / '2026-12-form-direktori-lama'
BEFORE = 'da60fd5'
ORIGINAL = {
    'provider-register.archived.html.txt': 'provider-register.html',
    'service-point.archived.html.txt': 'service-point.html',
    'directory-form.archived.js.txt': 'lib/directory-form.js',
}
SENDING = ('<form', 'directory-form.js', 'directory-api.js', 'current-auth.js', 'fb-config.js',
           '/intake', 'fetch(', 'localStorage', 'L1.')


class ArchivedDirectoryForms(unittest.TestCase):
    def test_old_addresses_show_a_notice_and_nothing_else(self):
        for page in ('provider-register.html', 'service-point.html'):
            html = (ROOT / page).read_text(encoding='utf-8')
            self.assertIn('This form is no longer in use', html, page)
            self.assertIn('Service Directory registrations are now handled by the coordination team.', html, page)
            self.assertIn('href="index.html"', html, page)
            for bad in SENDING:
                self.assertNotIn(bad, html, page + ': ' + bad)

    def test_archive_is_byte_identical_to_the_originals(self):
        readme = (ARCH / 'README.md').read_text(encoding='utf-8')
        have_git = subprocess.run(['git', '-C', str(ROOT), 'cat-file', '-e', BEFORE + '^{commit}'],
                                  capture_output=True).returncode == 0
        for archived, original in ORIGINAL.items():
            data = (ARCH / archived).read_bytes()
            self.assertIn(hashlib.sha256(data).hexdigest(), readme, archived)
            if have_git:
                old = subprocess.run(['git', '-C', str(ROOT), 'show', BEFORE + ':' + original],
                                     capture_output=True, check=True).stdout
                self.assertEqual(data, old, archived)

    def test_archived_script_is_gone_from_lib_and_from_the_qr_set(self):
        self.assertFalse((ROOT / 'lib' / 'directory-form.js').exists())
        qr = (ROOT / 'qr-trial.js').read_text(encoding='utf-8')
        self.assertNotIn('provider-register.html', qr)
        self.assertNotIn('service-point.html', qr)


if __name__ == '__main__':
    unittest.main()
