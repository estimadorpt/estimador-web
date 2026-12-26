#!/usr/bin/env python3
"""
Writes `public/data/crosses/v<release>/`, what /populacao/cruzar counts: every person of 15 or more in a
private home of the release, as their answers to the page's questions and the parish they live in.

    python3 scripts/build-crosses.py <folder with the release's parquet files> [--check]

The folder holds `persons.parquet` and `households.parquet` as published on GitHub (the names may carry
the release's `pt-synthpop-v…-` prefix). Needs duckdb and numpy. Deterministic, and `--check` compares
instead of writing.

`index.json` has the questions, how many answers each has, and the places in the order of the people:
each municipality with its people, and its parishes with theirs. `<question>.bin` is one question, an
answer for each person in the same order, so any questions read together are any crosstab, in any
place. An answer takes 1, 2 or 4 bits, the first person in the lowest; the number after the last answer
is a person who was not asked (a retired person's occupation). Within a parish the people are sorted by
their answers, which makes the files a sixth smaller and says nothing about anyone.

`<questions>.bin` with a "-" are tables already counted, for the country and then the 308 municipalities:
each pair of questions, and the page's examples (`READY`), so that those open at once. A table is the
answers of the first question by those of the next, row by row, in 32-bit counts sorted by byte (all
the low bytes first). Every `.bin` is gzip.

A municipality's parishes with fewer than `FEWEST` people of 15 or more come last, without a name: hardly
any of their groups is large enough to have a share on the page.
"""
from __future__ import annotations

import argparse
import gzip
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import duckdb
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / 'src/lib/config/population.ts'


def pick(column: str, groups: list[str]) -> str:
    """SQL that gives each code its group's number; a code in no group stays out of the question."""
    cases = ' '.join(f"when {column} in ({', '.join(repr(c) for c in g.split())}) then {i}" for i, g in enumerate(groups))
    return f'case {cases} end'


EDUCATION = ['1 21 22', '23', '3 4', '51 52 53 54 55']
JOB = ['11', '12', '21', '22', '23', '24 25']
AT_WORK = "case when p.job = '11' then {} end"
INDUSTRY = ['A', 'B C D E', 'F', 'G', 'I', 'H J K L M N', 'O P Q', 'R S_94_96 S_95 T U']

# Question, its number of answers, and the answer's number for a person `p` in home `h`. The site reads
# them by name and order (`src/lib/crosses/questions.ts`, which has the words).
QUESTIONS: list[tuple[str, int, str]] = [
    ('family', 6, "case when k.kids > 0 and p.spouse is not null then 1 when k.kids > 0 then 2 when p.spouse is not null then 0 when p.parent then 3 when h.size = 1 then 4 else 5 end"),
    ('partnerEducation', 4, pick('s.edu', EDUCATION)),
    ('partnerJob', 4, "case s.job when '11' then 0 when '12' then 1 when '23' then 2 else case when s.job is not null then 3 end end"),
    ('partnerIndustry', 8, f"case when s.job = '11' then {pick('s.industry', INDUSTRY)} end"),
    ('parentsEducation', 4, f"greatest({pick('a.edu', EDUCATION)}, {pick('b.edu', EDUCATION)})"),
    ('youngest', 4, 'case when m.youngest < 6 then 0 when m.youngest < 12 then 1 when m.youngest < 18 then 2 else 3 end'),
    ('sex', 2, pick('p.sex', ['M', 'H'])),
    ('age', 7, 'case when p.age < 25 then 0 when p.age < 35 then 1 when p.age < 45 then 2 when p.age < 55 then 3 when p.age < 65 then 4 when p.age < 75 then 5 else 6 end'),
    # From 25, when most people have left school: before that it says who is still studying.
    ('education', 4, f"case when p.age >= 25 then {pick('p.edu', EDUCATION)} end"),
    ('job', 6, pick('p.job', JOB)),
    ('occupation', 10, AT_WORK.format(pick('p.occupation', list('1234567890')))),
    ('industry', 8, AT_WORK.format(pick('p.industry', INDUSTRY))),
    ('contract', 3, AT_WORK.format(pick('p.sitprof', ['4', '3', '1 2']))),
    ('place', 5, AT_WORK.format(pick('p.place', ['1', '2', '3', '4 5', '6']))),
    ('transport', 5, AT_WORK.format(pick('p.transport', ['01 09', '02 03 08', '04 05', '06 07 10', '11']))),
    ('income', 5, pick('p.income', ['1', '2', '3 4 5', '7', '6 8'])),
    ('marital', 4, pick('p.marital', ['1', '2', '4', '3'])),
    ('nationality', 2, pick('p.nationality', ['PT', 'Foreign'])),
    ('tenure', 3, pick('h.tenure', ['1', '3', '4'])),
    ('rooms', 4, pick('h.rooms', ['1 2', '3', '4', '5 6 7 8 9 10'])),
    ('built', 5, pick('h.built', ['21 22', '23 24', '25 26', '27 28', '29 30'])),
    ('access', 2, pick('h.access', ['1', '2'])),
]
NAMES = [name for name, _, _ in QUESTIONS]
SIZE = {name: size for name, size, _ in QUESTIONS}
FEWEST = 500
NOBODY = 255
# The examples of `src/lib/crosses/copy.ts` with more than two questions.
READY = [
    ('sex', 'education', 'partnerEducation'),
    ('youngest', 'sex', 'job'),
    ('age', 'education', 'family'),
    ('nationality', 'education', 'occupation'),
    ('age', 'family', 'tenure'),
    ('occupation', 'sex', 'place'),
]
PAIRS = [(a, b) for i, a in enumerate(NAMES) for b in NAMES[i + 1:]]
# People are sorted by these first: they put those who are not asked a question side by side.
FIRST = ['job', 'family', 'partnerJob', 'age', 'sex', 'education']


def source(folder: Path, name: str) -> str:
    found = [f for f in sorted(folder.glob(f'*{name}.parquet')) if 'layer' not in f.name]
    if len(found) != 1:
        raise SystemExit(f'expected one *{name}.parquet in {folder}, found {len(found)}')
    return str(found[0])


def squeeze(data: bytes) -> bytes:
    return gzip.compress(data, 9, mtime=0)


def pack_table(table: np.ndarray) -> bytes:
    """Counts as bytes: the low byte of every count, then the next."""
    return squeeze(table.astype('<u4').reshape(-1).view('u1').reshape(-1, 4).T.tobytes())


def pack_column(column: np.ndarray, size: int) -> bytes:
    """Answers of 1, 2 or 4 bits; `size` itself is somebody who was not asked."""
    codes = np.where(column == NOBODY, size, column).astype(np.uint8)
    most = int(codes.max())
    bits = 1 if most < 2 else 2 if most < 4 else 4
    each = 8 // bits
    codes = np.pad(codes, (0, -len(codes) % each)).reshape(-1, each)
    return squeeze(np.bitwise_or.reduce(codes << (np.arange(each, dtype=np.uint8) * bits), axis=1).astype(np.uint8).tobytes())


def build(folder: Path) -> dict[str, bytes]:
    release = re.search(r"POPULATION_RELEASE = '([^']+)'", CONFIG.read_text(encoding='utf-8')).group(1)
    db = duckdb.connect()
    db.execute(f"""
        create table p as select freguesia, freguesia_name, municipio[1:4] as town, municipio_name as town_name, synthetic_hh_id as id,
            person_row as me, sex, age, education_level_code as edu, employment_status_code as job, occupation_major as occupation,
            industry_section as industry, sitprof_code as sitprof, work_location_type as place, transport_mode as transport,
            income_source_code as income, marital_status_code as marital, nationality_group as nationality, spouse_index as spouse,
            parent_a_index as pa, parent_b_index as pb, parent_a_index is not null or parent_b_index is not null as parent,
            row_number() over (partition by freguesia, synthetic_hh_id order by person_row) - 1 as pos
        from read_parquet('{source(folder, 'persons')}') where is_institutional = 0;
        create table h as select freguesia, synthetic_hh_id as id, hh_size as size, hh_tenure_code as tenure, n_divisions as rooms,
            building_period_code as built, accessibility_code as access
        from read_parquet('{source(folder, 'households')}') where is_institutional = 0;
        create table k as select freguesia, id, parent as pos, count(*) as kids from (
            select freguesia, id, pa as parent from p where pa is not null union all select freguesia, id, pb from p where pb is not null
        ) group by all;
        create table m as select freguesia, id, min(age) as youngest from p group by all;
    """)
    # The links count from 0 in the home's own order of rows. If a release changed that, everyone would be paired with
    # somebody else and no total would show it.
    broken = db.execute("""
        select count(*) filter (p.spouse is not null and s.spouse is distinct from p.pos),
            count(*) filter (p.pa is not null and (a.age is null or a.age <= p.age)), count(*) filter (p.pb is not null and (b.age is null or b.age <= p.age))
        from p left join p s on s.freguesia = p.freguesia and s.id = p.id and s.pos = p.spouse
            left join p a on a.freguesia = p.freguesia and a.id = p.id and a.pos = p.pa
            left join p b on b.freguesia = p.freguesia and b.id = p.id and b.pos = p.pb
    """).fetchone()
    # The release itself has a few dozen parents who are no older than their child, among millions.
    if broken[0] or broken[1] + broken[2] > 200:
        raise SystemExit(f'links that do not hold (partner, parents not older): {broken}')
    answers = ', '.join(f'({sql})::utinyint as {name}' for name, _, sql in QUESTIONS)
    data = db.execute(f"""
        select p.freguesia, {answers} from p join h using (freguesia, id) join m using (freguesia, id)
            left join k on k.freguesia = p.freguesia and k.id = p.id and k.pos = p.pos
            left join p s on s.freguesia = p.freguesia and s.id = p.id and s.pos = p.spouse
            left join p a on a.freguesia = p.freguesia and a.id = p.id and a.pos = p.pa
            left join p b on b.freguesia = p.freguesia and b.id = p.id and b.pos = p.pb
        where p.age >= 15
    """).fetchnumpy()
    named = db.execute('select freguesia, any_value(freguesia_name), any_value(town), any_value(town_name) from p group by 1 order by 1').fetchall()
    codes = [row[0] for row in named]
    where = np.searchsorted(np.array(codes), np.asarray(data['freguesia']).astype(str))
    answered = {}
    for name, size in SIZE.items():
        column = np.ma.filled(np.ma.asarray(data[name]), NOBODY).astype(np.uint8)
        if set(np.unique(column)) - {NOBODY} != set(range(size)):
            raise SystemExit(f'{name}: the release does not have its {size} answers')
        answered[name] = column
    # The places in the files' order: municipality by municipality, its small parishes last.
    people = np.bincount(where, minlength=len(codes))
    order = sorted(range(len(codes)), key=lambda i: (named[i][2], people[i] < FEWEST, codes[i]))
    rank = np.empty(len(codes), dtype=np.int64)
    rank[order] = np.arange(len(codes))
    by = [*FIRST, *(name for name in NAMES if name not in FIRST)]
    sort = np.lexsort([*(answered[name] for name in reversed(by)), rank[where]])
    answered = {name: column[sort] for name, column in answered.items()}
    # The site's names of the parishes: the release writes them in capitals.
    names = {row[0]: row[1] for row in json.loads((ROOT / f'public/data/population/v{release}/places.json').read_text())['parishes']}
    places: dict[str, list] = {}
    for i in order:
        code, _, town, town_name = named[i]
        place = places.setdefault(town, [town, town_name.replace('(R.A.A.)', '(Açores)').replace('(R.A.M.)', '(Madeira)'), 0, []])
        place[2] += int(people[i])
        if people[i] >= FEWEST:
            place[3].append([code, names[code], int(people[i])])
    town_of = np.repeat(np.arange(len(places)), [place[2] for place in places.values()])

    def table(questions: tuple[str, ...]) -> bytes:
        at, asked, cells = town_of.astype(np.int64), np.ones(len(sort), dtype=bool), 1
        for name in questions:
            at, asked, cells = at * SIZE[name] + answered[name], asked & (answered[name] != NOBODY), cells * SIZE[name]
        towns = np.bincount(at[asked], minlength=len(places) * cells).reshape(len(places), cells)
        return pack_table(np.concatenate([towns.sum(axis=0)[None], towns]))

    with ThreadPoolExecutor() as pool:
        files = dict(zip([f'{name}.bin' for name in NAMES], pool.map(lambda name: pack_column(answered[name], SIZE[name]), NAMES)))
        ready = [*PAIRS, *READY]
        files |= zip(['-'.join(q) + '.bin' for q in ready], pool.map(table, ready))
    index = {
        'schema': 2, 'release': release, 'people': len(sort), 'questions': [[name, size] for name, size in SIZE.items()],
        'ready': ['-'.join(q) for q in READY], 'places': list(places.values()),
    }
    files['index.json'] = (json.dumps(index, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    return files


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('folder', type=Path)
    parser.add_argument('--check', action='store_true', help='compare with the committed files instead of writing them')
    args = parser.parse_args()
    files = build(args.folder)
    out = ROOT / f"public/data/crosses/v{json.loads(files['index.json'])['release']}"
    if args.check:
        there = {f.name: f.read_bytes() for f in out.glob('*')}
        # Another zlib may pack the same counts into other bytes, so what is inside is compared.
        plain = lambda name, data: gzip.decompress(data) if name.endswith('.bin') else data
        same = there.keys() == files.keys() and all(plain(n, there[n]) == plain(n, files[n]) for n in files)
        raise SystemExit(0 if same else f'{out.relative_to(ROOT)} is not what the release gives')
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob('*'):
        if old.name not in files:
            old.unlink()
    for name, data in files.items():
        (out / name).write_bytes(data)
    print(f'{out.relative_to(ROOT)}: {len(files)} files, {sum(map(len, files.values())) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
