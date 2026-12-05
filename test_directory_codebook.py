"""The Referral Directory form uses the same cadre, age and target-group lists as the
5Ws form (agreed with EDCD, 17 Sep 2026). Lock that so the two cannot drift."""
import json, re, subprocess, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FORM = ROOT / 'preview' / 'referral-directory.html'
CODES = ROOT.parent / 'hub' / 'assets' / 'codes.js'


def codebook():
    js = ('global.window={};const fs=require("fs");eval(fs.readFileSync(process.argv[1],"utf8")+'
          '";console.log(JSON.stringify({c:CADRES.filter(x=>!x.retired).map(x=>x.code),'
          't:TARGET_GROUPS.filter(x=>!x.retired).map(x=>x.code)}))")')
    return json.loads(subprocess.check_output(['node', '-e', js, str(CODES)], text=True))


@unittest.skipUnless(CODES.exists(), 'hub repository not checked out beside form')
class DirectoryUsesTheFiveWsLists(unittest.TestCase):
    def setUp(self):
        self.html = FORM.read_text(encoding='utf-8')
        self.cb = codebook()

    def test_cadres_match_the_5ws_list(self):
        form = [c['c'] for c in json.loads(re.search(r'const CADRES = (\[.*?\]);', self.html).group(1))]
        self.assertEqual(form, self.cb['c'])
        self.assertNotIn('SPSC', form)

    def test_target_groups_match_the_5ws_list(self):
        form = [c['c'] for c in json.loads(re.search(r'const GROUPS = (\[.*?\]);', self.html).group(1))]
        self.assertEqual(form, self.cb['t'])

    def test_age_groups_match_the_5ws_form(self):
        self.assertEqual(re.findall(r'name="age" value="([^"]+)"', self.html), ['0-4', '5-9', '10-17', '18-59', '60+'])
        fivews = (ROOT / '5ws-report.html').read_text(encoding='utf-8')
        self.assertIn('0&ndash;4, 5&ndash;9, 10&ndash;17, 18&ndash;59, 60+', fivews)

    def test_delivery_mode_and_msp_block_present(self):
        self.assertEqual(re.findall(r'name="delivery" value="([^"]+)"', self.html), ['atplace', 'outreach', 'remote'])
        self.assertIn('For MSP mapping only', self.html)
        self.assertIn('Optional · CMC-Nepal mapping team', self.html)

    def test_no_field_is_asked_twice(self):
        # 19 Nov 2026 audit: one person field set, one delivery question, one access question, clients wording
        for gone in ('name="focalName"', 'name="acceptsRef"', 'value="outreach"><span><b>Outreach / home visit', 'Taking new people', 'Cost to the person', 'MISSING.map'):
            self.assertNotIn(gone, self.html)
        self.assertEqual(self.html.count('name="focalEmail"'), 1)
        self.assertIn('Accepting new clients now', self.html)


    def test_roles_needed_hides_roles_already_present(self):
        self.assertIn('$$("#missingRoles label.chk").forEach', self.html)
        self.assertIn('Roles already ticked in section 3 are not listed', self.html)


def directory_services():
    js = ('global.window={};eval(require("fs").readFileSync(process.argv[1],"utf8"));'
          'console.log(JSON.stringify(window.CODES.DIRECTORY_SERVICES||[]))')
    return json.loads(subprocess.check_output(['node', '-e', js, str(CODES)], text=True))


@unittest.skipUnless(CODES.exists(), 'hub repository not checked out beside form')
class DirectoryUsesTheCodebook(unittest.TestCase):
    """5 Dec 2026: the full form offers the services of the hub codebook (Toolkit Tool 4 keys), same order and
    names, MSP number shown, grouped by MSP block; methods for 24, 25, 28, 31; schema 0.3; 0.2 re-coded on edit."""
    def setUp(self):
        self.html = FORM.read_text(encoding='utf-8')
        self.cb = directory_services()

    def test_codes_match_the_codebook(self):
        form = re.findall(r'\{c:"(\d+)",g:"(\w+)",show:"([\d.]*)",n:"([^"]+)"', re.search(r'const SERVICES =(.*?)\];', self.html, re.S).group(1))
        self.assertEqual([(c, sh, n) for c, g, sh, n in form], [(x['code'], x['show'], x['name']) for x in self.cb])
        self.assertEqual([g for c, g, sh, n in form], [x['group'] for x in self.cb])

    def test_method_codes(self):
        self.assertIn('const METHOD_CODES=["24","25","28","31"]', self.html)
        self.assertIn('id="counsellingMethod" name="counsellingMethod" maxlength="300"', self.html)

    def test_role_and_schema(self):
        self.assertIn('name="role" value="first"', self.html)
        self.assertIn('val("role")', self.html)
        self.assertIn('r.schema="np-directory-0.3"', self.html)
        self.assertIn('const OLD_SVC={', self.html)
        self.assertNotIn('{c:"CMR"', self.html)


if __name__ == '__main__':
    unittest.main()
