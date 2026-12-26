#!/usr/bin/env python3
"""
Second half of the check behind the margin of /populacao/cruzar: 300 random tables each of two, three and
four questions, in the country and in its seven regions, the release's shares against the census sample's.

    python3 scripts/crosses-margin/gaps.py <folder with codes.py's two files>

The sample has no weights. Its own noise is worked out for each cell from the homes it fell on, and taken
out of the gap: what is left is how far nine in ten of the model's shares are. It prints a table to copy
into `README.md`; `margin` in `src/lib/crosses/questions.ts` rounds it up. Needs polars and numpy.
"""
from __future__ import annotations

import itertools
import random
import sys
from pathlib import Path

import numpy as np
import polars as pl

WORK = {'occupation', 'industry', 'contract', 'place', 'transport'}
# The sample holds one home in twenty.
LEFT_OUT = 0.95
TABLES = 300
SIZES = [(100, 500, '100 to 499'), (500, 2000, '500 to 1,999'), (2000, 10000, '2,000 to 9,999'), (10000, 50000, '10,000 to 49,999'), (50000, 10**12, '50,000 and over')]


def go_together(questions: list[str]) -> bool:
    """As `goTogether` on the page."""
    q = set(questions)
    return not ({'family', 'transport'} <= q or ('job' in q and q & WORK) or {'partnerJob', 'partnerIndustry'} <= q)


def cells(model: pl.DataFrame, sample: pl.DataFrame, rows: list[str], column: str) -> pl.DataFrame:
    questions = [*rows, column]
    counted = model.drop_nulls(questions).group_by(['region', *questions]).len()
    answered = sample.drop_nulls(questions)
    out = []
    for scope, keys in (('country', rows), ('region', ['region', *rows])):
        ours = counted.group_by([*keys, column]).agg(pl.col('len').sum())
        ours = ours.with_columns(pl.col('len').sum().over(keys).alias('people'), (pl.col('len') / pl.col('len').sum().over(keys)).alias('share'))
        # In each home: x people in the row, y of them in the cell.
        y = answered.group_by(['hh', *keys, column]).len().rename({'len': 'y'})
        x = answered.group_by(['hh', *keys]).len().rename({'len': 'x'})
        group = x.group_by(keys).agg(pl.col('x').sum().alias('n'), (pl.col('x') ** 2).sum().alias('xx'), pl.len().alias('homes'))
        cell = y.join(x, on=['hh', *keys]).group_by([*keys, column]).agg(
            pl.col('y').sum().alias('ys'), (pl.col('y') ** 2).sum().alias('yy'), (pl.col('y') * pl.col('x')).sum().alias('xy'))
        table = ours.join(group, on=keys, how='inner').join(cell, on=[*keys, column], how='left').with_columns(pl.col('ys', 'yy', 'xy').fill_null(0))
        table = table.filter(pl.col('homes') >= 2).with_columns((pl.col('ys') / pl.col('n')).alias('theirs'))
        spread = pl.col('yy') - 2 * pl.col('theirs') * pl.col('xy') + pl.col('theirs') ** 2 * pl.col('xx')
        noise = pl.col('homes') / (pl.col('homes') - 1) * spread / pl.col('n') ** 2 * LEFT_OUT
        out.append(table.select(pl.lit(scope).alias('scope'), 'people', 'share', (100 * (pl.col('share') - pl.col('theirs'))).abs().alias('gap'), (1e4 * noise).alias('noise')))
    return pl.concat(out)


def random_tables(names: list[str]) -> list[tuple[int, list[str], str]]:
    random.seed(20261226)
    pairs = [([a], b) for a, b in itertools.permutations(names, 2) if go_together([a, b])]
    more: dict[int, list[tuple[list[str], str]]] = {3: [], 4: []}
    for n, found in more.items():
        while len(found) < TABLES:
            questions = random.sample(names, n)
            if go_together(questions):
                found.append((questions[:-1], questions[-1]))
    random.shuffle(pairs)
    return [(n, rows, column) for n, tables in ((2, pairs[:TABLES]), *more.items()) for rows, column in tables]


def main() -> None:
    folder = Path(sys.argv[1]).expanduser()
    sample = pl.read_parquet(folder / 'codes_sample.parquet')
    model = pl.read_parquet(folder / 'codes_model.parquet').drop('hh')
    names = [c for c in sample.columns if c not in ('hh', 'region')]
    found = pl.concat([cells(model, sample, rows, column).with_columns(pl.lit(n).alias('questions')) for n, rows, column in random_tables(names)])
    # The rarest and the commonest answers would make the gap look smaller than it is.
    found = found.filter(pl.col('share').is_between(0.02, 0.98))
    for scope in ('country', 'region'):
        print(f'\n{scope}\n\n| People in the group | 2 questions | 3 questions | 4 questions |\n| --- | --- | --- | --- |')
        for low, high, label in SIZES:
            line = [label]
            for n in (2, 3, 4):
                here = found.filter((pl.col('questions') == n) & (pl.col('scope') == scope) & (pl.col('people') >= low) & (pl.col('people') < high))
                own = float(np.mean(here['gap'].to_numpy() ** 2 - here['noise'].to_numpy())) if here.height >= 20 else None
                line.append(f'too few cells ({here.height})' if own is None else f'{1.645 * max(own, 0) ** 0.5:.1f} ({here.height:,})')
            print(f'| {" | ".join(line)} |')


if __name__ == '__main__':
    main()
