"""A school Unity in Health has withdrawn (owner decision 8 Dec 2026): its link shows a notice instead of the form,
and the status page leaves it out of counts and lists until it is restored."""
import re,unittest
from pathlib import Path
H=Path(__file__).resolve().parent
P=(H/"school.html").read_text(encoding="utf-8");S=(H/"school-status.html").read_text(encoding="utf-8")
class T(unittest.TestCase):
    def test_link_page_notice(self):
        self.assertIn('id="withdrawn"',P);self.assertIn('/shn_withdrawn/',P)
        self.assertIn("f.withdrawn.booleanValue===true",P)
        self.assertIn("function outForm(){lockedId=active;",P)
        self.assertIn('outT:{en:"This school is not on the list at the moment."',P)
    def test_status_page_leaves_withdrawn_out(self):
        self.assertIn("const ALL=Object.assign({},SCHOOLS);",S)
        self.assertIn('FS.replace(/shn_status$/,"shn_withdrawn")',S)
        self.assertIn("Object.keys(ALL).forEach(k=>{if(!W[k])SCHOOLS[k]=ALL[k]})",S)
if __name__=="__main__":unittest.main()
