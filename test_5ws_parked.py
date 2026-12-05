"""5Ws parked (owner decision 5 Dec 2026): only the signed-in system owner sees the 5Ws form.
Everyone else gets a neutral notice; the 5Ws card leaves the form door and the QR sheet; the cache
name moves so phones drop the old pages. The server refuses 5Ws to everyone but the owner."""
import re, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
def read(p): return (HERE / p).read_text(encoding="utf-8")


class FiveWsParked(unittest.TestCase):
    def test_form_starts_parked_and_only_the_owner_opens_it(self):
        s = read("5ws-report.html")
        head = s[:s.index("</head>")]
        self.assertIn('document.documentElement.classList.add("fw-parked")', head)   # parked before anything is drawn
        self.assertIn("html.fw-parked .wrap", head)
        self.assertIn('var OWN=["asroriadib@gmail.com","adib.asrori@who.int"]', s)
        self.assertIn('classList.toggle("fw-parked",p)', s)
        self.assertLess(s.index("current-auth.js"), s.index('classList.toggle("fw-parked"'))

    def test_notice_wording_is_the_approved_one(self):
        s = read("5ws-report.html")
        self.assertIn('data-i18n="parked5ws.h">This form is not open at the moment<', s)
        self.assertIn("Activity reporting for the flood response is done through the national 5W. "
                      "If you have questions, contact the MHPSS coordination team.", s)
        self.assertIn('href="index.html" data-i18n="parked5ws.toForms">Go to field forms<', s)
        # Nepali is a machine draft, marked as such for the shared engine
        self.assertRegex(s, r'var ne=\{"parked5ws\.h":"[^"]+","parked5ws\.p":"[^"]+","parked5ws\.toForms":"[^"]+"\}')
        self.assertIn("src.machine.push(k)", s)

    def test_no_5ws_card_on_the_door_or_the_qr_sheet(self):
        for page in ("index.html", "cards.html"):
            s = re.sub(r"<!--.*?-->", "", read(page), flags=re.S)
            self.assertNotIn("5ws-report.html", s, page)
            self.assertNotIn('data-qr="5ws"', s, page)

    def test_cache_name_moved(self):
        # at least the version that parked the 5Ws (later releases move it on)
        m = re.search(r'const CACHE = "mhpss-np-field-v(\d+)";', read("sw.js"))
        self.assertTrue(m and int(m.group(1)) >= 104)


if __name__ == "__main__":
    unittest.main()
