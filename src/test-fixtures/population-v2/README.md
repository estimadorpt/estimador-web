# Population test fixtures, contract 2.0

The site reads the producer's public answer contract **2.0** (data release v1.1:
each parish carries its size band, its band's note and its error; no A/B/C grade;
DECISIONS §26–§27, doc 221 §12–§13 in estimador-microsynthesis). Until the v1.1
data is synced, the release under `public/data` is still v1.0.3 (contract 1.0),
which this code refuses. These fixtures let the quality tests run without it.
Nothing here is published, and none of these numbers is v1.1's.

- `contract/`: the producer's own contract fixtures, verbatim
  (estimador-microsynthesis `tests/fixtures/public_contract_v1/`, commit a3664d7):
  `portrait_publish.json`, `tiny_parish_fallback.json`, `unscored_refusal.json`
  and `surface_bundle.json` are 2.0 (`data_status: fixture`, release
  `0.9-fixture`); `legacy_1_0/portrait_publish.json` is a graded 1.0 answer, which
  the site must refuse.
- `web/`: compact web files in the 2.0 shape, written by this branch's
  `scripts/sync-population.py` from a rehearsal handoff built out of the published
  v1.0.3 handoff (`data_status: fixture`, `release_version: rehearsal`). The
  cells are v1.0.3's; the size band is set from INE's residents with the release
  ruler's bounds; the error is v1.0.3's `person_srmse_median` (a 13-column median,
  so illustrative only); the notes, the per-band medians and the run-to-run
  spread come from the producer's own packaging functions
  (`_reliability_notes`, `_quality_schema_record`), so they have the release's
  exact wording. Query ids are the rehearsal's (contract 2.0 hashes), not v1.1's.
  Parishes: 010103 and 010122 (2,000–10,000), 0302FA and 030857 (500–1,999),
  480107 (under 500; error 0), 142106 (over 10,000).
