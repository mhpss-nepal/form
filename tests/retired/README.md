# Retired tests (QC 2 Dec 2026)

Moved here, not deleted, so the history stays readable. The QC workflow does not run this folder.

| Test | Why retired |
|---|---|
| test_branch_union_reconciliation.py | Expects `referral.html`, which the two-doors layout (19 Nov 2026) no longer has, and reads precache entries without stripping `?v=`. The offline precache is now guarded by `test_sw_precache_exists.py`. |
| test_directory_correction.py, test_trial_scope.py | Byte locks against October commits; every planned change since (shared system bar, home navigation) breaks them. |
| test_preview_isolation.py | Locks preview routes through `preview.html?preview_form=...`; the referral cards now open `review/contact.html` directly (commit 64ffab3). |

Open point found while retiring (not a regression, older than 19 Nov): `training-report.html` opens in
Nepali by default; check in the next Nepali review round that every key on it has a Nepali string.
