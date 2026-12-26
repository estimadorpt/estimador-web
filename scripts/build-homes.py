#!/usr/bin/env python3
"""
Writes `public/data/homes/homes-v<release>.json`, the counts behind /populacao/casas: how many of the
synthetic population's private households, in each municipality, have each combination of the facts
the page asks about ("someone under 12", "every adult works away from home", "rented"...).

    python3 scripts/build-homes.py <folder with the release's parquet files> [--check]

The folder holds `persons.parquet` and `households.parquet` as published on GitHub (the names may
carry the release's `pt-synthpop-v…-` prefix). Needs duckdb. Deterministic: the same files give the
same bytes, and `--check` compares instead of writing.

Every fact is one bit (`FACTS`; the site reads them by name, `src/lib/homes/question.ts`). `kinds`
lists the combinations that exist, the commonest first. A municipality is its code, its name, the
steps from one of its kinds to the next (the first from -1), and how many homes it has of each. Its
homes add up to all of its private households, so every figure on the page is a sum of these counts
over a stated base.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / 'src/lib/config/population.ts'

# Codes of the release's `label_maps`: employment 11 employed, 12 unemployed; income source 2 pension;
# work_location_type 1 at home, 4 another municipality; industry I hotels, restaurants and similar;
# tenure 1 owned, 3 rented; accessibility 2 the building cannot be entered in a wheelchair.
FACTS: list[tuple[str, str]] = [
    ('kid12', 'bool_or(p.age < 12)'),
    ('kid18', 'bool_or(p.age < 18)'),
    ('oneAdult', 'count(*) filter (p.age >= 18) = 1'),
    ('young', 'bool_or(p.age between 25 and 34)'),
    ('old65', 'bool_or(p.age >= 65)'),
    ('old75', 'bool_or(p.age >= 75)'),
    ('alone', 'count(*) = 1'),
    ('worker', "bool_or(p.job = '11')"),
    # Every adult is employed and none of them works at home. "No fixed place" is away from home.
    ('allAway', "count(*) filter (p.age >= 18) > 0 and bool_and(p.age < 18 or (p.job = '11' and p.place is distinct from '1'))"),
    ('otherTown', "bool_or(p.job = '11' and p.place = '4')"),
    ('jobless', "bool_or(p.job = '12')"),
    ('hotels', "count(*) filter (p.job = '11') > 0 and bool_and(p.job is distinct from '11' or p.industry is not distinct from 'I')"),
    ('pension', "bool_or(p.income = '2')"),
    ('all65', 'min(p.age) >= 65'),
    ('youngWithParent', 'bool_or(p.age between 25 and 34 and p.parent)'),
    ('owned', "any_value(h.tenure) = '1'"),
    ('rented', "any_value(h.tenure) = '3'"),
    ('noAccess', "any_value(h.access) = '2'"),
]


def source(folder: Path, name: str) -> str:
    found = [f for f in sorted(folder.glob(f'*{name}.parquet')) if 'layer' not in f.name]
    if len(found) != 1:
        raise SystemExit(f'expected one *{name}.parquet in {folder}, found {len(found)}')
    return str(found[0])


def build(folder: Path) -> str:
    release = re.search(r"POPULATION_RELEASE = '([^']+)'", CONFIG.read_text(encoding='utf-8')).group(1)
    db = duckdb.connect()
    db.execute(f"""
        create view p as select freguesia, synthetic_hh_id as id, municipio, municipio_name, age,
            employment_status_code as job, work_location_type as place, industry_section as industry,
            income_source_code as income, parent_a_index is not null or parent_b_index is not null as parent
        from read_parquet('{source(folder, 'persons')}') where is_institutional = 0;
        create view h as select freguesia, synthetic_hh_id as id, hh_tenure_code as tenure, accessibility_code as access
        from read_parquet('{source(folder, 'households')}') where is_institutional = 0;
    """)
    mask = ' + '.join(f'(coalesce({sql}, false))::int * {1 << i}' for i, (_, sql) in enumerate(FACTS))
    rows = db.execute(f"""
        with home as (
            select any_value(p.municipio)[1:4] as code, any_value(p.municipio_name) as name, {mask} as mask
            from p join h using (freguesia, id) group by freguesia, id
        )
        select code, any_value(name), mask, count(*) from home group by code, mask order by code, mask
    """).fetchall()
    places: dict[str, tuple[str, dict[int, int]]] = {}
    total: Counter[int] = Counter()
    for code, name, bits, homes in rows:
        places.setdefault(code, (name, {}))[1][int(bits)] = int(homes)
        total[int(bits)] += int(homes)
    listed = db.execute('select count(*) from h').fetchone()[0]
    if total.total() != listed:
        raise SystemExit(f'{total.total()} homes counted, {listed} in the release')
    kinds = sorted(total, key=lambda bits: (-total[bits], bits))
    rank = {bits: i for i, bits in enumerate(kinds)}
    lines = []
    for code, (name, homes) in places.items():
        name = name.replace('(R.A.A.)', '(Açores)').replace('(R.A.M.)', '(Madeira)')
        have = sorted((rank[bits], n) for bits, n in homes.items())
        steps = [r - before for before, (r, _) in zip([-1, *(r for r, _ in have)], have)]
        lines.append(json.dumps([code, name, steps, [n for _, n in have]], ensure_ascii=False, separators=(',', ':')))
    head = {'schema': 1, 'release': release, 'homes': listed, 'facts': [name for name, _ in FACTS], 'kinds': kinds}
    return json.dumps(head, separators=(',', ':'))[:-1] + ',"places":[\n' + ',\n'.join(lines) + '\n]}\n'


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('folder', type=Path)
    parser.add_argument('--check', action='store_true', help='compare with the committed file instead of writing it')
    args = parser.parse_args()
    text = build(args.folder)
    out = ROOT / f"public/data/homes/homes-v{json.loads(text)['release']}.json"
    if args.check:
        same = out.exists() and out.read_text(encoding='utf-8') == text
        raise SystemExit(0 if same else f'{out.relative_to(ROOT)} is not what the release gives')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding='utf-8')
    print(f'{out.relative_to(ROOT)}: {len(text) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
