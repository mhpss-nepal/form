#!/usr/bin/env python3
"""Offline install guard (QC 2 Dec 2026).

The service worker installs only if every PRECACHE entry answers. One missing
file and the phone has no offline copy at all, which field staff without
signal depend on. This test checks that each entry in sw.js exists in this
repository or, for ../hub/ entries, in the hub repository checked out beside it
(skipped when the hub is not there). Query strings such as ?v=20261125a are
cache keys only and are stripped before the check.
"""
import re, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HUB = ROOT.parent / "hub"


def entries():
    src = (ROOT / "sw.js").read_text(encoding="utf-8")
    block = re.search(r"const PRECACHE = \[(.*?)\];", src, re.S)
    assert block, "PRECACHE list not found in sw.js"
    return re.findall(r'"([^"]+)"', block.group(1))


class Precache(unittest.TestCase):
    def test_list_is_not_empty(self):
        self.assertGreater(len(entries()), 10)

    def test_every_form_entry_exists(self):
        missing = []
        for e in entries():
            path = e.split("?")[0].split("#")[0]
            if path in ("./", ""):
                path = "index.html"
            if path.startswith("../hub/"):
                continue
            if not (ROOT / path).is_file():
                missing.append(e)
        self.assertEqual(missing, [])

    @unittest.skipUnless(HUB.is_dir(), "hub repository not checked out beside form")
    def test_every_hub_entry_exists(self):
        missing = [e for e in entries() if e.startswith("../hub/")
                   and not (HUB / e[len("../hub/"):].split("?")[0]).is_file()]
        self.assertEqual(missing, [])


if __name__ == "__main__":
    unittest.main()
