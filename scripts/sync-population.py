#!/usr/bin/env python3
"""Publish the synthetic population release (estimador-microsynthesis) to the website.

    ~/code/estimador-microsynthesis/.venv/bin/python scripts/sync-population.py
    ./scripts/sync-data.sh population          # same, through the sync entry point

The modelling repository hands over a contract-2.0 bundle (data release v1.1; v1.0.x
was contract 1.0, 107 MB, 24,737 approved query responses), a scorecard, parish
portraits, the Freguesia Misteriosa deck and a release package (docs 206 and 221 §13).
None of that can ship as it is: Azure Static Web Apps Free allows 250 MB and 15,000
files. This script:

1. verifies every input against the SHA-256 the handoff pins;
2. validates the bundle against contract 2.0 (no A/B/C grade: each parish answer carries
   its size band and its error, which must equal quality.csv's), recomputing each
   query_id from its query; a contract 1.0 bundle is refused;
3. writes compact, self-contained files under public/data/population/v<release>/:
   meta.json, places.json, national.json, parish/<code>.json, game/*, q/<x>.json,
   scorecard.json (verbatim), release.json and manifest.json, and drops every earlier
   release's data but its link lookup (q/), so its links open a "release replaced" page
   (DECISIONS §28);
4. rebuilds every one of the 24,737 responses from the files it wrote and deep-compares
   it with the bundle, so the site shows the responses as they are (handoff §3):
   nothing is recomputed, rounded or re-decided here.

Output is deterministic: running it twice on the same release changes no file.
It needs pyarrow (the microsynthesis virtualenv has it) for the anchor-point parquet.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import shutil
import sys
from collections import Counter, defaultdict
from pathlib import Path

# v1.2.0, contract 2.0 (DECISIONS §26-§28, doc 221 §12-§13): the "final3" site bundle of
# 15 December 2026 (estimador-microsynthesis dec827e7: final2's data bytes, corrected
# documents and column dictionary), landed by the launch thread in
# launch/v1.2-bundle/final3/. Full hashes. (v1.0.3, contract 1.0, was pinned from doc
# 206 §7: bundle 3a55f0a0..., checksums 0992bcfe..., model 062e2ad7...; this script no
# longer reads that shape.)
RELEASE = "1.2.0"
PUBLISHED: str | None = "2026-12-11"
CONTRACT = "2.0"

PINNED: dict[str, str | None] = {
    "bundle": "0eb7fbce216c48db7bf857d4c6d85a02d2979f04e5c9d50457c33aaa52b13f3d",
    "scorecard": "04412b38f80d3b735384db9be6c3f1da59a2efc4f79bd4d4699cff687cc3b008",
    "checksums": "fbdfc934dd8750ee2668ebe0cf7d939e839993334b70a38295219edbaf0f621b",
    "portrait_index": "6be497959536c1e15b9cb15a61b3b0e7d58429bcc67c0f69407f20184ac95728",
    "mystery_deck": "3b43a2f55a31a235463276163839f53e898e18dadd3c35e484af0ae96e25857d",
    "responses_index": "e9897bc115e07f5d8c75671c2b58c2e405cb4815310e542ade5f59b33f4b57a2",
    "bindings": "74e60ba8bb86ea6f88411e4a9e3f90b8bd0eeca56c58d314e798d6ad27b70a1a",
}
MODEL_SHA256: str | None = "d4eb4eb8f35fcff67a59c073e444f9431d8e3a2bad5423c034c87a97861ab210"

# Contract 2.0's size bands (the release ruler's, by INE residents) and the quality
# object's fields: anything else, a 1.0 grade above all, is refused.
SIZE_BANDS = ("lt_500", "500_2k", "2k_10k", "gt_10k")
QUALITY_FIELDS = {"decision", "size_band", "person_srmse_median", "reasons", "fallback_geography", "minimum_cell"}
# quality.csv (quality schema 2, doc 221 §3.1): what the sync reads, and what must be gone.
QUALITY_COLUMNS = {"freguesia", "municipio", "municipio_name", "census_population", "publication_population",
                   "n_households", "n_institutional_persons", "size_band", "size_band_label", "reliability_note_pt", "reliability_note_en",
                   "person_srmse_median", "worst_constraint", "worst_constraint_srmse", "published",
                   "suppression_reason"}
QUALITY_REMOVED = {"quality_tier", "fallback_geography"}

PARISH_COUNT = 3092
GAME_CHUNK = 32


def game_epoch() -> str:
    """Day 0 of Freguesia misteriosa: POPULATION_GAME_EPOCH in src/lib/config/population.ts.

    The site's launch day, not the release date, so the public's first game is N.º 1.
    Read from the TypeScript config so the two can never disagree (a vitest checks
    game/index.json against the constant too).
    """
    config = (WEB / "src/lib/config/population.ts").read_text(encoding="utf-8")
    match = re.search(r"export const POPULATION_GAME_EPOCH = '(\d{4}-\d{2}-\d{2})';", config)
    if not match:
        raise SystemExit("POPULATION_GAME_EPOCH not found in src/lib/config/population.ts")
    return match.group(1)

WEB = Path(__file__).resolve().parent.parent


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def canonical(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def query_id(query: dict) -> str:
    """The producer's recipe: filters sorted, canonical JSON, sha256, first 20 hex."""
    normal = dict(query)
    normal["filters"] = sorted(
        query["filters"], key=lambda f: (f["field"], f["operator"], tuple(f["values"]))
    )
    return "q1_" + hashlib.sha256(canonical(normal).encode("utf-8")).hexdigest()[:20]


def dump(path: Path, value) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text + "\n", encoding="utf-8")
    return hashlib.sha256((text + "\n").encode("utf-8")).hexdigest()


class Problems(list):
    def check(self, condition: bool, message: str) -> None:
        if not condition:
            self.append(message)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument(
        "--source",
        default=os.environ.get("MICROSYNTHESIS_DIR", str(Path.home() / "code/estimador-microsynthesis")),
        help="estimador-microsynthesis checkout",
    )
    parser.add_argument("--dest", default=str(WEB / "public/data/population" / f"v{RELEASE}"))
    parser.add_argument(
        "--game-epoch",
        default=None,
        help="day 0 of Freguesia misteriosa (YYYY-MM-DD); default POPULATION_GAME_EPOCH from src/lib/config/population.ts",
    )
    args = parser.parse_args()
    args.game_epoch = args.game_epoch or game_epoch()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.game_epoch):
        print(f"--game-epoch must be YYYY-MM-DD, not {args.game_epoch}", file=sys.stderr)
        return 1

    unpinned = [name for name, value in {"PUBLISHED": PUBLISHED, "MODEL_SHA256": MODEL_SHA256,
                                          **{f"PINNED[{k!r}]": v for k, v in PINNED.items()}}.items() if not value]
    if unpinned:
        print(f"the v{RELEASE} handoff is not pinned yet ({', '.join(unpinned)}): set them from the handoff "
              "doc before syncing; nothing was written", file=sys.stderr)
        return 1

    src = Path(args.source)
    public = src / "data/products/public"
    package = src / "data/products/release" / f"pt-synthpop-v{RELEASE}"
    paths = {
        "bundle": public / f"public_bundle_v{RELEASE}.json",
        "scorecard": public / f"scorecard_v{RELEASE}.json",
        "checksums": package / "checksums.sha256",
        "portrait_index": public / f"experiences_v{RELEASE}/portrait_index.json",
        "mystery_deck": public / f"experiences_v{RELEASE}/mystery_deck.json",
        "responses_index": public / f"responses_v{RELEASE}/index.json",
        "bindings": public / f"responses_v{RELEASE}/bindings.json",
    }
    problems = Problems()

    # ---- 1. the handoff hashes --------------------------------------------------
    source_hashes = {}
    for name, path in paths.items():
        if not path.exists():
            print(f"missing input: {path}", file=sys.stderr)
            return 1
        digest = sha256(path)
        source_hashes[name] = digest
        problems.check(digest.startswith(PINNED[name]), f"{name}: sha256 {digest} does not match the handoff ({PINNED[name]})")
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 1
    print("inputs match the handoff hashes")

    bundle = json.loads(paths["bundle"].read_text(encoding="utf-8"))
    index = json.loads(paths["responses_index"].read_text(encoding="utf-8"))
    bindings = json.loads(paths["bindings"].read_text(encoding="utf-8"))
    manifest_q = json.loads((src / "config/public/launch_queries_v12.json").read_text(encoding="utf-8"))
    scorecard_text = paths["scorecard"].read_text(encoding="utf-8")
    scorecard = json.loads(scorecard_text)
    portrait_index = json.loads(paths["portrait_index"].read_text(encoding="utf-8"))
    deck = json.loads(paths["mystery_deck"].read_text(encoding="utf-8"))
    metadata = json.loads((package / "metadata.json").read_text(encoding="utf-8"))
    glossary = json.loads((package / "public/reason_glossary.json").read_text(encoding="utf-8"))

    # ---- 2. contract validation ---------------------------------------------------
    if bundle.get("contract_version") != CONTRACT:
        # A 1.0 bundle is the graded v1.0.x shape: this site reads 2.0 only (DECISIONS §27).
        print(f"bundle contract_version is {bundle.get('contract_version')!r}, not {CONTRACT}: this site reads "
              "contract 2.0 (size band and error, no A/B/C grade); nothing was written", file=sys.stderr)
        return 1
    problems.check(bundle["release_version"] == RELEASE, "bundle release_version mismatch")
    problems.check(bundle["data_status"] == "release", "bundle is not release data")
    problems.check(scorecard.get("status") == "ok", "scorecard status is not ok")
    problems.check(metadata.get("release_ready") is True, "metadata.release_ready is not true")
    vintage = bundle["data_vintage"]

    responses = bundle["responses"]
    by_id = {r["query_id"]: r for r in responses}
    problems.check(len(by_id) == len(responses), "duplicate query ids in the bundle")
    key_of = {row["query_id"]: row["key"] for row in index["responses"]}
    problems.check(set(key_of) == set(by_id), "responses/index.json and the bundle disagree on query ids")
    surfaces = {s["surface"]: s["query_ids"] for s in bundle["surfaces"]}
    problems.check(set(surfaces) == {"story", "scorecard", "portrait", "game", "tabulator"}, "bundle surfaces are not the five contract surfaces")
    for surface, ids in surfaces.items():
        problems.check(sorted(ids) == sorted(bindings[surface]), f"bindings.json and the bundle disagree on surface {surface}")
        problems.check(all(i in by_id for i in ids), f"surface {surface} binds an unknown query id")

    templates = {q["key"]: q for q in manifest_q["queries"]}
    # v1.2: the manifest lists every template the release can carry, and the responses
    # index names the layers this bundle leaves out (`layers_not_shipped`). Those
    # templates are dropped here, in manifest order, so recipe_order is what ships.
    not_shipped = {key for keys in index.get("layers_not_shipped", {}).values() for key in keys}
    portrait_keys = [
        q["key"]
        for q in manifest_q["queries"]
        if q.get("geography_scope") == "all_freguesias" and q["key"] not in not_shipped
    ]
    if not_shipped:
        print(f"layers not shipped in this bundle: {sorted(not_shipped)}")

    provenance = responses[0]["provenance"]
    display = responses[0]["display"]
    constant_links = {k: v for k, v in responses[0]["links"].items() if k != "canonical_path"}
    minimum_cell = responses[0]["quality"]["minimum_cell"]
    problems.check(provenance["model_sha256"] == MODEL_SHA256, "provenance model_sha256 differs from the handoff")

    coordinates_seen: dict[str, set] = defaultdict(set)
    decisions = Counter()
    # Each parish's band and error, as its answers state them: every answer of a parish
    # must carry the same pair (they describe the parish), checked against quality.csv below.
    parish_quality: dict[str, tuple] = {}
    for r in responses:
        qid = r["query_id"]
        problems.check(query_id(r["query"]) == qid, f"{qid}: query_id does not hash from its query")
        problems.check(r["contract_version"] == CONTRACT and r["data_status"] == "release", f"{qid}: contract/status")
        problems.check(r["provenance"] == provenance, f"{qid}: provenance differs from the release provenance")
        problems.check(r["display"] == display, f"{qid}: display block differs")
        problems.check({k: v for k, v in r["links"].items() if k != "canonical_path"} == constant_links, f"{qid}: links differ")
        problems.check(r["links"]["canonical_path"] == f"/populacao/v/{RELEASE}/q/{qid}", f"{qid}: canonical_path")
        q = r["quality"]
        decisions[q["decision"]] += 1
        problems.check(q["minimum_cell"] == minimum_cell, f"{qid}: minimum_cell differs")
        problems.check(set(q) == QUALITY_FIELDS, f"{qid}: quality fields {sorted(set(q) ^ QUALITY_FIELDS)} are not contract 2.0's")
        geo = r["query"]["geography"]
        band, error = q.get("size_band"), q.get("person_srmse_median")
        if geo["level"] == "freguesia":
            problems.check(band in SIZE_BANDS, f"{qid}: size_band {band!r} is not one of the four")
            problems.check(error is None or (isinstance(error, (int, float)) and error >= 0), f"{qid}: person_srmse_median {error!r}")
            if q["decision"] == "publish":
                problems.check(error is not None, f"{qid}: a published parish answer carries its error")
            seen = parish_quality.setdefault(geo["code"], (band, error))
            problems.check(seen == (band, error), f"{qid}: size_band/person_srmse_median differ between the parish's answers")
        else:
            problems.check(band is None and error is None, f"{qid}: size_band and person_srmse_median are null outside a parish")
        if q["decision"] == "refuse":
            problems.check(r["cells"] == [], f"{qid}: refused response carries cells")
        if q["decision"] == "fallback":
            problems.check(r["resolved_geography"] == q["fallback_geography"], f"{qid}: fallback geography mismatch")
        if q["decision"] == "publish":
            problems.check(r["resolved_geography"] == r["query"]["geography"], f"{qid}: published geography mismatch")
        for cell in r["cells"]:
            problems.check(cell["count"] is None and cell["variation"] is None, f"{qid}: unexpected count/variation (R=1, shares only)")
            if cell["suppressed"]:
                problems.check(cell["share"] is None and cell["display_value"] == display["suppressed_label"]
                               and cell["suppression_reason"], f"{qid}: suppressed cell invariant")
            else:
                problems.check(isinstance(cell["share"], (int, float)) and cell["suppression_reason"] is None, f"{qid}: published cell invariant")
            for dim, value in cell["coordinates"].items():
                coordinates_seen[dim].add(value)
    if problems:
        print("\n".join(problems[:40]), file=sys.stderr)
        print(f"{len(problems)} contract problem(s)", file=sys.stderr)
        return 1
    print(f"contract {CONTRACT} valid: {len(responses)} responses, decisions {dict(decisions)}, minimum_cell {minimum_cell}")

    # ---- geography: names, municípios, anchor points -----------------------------
    atlas = json.loads((WEB / "scripts/data/caop-2021-places.json").read_text(encoding="utf-8"))
    quality_rows = {}
    with (package / "quality/quality.csv").open(encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        columns = set(reader.fieldnames or ())
        for row in reader:
            quality_rows[row["freguesia"]] = row
    schema = metadata.get("quality_schema") or {}
    if schema.get("version") != 2 or not QUALITY_COLUMNS <= columns or columns & QUALITY_REMOVED:
        print(f"quality.csv is not quality schema 2 (metadata quality_schema.version {schema.get('version')!r}; "
              f"missing {sorted(QUALITY_COLUMNS - columns)}; still carries {sorted(columns & QUALITY_REMOVED)})",
              file=sys.stderr)
        return 1
    bands_meta = {band["key"]: band for band in schema["size_bands"]}
    problems.check(set(bands_meta) == set(SIZE_BANDS), "metadata quality_schema.size_bands are not the four bands")

    def csv_error(row: dict):
        return float(row["person_srmse_median"]) if row["person_srmse_median"] != "" else None

    for code, row in quality_rows.items():
        problems.check(row["size_band"] in SIZE_BANDS, f"{code}: quality.csv size_band {row['size_band']!r}")
        problems.check(row["published"] in ("true", "false"), f"{code}: quality.csv published {row['published']!r}")
        band = bands_meta.get(row["size_band"], {})
        # The note is the band's, stated once in metadata and repeated on every row.
        problems.check(row["reliability_note_pt"] == band.get("note_pt") and row["reliability_note_en"] == band.get("note_en"),
                       f"{code}: reliability note differs from metadata quality_schema")
        if code in parish_quality:
            problems.check(parish_quality[code] == (row["size_band"], csv_error(row)),
                           f"{code}: answers say {parish_quality[code]}, quality.csv says {(row['size_band'], csv_error(row))}")

    import pyarrow.parquet as pq  # noqa: E402  (only needed here)

    anchors = {
        row["freguesia"]: row
        for row in pq.read_table(src / "data/interim/geo/freguesia_anchor_points_2021.parquet").to_pylist()
    }
    anchor_source = next(iter(anchors.values()))

    regions, municipalities, parish_meta = [], [], {}
    seen_regions = {}
    for m in atlas["municipalities"]:
        if m["regionId"] not in seen_regions:
            seen_regions[m["regionId"]] = m["region"]
            regions.append([m["regionId"], m["region"]])
        municipalities.append([m["code"], m["name"], m["regionId"]])
        for p in m["parishes"]:
            parish_meta[p["code"]] = {"name": p["name"], "municipality": m["code"], "region": m["regionId"]}
    muni_name = {code: name for code, name, _ in municipalities}

    problems.check(len(parish_meta) == PARISH_COUNT, f"atlas places has {len(parish_meta)} parishes")
    problems.check(set(parish_meta) == set(quality_rows), "atlas places and quality.csv disagree on parish codes")
    problems.check(set(parish_meta) == set(anchors), "atlas places and anchor points disagree on parish codes")
    # The release names municípios from INE's 2021 geography (CAOP 2024.1 before v1.0.2);
    # the site keeps the CAOP 2021 atlas names, which also tell the two Calhetas and the
    # two Lagoas apart. Codes must agree.
    name_notes = set()
    for code, row in quality_rows.items():
        problems.check(row["municipio"] == parish_meta[code]["municipality"] + "00", f"{code}: município code differs from the atlas")
        atlas_name = muni_name[parish_meta[code]["municipality"]]
        if row["municipio_name"] != atlas_name:
            name_notes.add(f"{row['municipio']}: release '{row['municipio_name']}', site '{atlas_name}'")
    renamed = sum(1 for c in parish_meta if anchors[c]["name"] != parish_meta[c]["name"])
    if problems:
        print("\n".join(problems[:40]), file=sys.stderr)
        return 1
    print(f"geography joined: {len(regions)} regions, {len(municipalities)} municípios, {len(parish_meta)} parishes "
          f"({renamed} parish names differ from the anchor file; the atlas names are used)")
    for note in sorted(name_notes):
        print(f"  município name kept from the atlas — {note}")

    # ---- 3. compact records ---------------------------------------------------------
    recipe_of = {}
    for qid, key in key_of.items():
        template = key.split("__")[0]
        recipe_of[qid] = template.removeprefix("portrait_")

    def compact(r: dict) -> dict:
        q = r["quality"]
        dims = r["query"]["dimensions"]
        cells = []
        for cell in r["cells"]:
            row = [[cell["coordinates"][d] for d in dims], cell["share"], cell["display_value"]]
            if cell["suppressed"]:
                row.append(cell["suppression_reason"])
            cells.append(row)
        # The band and the error are the parish's, stored once in its file (checked equal above).
        record = {
            "id": r["query_id"],
            "decision": q["decision"],
            "reasons": q["reasons"],
            "cells": cells,
        }
        if q["decision"] == "fallback":
            record["resolved"] = r["resolved_geography"]["code"]
        return record

    def rebuild(record: dict, recipe: dict, geography: dict, parish: tuple | None = None) -> dict:
        """Inverse of compact(): the exact contract-2.0 response (`parish` = its band and error)."""
        query = {
            "contract_version": CONTRACT,
            "release_version": RELEASE,
            "geography": geography,
            "unit": recipe["unit"],
            "dimensions": recipe["dimensions"],
            "filters": recipe["filters"],
            "measure": recipe["measure"],
            "normalization": recipe["normalization"],
        }
        fallback = None
        resolved = geography
        if record["decision"] == "fallback":
            fallback = {"level": "municipio", "code": record["resolved"], "name": None}
            resolved = fallback
        cells = []
        for row in record["cells"]:
            suppressed = len(row) > 3
            cells.append({
                "coordinates": dict(zip(recipe["dimensions"], row[0])),
                "count": None,
                "share": row[1],
                "display_value": row[2],
                "suppressed": suppressed,
                "suppression_reason": row[3] if suppressed else None,
                "variation": None,
            })
        return {
            "contract_version": CONTRACT,
            "data_status": "release",
            "query": query,
            "query_id": record["id"],
            "resolved_geography": resolved,
            "quality": {
                "decision": record["decision"],
                "size_band": parish[0] if parish else None,
                "person_srmse_median": parish[1] if parish else None,
                "reasons": record["reasons"],
                "fallback_geography": fallback,
                "minimum_cell": minimum_cell,
            },
            "display": display,
            "cells": cells,
            "provenance": provenance,
            "links": {"canonical_path": f"/populacao/v/{RELEASE}/q/{record['id']}", **constant_links},
        }

    # Each template's query comes from the pinned bundle itself, never from the
    # manifest in the producer's working tree (which may already describe the
    # next release). The manifest only supplies the order.
    queries_of: dict[str, list] = defaultdict(list)
    for r in responses:
        queries_of[recipe_of[r["query_id"]]].append(r["query"])
    surfaces_of = defaultdict(set)
    for surface, ids in surfaces.items():
        for qid in ids:
            surfaces_of[recipe_of[qid]].add(surface)
    recipes = {}
    for name, queries in sorted(queries_of.items()):
        shape = {k: queries[0][k] for k in ("unit", "dimensions", "filters", "measure", "normalization")}
        if any({k: q[k] for k in shape} != shape for q in queries):
            print(f"template {name}: responses disagree on the query shape", file=sys.stderr)
            return 1
        template = templates.get(name if name == "national_age" else f"portrait_{name}", {})
        if template and template["query"]["filters"] != shape["filters"]:
            print(f"  note: the producer's working-tree manifest has changed template {name} since this release; the bundle is used")
        recipes[name] = {**shape, "surfaces": sorted(surfaces_of[name])}
    recipe_order = [k.removeprefix("portrait_") for k in portrait_keys]
    if sorted(recipe_order) != sorted(n for n in recipes if n != "national_age"):
        print("the manifest's portrait templates differ from the bundle's", file=sys.stderr)
        return 1

    per_parish: dict[str, dict] = defaultdict(dict)
    caop_name = {}
    national = None
    for r in responses:
        recipe = recipe_of[r["query_id"]]
        geo = r["query"]["geography"]
        if geo["level"] == "national":
            national = {"code": "PT", "name": geo["name"], "recipe": recipe, "response": compact(r)}
            continue
        caop_name[geo["code"]] = geo["name"]
        per_parish[geo["code"]][recipe] = compact(r)

    problems.check(national is not None, "no national response")
    problems.check(set(per_parish) == set(parish_meta), "bundle parishes differ from the atlas parishes")
    problems.check(all(len(v) == len(recipe_order) for v in per_parish.values()), "a parish lacks one of the portrait recipes")

    status_of = {p["freguesia"]: p["status"] for p in portrait_index["portraits"]}
    # Private households and collective quarters residents (DECISIONS §65): quality.csv's
    # n_households counts every such resident as a household of one.
    collective_residents = sum(int(r["n_institutional_persons"]) for r in quality_rows.values())
    private_households = sum(int(r["n_households"]) for r in quality_rows.values()) - collective_residents
    problems.check(private_households == metadata["nucleus_derivation"]["private_households"],
                   f"private households {private_households} differ from metadata's {metadata['nucleus_derivation']['private_households']}")
    problems.check(private_households + collective_residents == scorecard["provenance"]["n_households"],
                   "private households plus collective residents differ from the scorecard's households")
    band_counts = Counter()
    for code, recs in per_parish.items():
        row = quality_rows[code]
        band_counts[row["size_band"]] += 1
        derived = "publish" if any(r["decision"] == "publish" for r in recs.values()) else "fallback"
        problems.check(status_of.get(code) == derived, f"{code}: portrait index status differs from the responses")
        for rec in recs.values():
            if rec["decision"] == "fallback":
                # Only a parish a draft floor withheld falls back, to its own município (doc 221 §4, §12).
                problems.check(row["published"] == "false" and rec["resolved"] == row["municipio"],
                               f"{code}: a fallback must be an unpublished parish answered by its own município")
    if problems:
        print("\n".join(problems[:40]), file=sys.stderr)
        return 1

    dest = Path(args.dest)
    if dest.exists():
        shutil.rmtree(dest)
    files: dict[str, str] = {}

    def write(rel: str, value) -> None:
        files[rel] = dump(dest / rel, value)

    region_name = {region_id: name for region_id, name in regions}
    for code in sorted(per_parish):
        row = quality_rows[code]
        meta_p = parish_meta[code]
        # The município whose figures the portrait shows: only when a response
        # actually fell back (v1.0.0). From v1.0.1 every parish answers itself.
        fallback_code = next((r["resolved"] for r in per_parish[code].values() if r["decision"] == "fallback"), None)
        band, error = parish_quality[code]
        write(f"parish/{code}.json", {
            "code": code,
            "caop_name": caop_name[code],
            # The parish's size band and error, as every one of its answers states them
            # (and quality.csv: checked equal in step 2). Stored once, not per answer.
            "size_band": band,
            "person_srmse_median": error,
            "status": status_of[code],
            "fallback": None if not fallback_code else {"code": fallback_code, "name": muni_name[fallback_code[:4]]},
            # Enough to draw the parish page's hero from this one file, before
            # places.json (every parish) arrives. Names are the atlas's (CAOP
            # 2021). census_population is INE's resident count (the size band's
            # basis); generated_households is the GENERATED population's PRIVATE
            # households, never INE's: from v1.2 (DECISIONS §65) every resident of a
            # collective quarters is a one-person row of the household file, so
            # n_households counts them too; the site prints private households
            # (n_households - n_institutional_persons) and those residents beside them;
            # publication_population is quality.csv's smaller of the generated and
            # INE counts, which from v1.1 decides nothing.
            "place": {
                "name": meta_p["name"],
                "municipality": meta_p["municipality"],
                "municipality_name": muni_name[meta_p["municipality"]],
                "region": meta_p["region"],
                "region_name": region_name[meta_p["region"]],
                "level": "p" if status_of[code] == "publish" else "f",
                "census_population": int(row["census_population"]),
                "generated_households": int(row["n_households"]) - int(row["n_institutional_persons"]),
                "collective_residents": int(row["n_institutional_persons"]),
                "publication_population": int(row["publication_population"]),
                # quality.csv's worst of the same 12 fitted person tables and its SRMSE
                # (release columns, verbatim; null when not scored). A code (e.g.
                # srmse_p_educ), labelled by the site, never shown raw.
                "worst_constraint": row["worst_constraint"] or None,
                "worst_constraint_srmse": float(row["worst_constraint_srmse"]) if row["worst_constraint_srmse"] else None,
            },
            "responses": {name: per_parish[code][name] for name in recipe_order},
        })

    write("national.json", national)

    # Round trip: every response rebuilt from what was just written equals the bundle.
    mismatches = 0
    for code in per_parish:
        record = json.loads((dest / f"parish/{code}.json").read_text(encoding="utf-8"))
        geography = {"level": "freguesia", "code": code, "name": record["caop_name"]}
        for name, rec in record["responses"].items():
            rebuilt = rebuild(rec, recipes[name], geography, (record["size_band"], record["person_srmse_median"]))
            if rebuilt != by_id[rec["id"]]:
                if mismatches < 3:
                    original = by_id[rec["id"]]
                    for key in original:
                        if rebuilt.get(key) != original[key]:
                            print(f"  round trip differs: {code} {name} .{key}: {json.dumps(rebuilt.get(key), ensure_ascii=False)[:300]} != {json.dumps(original[key], ensure_ascii=False)[:300]}", file=sys.stderr)
                mismatches += 1
    nat = json.loads((dest / "national.json").read_text(encoding="utf-8"))
    if rebuild(nat["response"], recipes[nat["recipe"]], {"level": "national", "code": "PT", "name": nat["name"]}) != by_id[nat["response"]["id"]]:
        mismatches += 1
    if mismatches:
        print(f"round trip failed for {mismatches} response(s)", file=sys.stderr)
        return 1
    print(f"round trip exact: {len(responses)} responses rebuilt from the written files")

    # ---- places: search, navigation, game guesses --------------------------------------
    parishes = []
    for code in sorted(parish_meta):
        meta_p, row, anchor = parish_meta[code], quality_rows[code], anchors[code]
        parishes.append([
            code,
            meta_p["name"],
            meta_p["municipality"],
            row["size_band"],
            "p" if status_of[code] == "publish" else "f",
            int(row["census_population"]),
            int(row["n_households"]) - int(row["n_institutional_persons"]),
            round(anchor["latitude"], 4),
            round(anchor["longitude"], 4),
            int(row["publication_population"]),
        ])
    write("places.json", {
        "release_version": RELEASE,
        "geography": {
            "vintage": anchor_source["source_vintage"],
            "source": anchor_source["source_name"],
            "source_url": anchor_source["source_url"],
            "license": anchor_source["source_license"],
            "license_url": anchor_source["source_license_url"],
            "points": "interior representative point (WGS84)",
        },
        "population_source": "INE, Censos 2021 (residentes)",
        # Not INE's: the generated population's private households (quality.csv
        # n_households less n_institutional_persons: from v1.2 each collective
        # quarters resident is a one-person row, DECISIONS §65).
        "households_source": "generated private households (synthetic population; residents of collective quarters are not counted)",
        "columns": ["code", "name", "municipality", "size_band", "level", "census_population", "generated_households", "lat", "lon", "publication_population"],
        "regions": regions,
        "municipalities": municipalities,
        "parishes": parishes,
    })

    # ---- Freguesia Misteriosa ------------------------------------------------------------
    problems.check(deck.get("schema") == "estimador-freguesia-misteriosa/v2", f"mystery deck schema {deck.get('schema')!r} is not v2")
    candidates = sorted(deck["candidates"], key=lambda c: c["daily_order"])
    problems.check([c["daily_order"] for c in candidates] == list(range(len(candidates))), "deck daily_order is not 0..n-1")
    problems.check([s["freguesia"] for s in deck["curation"]["schedule"]] == [c["freguesia"] for c in candidates[: len(deck["curation"]["schedule"])]],
                   "deck schedule is not the head of daily_order")
    for c in candidates:
        problems.check(status_of.get(c["freguesia"]) == "publish", f"deck candidate {c['freguesia']} is not a published parish")
        problems.check(c.get("size_band") == quality_rows[c["freguesia"]]["size_band"], f"deck candidate {c['freguesia']}: size_band differs from quality.csv")
        bound = set(surfaces["game"])
        problems.check(all(clue["query_id"] in bound for clue in c["clues"]), f"deck candidate {c['freguesia']} uses an unbound clue")
    if problems:
        print("\n".join(problems[:40]), file=sys.stderr)
        return 1
    chunks = (len(candidates) + GAME_CHUNK - 1) // GAME_CHUNK
    for n in range(chunks):
        entries = []
        for c in candidates[n * GAME_CHUNK:(n + 1) * GAME_CHUNK]:
            code = c["freguesia"]
            entries.append({
                "order": c["daily_order"],
                "code": code,
                "size_band": c["size_band"],
                "responses": {name: per_parish[code][name] for name in recipe_order},
            })
        write(f"game/chunk-{n:03d}.json", entries)
    write("game/index.json", {
        "schema": deck["schema"],
        "release_version": RELEASE,
        "epoch": args.game_epoch,
        "candidates": len(candidates),
        "chunk_size": GAME_CHUNK,
        "chunks": chunks,
        "eligible_size_bands": deck["selection"]["eligible_size_bands"],
        "curation_rule": deck["curation"]["rule"],
        "honesty": deck["honesty"],
        "geography": deck["geography_schema"],
    })

    # ---- permalink lookup: /populacao/v/<release>/q/<id> ------------------------------
    buckets: dict[str, dict] = defaultdict(dict)
    for qid, r in by_id.items():
        geo = r["query"]["geography"]
        buckets[qid[3]][qid] = [geo["code"], recipe_of[qid]]
    for bucket in sorted(buckets):
        write(f"q/{bucket}.json", dict(sorted(buckets[bucket].items())))

    # ---- replaced releases' links: /populacao/v/<old>/q/<old id> -----------------------
    # The package maps every answer of the release it replaces to the same question for
    # the same place in this one (public/permalink_map.json, matched by meaning). Each
    # old id is written with the place and question of its new answer, in the same shape
    # as q/, under replaced/v<old>/q/, so an old link opens a "release replaced" page
    # that links to the current answer. The old release's own folder is removed whole:
    # a release the site served never changes in place (scripts/check-published-data.mjs).
    permalink_map = json.loads((package / "public/permalink_map.json").read_text(encoding="utf-8"))
    problems.check(permalink_map.get("schema") == "pt-synthpop-permalink-map/1", "permalink map schema")
    problems.check(permalink_map.get("to_release") == RELEASE, "permalink map is not to this release")
    problems.check(not permalink_map.get("unmapped"), f"permalink map leaves {len(permalink_map.get('unmapped') or {})} old answers unmapped")
    old_release = permalink_map["from_release"]
    problems.check(re.fullmatch(r"\d+\.\d+\.\d+", old_release or "") is not None, f"permalink map from_release {old_release!r}")
    old_buckets: dict[str, dict] = defaultdict(dict)
    for old_id, new_id in permalink_map["map"].items():
        problems.check(re.fullmatch(r"q1_[A-Za-z0-9_-]+", old_id) is not None, f"permalink map old id {old_id!r}")
        if new_id not in by_id:
            problems.check(False, f"permalink map: {old_id} -> {new_id}, not an answer of this release")
            continue
        old_buckets[old_id[3]][old_id] = [by_id[new_id]["query"]["geography"]["code"], recipe_of[new_id]]
    if problems:
        print("\n".join(problems[:40]), file=sys.stderr)
        return 1
    for bucket in sorted(old_buckets):
        write(f"replaced/v{old_release}/q/{bucket}.json", dict(sorted(old_buckets[bucket].items())))
    print(f"replaced release v{old_release}: {len(permalink_map['map'])} old links mapped to this release's answers")

    # ---- scorecard verbatim, release package facts ------------------------------------
    (dest / "scorecard.json").write_text(scorecard_text, encoding="utf-8")
    files["scorecard.json"] = sha256(dest / "scorecard.json")

    package_files = []
    for line in paths["checksums"].read_text(encoding="utf-8").splitlines():
        digest, rel = line.split(None, 1)
        package_files.append({"path": rel, "bytes": (package / rel).stat().st_size, "sha256": digest})
    write("release.json", {
        "name": metadata["release_name"],
        "version": RELEASE,
        "published": PUBLISHED,
        "license": metadata["license"],
        "census_vintage": metadata["census_vintage"],
        "geography_vintage": metadata["geography_vintage"],
        "run_started": metadata["generated_at"],
        "engine": metadata["engine"],
        "model_version": metadata["model_version"],
        "model_sha256": metadata["model_sha256"],
        "code_commit": metadata["code_commit"],
        # metadata's counts verbatim (households = rows of the household file, a
        # collective quarters resident one row each from v1.2), plus the split.
        "counts": {**metadata["counts"], "private_households": private_households, "collective_residents": collective_residents},
        # What the quality file's columns mean (quality schema 2), verbatim: the size bands
        # with their notes and measured errors, the run-to-run spread, the one-run rule.
        "quality_schema": metadata["quality_schema"],
        "attribution": metadata["ine_attribution"],
        "column_dictionary": metadata["column_dictionary"],
        "label_maps": metadata["label_maps"],
        "checksums_sha256": source_hashes["checksums"],
        "package_bytes": sum(f["bytes"] for f in package_files) + paths["checksums"].stat().st_size,
        "files": package_files,
    })

    write("meta.json", {
        "schema": "estimador-population-web/v2",
        "release_version": RELEASE,
        "contract_version": CONTRACT,
        "data_status": "release",
        "data_vintage": vintage,
        "published": PUBLISHED,
        "provenance": provenance,
        "display": display,
        "links": constant_links,
        "minimum_cell": minimum_cell,
        "recipes": recipes,
        "recipe_order": recipe_order,
        "reasons": glossary,
        "honesty": {
            "portrait": portrait_index_honesty(src, recipe_order),
            "game": deck["honesty"],
        },
        "coordinates": {dim: sorted(values) for dim, values in sorted(coordinates_seen.items())},
        # Each band's note (the text every parish page shows), the error measured on its
        # parishes and the run-to-run spread, from metadata quality_schema.size_bands.
        "size_bands": {
            key: {
                "key": key,
                "label": bands_meta[key]["label"],
                "parishes": bands_meta[key]["parishes"],
                "note_pt": bands_meta[key]["note_pt"],
                "note_en": bands_meta[key]["note_en"],
                "person_srmse_median": bands_meta[key]["person_srmse_median"],
                "run_to_run_spread": bands_meta[key]["run_to_run_spread"],
            }
            for key in SIZE_BANDS
        },
        "one_run": schema["one_run"],
        "counts": {
            "persons": scorecard["provenance"]["n_persons"],
            # Private households (what the site's household questions count); the
            # collective quarters residents apart; the household file's rows.
            "households": private_households,
            "collective_residents": collective_residents,
            "household_rows": scorecard["provenance"]["n_households"],
            "parishes": PARISH_COUNT,
            "municipalities": len(municipalities),
            "size_bands": {key: band_counts.get(key, 0) for key in SIZE_BANDS},
            "decisions": dict(sorted(decisions.items())),
            "responses": len(responses),
            "suppressed_cells": sum(1 for r in responses for c in r["cells"] if c["suppressed"]),
        },
    })

    write("manifest.json", {
        "schema": "estimador-population-web-manifest/v1",
        "release_version": RELEASE,
        "contract_version": CONTRACT,
        "data_status": "release",
        "source": {name: digest for name, digest in sorted(source_hashes.items())},
        "files": dict(sorted(files.items())),
    })

    total = sum((dest / rel).stat().st_size for rel in files) + (dest / "manifest.json").stat().st_size
    print(f"wrote {len(files) + 1} files, {total / 1e6:.1f} MB, to {dest.relative_to(WEB)}")
    for line in drop_replaced_releases(dest):
        print(line)
    return 0


def drop_replaced_releases(dest: Path) -> list[str]:
    """Remove every earlier release's folder beside `dest`, whole.

    DECISIONS §28 (2026-10-13): the site serves one release. An earlier release's links
    are answered from this release's `replaced/v<old>/q/` (built from the package's
    permalink map), so nothing of the old folder is kept: a folder the live site served
    is never edited in place, only removed whole (scripts/check-published-data.mjs).
    """
    notes = []
    for old in sorted(dest.parent.glob("v*")):
        if old == dest or not old.is_dir() or not re.fullmatch(r"v\d+\.\d+\.\d+", old.name):
            continue
        shutil.rmtree(old)
        notes.append(f"removed {old.name} (its links are answered from v{RELEASE}/replaced/)")
    return notes


def portrait_index_honesty(src: Path, recipe_order: list[str]) -> dict:
    """The portrait honesty line, read from one portrait file (constant across all 3,092)."""
    first = next((src / f"data/products/public/experiences_v{RELEASE}/portraits").glob("*.json"))
    honesty = json.loads(first.read_text(encoding="utf-8"))["honesty"]
    return {"pt": honesty["message_pt"], "en": honesty["message_en"]}


if __name__ == "__main__":
    sys.exit(main())
