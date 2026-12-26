#!/usr/bin/env python3
"""
First half of the check behind the margin of /populacao/cruzar: the answers of every person of 15 or more in
a private home to the page's 22 questions, coded as in `scripts/build-crosses.py`, for the release and for
INE's public sample of the 2021 Census. `gaps.py` compares the two; the results are in `README.md`.

    python3 scripts/crosses-margin/codes.py <estimador-microsynthesis> <release's folder> <folder to write in>

Runs on the owner's Mac only: INE's sample may not leave it, so neither may `codes_sample.parquet`. Write to
a folder outside every repository. Needs polars and pandas.
"""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import polars as pl

EDUCATION = ['1 21 22', '23', '3 4', '51 52 53 54 55']
SECTORS = ['A', 'B C D E', 'F', 'G', 'I', 'H J K L M N', 'O P Q', 'R S_94_96 S_95 T U']


def pick(column: str, groups: list[str]) -> pl.Expr:
    """The number of the group that a code belongs to."""
    found = None
    for i, group in enumerate(groups):
        here = pl.col(column).cast(pl.Utf8).is_in(group.split())
        found = pl.when(here).then(i) if found is None else found.when(here).then(i)
    return found.otherwise(None)


def codes(p: pl.DataFrame) -> pl.DataFrame:
    """One row a person, with their place in the home (`pos`) and those of their partner and parents."""
    s = p.select('hh', pl.col('pos').alias('spouse'), pl.col('edu').alias('s_edu'), pl.col('job').alias('s_job'), pl.col('industry').alias('s_ind'))
    a = p.select('hh', pl.col('pos').alias('pa'), pl.col('edu').alias('a_edu'))
    b = p.select('hh', pl.col('pos').alias('pb'), pl.col('edu').alias('b_edu'))
    kids = (pl.concat([p.select('hh', pl.col('pa').alias('pos')), p.select('hh', pl.col('pb').alias('pos'))])
            .drop_nulls().group_by('hh', 'pos').len().rename({'len': 'kids'}))
    young = p.group_by('hh').agg(pl.col('age').min().alias('young'))
    d = (p.join(s, on=['hh', 'spouse'], how='left').join(a, on=['hh', 'pa'], how='left').join(b, on=['hh', 'pb'], how='left')
         .join(kids, on=['hh', 'pos'], how='left').join(young, on='hh', how='left').with_columns(pl.col('kids').fill_null(0)))
    couple = pl.col('spouse').is_not_null()
    parent = pl.col('pa').is_not_null() | pl.col('pb').is_not_null()

    def at_work(answer: pl.Expr) -> pl.Expr:
        return pl.when(pl.col('job') == '11').then(answer).otherwise(None)

    def steps(column: str, ends: list[int]) -> pl.Expr:
        found = pl.when(pl.col(column) < ends[0]).then(0)
        for i, end in enumerate(ends[1:], 1):
            found = found.when(pl.col(column) < end).then(i)
        return found.otherwise(len(ends))

    questions = {
        'family': pl.when((pl.col('kids') > 0) & couple).then(1).when(pl.col('kids') > 0).then(2).when(couple).then(0)
                  .when(parent).then(3).when(pl.col('size') == 1).then(4).otherwise(5),
        'partnerEducation': pick('s_edu', EDUCATION),
        'partnerJob': pl.when(pl.col('s_job') == '11').then(0).when(pl.col('s_job') == '12').then(1)
                      .when(pl.col('s_job') == '23').then(2).when(pl.col('s_job').is_not_null()).then(3).otherwise(None),
        'partnerIndustry': pl.when(pl.col('s_job') == '11').then(pick('s_ind', SECTORS)).otherwise(None),
        'parentsEducation': pl.max_horizontal(pick('a_edu', EDUCATION), pick('b_edu', EDUCATION)),
        'youngest': steps('young', [6, 12, 18]),
        'sex': pick('sex', ['M', 'H']),
        'age': steps('age', [25, 35, 45, 55, 65, 75]),
        'education': pl.when(pl.col('age') >= 25).then(pick('edu', EDUCATION)).otherwise(None),
        'job': pick('job', ['11', '12', '21', '22', '23', '24 25']),
        'occupation': at_work(pick('occupation', list('1234567890'))),
        'industry': at_work(pick('industry', SECTORS)),
        'contract': at_work(pick('sitprof', ['4', '3', '1 2'])),
        'place': at_work(pick('place', ['1', '2', '3', '4 5', '6'])),
        'transport': at_work(pick('transport', ['01 09', '02 03 08', '04 05', '06 07 10', '11'])),
        'income': pick('income', ['1', '2', '3 4 5', '7', '6 8']),
        'marital': pick('marital', ['1', '2', '4', '3']),
        'nationality': pick('nationality', ['PT', 'Foreign']),
        'tenure': pick('tenure', ['1', '3', '4']),
        'rooms': pick('rooms', ['1 2', '3', '4', '5 6 7 8 9 10']),
        'built': pick('built', ['21 22', '23 24', '25 26', '27 28', '29 30']),
        'access': pick('access', ['1', '2']),
    }
    return d.filter(pl.col('age') >= 15).select('hh', 'region', *(e.cast(pl.Int8).alias(q) for q, e in questions.items()))


def sample(repository: Path) -> pl.DataFrame:
    sys.path.insert(0, str(repository / 'src'))
    from portugal_synthpop.synthesis.deep_gen.encoding import map_seed_tenure_to_ine
    from portugal_synthpop.synthesis.deep_gen.v10_data import derive_workplace_attrs

    seed = repository / 'data/interim/seed'
    names = {
        'hh_id': 'hh', 'member_index': 'pos', 'spouse_member_index': 'spouse', 'parent1_member_index': 'pa', 'parent2_member_index': 'pb',
        'nuts2': 'region', 'sex': 'sex', 'age': 'age', 'education_level_code': 'edu', 'employment_status_code': 'job', 'occupation_major': 'occupation',
        'industry_section': 'industry', 'sitprof_code': 'sitprof', 'work_location_type': 'place', 'transport_mode': 'transport',
        'income_source_code': 'income', 'marital_status_code': 'marital', 'nationality_group': 'nationality',
    }
    people = derive_workplace_attrs(pd.read_parquet(seed / 'persons.parquet'))[list(names)].rename(columns=names)
    whole = ['pos', 'spouse', 'pa', 'pb', 'age']
    for column in set(names.values()) - {'hh', *whole}:
        people[column] = [None if pd.isna(v) else str(v) for v in people[column]]
    homes = pd.read_parquet(seed / 'households.parquet')
    homes = homes[homes['is_collective_dwelling'].astype(int) == 0]

    def text(column: str, of=str) -> list[str | None]:
        return [None if pd.isna(v) else str(of(v)) for v in homes[column]]

    h = pl.DataFrame({
        'hh': homes['hh_id'].to_numpy(), 'size': homes['hh_size'].astype(int).to_numpy(), 'tenure': [map_seed_tenure_to_ine(v) for v in homes['tenure_status_code']],
        'rooms': text('n_divisions', int), 'built': text('building_period_code'), 'access': text('accessibility_code', lambda v: int(float(v))),
    })
    return codes(pl.from_pandas(people).with_columns(*(pl.col(c).cast(pl.Int64) for c in whole)).join(h, on='hh', how='inner'))


def model(release: Path) -> pl.DataFrame:
    key = ['freguesia', 'synthetic_hh_id']
    private = pl.col('is_institutional') == 0
    people = pl.scan_parquet(release / 'persons.parquet').filter(private).select(
        *key, 'person_row', pl.col('spouse_index').cast(pl.Int64).alias('spouse'), pl.col('parent_a_index').cast(pl.Int64).alias('pa'),
        pl.col('parent_b_index').cast(pl.Int64).alias('pb'), 'sex', pl.col('age').cast(pl.Int64), pl.col('education_level_code').alias('edu'),
        pl.col('employment_status_code').alias('job'), pl.col('occupation_major').alias('occupation'), pl.col('industry_section').alias('industry'),
        pl.col('sitprof_code').alias('sitprof'), pl.col('work_location_type').alias('place'), pl.col('transport_mode').alias('transport'),
        pl.col('income_source_code').alias('income'), pl.col('marital_status_code').alias('marital'), pl.col('nationality_group').alias('nationality'),
    ).collect().sort(*key, 'person_row').with_columns(pl.int_range(pl.len()).over(key).cast(pl.Int64).alias('pos'))
    homes = pl.scan_parquet(release / 'households.parquet').filter(private).select(
        *key, pl.col('nuts2').cast(pl.Utf8).alias('region'), pl.col('hh_size').cast(pl.Int64).alias('size'), pl.col('hh_tenure_code').cast(pl.Utf8).alias('tenure'),
        pl.col('n_divisions').cast(pl.Utf8).alias('rooms'), pl.col('building_period_code').cast(pl.Utf8).alias('built'), pl.col('accessibility_code').cast(pl.Utf8).alias('access'),
    ).collect()
    name = pl.concat_str([pl.col('freguesia'), pl.col('synthetic_hh_id').cast(pl.Utf8)], separator='_').alias('hh')
    return codes(people.join(homes, on=key, how='inner').with_columns(name).drop(*key, 'person_row'))


def main() -> None:
    repository, release, out = (Path(a).expanduser() for a in sys.argv[1:4])
    out.mkdir(parents=True, exist_ok=True)
    for name, make in (('model', lambda: model(release)), ('sample', lambda: sample(repository))):
        table = make()
        table.write_parquet(out / f'codes_{name}.parquet')
        print(name, table.height, 'people')


if __name__ == '__main__':
    main()
