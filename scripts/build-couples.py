#!/usr/bin/env python3
"""
Writes `data/build-only/couples/couples-v<release>.json`, the counts behind /populacao/casais: who lives with
whom among the couples of a man and a woman in private homes, and who would if every couple in Portugal
were paired again at random.

    python3 scripts/build-couples.py <folder with the release's parquet files> [--check]

The folder holds `persons.parquet` as published on GitHub (the name may carry the release's
`pt-synthpop-v…-` prefix). Needs duckdb and numpy. Deterministic, and `--check` compares instead of writing.

The random pairing keeps each partner's municipality and ten-year age group, so it only breaks the match:
within each municipality, among couples of the same two age groups, every man is as likely to be with any of
the women. What is written is the average over all such pairings, calculated and not drawn.

`tables[question][sex][age]` are two square tables, the couples as they are and the average at random: the
person's answer by the partner's, row by row. Fields of work count only couples where both work, and only for all ages.

The release pairs some fields up to 8 points too often or too seldom (farming 61% against 53% in INE's public
sample, checked 26 December 2026), so the national table of fields takes from the release how many men and
women work in each, which are fitted to INE's tables, and from the sample who is with whom: `SAMPLE`, couples of the
sample by her field and his, rounded to five. Education needs nothing: it is within a point. `places` has, for each
municipality: code, name, couples, those with the same level of education (and at random), those where the woman
has more, couples where both work and those of them in the same field (and at random).
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import duckdb
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / 'src/lib/config/population.ts'

# Each question's answers as the release's codes. The site reads them by order (`src/lib/couples/couples.ts`).
EDUCATION = ['1 21 22', '23', '3 4', '51 52 53 54 55']
FIELDS = ['A', 'B C D E', 'F', 'G', 'H', 'I', 'J', 'K L', 'M', 'N', 'O', 'P', 'Q', 'R S_94_96 S_95 T U']
# The youngest age of each group a reader can choose; the first group is everybody.
AGES = [15, 35, 50, 65]
SAMPLE = ROOT / 'data/build-only/couples/sample-fields.json'


def pick(column: str, groups: list[str]) -> str:
    cases = ' '.join(f"when {column} in ({', '.join(repr(c) for c in g.split())}) then {i}" for i, g in enumerate(groups))
    return f'case {cases} end'


def paired(seen: np.ndarray, sample: np.ndarray) -> np.ndarray:
    """The table with `seen`'s totals and the sample's pattern: iterative proportional fitting."""
    table = np.maximum(sample, 0.5).astype(float)
    for _ in range(500):
        table *= (seen.sum(1) / table.sum(1))[:, None]
        table *= seen.sum(0) / table.sum(0)
    return table


def build(folder: Path) -> dict:
    release = re.search(r"POPULATION_RELEASE = '([^']+)'", CONFIG.read_text(encoding='utf-8')).group(1)
    found = [f for f in sorted(folder.glob('*persons.parquet')) if 'layer' not in f.name]
    if len(found) != 1:
        raise SystemExit(f'expected one *persons.parquet in {folder}, found {len(found)}')
    db = duckdb.connect()
    db.execute(f"""
        create table p as select freguesia, municipio[1:4] as town, municipio_name as town_name, synthetic_hh_id as id, sex, age, spouse_index as spouse,
            {pick('education_level_code', EDUCATION)} as edu,
            case when employment_status_code = '11' then {pick('industry_section', FIELDS)} end as field,
            row_number() over (partition by freguesia, synthetic_hh_id order by person_row) - 1 as pos
        from read_parquet('{found[0]}') where is_institutional = 0
    """)
    partnered, linked = db.execute("""
        select count(*), count(*) filter (s.spouse = p.pos) from p left join p s
            on s.freguesia = p.freguesia and s.id = p.id and s.pos = p.spouse where p.spouse is not null
    """).fetchone()
    # The links count from 0 in the home's own order of rows. If a release changed that, everyone would be with somebody else.
    if partnered != linked:
        raise SystemExit(f'{partnered - linked} partners do not point back')
    both = db.execute("""
        select m.town, m.age as man_age, w.age as woman_age, m.edu as man_edu, w.edu as woman_edu,
            coalesce(m.field, 99) as man_field, coalesce(w.field, 99) as woman_field
        from p m join p w on w.freguesia = m.freguesia and w.id = m.id and w.pos = m.spouse where m.sex = 'H' and w.sex = 'M'
    """).fetchnumpy()
    couples = {k: np.asarray(v) for k, v in both.items()}
    town = np.unique(couples['town'].astype(str), return_inverse=True)[1]
    decade = lambda a: np.minimum(a, 79) // 10
    # A single age group of the reader's is not whole decades, so the reader's group is part of the cell.
    group = lambda a: np.searchsorted(AGES, a, side='right') - 1
    parts = [town, decade(couples['man_age']), decade(couples['woman_age']), group(couples['man_age']), group(couples['woman_age'])]
    cell = np.unique(np.stack(parts), axis=1, return_inverse=True)[1].reshape(-1)
    cells = cell.max() + 1
    size = np.bincount(cell)

    def table(question: str, n: int, who: str) -> list:
        """For everybody and then each age group of `who`: [as they are, at random], each n by n."""
        other = 'woman' if who == 'man' else 'man'
        mine, theirs = (np.where(couples[f'{s}_{question}'] == 99, n, couples[f'{s}_{question}']).astype(int) for s in (who, other))
        ages = group(couples[f'{who}_age'])
        of_cell = np.zeros(cells, int)
        of_cell[cell] = ages
        have = lambda answers: np.bincount(cell * (n + 1) + answers, minlength=cells * (n + 1)).reshape(cells, n + 1)
        a, b = have(mine), have(theirs)
        out = []
        for age in [None, *(range(len(AGES)) if question == 'edu' else [])]:
            real = np.ones(len(cell), bool) if age is None else ages == age
            inside = np.ones(cells, bool) if age is None else of_cell == age
            seen = np.bincount(mine[real] * (n + 1) + theirs[real], minlength=(n + 1) ** 2).reshape(n + 1, n + 1)
            chance = np.einsum('ki,kj->ij', a[inside] / size[inside, None], b[inside])
            if question == 'field':
                hers = np.array(json.loads(SAMPLE.read_text())['couples'])
                seen = np.rint(paired(seen[:n, :n], hers if who == 'woman' else hers.T)).astype(int)
            out.append([[int(x) for x in t[:n, :n].reshape(-1)] for t in (seen, np.rint(chance))])
        return out

    def alike(question: str, n: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """By municipality: couples who both have an answer, those with the same one, and those at random."""
        man, woman = (np.where(couples[f'{s}_{question}'] == 99, n, couples[f'{s}_{question}']).astype(int) for s in ('man', 'woman'))
        known = (man < n) & (woman < n)
        have = lambda answers: np.bincount(cell * (n + 1) + answers, minlength=cells * (n + 1)).reshape(cells, n + 1)[:, :n]
        a, b = have(man), have(woman)
        town_of = np.zeros(cells, int)
        town_of[cell] = town
        # At random, how many couples both have an answer changes a little too: the share is taken among those.
        same, any_ = (np.bincount(town_of, x) for x in ((a * b).sum(1) / size, a.sum(1) * b.sum(1) / size))
        of = np.bincount(town, known)
        return of, np.bincount(town, known & (man == woman)), np.rint(same / any_ * of)

    schooled, same_school, school_chance = alike('edu', len(EDUCATION))
    working, same_field, field_chance = alike('field', len(FIELDS))
    she_more = np.bincount(town, couples['woman_edu'] > couples['man_edu'])
    names = db.execute('select town, any_value(town_name) from p group by 1 order by 1').fetchall()
    numbers = np.stack([schooled, same_school, school_chance, she_more, working, same_field, field_chance], axis=1).astype(int)
    if len(names) != len(numbers):
        raise SystemExit(f'{len(names)} municipalities, {len(numbers)} with couples')
    places = [[code, name.replace('(R.A.A.)', '(Açores)').replace('(R.A.M.)', '(Madeira)'), *map(int, row)] for (code, name), row in zip(names, numbers)]
    return {
        'schema': 1, 'release': release, 'couples': len(cell),
        'tables': {q: {who: table(q, n, who) for who in ('woman', 'man')} for q, n in (('edu', len(EDUCATION)), ('field', len(FIELDS)))},
        'places': places,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('folder', type=Path)
    parser.add_argument('--check', action='store_true', help='compare with the committed file instead of writing it')
    args = parser.parse_args()
    data = build(args.folder)
    out = ROOT / f"data/build-only/couples/couples-v{data['release']}.json"
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'
    if args.check:
        raise SystemExit(0 if out.exists() and out.read_text(encoding='utf-8') == text else f'{out.relative_to(ROOT)} is not what the release gives')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding='utf-8')
    print(f'{out.relative_to(ROOT)}: {len(text) / 1e3:.0f} KB, {data["couples"]} couples')


if __name__ == '__main__':
    main()
