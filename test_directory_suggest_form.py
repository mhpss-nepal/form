"""Contact suggestion form (directory-suggest.html), locked 10 Dec 2026.
a. The 20 px size for the tick box must not reach the text box for a missing office or organisation
   (Adib, 10 Dec 06:43: the name box showed as a small square and could not be filled).
b. 'psychosocial' is one word, as in the IASC Guidelines (Adib, 10 Dec 06:34)."""
import re, unittest, pathlib
S = (pathlib.Path(__file__).resolve().parent / "directory-suggest.html").read_text(encoding="utf8")

class SuggestForm(unittest.TestCase):
    def test_a_tick_box_size_only_on_checkboxes(self):
        self.assertNotIn(".sg .it .top input{", S)
        self.assertIn(".sg .it .top input[type=checkbox]{width:20px", S)
        self.assertIn(".sg .it .top input.nm{display:block;width:100%", S)
        self.assertIn(".sg .it .lb{flex:1;min-width:0}", S)

    def test_b_psychosocial_one_word(self):
        self.assertEqual(re.findall(r"(?i)\bpsycho[ -]{1,2}social\b", S), [])

if __name__ == "__main__":
    unittest.main()
