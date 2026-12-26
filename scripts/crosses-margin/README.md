# The margin of /populacao/cruzar

`margin` in `src/lib/crosses/questions.ts` says how far nine in ten shares of the crosstab are from the Census's. These two
scripts measure it: 300 random tables each of two, three and four questions, the release against INE's public sample of the
2021 Census (one home in twenty, without weights), with the sample's own noise taken out. Repeat them at every release
bump, on the owner's Mac, where the sample is and has to stay:

```bash
python3 scripts/crosses-margin/codes.py ~/code/estimador-microsynthesis <release's folder> <folder outside the repositories>
python3 scripts/crosses-margin/gaps.py <the same folder>
```

## v1.2.0, measured on 26 December 2026

Nine in ten gaps are under this many points; the number of shares compared is in brackets.

Portugal:

| People in the group | 2 questions | 3 questions | 4 questions | The page says |
| --- | --- | --- | --- | --- |
| 100 to 499 | too few | 6.4 (590) | 7.9 (10,994) | 8 |
| 500 to 1,999 | too few | 5.3 (1,219) | 4.7 (15,939) | 5 |
| 2,000 to 9,999 | 2.7 (68) | 3.4 (3,410) | 2.9 (24,830) | 3 |
| 10,000 to 49,999 | 2.3 (250) | 2.1 (6,435) | 1.9 (24,975) | 2 |
| 50,000 and over | 0.8 (5,697) | 1.2 (13,613) | 1.3 (16,569) | 2 |

The seven regions:

| People in the group | 2 questions | 3 questions | 4 questions |
| --- | --- | --- | --- |
| 100 to 499 | 10.7 (494) | 6.2 (19,646) | 7.7 (149,001) |
| 500 to 1,999 | 5.1 (1,153) | 4.6 (31,090) | 4.2 (141,071) |
| 2,000 to 9,999 | 2.8 (6,098) | 2.8 (47,627) | 2.6 (123,756) |
| 10,000 to 49,999 | 1.7 (13,174) | 1.8 (40,898) | 1.8 (57,958) |
| 50,000 and over | 1.1 (20,472) | 1.3 (23,420) | 1.3 (15,626) |

- The gap follows the size of the group and not the number of questions.
- The model learnt from this same sample, so new data may be a little further off. The sample gives only the region: for
  municipalities and parishes the page never says less than 3, which is what INE tables the model was not fitted to allow.
- The method was tried on the release against one in twenty of its own homes, where the true gap is nothing. It gave under
  1 point almost everywhere from 2,000 people, and up to 21 where it had fewer than 100 shares to compare: do not read
  much into those cells.
- `codes.py` codes the answers on its own, and its counts of all the pairs of questions are the same as those of
  `scripts/build-crosses.py`.
