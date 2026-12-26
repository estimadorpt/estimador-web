# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**estimador.pt** is a multi-domain data analysis platform for Portugal, built with Next.js. It provides data-driven forecasts and analysis across different domains (football, elections, and more), with a professional editorial-style interface and interactive visualizations.

### Sections
- **População** (`/populacao/`) — open synthetic population v1.2.0 (Censos 2021), parish by parish (see "Population section")
- **Liga Portugal** (`/desporto/liga/`) — Bayesian football league forecasts, updated every matchday
- **Próximas legislativas** (`/eleicoes/proximas-legislativas/`) — the live legislative nowcast: what the polls give if the vote were on the day of the latest poll, refitted by a job on the Mac whenever a new poll appears (see "Live legislative nowcast")
- **Presidential Elections 2026** (`/eleicoes/presidenciais/`) — archived forecast (both rounds)
- **Parliamentary Elections 2025** (`/eleicoes/legislativas/`) — archived forecast; `/eleicoes/arquivo/` explains how to read both
- **Economia** (`/economia/`) — **in preparation** (see "Economy section"): explainers online, no figures published

This is also the order of what is live, and the site lists its sections in it everywhere: the
header (Início, População, Liga Portugal, Eleições, Sobre; Economia joins only once it publishes),
the footer's "Secções", the homepage (under its lead, the live nowcast: see "Homepage"), `/sobre`'s
status list, `/metodologia` and the descriptor.

**One name for football: "Liga Portugal"** (both locales) for the section wherever it is
named as a place on the site: the header item (`nav.sport`), its menu, the footer
(`nav.liga`), the 404 header, `/sobre` and `/metodologia`. "Futebol"/"football" is a common noun, for prose only ("um modelo de
futebol"); never "Desporto" or "campeonato português" as the section's name. The URLs keep
`/desporto/liga`. In English write "Liga Portugal" without an article ("How could Liga
Portugal end?"); "the Liga" reads as Spain's league. The one exception is the owner's
descriptor in `src/lib/brand/descriptor.json`, quoted verbatim.

The navigation is defined once, in `src/components/brand/site-navigation.ts`
(`siteNavigation(labels, …)`: order, hrefs, labels, the `match` prefixes that light an item,
e.g. every `/desporto/*` page for Liga Portugal). The client `Header` and the static header
of the root 404 (`src/app/not-found.tsx`, native `<details>` menus, plain anchors, the same
60px bar on a 1px ink rule, the current section under a 3px ink underline) both render from it,
so they cannot drift. The client `Header`'s menus and phone sheet are native `<details>` too
(one open at a time), so they work without JavaScript; with it, React keeps `open` in state
(Escape, arrow keys, closing on outside focus or pointer, the scroll lock). `Header.tsx` reads each label with a
literal `t('…')` key (the client-messages test only sees literals);
`site-navigation.test.ts` checks the two stay in step. The Liga Portugal menu's items are
`LIGA_TABS` (`src/components/football/liga-tabs.ts`), the same list as the Liga tab row
(`LigaSectionNav`); those labels, the "(jogo semanal)" suffix and "Privacidade" are bilingual
literals, not message keys, so they need no `CLIENT_MESSAGE_KEYS` entry. The 404's header markup is
`NotFoundHeaderView` (`src/components/NotFoundHeaderView.tsx`), a client component with no
state or effects: Next puts the root not-found into every exported page's RSC payload, and
as a client view each page carries a reference and the labels instead of the whole
menu twice (about 40 KB a page). The same rule, for the same reason, makes `Logo.tsx`,
`SiteFooterView` and `NotFoundBodyView` client components with no state or effects: every
page's payload holds five footers and four 404 bodies (its own footer, and both not-found
boundaries in both languages), and the logo's outlined paths were serialised five times.
`SiteFooter` and `NotFoundBody` stay the server components pages use; they read the copy
and pass strings. Do not render the wordmark paths, or any long repeated markup of the chrome,
from a server component (see "What a page weighs"). The header draws the logo once, at two sizes
in CSS (`HeaderLogo`), and the footer repeats that drawing with `<use>` (`FooterLogo`), so a page
with a footer needs the header above it. The mobile menu is a full-height sheet
(`h-[calc(100dvh-61px)]`); the language links are named "PT, Português" / "EN, English",
the current one underlined in forced colours; the logo link is "estimador.pt, página
inicial" / "estimador.pt, home".

The footer (`SiteFooter.tsx`, under a 1px ink rule) lists, under "Secções", População, Liga
Portugal, "Próximas legislativas" (the live nowcast, `elections.navNowcast`) and "Arquivo das eleições" (one link to `/eleicoes/arquivo`, `footer.electionsArchive`),
and Economia once it publishes; "O projeto" includes "Reutilizar e citar" (`/sobre#reutilizar`,
`footer.reuse`); its blurb is the line (semibold), the descriptor and the reading rule (the
three marks, see "Design Language"). The owner's name appears only in the footer's credit line
and on `/sobre`, never in a masthead or a share card (owner decision, 11 October 2026).

## Commands

### Development
```bash
npm run dev          # Start development server with Turbopack
npm run build        # Build for production (static export)
npm run start        # Start production server
npm run lint         # Run ESLint
./scripts/sync-data.sh           # Sync football, elections and population (never economics)
./scripts/sync-data.sh football  # Sync football data only
./scripts/sync-data.sh population  # Publish the synthetic population release
./scripts/sync-data.sh economics # Economy feeds, only ever on their own (see "Economy section")
npm run check        # validate:data + typecheck + lint + tests (CI runs it before the build)
npm run og           # Draw the link previews into public/og/ (git-ignored; prebuild runs it)
npm run smoke -- --base <url>  # Probe a deployed export: every route, asset and redirect (exit 3: the host gave no answer)
npm run check:export # Export budget (files, MB, per-file) + over-long titles/descriptions; runs as postbuild
npm run freshness    # Is the site still updating? The daily check (see "Deployment"); run from main
npm run check:published  # Did this checkout change a population release the live site already serves? (the deploy runs it)
```

`scripts/patch-next.mjs` (postinstall and prebuild) fixes one Next 15.5 bug: when a link's RSC
fetch fails, Next falls back to a full load of the payload's address, so the reader lands on raw
text at `/pt/populacao/index.txt`; the patch sends that fallback to the page. `patch-next.test.ts`
fails if a Next upgrade moves the code; delete both with the move to Next 16, which fixed it.

`npm run check` misses static-export prerender failures (a `useSearchParams` without
Suspense, a route with no params): before a release, build the export from a copy
(`git archive HEAD` into a scratch folder, symlink `node_modules`, `npm run build`), never
with `next build` in the working checkout. `postbuild` runs `check:export`, which fails over
the budget (220 MB, 13 000 files, 10 MB per file; it warns from 190 MB and 11 500 files;
`EXPORT_BUDGET_MB`, `EXPORT_BUDGET_FILES` and `EXPORT_BUDGET_FILE_MB` raise the limits after a
plan change), prints what the export will weigh once every game of the season has its page (and
warns when that is over the budget) and lists, without failing, every page whose title passes 70 characters or
description 160 (`createPageMetadata` also warns once per page at build). It also weighs
`staticwebapp.config.json` (`SWA_CONFIG` names another file), which Azure refuses past
20 KB: it fails there and warns from 18 KB (the `/x` plus `/x/*` 404
pairs are the first rules to compact).

**What a page weighs.** Next writes every page three times: its markup, the same tree again as the
payload inlined in the HTML, and that payload once more as `index.txt`. Two rules keep it small.
Long or repeated markup goes in a client component with no state or effects, which travels as a
reference and its props (`payload-views.test.ts` lists them: the chrome, `ChartTable`,
`MunicipalityTable`, `HundredVoters`, `OtherFixtures`). And a client component is handed only what
it draws, never a whole feed: each player's page carried all 40 players' games until
`playerPageData`, each club's page 300 full seasons until `clubDuels`. Each Liga round adds nine
match pages in two languages, so 10 KB on a match page is 6 MB by May. The two rules took the export
from 200 MB to 138 MB in November 2026 and from 201 MB to 164 MB in December, when the growth of the
season would have stopped the deploys in February.

### Deployment
The project deploys automatically to Azure Static Web Apps via GitHub Actions when pushing to `main`. The deployment uses:
- `AZURE_DEPLOYMENT_TOKEN` secret for Azure authentication
- Static export configuration (`output: 'export'` in next.config.js)
- Builds to `out/` directory, and `api_location: "api"` sends the one server function with it (see "Consoada, the hidden game")
- A pull request runs the same checks and build, then tries a preview upload; the Free plan's three staging environments are usually held by open pull requests, so a refused preview only warns (`continue-on-error` on pull requests) and never fails the run. On `main` the upload is the deploy and must succeed.

**Freshness.** A static export stands still without anyone noticing: from 24 October to
1 November 2026 a data sync kept `npm run check` red and nothing deployed for eight days.
`.github/workflows/site-freshness.yml` runs `scripts/check-freshness.mjs` twice a day (07:17 and
15:47 UTC: GitHub may delay a scheduled run or drop it, and the first one due, on 19 November
2026, had not started an hour later) and after every deploy from `main`. It asks three questions:
did the last push to `main` deploy; did
a new forecast file reach `main` after the Liga games that were played (two or more games that
kicked off over 36 hours ago, with no data commit made after they could have ended, mean the
publishing job on the Mac did not run; one such game alone is taken for a postponement, which keeps
its date in the file); and does the live site serve the `game_fixtures.json` that `main` holds, an
hour after the commit. While any answer is no, the run is red and one issue, "estimador.pt has
stopped updating", stays open and assigned to the owner, with a new report at every run; it is
closed by the first healthy run. The rules and thresholds are in `scripts/lib/freshness.mjs`
(`site-freshness.test.ts`, which also reads the published fixtures file, so a renamed field fails
the tests instead of silencing the check). The script uses Node alone, so it still runs when a
broken lock file is why the deploys fail. The job on the Mac (`com.estimador.publish`, documented
in estimador-football `docs/com.estimador.publish.plist`) commits only when there is a new result,
on the days it is scheduled: a game played on another day waits for the next scheduled day.

**When the host does not answer.** "Deployment Complete" is Azure's word for an accepted upload,
not proof that the site serves it: on 18 November 2026 the Azure subscription was disabled, the
domain's DNS zone stopped answering and the app answered 404 on every path, while every deploy
still reported success. Both checks now say which failure they met (`scripts/lib/reach.mjs`:
`describeFailure` reads the code `fetch` hides behind "fetch failed", `reach` asks one URL a few
times; `site-reach.test.ts`). The smoke check asks the host once before its walk and exits 3
within two minutes when there is no HTTP answer at all (it used to sit for up to 47 minutes), every
request has a time limit (`--timeout`, 30 s), and the deploy job and its smoke step have
`timeout-minutes`. The freshness report names why the homepage did not answer and, when it is not
there, asks the app's own Azure address for it (`APP_BASE` in `scripts/check-freshness.mjs`,
`hostVerdict`): 200 there means the fault is the domain or its DNS, anything else that the host is
not serving. A name that does not resolve is never a deploy's doing: check the domain, its DNS
zone and the subscription before re-running anything.

**A published population release never changes in place.** `/data/population/v*` is served
immutable for a year, so a browser that holds one of a release's files never asks for it again: a
deploy that edits a file of a release the site already serves leaves those readers on the old
bytes, with every check green. The deploy workflow runs `scripts/check-published-data.mjs` before
the build (`npm run check:published`; rules in `scripts/lib/published-data.mjs`,
`published-data.test.ts`). For every release folder it makes two comparisons: the folder against
its own `manifest.json` (the SHA-256 of every other file: a hand edit or a half-finished sync
stops the run, with no network needed), and that manifest against the one the live site serves
(the run stops when both can be read and say different things, and the files are named; spacing
and key order alone are not a difference). A release that is not on the site yet passes; a site
that cannot be asked is reported and does not stop the run. The correction to a published
release is a new release number, as v1.0.1 to v1.0.3 were; a folder that is retired is removed
whole. A number the site has served stays spent, even after a rollback: once its folder is gone
from the site the check takes the same name with other content for a new release, while the
readers of those hours keep the old files, so what comes back is the next number. Only on the
owner's word, `PUBLISHED_DATA_CHANGE_OK` in that
workflow step's `env` lets one change through: the stopped run prints the value to set
(`<folder>@<hash>`), which names the content it accepts, so it opens nothing that comes later.

## Route Structure

Every page lives under a locale prefix (`/pt/…`, `/en/…`, routes in `src/app/[locale]/`);
the paths below omit it.

```
/                                  → Hub homepage (section summaries)
/populacao/                        → Synthetic population (see "Population section")
/populacao/casas/                  → How many homes: a question about households, by municipality
/populacao/cruzar/                 → Any two questions crossed, for the country, a municipality or a parish
/desporto/liga/                    → Liga Portugal forecast (+ /jogadores, /jogo-previsoes, /modelo, /dados, /2025-26, /{club}, /jogo/{slug}, /jogador/{slug})
/desporto/liga/metodologia/        → Liga Portugal methodology
/economia/                         → Economy (in preparation; noindex while unpublished)
/economia/metodologia/             → Economy methodology
/eleicoes/proximas-legislativas/   → Live legislative nowcast (no election date; updated by the Mac job)
/eleicoes/proximas-legislativas/concelhos/ → The same estimate in each municipality (+ /eleicoes/concelho/{code})
/eleicoes/proximas-legislativas/historico/ → Every estimate published, to cite and download (#2026-12-22 opens a date)
/eleicoes/noite-eleitoral/         → Election nights replayed, and the live one when there is one (see "Election night")
/eleicoes/arquivo/                 → The archived election forecasts, and what happened (#resultados)
/eleicoes/presidenciais/           → Presidential 2026 forecast (archive)
/eleicoes/legislativas/            → Parliamentary 2025 forecast (archive)
/eleicoes/legislativas/mapa/       → District map (parliamentary 2025)
/eleicoes/popularidade/            → How governments, Presidents and leaders have been rated since 2009 (unlisted until its file is there)
/eleicoes/quem-votou-em-quem/      → How each sex, age and level of education voted in 2025 (unlisted when its file has no margins)
/eleicoes/simulador/               → Seat simulator ("Mover votos", "Mudar as regras") on the official 2025 result
/artigos/                          → Articles (hidden from the chrome until a locale publishes one)
/sobre/                            → About (mission, author, one status list per section, #reutilizar: licence and citation)
/metodologia/                      → How each model works: the models side by side, five questions each
/eleicoes/metodologia/             → Election methodology (archive)
/privacidade/                      → Privacy
/marca/                            → Design system: the brand and component reference (noindex)
```

`staticwebapp.config.json` answers with a 301 for the bare root and `/index.html` (both to
`/pt/`), for the old URLs (`/forecast`, `/about`,
`/methodology`, `/map`, `/articles`, `/feed.xml`), for each section path typed without a
locale (`/economia` → `/pt/economia/`, `/desporto/liga`, `/eleicoes/…`, `/sobre`,
`/artigos`, `/metodologia`, `/privacidade`, `/populacao`, `/eleicoes/metodologia`), for the
shareable pages typed without a locale (`/dados`, `/qualidade`,
`/metodologia`, `/miniatura`, `/consulta`, the 20 regions `/populacao/regiao/{slug}`, the
Liga sub-pages, the 18 clubs `/desporto/liga/{club}`, `/desporto/liga2`, `/marca`), all to
`/pt/`, for `/{pt,en}/desporto` → liga and
`/{pt,en}/eleicoes` → arquivo, for the retired parish game (`/populacao/misteriosa`, with or
without a locale → the population hub of that language), and for the clubs that left the Primeira
(`/{pt,en}/desporto/liga/{avs,tondela}` → the 2025-26 review, `boavista` → the Liga page), and
for the retired simulator (`/{pt,en}/desporto/liga/simulador` → the Liga page of the same
language; the locale-less address → `/pt/desporto/liga/`).
SWA redirects cannot reuse a wildcard capture, so a new top-level section needs its own
line; `scripts/smoke-check.mjs` checks every redirect in the file. Deeper locale-less
addresses (a parish, a match, a player) reach `/404.html`, whose first script
(`src/lib/locale-redirect.ts`, mounted in `src/app/not-found.tsx`) replaces the address
with `/pt` + the same path, for the known section prefixes only.

## Architecture

## Design Language

**Instrumento** (owner decision of 11 October 2026; the exploration is in
`docs/design/directions-2026-10-11/`), **cut to one brand guide on 23 December 2026** (owner: "Don't want
to add a lot more design elements, especially if we're using more circles in the site. Maybe we should
move to squares?", then "Not just shape, but design elements in total. I want a consistent brand guide";
reviewed by Fable, Gemini Neon and Astra). estimador.pt reads like a measuring instrument: black ink on
white, 1px lines between instruments, findings as headlines, one shape for data and one grammar of three
marks, the same way on every page. Everything lives in `src/app/globals.css` (tokens and the mark
CSS), `src/lib/brand/index.ts` (hex values and font stacks for SVG, Plot and canvas code) and
`src/components/instrument/` (the primitives).
**Before adding an element, look for the one that already does the job; if none does, change one rather
than add one.** Gone, not coming back: circles for data, club crests, a second typeface, red and green
for change, smoothed lines, grey boxes, rounded corners, shadows, pills, coloured side bars, dark share
cards, cream paper, painted scenes, letter-spaced capitals.
**`/marca` is the design system's reference** (`src/app/[locale]/marca/page.tsx`, noindex, its
pieces in `src/components/design-system/parts.tsx`): fourteen chapters built from the live
components, with figures from the site's own formatters and contrasts computed. The same rules, for
the owner, are the "estimador.pt brand guide" Design System artifact. Change this section, `/marca` and
the artifact together.

- **The square** is the one shape for data: one square is one thing counted or placed (a result, a seat, a
  poll, a parish, a person out of a hundred, the end of a line). Never a circle. On a curve (`Hemicycle`)
  each square turns to face the centre. Its colour says what it is: the party's, club's or series' colour is
  the data, ink is what already happened, hollow with an ink border is the reader's guess or pick, hollow in
  its party's colour is a seat still open (Círculos). A 10px square goes before the name of a party, a
  candidate or a club; a key uses the chart's own squares, and there is no key when each line has its name
  at its end. No party or club is drawn in black (`BE` is burgundy, clubs that play in black are graphite).
  Maps are white land with a thin grey outline and squares on top; hatching is only for the map of parish
  sizes.
- **The reading rule**, printed in the footer (`<ReadingRule>`), and as a short key under any chart that uses the marks:
  - a **black square**: what has already happened (a club's points today, a game's result, the
    count that occurred);
  - a **yellow band between thin ink caps, with an ink median tick** (`<IntervalBand>`): the
    model's margin, a 90% interval unless the label says otherwise. `--color-signal`
    (`#ffd400`, `BRAND.signal`) means this and nothing else on the site (outside it, it is also the background of the X and LinkedIn profiles); `--color-signal-low`
    (`#fff1b3`) is a de-emphasised band (mid-table rows). Several lines in one chart show their margins as a pale tint of each line's own colour; that and the band are the only two ways to draw a margin;
  - a **lone tick on a short ruler** (`<NoMargin>`): one model run, no margin. Every figure from
    the synthetic population carries it (with `HONESTY.synthetic`) before the first number.
  The band's meaning never depends on the yellow (1.4:1): the ink caps, the median and the
  printed range carry it. In forced colours the band is drawn in CanvasText.
- **Mark and signature** (owner's pick, 11 October 2026): the interval mark drawn as the pages
  draw one (square caps on whiskers, a square-ended band, a median slot a little left of centre,
  `COUNTER_X`) and "estimador.pt" in IBM Plex Sans 700 with ".pt" in graphite, one colour (`#111`
  on white, white on ink). `<LogoHorizontal>` draws it from paths (`src/lib/brand/geometry.json`,
  `wordmark-paths.json`), so it never depends on the page's typeface; the link previews, the posts' images,
  the social kit and the population share card draw the same paths.
  `scripts/generate-brand-identity.mjs` writes `public/brand/estimador-logo*.svg`, the icons
  (square tiles) and the downloads from those two files (`wordmark.test.ts` holds them together):
  changing the logo is replacing the two JSON files and running `npm run brand`. Below 24px the
  small mark (`MARK_SMALL`, 32×32). `MarkLoading` cuts its travelling slot with a mask.
- **The ruler edge** (`RulerEdge`, `.ruler-edge`; owner's call, 11 October 2026): the site's one
  decoration, graduations on an ink rule aligned to the content column (a fine tick every 8px, a
  longer one every 40px, a full ink tick every 80px), always ending on a full tick
  (`.ruler-edge-fit`, CSS `round()`). The ticks point away from the content, so they never read
  as a chart's scale: in the header (and the 404's static header) they rise from the bar's bottom
  rule, on the logo's side only, ending at least 24px before the menu, so the current section's
  3px underline never meets a tick; in the footer they hang from the rule that opens it. Decorative
  (`aria-hidden`), unlabelled, no yellow, hidden in forced colours, never beside a figure.
- **Surfaces and lines**: `bg-paper` (white, the page and every panel; `cream` is a legacy alias
  for it) and `bg-field` (`#f4f4f4`, hovers, sunken areas; `parchment` is its alias). Three lines, all
  1px: `border-ink` opens every section and closes a table head, `border-rule` (`#d9d9d9`; `line` is its
  alias) separates blocks, `border-grid` (`#ececec`) stays inside tables and charts. One dash, for a
  reference line. No cards with backgrounds, no shadows, no radii (every `--radius-*` token is 0).
- **Ink**: two of them, `text-ink` (`#111`) for text and marks and `text-graphite` (`#5e5e5e`, 6.5:1) for
  secondary text and chart text; `--color-scale` (`#8a8a8a`) for minor ticks only, never for words. The
  `stone` ramp resolves to these two and `rule` (700 and up is ink, 400 to 600 graphite, 300 the rule), so
  prefer the names above in new code. Links are ink with an underline at rest. **No red for down and no green for up**: a
  change is written with its sign, in graphite ("+3,1 pp", "−1,8 pp"); a warning is a sentence with a 1px ink
  line at its left. The `red`, `green`, `blue` and `amber` ramps are left for the unpublished economy and
  Liga 2 pages. `palette-contrast.test.ts` and `palette-tokens.test.ts` hold the tokens. Colour otherwise
  belongs to the data: team and party colours keep their own maps (`teamColorOnPaper` reaches 3:1 on
  white), as squares, bars and lines, never as text.
- **Type**: **IBM Plex Sans** for everything, articles included (`@fontsource-variable/ibm-plex-sans`), in
  **six sizes** (`--text-*` in globals.css, no others exist: `text-xs` 12, `text-sm` 14, `text-base` 16,
  `text-lg` 20, `text-xl` 28, `text-2xl` 44; below 640px the last three drop to 16, 20 and 28) and
  **three weights**: 700 for titles and figures, 600 for h3, names, buttons and column heads, 400 for the
  rest. `text-2xl` is the page title and a headline figure, `text-xl` every section, `text-lg` a part of a
  section. No arbitrary `text-[…px]`, and nothing below 12px, charts included. `--font-sans` is text and
  `--font-display` the headline role, the same face; headline figures are `.disp` or `.fig`, names in
  tables `.name-cut`. Figures are tabular in every `td`/`th` and `.tnum`. `FONT_STACK` and
  `DISPLAY_FONT_STACK` in `src/lib/brand` mirror the two CSS stacks for Plot, SVG and canvas; change them
  together. Labels are sentence case at 12px in graphite. A small label above a title appears only at the
  top of a page and over the homepage's blocks. Fonts are self-hosted; no page view contacts a font host.
- **Icons**: eight Lucide glyphs, 16px, inside a control or beside a word: `Menu`, `X`, `ChevronDown`,
  `ArrowRight` (`ArrowLeft` for back), `ArrowUpRight` (another site), `Search`, `Check`, `Lock`. If the word
  already says it ("Copiar link"), no icon. Map zoom uses the characters + and −.
- **Primitives** (`src/components/instrument/`, server-safe): `IntervalBand` (lo/md/hi on the
  cell's own scale, `now` square, `result`, `pick` hollow square, `reference`, `low`), `Ruler` (the scale printed in a
  column head, same min/max as the bands below it), `ReadingRule` and the three glyphs,
  `NoMargin`, `ChannelHead` (an instrument's h2, optional serial such as "J8" or "v1.0.3", and the
  reading's date on the right, under a 1px ink rule: the site's one style of section heading, nothing under it), `Register` (a reading's facts as a ruled
  definition list, instead of pills or middle-dot chains), `PosHist` (where a club can finish,
  1st to 18th), `ProbBar` (an ink bar on a 0–100 ruler, no grey track), `ChartTabs` ("Gráfico |
  Tabela" as CSS radio tabs). Football adds `Coupon` (`src/components/football/Coupon.tsx`: the
  games to come with Lisbon kickoff and the reader's clock, 1X2 in whole numbers with the
  likeliest set heavier and nothing boxed or filled, the club-side stake under each game) and
  `SeasonRecord` ("O que dissemos e o que aconteceu"). There are six controls, all 44px,
  square, with a 1px ink border, filled in ink for the main action or the chosen option: `<Action>` (one
  filled button per view), `ChoiceGroup`, a field with its label visible above, the slider
  (`.square-range`: a black line and a hollow square), `<Disclosure>` and a link. Keyboard focus is the
  global ring in globals.css.
- **Findings, not questions**: a page or instrument with a result states it as the headline, in
  words people repeat, with the counts behind it in the standfirst ("O Porto é campeão em quase 7 de
  cada 10 simulações" / "O Porto vence em 33 065 das 50 000 simulações, o Benfica em…", from
  `src/lib/football-finding.ts`, which reads `victory_paths.n_target` when published). Questions
  stay only where the reader is asked something (a search label, a guess-first card). The
  election archive's headings are dated findings from its own files (`src/lib/election-findings.ts`);
  the population hub, parish and trust pages, the Liga sub-pages and the methodologies use findings
  or plain statements (methodology anchors follow the new slugs; `trust-pages.test.ts`,
  `football-methodology-anchors.test.ts` and `election-methodology.test.ts` hold them). FAQ-style
  `<Disclosure>` summaries, guess-first prompts and checklists may stay questions. Stakes are stated from the playing club's side (`src/lib/football-stakes.ts`:
  "Título do Porto: 55% se ganhar, 43% se empatar, 39% se perder"; under 5 pp, "Pouco em jogo.", with the 5 pp said once, in the lede above the games).
  Uncertainty is shown as an object (a band, a range printed beside it), not declared in hedging
  prose; dates are absolute and in Lisbon time (`formatReadingTime`: "11 out. 2026, 00:11"),
  never "hoje" or "amanhã" in a static page (the reader's clock, `ClockSwitch`, handles change).
- **No paintings, no mosaic**: the section scenes, the home art, `SectionIllustration`, `Mosaic`
  and their images are deleted; `PageHero` has no `icon`, `illustration`, `field` or `art`.
  `<EmptyStateMark>` is an instrument with no reading (a ruler and a dashed, empty band) on every
  empty, refused or error state; the 404 draws it larger (`size="lg"`).
- **One container** (`src/components/brand/Container.tsx`): the header, section tab rows, every
  `<PageHero>` and the page body share `CONTAINER_CLASS` (`mx-auto w-full max-w-7xl px-4`), so
  their left edges line up at every width. A narrower column is a `measure` inside it,
  left-aligned, never a second, narrower centred box (UXD-05).
- **Show/hide** is `<Disclosure>` (`src/components/viz/Disclosure.tsx`: a native `<details>`, 44px
  summary, a left chevron, sentence-case label): table twins (`ChartTable` uses it; new charts
  may use `ChartTabs` instead), map lists, FAQs, notes. MDX `<details>` get the same look from
  `.article-body details` in globals.css.
- **Choosing** (owner decision of 11 October 2026, after the games and interaction review;
  `/marca` §9 writes it as rules): a choice that changes what is shown in place is
  `ChoiceGroup`, or `choiceClass` + `CHOICE_GROUP_CLASS` + `<ChoiceCheck />` for markup of its
  own (`src/components/brand/Choice.tsx`: square boxes on one ink-ruled frame, the chosen one
  filled with ink and checked; `aria-pressed` on buttons, `aria-current` on links, a 2px
  outline in forced colours). An underline is for navigation only (links, the header, section
  tabs), never for "chosen". A long list (clubs) is a native select that acts on change; places
  use the search. Show more is `<Disclosure>`; an action is `<Action>` (primary, secondary,
  text; "Copiar link" secondary). A guess or a what-if is drawn hollow, never in solid ink. A
  readout sits beside its control, in a live region present from load. No multi-select filters
  on archived charts. Only the site's own models speak its uncertainty language.
- **Standalone links** are `<TextLink>` (ink, underlined, 44px). **Back links** are `<PageHero
  back={{ href, label }}>`, an arrow and the parent's own name ("← Liga Portugal", "← Distrito de
  Lisboa"), never "Voltar à …"; `kickerWithoutBack` drops the kicker segments that repeat it. The
  election archive pages open with "← Eleições" and the kicker "Arquivo de 2025" or "Arquivo de 2026".
- **Revision dates** are `<RevisedDate date="YYYY-MM-DD" />` in the PageHero's `meta` ("Revisto a 6
  de outubro de 2026"), a constant beside the page; a prose page's sitemap `lastmod` is its entry
  in `COPY_REVISED` (`src/lib/sitemap-dates.ts`; `sitemap-dates.test.ts` holds them together).
- **Numbers and ordinals** (`src/lib/typography.ts`): negatives use the minus sign U+2212
  (`MINUS`, `formatSignedNumber`, `withMinus`), in text, tables, SVG labels and chart ticks;
  football keeps `formatSigned`/`formatPp` (`football-format.ts`). Ordinals go through
  `ordinal(n, locale, gender)` ("5.º", "1.ª"; "5th"); football keeps `formatOrdinal`.
- **Chart frame**: every chart and standalone table of figures has a title, a source sentence
  (source, date, method link) and a table twin (`<ChartTable>` or `ChartTabs`); `<DataCard>`
  provides that frame (a title under an ink rule, no box or fill; `badge` is graphite text),
  `<Figure>` inside articles. A chart has one heading: when the card is the whole section, use
  `titleAs="h2"` (the section-size title) and write no h2 above it.
  The source line opens with the source itself, without "Fonte:" (only INE's own citation in
  `cite.ts` keeps it). Archived forecasts name their run ("Modelo estimador.pt, 9 000 simulações"
  and "Previsão de 16 de maio de 2025"). A new chart without a twin is not finished.
- **Wide tables on phones**: `ChartTable` keeps its first column and header row sticky with a
  `.scroll-cue` edge shadow; another scroll area gets `tabIndex={0} role="region" aria-label` and
  `.scroll-cue`. Figure columns right-aligned, words left (`columnAlignments`). MDX tables and code
  blocks are named, focusable scroll regions (`ScrollBlocks.tsx`).
- **Phones**: tap targets at least 44px (`min-h-11`; `:where(footer, nav) li > a` and `.tap-target`
  get it from the base layer on a coarse pointer or below 640px); form controls are 16px below
  640px; `html` has `scroll-padding-top: 5rem` (no `scroll-mt-*`).
- **Visualisations** (`src/components/viz`): every Observable Plot output goes through
  `quietPlot()` before it is inserted (the title and the twin are the accessible version); chart
  text is `FURNITURE.font` (`FONT_STACK`) in `FURNITURE.axis` (graphite). Series colours
  (`SERIES` in `theme.ts`) are a fixed order of four, never cycled, never on text; team and party
  colours keep their own maps. Lines are straight between points
  (`curve: 'linear'`), 2px, and end in a square with the name beside it; bars stand on a thin scale with no
  grey track. A table twin is a
  complete alternative: every point at the chart's resolution, bands or quantiles in their own
  columns. Nothing in an SVG is below 12px.
- **Chrome**: every page opens with `<PageHero>` (section name in the display cut, the title, a
  lede, the meta line) and closes with `<SiteFooter locale={locale} />`. The
  social kit (`scripts/generate-social-kit.mjs`, with `scripts/lib/og-cards.mjs` and `og-render.mjs`) is
  drawn from the same pieces. The profile picture, header and cover (`public/branding/profile-picture-1024.png`,
  `profile-header-1500x600.png`, `linkedin-cover-2256x420.png`) are the ones on the X and LinkedIn
  pages since 23 December 2026, the owner's pick: ink on yellow, no words, a hundred squares with
  one out of line. Yellow as a background exists only there.
- **Images that travel** (owner, 26 December 2026: "It should have an image that's self contained and
  shareable. We need to completely revamp the preview pages as well"): one kit, `scripts/lib/images/`
  (`canvas.mts`: words as outlines of IBM Plex Sans, squares, bands, rendered with resvg, no browser), for the
  link previews and the posts' images. Each is read on a phone without the page or the post around it: a
  headline that is a sentence, one drawing, the date or the source, the signature. White, no owner name, no byline.
  - **Link previews** (1200×630): `npm run og` (`scripts/generate-previews.mts`, before every build) draws one
    for each page with a finding, in both languages, into `public/og/{locale}/{route}.png`, and lists them with
    their alt text in `.previews.json`. Neither is committed. The builders are `scripts/lib/images/previews.mts`
    (one per route, the page's own headline and loaders; `src/lib/preview-words.ts` has the headlines a page
    lacks: a club, a game) over `preview-drawings.mts` (a different form for each kind of page). A page without one
    takes its section's by whole segments, then the site's, which is committed
    (`public/brand/preview-{pt,en}.png`, `npm run brand`): `src/lib/previews.ts` (`previewImage`), which every
    head uses. An archived season and the miniature never take their section's. A preview that cannot be drawn is
    a warning in the build log, never a failed deploy, and in `night` mode the nowcast has none (no polls before
    20:00). The address carries `?v=` and a hash of the image, so a network fetches it again only when it changed. A new
    page with a finding gets a builder; look at it with `npm run og -- --out /tmp/x --only <route>`.
    A parish and a município have their section's: their pages are one exported shell each.
  - **Posts** (1080×1350, one or two to a post: X shows two portrait images whole, side by side, and crops three):
    `src/lib/social/images.ts` decides what they say, `posts.mts` draws them. **The plain update comes first, with
    what changed since the last run** (owner, 26 December 2026: "people want to see changes from last model
    runs"): every party's seats, then its votes; every result of the round with the chance we gave it, then what
    moved. The single-finding drawings (a hundred results, the map, the trend) take turns as the second image.
- **The social scheduler** runs hourly on the owner's Mac (`scripts/social-reword-mac.sh`, launchd
  `pt.estimador.social-reword`: `--tick`, then `--reword`) and posts to X through a Chrome window there, open for the
  seconds a post takes (X answers a headless one with an error), on a profile of its own signed in to @estimadorpt
  (`scripts/lib/social-x-browser.mjs`, `scripts/social-x-login.mts`): X's API is paid and the owner chose not to pay,
  knowing X may suspend an account that scripts its website (24 December 2026: "I don't want to pay ... I'm not getting
  blocked for that"). `.github/workflows/social.yml` only shows the plan and the images after each deploy.
  - **When** (`scripts/social.mts`, rules in `src/lib/social/`): Liga Portugal at the end of a round and on the morning
    the next one starts (owner, 26 December 2026: "maybe also end of jornada, beginning of next summary"), a title duel on
    its own day, and the nowcast when it takes in a new poll. 09:00 to 22:00 Lisbon, three hours apart, two a day.
  - **Words**: templates over the pages' own loaders, worded by Gemini Neon, which also rewords each draft on the Mac so
    posts vary (owner, 23 December 2026: "do it locally using Gemini locally"), kept only when every figure, number word
    and name is the template's and a second call finds nothing moved, checked again at posting time, else the template goes
    out (`src/lib/social/rewrite.ts`).
    The images' headlines are Gemini's too (owner, 26 December 2026, of the ones the rules write: "They will get
    repetitive, that's the issue"): several offered per image, from the figures the drawing shows and with the last
    posts' headlines in view; one is used when its figures and names are the image's, it is not built or opened like a
    recent one, it fits, and a second call finds it true (`src/lib/social/headlines.ts`). Else the rule's own.
  - **The owner's say**: each post is a `social` issue; by default it goes out at its time unless he closes it or adds
    `hold` (23 December 2026: "Post unless I stop it"; `SOCIAL_MODE` veto; approve waits for his `approved` label;
    auto, off; `docs/brand/social-kit.md`). Nothing goes out before the opening post, the text he approved word for word in
    `src/lib/social/opening.ts` (24 December 2026: "we can't just start posting updates"), never reworded; while it is
    `null` nothing is drafted.
- **Communications**: one line ("Dados e modelos sobre Portugal."), one descriptor and two bios,
  written once in `src/lib/brand/descriptor.json` (`descriptor.ts` for the app) and read by
  `meta.defaultDescription`, the footer blurb, the feed description, the site's link preview, the social
  kit and the README; `descriptor.test.ts` fails on a retyped copy. `npm run brand` regenerates
  every logo, icon and social asset. Voice: sentence case, findings as headlines, uncertainty
  drawn and dated with its source, one action per piece, no emoji or exclamation marks. **No middle dots
  (·) between words, phrases or figures** (owner, 26 November 2026: "I don't want dots in between words"): write a
  sentence, use a comma, or put the parts on separate lines. No page or share card carries one (only `/marca`'s
  "don't" examples).
  **Gemini Neon writes the site's text, not Claude** (owner, 22 December 2026: "I absolutely hate the text in
  all of the pages. Let Gemini Neon write everything"). Every page was written by it that week; a new page,
  section or rewrite goes to it too, with the facts and the rules below, and Claude checks the facts, the
  placeholders and the tests and sends wrong or clumsy passages back. **Headings** (owner, the same day:
  "I don't like 'de onde vem' and 'o proximo jogo, cem vezes'"): a plain name or a whole sentence with a verb,
  never "De onde vem…" / "Where … comes from", never a noun, a comma and a short tag
  ("Hipóteses de título, jornada a jornada").
  **Copy that does not read as generated** (owner, 22 December 2026: "some of these things have lots of AI smell",
  after a review by Gemini of every page): short plain sentences with a fact in each. No em dashes, no "não é X, é Y"
  or "X, não Y" for effect, no clipped negation at the end of a sentence ("sem adivinhar"), no colon that reveals, no
  "honesto" or praise of our own transparency, no aphorisms, no sentence about the page itself, no instruction for
  what a control already says, and a caveat once on a page, beside the number it is about.
  Portuguese copy addresses the reader as **tu**, never você; English is en-GB. Portuguese keeps
  the English tech terms PT-PT readers say ("download", "link", "checksums", "online", "email",
  "feed", "app") and never shows production jargon ("empacotamento", "bundle", "contrato",
  "pipeline", "o produtor"): the publisher is estimador.pt, so copy says "nós". Page titles go
  through `siteTitle()` (one suffix " | estimador.pt", never typed). No `twitter:creator` or
  `twitter:site` until the owner confirms the account.
- **Licences** (owner decision of 6 October 2026): estimador.pt's own data and model outputs are
  CC BY-NC 4.0: the synthetic population (every `pt-synthpop` release relabelled in place;
  `PINNED.checksums` in `scripts/sync-population.py` pins the changed files), the Liga Portugal
  open data (`/desporto/liga/dados`) and the archived election forecasts. `/sobre#reutilizar` is
  the one site-wide answer. Material from others keeps its own licence and every attribution says
  which licence covers which part: INE's Censos 2021 data and DGT's CAOP 2021 geometry stay CC BY
  4.0 (`SHORT_ATTRIBUTION` and `releaseCitation` in `src/lib/population/cite.ts`). Third-party
  football data are never relicensed: `/desporto/liga/dados` marks them "Fora da licença" per file
  (`FILE_DOCS[].thirdParty`: SofaScore results and match statistics, FotMob xG, Pinnacle and
  Bet365 odds via football-data.co.uk, SofaScore injuries and suspensions, Transfermarkt market values). Polls, official
  results, odds and the brand stay outside the grant too.

## Homepage

One thing to do with each model, each in the form that suits it (`src/app/[locale]/page.tsx`, pieces
in `src/components/home/`). Rebuilt on 22 December 2026 after three proposals the owner judged:
news-led sections ("I think you can do better"), a hundred dots for every model ("too much space and
repetitive across models? But interesting!"), then this one, which he approved. The rules that came
out of it: **compact** (about 2,250px of `<main>` on a phone, 1,100 on a desktop) and **a different
form for each model, never one device repeated**.

- **Se as legislativas fossem agora**, the hero (`NowcastHero`, server; `HundredResults`, client): the
  h1 counts who comes first in a hundred possible results (`hundredTitle`), the hundred are squares
  coloured by who elects most seats (a slider for the keyboard, a drag for the finger, "Sortear um"
  for one at random), and the three largest parties' seats sit beside them from 900px, on one ruler with
  the yellow band, 2025's black square and the 116 line; a chosen result is a hollow square on the
  same ruler (`IntervalBand`'s `pick`). `loadNowcastHundred` (`src/lib/utils/home-loader.ts`) picks
  the hundred from the build-only draws with `hundredOutcomes` (`src/lib/nowcast-outcomes.ts`): seeded,
  so a build repeats, first places in the proportions of all the draws, ties apart. The seats are the
  Resumo page's (`nowcastOverview`). Never "simulações": "resultados possíveis".
- **The 2025 sentence** ("Em 2025 prevíamos 90 deputados para a AD (elegeu 91), 70 para o PS (elegeu 58)…"): what the archived
  forecast said and what happened, for the three largest parties, read from the archive
  (`loadLastForecastRecord`, `recordWords`). The owner chose to publish it, and only beside the live
  estimate ("the only reason to build this is for the nowcast, otherwise it's old news no?"), so it
  lives in the hero and leaves with it. The whole comparison is `/eleicoes/arquivo#resultados`.
- **A freguesia** (`ParishBlock`, `ParishMap`): every parish as a square on a canvas map that is tapped
  (`src/lib/home-map.ts`), the search (`ParishSearch` with `onChoose`), four published answers as
  printed in the release (`parishFacts`, `src/lib/home-parish.ts`), the no-margin mark with
  `HONESTY.synthetic`, and where the parish's district stands in the live estimate
  (`districtSentences`, only while there is one). It opens on Belém (`DEFAULT_PARISH`) or on the parish
  the reader chose last (`estimador:freguesia:v1`). The map colours no statistic: it is a way in.
- **Liga Portugal** (`LigaBlock`, `SeasonLines`): the season as lines, matchday by matchday. The three
  likeliest champions, or the reader's club (`estimador.club`) in the one race it is in: the title from
  1%, relegation from 5%, else the top half (`clubRace`, `src/lib/home-liga.ts`), with its next game and
  what is at stake (`clubStake`), which turns with the reader's clock.
- One row of links closes the page (the simulator, Contra o Modelo, the open data, how the models work,
  the latest article). **Economia** appears only once it publishes (`EconomyPanel`).

The map and the parish list are fetched only as their block comes near (`useNear`).
Below 900px the page is one column; from 900px two. Each block opens with a small label naming its
section ("População", "Liga Portugal"; `HOME_LABEL`). The daily parish game was the third block until
26 December 2026, when the owner removed it ("no one knows freguesias … not a great use of a synth
pop, as that would be possible with census data"); Gemini Neon and Astra agreed, and both said to
leave its place empty rather than fill it. Blocks side by side share five rows (`HOME_BLOCK`, a CSS subgrid: title, control, drawing, sentences, links) and end on
one line in every state; the drawings take up the slack (owner, 22 December 2026: "i don't like the different lengths in
the middle section").

What leads is an editorial setting in `src/lib/config/homepage.ts`. It ships as `HOMEPAGE = {
mode: 'nowcast' }`: the hero above (owner's call, 4 December 2026: "given that we have a legislativa
nowcast, I think we need to make it the hero"). When the nowcast's files are missing or fail the
loader's checks, the build logs a warning and the page keeps the standard layout: the brand line as a
small h1 with the reading rule, the two blocks, then the elections channel (`ElectionsPanel`: the
nowcast's seats when there are any, and one dated finding per archived election). `{ mode:
'standard' }` is that layout on purpose. Election mode (`{ mode: 'election', election: '<id>' }`;
preview with `HOMEPAGE_MODE=election HOMEPAGE_ELECTION=presidential-2026 npm run build`, and
`HOMEPAGE_MODE=standard` or `nowcast` the same way): the configured election's lead panel comes first,
then the same two blocks; an id without published data falls back to the standard layout with a
build-log warning, and a past election is labelled an archived forecast. On an election's two days
`{ mode: 'night' }` puts the live night in the lead (`NightHero`: what the projection says now, and its
needle) and takes every figure that comes from polls off the page (see "Election night"). Every number on the page
comes from the loaders; the blocks' copy is inline in pt and en, `ElectionsPanel`'s lives under `home`
in `messages/*.json`.

## Economy section

In preparation. One editorial flag, `src/lib/config/economy-status.json`
(`{ "published": false }`), read by `src/lib/config/economy-status.ts` (`ECONOMY_PUBLISHED`,
`economyState(asOf)` → `preparing` | `paused` | `live`). Data age never publishes the section; it can only pause
a published one (the 20-business-day guard in `economy-time.ts`). While the flag is off:

- `/economia` is the explainer ("Como ler a economia", no number, no date, no promise of
  a return), which gives its status once, in the kicker ("Economia em preparação",
  `economics.preparingEyebrow`) and the lede ("Esta secção ainda não publica números…");
  the reading card under it has no pill and
  no painting (`EconomyReading`), and its way on is "Metodologia da economia"
  (`economics.methodologyTitle`). The status line for lists is `home.economyPreparingStatus`; and
  `/economia/metodologia` states its status once, as the hero's lede (`economics.methodologyPreparingNotice`:
  "Os valores desta página vêm de um teste interno do protótipo…"), under one kicker
  (the back link) and a `RevisedDate`; both are noindex and
  out of the sitemap, and have no link preview of their own (they use the site's);
- the economy is absent from the header, the mobile menu, the footer and the homepage
  (`siteNavigation`, `SiteFooter` and the homepage read `ECONOMY_PUBLISHED`; the pages stay
  reachable by address), and `/sobre`'s status list says it is in preparation;
- no economy figures are served: `public/data/economics/` is empty and git-ignored (the
  July 2026 `dashboard.json`/`stories.json` were removed), `validate-data` has no economy
  entry, and the loaders are only called when `ECONOMY_PUBLISHED` is true;
  `./scripts/sync-data.sh economics` refuses to copy anything while the flag is off, and
  `./scripts/sync-data.sh all` never touches economics;
- `/economia/metodologia` describes the prototype tested up to July 2026 in the past or
  conditional tense (internal backtest figures labelled as such, no open-code claim until
  the repositories are public), set in `.article-body` with the shared MDX components.

Launch checklist: `components/economics/` out of `UNPUBLISHED` in `src/lib/brand/brand-guide.test.ts` and its tiles brought to the brand guide, table twins for the seven charts without one, the copy moved into
messages, en-GB dates, the methodology rewritten for the published panel (present tense,
the live track record, a link to the code), then set `published: true`, remove
`/public/data/economics/` from `.gitignore`, run `./scripts/sync-data.sh economics` and
restore a required `economics/dashboard.json` check in `scripts/validate-data.mjs`. The flag
alone restores indexing, the sitemap entries, the nav and footer items and the
homepage panel.

## Model explanation pages

Redesigned on 22 December 2026 (owner: "completely redesign the pages where we explain how each
model works", then, on a first version made of static steps: "I actually wanted something more
interesting like the vertical scroll animation pages"). Every model is **one drawing that changes
as the reader scrolls**, on one skeleton (`src/components/method/`):

1. a hero whose title is the number or the finding ("O cálculo dos 66% do Porto");
2. the scroll story: `ScrollStage` (client, one canvas) with a list of `Scene`s (`*-scenes.ts`, plain functions, `stories.test.ts`) and one server-rendered
   `<Beat id title long?>` per scene. A scene lists **marks by number** (`Mark`, centre-based) and mark
   `i` of one scene turns into mark `i` of the next, so a game becomes a club and a poll a scenario;
   `under`/`over` draw the axes, names and counts with `Pen`; `play` (0 to 1) is how far the scroll has
   played the scene, `carriesOn` keeps a picture that only zooms or adds to itself. The arithmetic is
   `src/lib/scroll-scenes.ts` and `scroll-story.ts` (pure, tested); `countScene` (`count-scene.ts`) is the
   shared last act, simulations falling into the column of whoever wins, with the published share under it.
   The drawing sticks under the header on a phone (text below it) and beside the text from 1024px; the
   text is a sticky box that stays while its scene plays (the room after it is a block, `::after`, never
   padding: a sticky box does not travel into padding), and one taller than its place scrolls to its end
   first (`--tall`). The canvas is `aria-hidden`: every figure it shows is in the text or in the
   `<Disclosure>` "Os mesmos dados em gráficos e tabelas", with its table twin. Reduced motion cuts instead of moving;
   without scripts, or on a phone held sideways, the text reads as a page. One device per model, never
   the same picture twice (owner's taste, the same day, on the homepage);
3. what the model does not know (`LeftOut`) and, where a check is published, what was said
   against what happened (`CheckScale`: hollow square, black square);
4. `MethodDetails`: the MDX's full account, one closed row per `## ` section
   (`splitMethodSections`, `src/lib/method-sections.ts`), ids kept, and `OpenOnHash` opens the row
   a link points into. Never drop a section's id: charts across the site link to them.

| Page | Component | Numbers from |
| --- | --- | --- |
| `/desporto/liga/metodologia` | `LigaMethod` + `LigaStory` (`src/lib/method-liga.ts`; follows the club with the best title chance) | latest md file, `samples.json`, the season's record |
| `/eleicoes/proximas-legislativas/metodologia` | `NowcastMethod` + `NowcastStory` (`src/lib/method-nowcast.ts`, `loadNowcastMethod()`; text in `src/content/nowcast-methodology`) | the nowcast's files and the seat draws |
| `/eleicoes/metodologia` | `ArchiveMethod` + `ArchiveStory` (`loadArchiveMethod()`) | the archives; the comparison with the results is on `/eleicoes/arquivo#resultados` |
| `/populacao/metodologia` | `MethodStory` + `WhatComesOut` | `meta.json`, `release.json` |
| `/economia/metodologia` | `EconomyMethod` + `EconomyStory` | the internal test's figures, typed as in the MDX: no feed exists |

`/metodologia` sets the models side by side: what goes in, what it does, what comes out, its
margin (with the reading rule's mark) and how it is tested. A page's text avoids statistical terms
in the steps and leaves them to the rows. Forecast pages change with their data, so no test or
sentence pins a value.

## Consoada, the hidden game

`/consoada/` (owner, 26 December 2026: "a hidden for fun game for my friends", "not for the wider public") is a pixel-art
Christmas dinner: the player is the guest of a family drawn from the synthetic population and a language model writes what
they say, in the region's speech. It is not part of the site: plain files in `public/consoada/`, outside Next, the brand
guide and the copy rules, noindex, linked from nowhere; never add it to the menus, the sitemap or a post. It is the one
exception to the population's rule against stories about a household, on his word, so `familias.json`
(`scripts/build-consoada.py`, `--check`) carries only a region of speech: no parish, municipality or religion.

- **`api/consoada`** is the site's only server code, a managed function (Node 20, no dependencies, stops at 45 s). It needs
  `ESTIMADOR_AI_ENDPOINT`, `ESTIMADOR_AI_KEY`, `ESTIMADOR_AI_DEPLOYMENT` and `CONSOADA_PASSPHRASE` in the Static Web App's
  settings, never in this public repository. The model is the site's shared Azure resource, `estimador-ai`.
- `guiao.js` is what the model is told (humour, each region's speech, the format). Being understood comes before being clever
  (owner, of the first dinners: "The dialogue I had didn't make sense"): one quarrel a night (`assunto`, from `TEMAS`),
  shown before the first scene, and each line answers the one before. To judge a change, read whole dinners:
  `node scripts/try-consoada.mjs` plays them in the terminal with those variables set.
- The page writes no jokes of its own. While the player reads, it already asks for the scene after each of the three choices.

## Population section

The synthetic population release (`pt-synthpop` v1.2.0, dated 2026-12-11; microdata on
GitHub releases, `POPULATION_DOWNLOADS`). Config, routes and the release number live in
`src/lib/config/population.ts`; code reads `POPULATION_RELEASE`, never a typed version.
v1.2.0 replaced v1.0.3 (5 October 2026) with a population generated anew (v1.1 was never
published; v1.0.3 had replaced v1.0.0 to v1.0.2, and GitHub shows it on 6 October:
`GITHUB_PUBLISHED`). Every parish answers every question with its own numbers (25 in v1.2.0:
v1.0.3's eight, twelve more, and five census facts in their own file, two tilted to parish
tables and three under "Modelado"), no cell is suppressed, and a category with no one
in it shows "0,0%". **Households (v1.2, DECISIONS §65):** every resident of a collective
quarters is a one-person row of the household file (`is_institutional = 1`), so the
package's `n_households` (4,295,104) counts them; the site prints private households
(`generated_households` = `n_households - n_institutional_persons`, `meta.counts.households`
4,149,096, checked by the sync against metadata `nucleus_derivation.private_households`)
and the collective-quarters residents beside them (`place.collective_residents`,
`meta.counts.collective_residents`; `meta.counts.household_rows` and release.json `counts`
keep the row count for `/dados`).
**Contract 2.0 (October's branch `populacao/quality-v2`, merged for v1.2.0; DECISIONS §26-§28 and doc
221 §12-§13 in the model repo):** the A/B/C grade is gone. Each parish shows its **size
band** (`lt_500` / `500_2k` / `2k_10k` / `gt_10k`, by INE's residents with the release
ruler's bounds: under 500, 500 to 1,999, 2,000 to 10,000, over 10,000; `SIZE_BAND_COPY` in
`labels.ts`; INE's residents are "habitantes" in Portuguese copy), a **note** for that band
(`bandNote`: the site's own sentences since December 2026, with the band's median read from
`meta.size_bands`; the release's `note_pt/en` stay in `meta.json`, unshown), and its **error**
(`person_srmse_median`, the median SRMSE of the 12 fitted person tables, written as a share
of the average size of the table's numbers, "1,7%", with the producer's `_percent` rule:
`formatErrorPercent`, `parishError`; the run-to-run spread in percentage points,
`formatErrorPoints`), beside its band's median; the release's one-run rule is `meta.one_run`.
DECISIONS §28: percentages everywhere a parish error or band median is printed (the
quality page's charts too; `formatFit` stays for raw column values), each band's error and
spread side by side on `/qualidade` with no cut-off, and **one release on the site**: the
sync removes an earlier release's folder whole (a served release folder is immutable and
never trimmed) and writes, inside the current one, `replaced/v<old>/q/<bucket>.json` from the
package's `public/permalink_map.json` (each old id to its parish and question in this
release; 24,737 v1.0.3 ids, 0 unmapped), so an old link opens a "release replaced" page
(`consulta/other-release.ts`, `replacedLookupPath`, never claiming anything is the same
across releases) that links to the same question in the current release; validate-data
fails on any other `v*` folder. The site reads 2.0 only: `assertPublishable`,
`validate-data.mjs` and the sync refuse contract 1.0 by name; the quality wording is also
tested on `src/test-fixtures/population-v2/`. Household size, household type, "who lives alone" and
"elders alone" (like multigenerational) count private households only
(`is_institutional = 0`); the producer writes pt-PT display values ("18,0%") and
`formatDisplay` sets the decimal mark per locale. The package's `nuts2` is NUTS-2013 from
v1.0.3 and its município names are INE 2021's; the site keeps CAOP 2021 names. The history
sentence lives once, in `SUPERSEDED` (`src/components/population/quality/copy.ts`, with
`REPLACED` and `GITHUB_PUBLISHED` beside it). The quality page renders no band verdict: the
scorecard's pre-registered ranges (`band_reading`, `band_position`, the strata notes,
`in_band`, `coverage_in_band`) were set for an out-of-fit check with the earlier engine,
the page's errors are in-sample, and none of them is shown (MR2-02); `scorecard.json`
stays verbatim. Size bands are reading guides, not gates. The release is dated by its own date
(`POPULATION_PUBLISHED`) on the population pages, the homepage and `/sobre`; only
`/populacao/dados` also gives a GitHub date, where `GITHUB_PUBLISHED` has one.
The release is CC BY-NC 4.0, INE's data CC BY 4.0 (see "Licences" in "Design Language"):
`/dados`, the parish page's licence row, the hub's data card, the methodology, the cite line,
the share card and the Dataset JSON-LD say so.

**Caveats.** `RECIPE_CAVEAT` (`labels.ts`) and `SITE_NOTES` (`data/dictionary.ts`) are empty
since v1.2.0: v1.0.3's `household_type` answers did not match the microdata, v1.2.0's equal
the private-household `hh_type_top` shares in all 3,092 parishes (checked 11 Dec 2026). A
caveat added there reaches the card (an ink-ruled "Nota."), the source line,
the methodology row and the `/dados` column. `SITE_LABEL_MAPS` is empty too: the release's
`label_maps` carry the three columns v1.0.3 left out.

**Freguesia misteriosa (retired 26 December 2026).** The daily game (four parishes, clues from
the answer's published responses) was removed from the site with its page, homepage block, menu
item, hub card and storage key; `/populacao/misteriosa` answers with a 301 to the population hub.
Readers who played keep the old `estimador:misteriosa:v2` record in their browser; nothing reads it.
The release still carries the game's deck (`game/*`), which `sync-population.py` writes and
`population-data.test.ts` checks as part of the bundle's contract, so `POPULATION_GAME_EPOCH` stays;
the site never fetches those files. Do not bring the game back at concelho level: the owner's point
was that its clues are census marginals, which need no synthetic population.

- **Routes** (`src/app/[locale]/populacao/`): hub `/populacao`, parish pages
  `/populacao/freguesia/{CODE}` (6-char DICOFRE, e.g. `0302FA`), regions
  `/populacao/regiao/{slug}` (`regionSlug`), `/qualidade`,
  `/dados`, `/metodologia`, shared query links `/populacao/v/{release}/q/{id}` (served
  by `/populacao/consulta`), `/casas` (the household question), and `/miniatura` (an imagined explainer with invented
  people, noindex, not the release).
- **Data**: `./scripts/sync-data.sh population` (`scripts/sync-population.py`) writes
  `public/data/population/v{release}/` (meta, places, parish/<code>, national, game,
  q, scorecard, release, and `manifest.json`: the release and contract versions, the
  data status, the source hashes and the SHA-256 of every other file, which
  `scripts/validate-data.mjs` checks, so a hand edit or a half-finished sync fails the
  check). Server code reads it through
  `src/lib/utils/population-data-loader.ts`, browser code through
  `src/lib/population/client.ts`. To bump: re-sync, change `POPULATION_RELEASE` (config and
  `scripts/validate-data.mjs`), the asset sizes in `POPULATION_DOWNLOADS` (tested against
  release.json), `SUPERSEDED` if the history changes. What the
  site still asks of the producer, and the calls it took without them, are in
  `docs/population/producer-feedback-v1.0.0.md`.
- **Data rules** (rewritten 26 December 2026 on the owner's word: "A typical household is not an invented
  individual, that's a stupid rule. Review the rules thoroughly as well"; they replace doc 206 §3):
  - **What to build with it**: what a census table cannot answer, above all facts about the people who live
    together. If an ordinary table can do it, use the table.
  - **Households may be shown**, typical or generated, by age, work and home. Never a name or an address,
    never as a real family in a real place, and never as a story about one.
  - **Any figure may be calculated from the published files**, by a tested script kept in this repository, and
    is shown with what it is a share of. Counts are printed to three figures.
  - **Maps** may colour municipalities by a figure, in four or five bands. Parishes only by a figure fitted to
    INE's own tables (or by size, as the parish map does). A parish's own crossings may be shown as a table with their
    margin, published by INE or not (`/populacao/cruzar`, owner, 26 December 2026).
  - **Comparisons**: free for figures fitted to INE's tables. For figures about households, name a difference
    between two municipalities only from 10 points up, until a second run of the model measures the noise.
  - **Order**: municipalities may be sorted, and the highest and lowest shown, without numbered places and only
    those with enough homes in the question. Never parishes of under 2,000 people.
  - **Ranges** are shown once they have been measured, never before.
  - **One line** says it is an estimate, by the page's first figure, once (`PAGE.meta` on `/populacao/casas`,
    `HONESTY.synthetic` on parish pages). `HONESTY.positioning` is read from `labels.ts`, never retyped.
  - **Kept**: a published release never changes; INE's sample records are never published; no claim about causes;
    religion and predicted votes are never shown for a named parish; INE's credit and the licence on every page.
- **Em quantas casas?** (`/populacao/casas`, 26 December 2026; owner's pick of eight ideas): the reader edits a
  sentence about the homes and the people in them and gets how many homes it is, in the country and in each
  municipality, on a map in five bands (ink density), with the highest and lowest five and a sentence to copy. The
  data are `public/data/homes/homes-v{release}.json`, every private household of the release counted by 18 yes-or-no
  facts, written by `scripts/build-homes.py` from the published parquet files (`--check` compares; rerun it at each
  release bump: `validate-data` and `homes.test.ts` hold the file to the release). The engine is
  `src/lib/homes/question.ts`: the first two choices say which homes (the denominator), the other three what is asked
  of them, and with nothing asked the share is of all homes. Every word is in `src/lib/homes/copy.ts`; a finding is
  glued from the same words as the choices, so a new choice must read well in `finding`. The question lives in the
  address (`#kid12.any.allAway.no65.any~1009`). Shares are hidden under 100 homes and listed from 1,000. The map's
  ground is `MapGround`, shared with the election map.
- **Cruza duas perguntas** (`/populacao/cruzar`, 26 December 2026; owner: "I want xrosstabs that wouldn't be possible with
  INE!! Otherwise it's just useless, when we have the true data"): any two of 21 questions about the people of 15 or more in
  private homes, five of them about who they live with, for the country, a municipality or a parish, as a table whose
  every figure can be tapped for its sentence and its map. The counts are `public/data/crosses/v{release}/`, written by
  `scripts/build-crosses.py` from the published parquet files (`--check` compares; rerun it at each release bump): a file for each
  pair (country and municipalities) and one for each municipality's parishes, so a view costs about 10 KB. The questions, their
  order and the pairs left out are `src/lib/crosses/questions.ts` (`goTogether`; who one lives with and transport is out,
  because the population misses it by 5 to 8 points), the words `src/lib/crosses/copy.ts`. The margin of each row (`margin`) was
  measured: against INE's tables outside the fit for places, against the census sample for the country; change it only with
  a new test. Groups under 100 people have no shares and parishes under 500 people show their municipality.
- **Parish shell + rewrite**: one exported shell per locale
  (`generateStaticParams` → `[{ code: '_' }]`); `staticwebapp.config.json` rewrites
  every `/{locale}/populacao/freguesia/*` to it (except the shell's own `_/index.txt`
  payload, served as itself) and `/populacao/v/*` to the consultation
  page. The shell's static HTML names no parish and carries no canonical, hreflang or
  noindex (any of them would apply to every parish at once); its og:image and
  twitter:image are the population section's preview, since link previews run no script (per-parish
  previews are a later, server-side step). The shell page, not the `[locale]` layout,
  renders its pre-hydration script, as its first child, before the header, as an async
  inline module (`<script type="module" async>`: React puts the stylesheets first in
  `<head>`, and a classic inline script after them waits for the CSS; an async module runs
  as soon as the parser reaches it, UXM3-13):
  `parishShellScript(locale)` (`src/lib/population/prefetch.ts`) reads the code from the
  address, writes the parish's canonical and pt/en/x-default alternates (marked
  `data-parish-head`) and starts the `meta.json` and `parish/<CODE>.json` requests (plain
  `fetch()` calls, not preload links) while the JavaScript downloads, leaving them in one
  window key, `window.__populationPrefetch` (`PARISH_PREFETCH_KEY`);
  `src/lib/population/client.ts` takes each request from that key once, so each file is
  fetched once per view. After mount the client reads the code from
  `window.location.pathname` and `parish/head.ts` sets the title and description,
  re-values the `data-parish-head` links, adds noindex only for an unknown code and
  removes what it added when the reader leaves; when the data arrive before Next's
  metadata hydrates, it also drops the second og:title and twitter:title React then adds.
  In the shell's static HTML the header's language links point at the population hub,
  never at `/freguesia/_/`, until the page knows its parish. Titles and descriptions come
  from `parish/head-text.ts` (at most 70 and 155 characters, tested over every parish; the
  h1 keeps the full name). `places.json` is not needed for the first paint: it loads only
  as "Outras freguesias" comes near (an IntersectionObserver in `ParishPage`). Never
  `useSearchParams`. The consultation page (`/populacao/v/{release}/q/{id}`) has the same
  kind of early script: `consultaShellScript(locale)`
  (`src/components/population/consulta/shell-script.ts`, also an async module, rendered first
  by `consulta/page.tsx`) resolves the link with `resolve.ts`'s rules before the bundle and,
  when it can, replaces the address with the card's (`location.replace`); it leaves its
  bucket request in `window.__populationPrefetch` (reading a clone itself), so the React
  resolver (`PermalinkResolver`), which keeps every error state, does not fetch it again. An
  unresolved link sets its own title, and the page reserves the error card's height
  (`RESERVED`).
- **Plain links**: link to parish pages with `ParishLink`/`parishHref` (a plain `<a>`),
  never `next/link` — there is no RSC payload behind the rewrite.
- **Site wiring**: `ParishBlock` on the homepage (see "Homepage"), the `population` entry in `sections.ts`, the header item
  (`nav.population`), the sitemap (hub pages discovered on disk, plus 20 regions and
  3,092 parishes per locale from places.json; `miniatura` and `consulta` hidden), and
  analytics (`analytics-privacy.ts` keeps the page kind, never the parish code or region).
- **Copy**: page copy is inline (`locale === 'pt' ? … : …`) or in the section's copy
  modules; the About, privacy and site methodology pages carry one paragraph or row each.
- **Smoke check**: `scripts/smoke-check.mjs` probes the rewritten parish and query URLs
  (the unslashed, lower-case parish address included: the rewrite answers it with the
  shell) and keeps a missing parish file a 404.
- **Link previews**: the hub, the 20 regions, `/dados` and `/qualidade` have their own, drawn at each build from
  the release's files (`populationPreviews` in `scripts/lib/images/previews.mts`).

- **Places and the parish file**: `places.json` columns are `[code, name, municipality, size_band, level, census_population, generated_households, lat, lon, publication_population]` (+ `households_source`); `generated_households` counts the generated population's private households (from v1.2; the parish header adds `collective_residents`) and is never labelled INE. Each `parish/<code>.json` carries the parish's `size_band` and `person_srmse_median` (what every one of its answers states; `rebuildResponse` puts them back into each answer) and a `place` header (name, município code and name, region id and name, level, census_population, generated_households, publication_population, and `worst_constraint` / `worst_constraint_srmse` from quality.csv, verbatim, over the same 12 tables), so a parish page draws from one file; `places.json` loads lazily: for search, the other-parishes list, and the map, which fetches it only at município level, on a pointer, tap or focus in the map, or for a focused parish (region pages do not fetch it on arrival; the map's country and region lists fall back to the geometry's names). Helpers: `SIZE_BAND_COPY`, `bandNote(meta.size_bands, band, locale)`, `bandNotesFor` (the map gets the notes as props) and `parishError(error, band, meta.size_bands, locale)` (the error and its band's median at three decimals; null when not scored; the map and the game read places.json, which has no error, and show the band and its note only) and `sourceLine(recipe)` / `RECIPE_PROVENANCE` (fitted vs derived) in `labels.ts`; `searchPlaces` (município rows too), `NEARBY_KEY` and `NEAREST_MAX_KM` (25 km) in `places.ts`. `country.json` is rebuilt with `~/code/estimador-microsynthesis/.venv/bin/python scripts/build-atlas-country.py` (needs shapely). Coverage is worded "as 3 092 freguesias dos Censos 2021 (CAOP 2021)" (the 2025 split into 302 parishes post-dates the census), on the pages, `/sobre` and the hub's link preview; the homepage block counts them in its map's label.
- **Trust-page vocabulary** (`src/components/population/quality/`, `data/`): `CONSTRAINT_LABEL` (in `src/lib/population/labels.ts`, with `formatFit`, both re-exported by `quality/copy.ts`) is the one name per evaluated table, keyed on the scorecard's bare `constraints[].key` (`p_age5`). `constraintLabel(key, fallback, locale)` in `quality/copy.ts` looks that bare key up and strips no prefix; quality.csv's and the place header's `worst_constraint` is `srmse_` + the key (`srmse_p_educ`), so drop the prefix before a lookup. `FITTED_PERSON_KEYS` are the 12 fitted person tables; single-year age is scored but is not one of them. The scorecard's own labels are not shown. `quality/anchors.ts` holds the methodology anchors other pages link to (`METHODOLOGY_ANCHORS`, `methodologyFieldAnchor(field)`, and `methodologyAnchorForRecipe(recipe, locale)` for a card's "Como foi feito"; a test keeps them in step with the MDX headings). `INSTITUTIONAL_RECORDS` (`quality/copy.ts`) is the one statement of what collective-quarters residents carry, and the education and employment source lines say those residents' values were assigned after the fit (`sourceLine`). `FitBars` takes `max`, so the two `/qualidade` fit charts share one scale; the `/qualidade` glossary defines "violação estrutural" from the producer's `release_gates.py`. `SITE_LABEL_MAPS` in `data/dictionary.ts` labels any code column the release's `label_maps` leaves out on `/populacao/dados` (none since v1.2.0, which labels `activity_sector_code`, `education_level_coarse5` and `nuts2`).
- **Map** (`src/components/population/map/`): the frame's height is CSS (`PopulationMap.module.css`, `--map-height`, and `min(var(--map-height), max(360px, 108cqw))` below 640px). The Azores region offers its three island groups as framings (`AZORES_GROUPS` in `src/lib/population/map/islands.ts`) and is fitted clear of the zoom controls; a tap on the sea within `TAP_REACH_PX` (22) of a small shape takes the nearest one; at country zoom a district name may be shortened (`COUNTRY_LABEL_SHORT`, `map/placement.ts`). A "Saltar o mapa para a lista" bypass link comes before the SVG. `regionLabel()` (`places.ts`) names the Azores "Azores" in English lists, breadcrumbs and labels. The section tab row (`SectionNav`) sits under the header, above the hero, on every population page, and wraps below `sm`; no horizontal scroll or fade. The map fills parishes by size band only, as ink density (over 10,000 plain, 2,000 to 10,000 hatched, 500 to 1,999 cross-hatched, under 500 a denser cross-hatch; `map/band-hatch.tsx`), never by colour, by the error or by a statistic of the generated population.
- **Parish page head** (the finalist mock, `docs/design/directions-2026-10-11/instrument/final-parish-desktop.png`): the h1 is the parish's name, then its concelho and code, the lone tick with `HONESTY.synthetic`, and a `Register` of the parish (INE residents, generated households, the size band with its note, the typical error beside its band's median and the run-to-run spread, the release, the responses). The document title is the name, the município while it fits and what the page is (`parish/head-text.ts`, at most 70 characters for every parish); the share card's title is the name too. Card titles are `RECIPE_COPY[*].short` statements; `QualityBadge` is words ("Menos de 500 habitantes", or `short` "< 500"), never a chip.
- **v1.2 questions** (contract `docs/population/v1.2-parish-questions.md`, runbook `docs/population/v1.2-release-runbook.md`): the types split `CoreRecipe` (the eight every release answers; the game deck holds only these) from `LayerRecipe` (18 questions v1.2 and its layers add), and `ParishRecord.responses` has the layer ones optional. The page's sections are `GROUPS` in `parish/groups.ts` (Pessoas, Origem, Trabalho e deslocações, Casas e famílias, Modelado); `parishGroups()` keeps only the questions the release answers for that parish and drops an empty section, so a v1.0.3 page is unchanged (`v12-layers.test.ts`, against the synthetic fixture `fixtures/v1.2-layers.json`, never served). "Modelado" (owner decision, 18 November 2026: show them, labelled) holds income, birthplace, residence in 2019 and school attendance: figures no parish table fixes, with a lede and source lines that say what anchors each (`MODELLED_ANCHOR`); every other card names the INE table that fixes it (`RECIPE_TABLE`), and tilted and modelled shares are means of five draws, printed as shares, never as a band. `/dados` prints a licence per file (`POPULATION_DOWNLOADS.files[].licence`, `LICENCE_URL`): from v1.2 the ESS attitude file is CC BY-NC-SA 4.0.
- **Parish page sections**: the employment card draws the 100 squares; the separate "Se fosse 100" section was removed. Each card opens with a place line (`ResponseCard`'s `place`: name, code, concelho, and INE's residents under 500), so a shared card or a screenshot still says where its figures are from; the hero's register states the size band and its note as visible text (once per page), and under 500 residents (the band) a one-line note says each question counts only its own group. Card footers have fixed rows: the source line, then "Como foi feito" and "Copiar link" (the response id is in the copied link, never printed). A guess-first card (`GuessFirstCard`) takes the guess on a 10×10 grid like `HundredPeople`: the grid starts empty, the guess is drawn as hollow squares, and "Ver o valor" (`Action`, `disabled`) stays off until the slider moves; the reveal states the value as a sentence ("Cerca de 39 em cada 100…") and how close the guess came with its band ("perto, até 10 pontos abaixo do valor."; `guess-reveal.ts`, `guessVerdict` and `GUESS_BANDS` in `src/lib/population/guess.ts`) (the points may be printed since the rules of 26 December 2026); after it the published dots are ink. The table twin's rows come from `twin-rows.ts` (an age band where nobody lives alone becomes one row with the chart's sentence).
- **Permalinks and citing**: `responsePermalink` (`src/lib/population/permalink.ts`) builds `/populacao/v/{release}/q/{id}` (with `/en` in front for an English reader); the host rewrites it to the consultation page, whose resolver opens the response on its parish page at the card's anchor (e.g. `/pt/populacao/freguesia/010103/#vivem-sozinhas`), upper-case ids and an `/en` prefix included. A link to a replaced release (an earlier x.y.z) never opens its old answer: the resolver reads that release's kept lookup (`replacedLookupPath`) and shows "A versão X foi substituída" with a plain link to the same card in the current release (`equivalentLabel`), or the search when the lookup is gone. The parish page replaces its address with the upper-case, trailing-slash form, and the header's language switch is a plain anchor built from that address. Every parish page ends with a "Como citar" block (`#citar`) from `src/lib/population/cite.ts` (release citation, parish citation, short attribution).
- **Methodology story** (`/populacao/metodologia`, `src/components/population/method/`): why a synthetic population is needed, then the five steps, as one scroll story (the original of the site's scroll stories; it keeps its own SVG stage). The why (owner's ask, 19 October 2026: "why it's needed … is really missing") follows one invented parish of 10 homes and 23 people (`RESIDENTS`, `HOME_SIZES` in `method-example.ts`): its answers become INE's two tables (the people fly into tally marks), the tables cannot answer a question that crosses them ("how many of the 8 aged 65 or over live alone?", a cross-table with its margins known and its inside not), the same people rearranged in the same homes give the same tables with 0 or 3 elders alone (`ARRANGEMENTS`: real 2, none 0, three 3; `ELDERS_ALONE_RANGE` 0–3), and the public sample (the Censos 2021 PUF: about 1 in 20 households, NUTS II only; `SAMPLE` is invented, never INE's records) knows how people live together but not where. After step 3 the answer scene counts the chosen households (3 of the 8; the parish began with 2) on a 0–3 ruler with the reading rule's square and lone tick. The MDX wraps the text in `<MethodStory>` and cuts it into `<Beat at="…">` blocks, one per scene of `BEATS` (`story/data.ts`: census, count, question, ambiguity, sample, learn, candidates, mask, tilt, choose, answer, collective, publish, size; `BEAT_STEP` puts the first five in part 0, "Porquê" on the ruler, linked to the `## ` heading's slug `WHY_IDS`, `rules.test.ts` holds it); `StoryShell` (client) keeps one SVG stage sticky (under the header on a phone, beside the text from 1024px, `story/story.css`) and sets the scene from the beat that crosses the reading line (the beats are server-rendered children React never re-renders, so the shell sets their `data-active` itself); in the scrubbed scenes (`SCRUBBED`: the count, the rearranging, the household written token by token, the weights moving) the scroll is the animation. Below 1024px and 540px tall (a phone held sideways) there is no room for both, so the stage is hidden, the beats read as a page and a line points to the fixed drawings. The caption is `aria-hidden`; a screen reader hears it from a separate live region only once a scene has held (`SETTLE_MS`), so a fast scroll is not read out in a queue. Which beat is active is `activeBeat`/`readingLine` (`src/lib/scroll-story.ts`, tested). Each beat's text is a sticky box that holds while its scene is on show (`--tall`, as in `ScrollStage`), and a link to a heading in the story scrolls to its beat, since a held heading reports where it is held (`goToHash`). Houses, figures and rows persist between scenes and glide (CSS transforms, instant under reduced motion); positions are pure functions of the stage's size (`story/layout.ts`, `story.test.ts` checks no two houses touch from 328×290 to 848×640). The step headings `### 1.` to `### 5.` open each step's first beat (step 1's after the "## Os cinco passos" h2) and get ids `passo-1` to `passo-5`, which the stage's step ruler links to. Under the story, `WhatComesOut` counts which of the release's questions follow an INE table (`RECIPE_PROVENANCE`) and draws the error by parish size, both read from `meta.json`; the rest of the MDX is closed rows (`MethodDetails`, with `blocks={['MethodStory']}` so the story's headings are not cut), the uses and the weak points open. The story's twin is `<MethodDrawings />`: the fixed figures (`MethodFigures.tsx`: `FigureWhy` with the tables, the cross-table and the three arrangements, `FigureSample`, the five steps and `FigureAnswer`) with their tables, in a `Disclosure`. Everything follows one invented parish (`src/lib/population/method-example.ts`: 24 hand-written candidate households and two small tables); the reweighting and the exact choice of whole households are computed there on the server (`storyData`), and `method-example.test.ts` checks they land on the tables; step 1's odds (`WRITE`) are illustrative and the caption says so. Never import release records into it. The publish scene reads column provenance from `release.json`, the size scene its four bands from `meta.size_bands` and `meta.counts.size_bands`.
- **Miniatura** (`/populacao/miniatura`, noindex; simplified by owner decision of 11 October 2026): 100 invented people in 30 households, written by hand in `src/lib/miniatura/population.ts`, under the population tab row (Metodologia lit) and `<PageHero>` ("Uma população sintética em ponto pequeno", `MINIATURA_TITLE`). One client part, `Miniature`: the scene (`Scene.tsx`, ink lines on one plain ground; `layout.ts` draws it 1000×540 or, below 640px, 400×440 with four homes to a row, inside the first phone screen) with, beside it from 1024px and under it on a phone, the three views as a `ChoiceGroup` (homes, by age, by household size: rows of the same figures), a live readout and, for a chosen home, `HouseholdInspector`. A chosen home stays highlighted in every view; figures glide between views except under reduced motion; the homes are one tab stop (roving tabindex); a touch between homes picks the nearest within 44px (`nearestHouse`, `hit-test.ts`). The rest is server-rendered (`Explainer.tsx`): table twins, the fit (`FIT`: the age groups of an invented target table, a random draw and the fitted neighbourhood), the five steps, and a real parish (`<NoMargin>`, `HONESTY.synthetic`, the search, `REAL_PARISH`). Parish pages link to it ("Ver um exemplo com 100 pessoas inventadas"). No landscapes, zoom, tour or postcard, and no figure from Portugal.
- **Formats**: `src/lib/population/format.ts` (`formatCount`) is the one count formatter for every INE and release count, the homepage included ("3 092" with a no-break space in Portuguese, where Intl's pt-PT leaves four digits ungrouped). Each page states the parish's size band and error once, in the hero; cards carry no repeated status line.

### Data Organization
```
public/data/
  economics/
    dashboard.json              # Economy dashboard feed (unpublished while in preparation)
    stories.json                # Economy data stories (optional)
  elections/
    presidential-2026/          # Presidential archive: 13 files the pages read
    parliamentary-2025/         # Parliamentary archive: 6 files (district forecast, contested summary, house effects, TopoJSON, simulator, simulator groups)
    legislative-nowcast/        # Live nowcast: nowcast.json, district_forecast.json, contested_summary.json, and vote_transfers*.json once published (written by the Mac job)
  football/
    liga-2026-27/               # Current season: md*.json + md*_scenarios.json, players, game fixtures, injuries
    liga-2025-26/               # Last season: matchday files + review.json (archive)
    liga2-2026-27/              # Liga 2 (page noindex)
  population/v{release}/        # Synthetic population release (see "Population section")
  population-geography/         # Country, municipality and parish geometry
data/build-only/elections/      # Raw simulation draws read only at build time, never exported:
  presidential-2026/second_round_trajectories.json   (8.6 MB, 8000 runoff trajectories)
  parliamentary-2025/seat_forecast_simulations.json  (9000 seat draws)
  parliamentary-2025/national_trends.json            (1.4 MB of long poll-trend rows)
  legislative-nowcast/seat_forecast_simulations.json (8000 seat draws: 2000 model draws × 4 emigration scenarios)
```

Election pages pass no raw draws or long rows to the browser: `loadBuildOnlyJson` (in
`data-loader.ts`) reads the three build-only files and `src/lib/election-aggregates.ts`
reduces them on the server (every quantile from all draws; a subsample for the squares: 800
runoff trajectories, and for the seats `drawnSeatIndices`, every 12th model draw
(`original_sample_id`) with all three of its emigration scenarios, 750 squares, about 200 on
phones; `compactTrendSeries` for the polling chart). `SecondRoundArchive` (server) renders
the runoff half of the presidential archive from those summaries. `validate-data` checks the
build-only files where they are (it requires `original_sample_id` on every seat row) and
fails if any reappears under `public/data`.

### Data Flow
- **Static Data**: Lives in `public/data/{section}/{subsection}/` as JSON files
- **Data Loaders**: `src/lib/utils/data-loader.ts` (elections, economy), `src/lib/utils/football-data-loader.ts` (football), `src/lib/utils/population-data-loader.ts` (population)
- **Chart Components**: Observable Plot + D3 in `src/components/charts/` (elections) and `src/components/charts/football/` (football)
- **Section Config**: `src/lib/config/sections.ts` — the section registry; today it only types an article's `section`. Navigation is `src/components/brand/site-navigation.ts` (header and 404) and `SiteFooter.tsx`, the homepage in `src/app/[locale]/page.tsx`.

### Section System
Sections are defined in `src/lib/config/sections.ts`:
```typescript
interface SectionConfig {
  id: string;
  type: 'football' | 'elections' | 'economics' | 'demographics';
  slug: string;
  nameKey: string;
  isActive: boolean;
  accentColor: string;
  dataPath: string;
  href: string;
}
```

### Key Config Files
- **Section registry**: `src/lib/config/sections.ts` — defines all platform sections (`isActive: false` marks an archive, not an unpublished section)
- **Economy flag**: `src/lib/config/economy-status.json` — whether the economy section is published
- **Homepage hierarchy**: `src/lib/config/homepage.ts`
- **Election config**: `src/lib/config/elections.ts` — election types and contestants
- **Party colors**: `src/lib/config/colors.ts` — political party styling
- **Team colors**: `src/lib/config/football.ts` — Liga Portugal team styling
- **Types**: `src/types/index.ts` (elections), `src/types/football.ts` (football)

### Locale and landmarks
- Every `[locale]` page and `generateMetadata` calls `setRequestLocale(locale)` from `@/i18n/request-locale` (not next-intl's own): the static export has no middleware, and server components that read the locale implicitly (`useLocale` in `ChartTable`, `OutcomeBar` and the other viz pieces, `getTranslations()` without a locale) otherwise fall back to Portuguese. Server components that can take `locale` as a prop should (`<Subscribe locale={locale} />` requires it).
- `<html lang>` is a BCP 47 tag, `pt-PT` or `en-GB` (`languageTag` in `src/lib/structured-data.ts`, also the JSON-LD `inLanguage`); hreflang stays `pt`/`en`. The root 404 (`src/app/not-found.tsx`) is one static file for both languages: a head script sets `lang` from the address, `NOT_FOUND_LANGUAGE_CSS` (keyed on that `lang`) shows the matching copy before hydration, the static HTML has a single Portuguese `<title>`, and a body script and `NotFoundByPath` (`src/components/NotFoundSwitch.tsx`) set the English one. Known and accepted: before hydration the static 404 holds two `main#main-content` (the hidden one is `display:none`), and without JavaScript an `/en/` 404 is Portuguese.
- Every page has exactly one `<main id="main-content" tabIndex={-1}>`, opened before `<PageHero>` so the hero is inside it; the header's skip link targets `#main-content`. Put page width on an inner wrapper, not on `<main>`. `src/lib/landmarks.test.ts` enforces this.
- Metadata: `languageAlternates` adds `x-default` (the pt URL, or the only locale a page exists in); the RSS autodiscovery link is emitted only once that locale has a published article (`feedAlternates`), the same rule as the nav, footer and sitemap. The parish shell builds its head by hand: no canonical or robots in its static HTML; its first script and `parish/head.ts` add the parish's own in the browser (see "Population section").
- A page whose parts break in the browser becomes `src/app/[locale]/error.tsx` (a client component, its copy inline: messages may be what broke), instead of the blank page Next leaves.
- Message keys: `npm run messages:unused` lists keys nothing reads, and `messages-unused.test.ts` (part of `npm run check`) keeps the count at zero and pt/en in parity. Delete a key in both locales when its last reader goes.
- Client messages: the browser gets the header's keys on every page (`CLIENT_MESSAGE_KEYS`, `src/lib/i18n/client-messages.ts`) and a route's own (`ROUTE_MESSAGE_KEYS`) on the pages that wrap themselves in `<RouteMessages route="…">`, never the catalogue. When a client component (`'use client'`) calls `useTranslations` for a new key, add the key to its route there; `client-messages.test.ts` walks every route's import graph and fails on a missing key, a listed key that no longer exists or one its route does not read. Server components read messages on the server; prefer passing text down as props over adding client keys.
- Structured data: `src/lib/structured-data.ts` is the one JSON-LD helper (`jsonLd()` escapes `<`): the WebSite + Organization `@graph` on every page (the `[locale]` layout; the WebSite `@id` is per locale, `https://estimador.pt/{pt,en}/#website`), `populationDatasetJsonLd(locale, release)` on `/populacao/dados` (release counts, citation and credit line from release.json), and `breadcrumbJsonLd(locale, items)` on region pages and, once the place is known, parish pages (rendered by `ParishPage`).
- The election context, selector and provider (`ElectionContext`, `ElectionSelector`, `ElectionAwareContent`, the `/eleicoes` layout) and `EditorialPage` were deleted: nothing used them.

### Chart Architecture
All chart components follow a consistent pattern:
1. **Responsive sizing**: Use `containerRef.current.offsetWidth` for dynamic width
2. **ResizeObserver**: Handle container size changes
3. **Observable Plot**: Primary charting library with D3 for data manipulation
4. **Instrument style**: white ground, rules between instruments, no panels, fills or radii (see Design Language)

### Football Chart Components (`src/components/charts/football/`)
- **LeagueTable.tsx** — Predicted standings with probabilities
- **Coupon** (`src/components/football/Coupon.tsx`) — the games to come: 1X2 and each game's club-side stake (`football-stakes.ts`)
- **SeasonRecord** (`src/components/football/SeasonRecord.tsx`) — the season's pre-kickoff record against the model's ranges (`football-record.ts`)
- **TitleRaceChart.tsx** — Championship probability time series
- **RelegationChart.tsx** — Relegation probability time series
- **RivalGames** (`src/components/football/RivalGames.tsx`) — on club pages, "Outros jogos que pesam": the rival games (never the club's own) whose result moves the club's frame by 3 pp or more (`rivalGames`, `RIVAL_GAME_MIN_SWING`), and the final duel (`DueloFinal`, `duelRival`), both moved from the retired simulator
- **LigaSectionNav** (`src/components/football/LigaSectionNav.tsx`) — the Liga tab row (Previsões, Jogadores, Contra o Modelo, Modelo, Dados; `LIGA_TABS`) under the header on every Liga page; club and match pages light Previsões
- **MarketScorecard.tsx** — model vs closing line (`/desporto/liga/modelo`); every figure, the RPS axis range, n per point, the season span and the bookmakers (`market_sources`) are read from `market_scorecard.json`
- Helpers: `src/lib/football-format.ts` (pt-PT/en-GB numbers, Lisbon dates), `src/lib/football-injuries.ts` (when an injury list is recent enough to show; since 19 Nov 2026 `injuries.json` is each club's absentees at its last game from SofaScore line-ups, `basis: "last_game"`, shown up to `LAST_GAME_MAX_AGE_DAYS` (15) after that game), `src/lib/football-scorecard.ts` (verdicts, model names, market sources, and the league table's calibration sentence from `market_scorecard.json` → `calibration`, quoted only for the model it was measured on), `src/lib/football-path-builder.ts` (the club page's scenario builder maths), `src/lib/football-status.ts` (the dated forecast line), `src/lib/football-model-evaluation.ts` (the one ±2 SE verdict source for `/modelo`; `TITLE_CALIBRATION` is a dated constant from the 2026-09 assessment, to update when it is re-run), `src/lib/season-review-provenance.ts` (published vs reconstructed forecasts on `/2025-26`), `src/lib/utils/prediction-game-record.ts` (the model's frozen-odds record and the matchday-1 late-publication flag; the game itself has no server: picks stay in localStorage, `estimador:contra-o-modelo:v1`, and each game is scored in the browser from `game_fixtures.json`, "ficaste mais perto do que o modelo em 5 de 9 jogos", the season line counting completed rounds only; see `docs/football-runbook.md`), `src/lib/utils/player-pages.ts` (`playerDataCutoffLabel`/`Sentence`, `playerFitInProgress`, `playerSeasonReach`: the player models' data cut-off, "(época 2026-27 em curso)" while that season is played, shown beside every SAR figure, match pages and player meta descriptions included; on `/jogadores` it is said once in the hero's meta line and again in the finishing and contribution footers, not above each list), `src/lib/utils/player-inventory.ts` (`playerInventory`, `playerInventorySentence`, `playerCutoffMeta`: what `/jogadores` ranks and what it does not, stated once in the hero, from 640px up), `src/components/charts/football/player-marks.ts` (`PLAYER_MARKS`: the player charts' bars and marks, at least 3:1, held by `player-marks.test.ts`; their 90% intervals are drawn as the band, `IntervalBand`; `BRAND.faint` is not used for a meaningful mark), `src/lib/football-next-matchday.ts` (where an `mdNN`'s `next_matchday` and the game record disagree, for `/dados`) and `src/lib/football-scenarios.ts` (`clubFrame`: one frame per club page, the title from 1% of title chance, `TITLE_DEFAULT_FROM`, else relegation from 1%, else none; `clubObjective`, `rivalGames`, `duelRival`). The simulator page was retired on 11 October 2026; its unique parts live on club pages. Seasons in the copy are read, not typed: the player models' cut-off season is the last entry of `players.json` → `generated_from.seasons`, which `/sobre`'s Liga row reads (`loadLigaPlayers`, CL2-02) as the player hub and the Liga methodology do, and `meta.ligaDescription` takes `{season}` (the latest prediction's `season`, else `CURRENT_LIGA_SEASON` in `config/football.ts`). In `config/football.ts`: `teamDisplayName` (accents, e.g. Paços de Ferreira), `teamPhoneName` (narrow columns), `teamColorOnPaper` (a club colour that reads on paper), `distinctTeamColors` (lines that stay apart on one chart), `teamWithArticle(team, form)` (Portuguese copy never writes "para Porto" or "de Benfica": "para o Porto", "do Benfica", "no Casa Pia") and `OUTCOME_TONES`, the 1X2 split-bar encoding (home dark, draw pale, away mid, on the match page; club colours never fill the split bar; lists of games use the `Coupon`'s figures instead). `src/components/football/ClubFixtures.tsx` lists a club's played and remaining fixtures on its page.
- **The reader's clock**: a Liga page is exported once per forecast, so what changes with time is read in the browser. `ClockSwitch` / `useClockReached` (`src/components/football/ClockSwitch.tsx`) swap a line once an instant has passed, using `clockValue`, `roundPlayedAt`, `matchStartedLine`, `roundPlayedLine` and `forecastStatusLinePlayed` from `football-status.ts` ("Jogo começou (previsão de 25 set.)", "Jornada 8 concluída, nova previsão em preparação"). Every Liga hero's status comes from one helper, `forecastStatus` ("Previsão de 11 out., com 7 dos 9 jogos da jornada 8 disputados. A próxima sai após a jornada 9 (…)."), with one vocabulary for a forecast published mid-round. The server render, and the first client render, are always the published state; the clock is read only after mount, and re-read every minute. `football-status.ts` owns the instants, so the hub, the club pages and the match pages turn stale together; the homepage's Liga block (`LigaBlock`) states the forecast with the same helper and lets its next game turn with `kickoffSteps`, so it holds no round rule of its own. The helpers: `nextRoundTiming` (used by the hub, the club and match pages; the round the next forecast waits for: the round in progress when the forecast came out mid-round, else the next; its kickoffs, start, `playedAt`, and the postponed leftovers it also prices), `roundPlayedAt` (the last kickoff plus `ROUND_SETTLE_MS`, two hours), `kickoffSteps` / `matchPlayedLine` (a game reads "Jogo começou" at kickoff and "Jogo disputado (previsão de …)" two hours later), and `forecastAsOf` ("na previsão de 25 set.", what "agora" becomes once the forecast is out of date). A postponed game ("jogo em atraso") is never promised a new forecast "após a jornada". A game of the forecast's own round is also postponed when its confirmed slot (kickoff plus `ROUND_SETTLE_MS`) had passed without a result when the forecast was made (`slotPassedBeforeForecast`; Estoril–Marítimo, jornada 11, 8 November 2026, read "Jogo disputado" and its round "jogada, nova previsão em preparação" for weeks): the loaders (`loadUpcomingFixtures`, `listSupportedFixtures`, `clubFixtureRows`) then mark it `postponed` and drop the old slot, the round counts as over ("com 8 dos 9 jogos da jornada 11 disputados e 1 adiado") and the next forecast waits for the next round. An unconfirmed kickoff is a placeholder and proves nothing.
- **Scenarios** (`src/lib/football-scenarios.ts`, behind the club page's scenario builder, "Outros jogos que pesam" and final duel, and the match page's impact panel): each club page keeps one frame (`clubFrame`: title or relegation, never "permanência" for the same thing); the rival list uses that frame and a 3 pp floor (`RIVAL_GAME_MIN_SWING`) and never the club's own games; the builder marks the decisive games itself (or says none stands out); the impact panel draws its what-ifs hollow; the final-duel bins carry a tie bar (`duelBins`), and `samplingMargin` states the simulation margin, in one plain sentence, beside a share.
- **The prediction game's record** (`src/lib/utils/prediction-game-record.ts`): `frozenBeforePreviousRoundEnded` lists the rounds whose odds were frozen before the previous round's last game (2026-27: matchdays 3, 5, 6 and 7), `roundsWithoutSource` the rounds whose games carry no `probs_source`, `earlyLocks` the postponed games that closed with their round (found by a kickoff after the next round began, since the producer rewrites a played game's `locks_at` to its real kickoff), and `roundLockAt` the instant a round closes in the game (its earliest lock); `/desporto/liga/dados` names both kinds of round and `/jogo-previsoes` the frozen ones. The dates in the files: an `mdNN.json` `timestamp` is its last regeneration, not its first publication; its `next_matchday` may differ from the game's record (md01, md03, md04 and md08 to md10 in 2026-27, md09 by 1.45 pp: a file regenerated after the next round was frozen) and may list only part of the round, which `/desporto/liga/dados` states, read from the files by `src/lib/football-next-matchday.ts`; and `game_fixtures.json` (its `published_at`, its frozen odds) is the record that counts.
- **One percentage rule** for every football figure: `formatPercent` / `formatPp` in `football-format.ts` (whole numbers from 10%, one decimal below, `<0,1%` and `>99%` at the ends so nothing non-zero reads 0% and nothing short of certain reads 100%, U+2212 for minus, pp for changes), grouped four-digit counts, and `matchLabel(home, away)` with an en dash ("Benfica – Vitória"). No `Math.round(p * 100)` in new code. Posteriors (`p_above_replacement`, `p_above_average`) go through `formatPosterior`, so 1.0 prints ">99%" and 0 "<0,1%"; `formatPercent`'s "100%" and "0%" are for exact shares of simulations only. Probability table twins (title race, relegation) list matchdays newest first, while the charts stay oldest first.
- **No probability bands** on the Liga title and relegation charts, club timelines, their table twins or a link preview (owner decision, October 2026): the published `p_champion_lo/hi` and `p_relegation_lo/hi` are the spread of 500-simulation blocks, not the model's uncertainty, and `/desporto/liga/dados` says so. The 90% final-points ranges stay. The title race carries the title-calibration caveat (`football.titleCalibrationCaveat`, read by the hub, `/modelo` and the methodology, linked to the methodology's `#quem-lidera-ganha-o-titulo-mais-vezes-do-que-o-modelo-diz`; `football-methodology-anchors.test.ts` checks every link into the methodology); the caveat quotes only the clean values (leaders given 63% on average, champions in 82%) and says the two cases with a data error are left out, while the methodology paragraph built from `TITLE_CALIBRATION` (`titleCalibrationParagraphs`) gives the 17 clean cases first and all 19 second; both must match `TITLE_CALIBRATION`'s clean values (`cellsClean`, `modelMeanClean`, `leadersWonClean`; a test checks both texts), and "despromoção" means 17th or 18th wherever it is shown (the 16th goes to a play-off and is not counted): table footnote, relegation caption, club pages, methodology, `/dados`. The page passes the two charts a trimmed history (`probabilityHistory()`), not every prediction in full.
- Match pages (`/jogo/{slug}`) cover the fixtures to come (`loadUpcomingFixtures`, postponed leftovers still in `next_matchday_scenarios` included, with `postponed: true` and a "jogo em atraso" label) and the season's played games (`loadPlayedFixtures`: the result plus the pre-match odds, only when they were published before kickoff); played pages stay online and are in the sitemap, dated by kickoff. The slug (`{home-away}`) has no season in it, so the 2027-28 fixtures would collide with this season's pages: move them to a season-scoped address before 2027-28 (plan in `docs/football-runbook.md`).
- The methodology page is `LigaMethod` (see "Model explanation pages") over `src/content/football-methodology/{pt,en}.mdx`; the `REVISED` date lives in `metodologia/page.tsx`.
- **Provenance**: the xG behind xPts (the md files' `xpts_table`, `review.json`) is FotMob's; results, shots on target and goalkeeper xGOT are SofaScore's, closing odds Pinnacle's and Bet365's via football-data.co.uk (which provider each past season's results field carries is producer ask 5 in `docs/football-producer-asks.md`). `/desporto/liga/dados` marks the third-party fields "Fora da licença" per file (see "Licences"), and `src/lib/football-provenance.test.ts` checks that `/dados`, `/2025-26` and the methodology name FotMob for every xG they attribute. The hub's source line (`football.xgAttribution`) names FotMob too; the test also reads `messages/pt.json` and `messages/en.json`.
- The published forecasts come from `bivcross` (bivariate Poisson with shots on target) since matchday 1 of 2026-27; md00 was `joint_sot`. Each md file names its model in `model`. Model codenames appear only on `/desporto/liga/dados`, never in reader-facing copy.
- Several older components in that folder (PositionHeatmap, CriticalPaths, PathsToVictory, PointsPace, MatchdayLive, ScheduleDifficulty) are imported by no page; do not build on them without checking.

### Live legislative nowcast

`/eleicoes/proximas-legislativas` and its tabs `/sondagens`, `/deputados`, `/circulos`, `/quem-mudou` (once published) and `/metodologia` (`src/app/[locale]/eleicoes/proximas-legislativas/`,
copy inline in pt/en; the tab row is `NowcastNav`, `src/components/nowcast/NowcastNav.tsx`, Liga Portugal's look) read
`loadLegislativeNowcast()` (`data-loader.ts`): `nowcast.json` (run facts and diagnostics, national shares with 50% and 90%
ranges, the 2025 result over the eight modelled parties, the weekly trend since the election, the polls as published), the
build-only seat draws, `district_forecast.json` and `contested_summary.json`. `validate-data` applies `nowcastProblems`, so a
bad file stops the deploy and the last good estimate stays online. The files come from estimador-elections
(`src/export_nowcast_web.py`), pushed to `main` by `pt.estimador.nowcast` on the Mac (`scripts/nowcast_daily.sh`, runbook
`docs/live_nowcast.md` there). Data-only pushes: every date, number and heading is read from the files, never typed, and no
test pins a value.

- **It is an estimate, not a poll average** (owner, 25 Nov 2026): never call it "média das sondagens". Copy reads like a
  Portuguese newspaper, not like model output: no "simulações", no compressed stat-speak, no explanatory disclaimer
  paragraphs (uncertainty is the band plus a one-line key).
- **The figures** (`src/lib/nowcast-summary.ts`): seats use the emigration patterns in `NOWCAST_EMIGRATION_PATTERNS`
  (2024 and 2025, the owner's choice; the 2019 and 2022 patterns give Chega none of the four seats abroad); mean seats filled
  to 230 by largest remainder (`summariseNowcastSeats`), 90% ranges, first place (ties apart); vote shares are the means
  rounded to add to 100,0 (`voteShares`, among the eight modelled parties, said so in the source line); `firstByPattern` and
  `leaderChangeShare` (how often the 2024 and 2025 patterns change the winner); `pollsterGaps` (each poll against the trend in
  the week its fieldwork ended, on the parties it reports; a firm with three or more polls of 20+ days' fieldwork is a
  tracker, counted apart).
- **The headings** (`src/lib/nowcast-copy.ts`): each is a rule over those figures with a fallback (`overviewTitle`,
  `overviewLede`, `governTitle`, `pollsTitle`, `trendTitle`, `gapTitle`, `firstTitle`, `majoritiesTitle`, `emigrationTitle`;
  `nowcast-copy.test.ts` holds the wording on fixtures, never on the live files). `partyName` writes Chega and Livre in full
  (the parliament bar and the trend's end labels use it too). Poll outlets come from the source link only when it is the outlet's own
  site (`src/lib/nowcast-polls.ts`).
- **Resumo**: the h1 (who leads on seats, the largest change the margin does not cover), the standfirst (top three seats, the
  majority, the odds of first place in words), the seat table (`SeatTable`: seats, 90% band with the 2025 square and the 116
  line for parties of 20 seats or more, the change since 2025, the vote share), the three latest polls as published, who can
  govern without Chega (`ParliamentBar` and the sums; the sums with Chega folded under "E com o Chega?", owner: a coalition with
  Chega is close to impossible, so they never lead), a short paragraph at `#metodo` that sends the reader to the method page. That block is
  `GovernBlock` (`src/components/nowcast/GovernBlock.tsx`); its heading and its
  rows are decided by the same figures, the estimated seats the rows print (`governSums` in
  `src/lib/nowcast-overview.ts`): a group "teria maioria" in the heading exactly when its row says "maioria".
- **Sondagens**: the trend since 2025 with every poll as a square, how each pollster compares with the estimate, every poll.
  The trend is headed by what changed in six months, with a line on the last three (`src/lib/nowcast-moves.ts`): a change is
  named only when it is a point or more and larger than its 90% margin (`clearMoves`, tested on 154 past dates); with none,
  the heading is the plain name.
- **Deputados**: first place, majorities, how far the party in front is from one of its own (`majorityGap`: the simulator's
  rule, counted from the seats the page prints), two-thirds (and Chega's blocking third), the sums with Chega folded, the emigration
  patterns (the table's two columns are the two parties most often first, read from the figures), the small parties
  against proportionality.
- **El País-style charts** (owner's pick, 26 Nov 2026, after Kiko Llaneras's election thread; on 4 December 2026 the owner
  judged them over-indexed on El País, and the seat columns, `SeatBars`, were removed: they printed each figure at the top
  of its range and drew the margin in the party's pale colour, a second language beside the yellow band. Seats lead the
  Resumo page as `SeatTable`, and the homepage hero prints the same seats, every margin on one ruler. Do not bring the columns back):
  - **Poll line ends** print the page's own vote shares (`PollingChart` `endValues`), so the chart and the figures agree.
  - **`LeadHistogram`** (Deputados): every simulation by the leader's lead over the runner-up in votes, coloured by who
    wins most seats, with the shares in a legend above. It needs each seat draw's national vote shares, which the export
    writes as `vote` on every row of the build-only seat file (estimador-elections `attach_vote_shares`); without them the
    page falls back to the plain odds. `leadHistogram` and `leadTitle` (the lead in votes from which the leader wins more seats than the runner-up).
- **Círculos** (25 December 2026, after the owner's mock of 26 November): the 230 seats on the simulator's map
  (`SeatMapDrawing`), filled when the seat is safe and hollow when it is open, beside one list of the 20 districts, most
  open seats first, with the change since the last election and who disputes the last seat (`DistrictSeats`,
  `src/components/nowcast/DistrictSeats.tsx`). Safe is one rule with the margins: the same party wins the seat in at least
  95 of 100 possible results (`SAFE_FROM`, the low end of its 90% margin, counted in hundredths as the page prints them).
  A tap on the map, the list or the select opens a district: each party's seats with their 90% margin (`SeatTable` on a
  scale of its own, `most`) and the deputies who could win the open seats, the eight closest in view and the rest folded;
  the address keeps it (`#Viseu`). The figures are `src/lib/nowcast-seats.ts`, the wording `openTitle`, `safeLine`,
  `abroadLine`, `districtsTitle`, `seatName` and `circleLines` (`src/lib/nowcast-districts.ts`), all tested on invented
  districts. They read `seats` and `at_least` in `district_forecast.json` (how often each party elects its first, second…
  deputy there; a district's chances add up to its seats). `placeSeats` fills every district and gives every party the
  total the Resumo page prints, with the highest sum of chances, so a very close seat can go to a party that is not the
  likeliest there: the page says so once, under the map. On the last five elections the party named won every seat called
  safe (estimador-elections `docs/district_seats_2026-12-25.md`). A file without those fields, or whose chances do not
  fill a district, brings back the table of 4 December (`DistrictTable`, `districtRows`), whose rows are each district's
  most frequent result and do not add up to the national estimate: never sum those in copy.
  No poll asks about JPP, so the model leaves it out: Madeira's row and panel say so, and under the map is what its seat
  there would change (`outsideLine`, from `context.json` → `outside`).
- **Concelhos** (`/concelhos`, and `/eleicoes/concelho/{slug}`, one exported shell for the 308): `src/lib/municipalities/` holds
  the rules (`copy.ts`, `hub.ts`, tested on invented places) and `src/components/municipality/` the pages. The results are
  `public/data/elections/municipalities/` (estimador-elections `src/election_night/municipality_files.py`), today's estimate
  `legislative-nowcast/municipalities.json`, written by the job. First place is read from the lists as they stood, and two lists
  with the same votes are "AD=PS" there: a tie is nobody's win (`cameFirst`, `lists.ts`). JPP has its own shares in Madeira
  (`other`), never "outros". Below 70 in 100 (`FAVOURITE`) a race is open, on the page and on the hub's map alike.
- **What stands behind the estimate** (`context.json`, optional; written beside it by estimador-elections
  `src/nowcast_context.py`; rules and headings in `src/lib/nowcast-context.ts`, tested on invented figures). The loader
  gives it to the pages only when it passes `contextProblems` and belongs to the run on show (`run.id`); without it the
  blocks are left out and nothing else changes. Resumo: the governing party in the polls against its own result, beside
  the governments since 2009 at the same month (`GovernmentsChart`, drawn on the server, names placed by
  `label-places.ts`; the one in office ends on the page's own estimate), who can bring a government down
  (`blockingLine`, any two of the three largest) and how much further off the polls are years before a vote
  (`distanceLine`). Deputados: today's seats had the polls missed as in 2022, 2024 and 2025 (`MissBands`, hollow squares
  on the yellow band) and with joint lists. Sondagens: what each of the last twelve polls changed, and first place
  without each firm.
- **Published estimates** (`/historico`, linked from every tab's source line, not in the tab row): every estimate the site has
  shown, one a date, with a link that keeps its figures (`#2026-12-22`), a sentence to copy and `history.csv` to download.
  `history.json` and the CSV hold what the page printed (estimador-elections `src/nowcast_history.py`, written by the job; it
  picks up from the git log any date it lacks), and today's row always comes from the live figures (`loadNowcastHistory`).
  Each estimate says which firms its leans were measured against (`house_reference`); the page dates the change (`leansChanged`). The
  heading and the sentence are rules in `src/lib/nowcast-history.ts`; `validate-data` checks both files.
- **What we forecast and what happened** (`/eleicoes/arquivo#resultados`, linked from `/historico`): every archived seat
  and share with its 90% margin and the official result as a black square (`ForecastRecord`, `src/lib/forecast-record.ts`).
  The heading counts the results within their margins; a runoff counts as one. The official figures are
  `PARLIAMENTARY_2025_SEATS` and `PRESIDENTIAL_2026_VOTES` (`src/lib/config/elections.ts`), as SGMAI prints them.
- **Quem mudou** (`/quem-mudou`, December 2026; owner: "Build it fully", then "Build it, then show me" for the version that
  follows the months). From top to bottom: how many of its voters the large party that keeps the fewest would have today and what
  it kept at the first survey; those voters month by month (`MonthsBlock`, `MonthLines`: a line a party, the margin in a pale tint
  of it, the names at the lines' ends); of 100 voters of each party at the last election, whom they would choose today, and the
  other way round (`TransferViews`), as squares; the balance between parties; of 100 voters of a past election, how many had not
  voted at the one before (`OriginBlock`); the least that must have changed between two elections, from the official results alone
  (`LeastBlock`, rounded down); the same moves in earlier pairs; and the balances in the reader's município (`PlaceTransfers`, a
  second file fetched near the block; it starts at the parish the homepage remembers). The body is `WhoSwitched` with
  `TransferHistory.tsx`, the figures `src/lib/vote-transfers.ts`, every word `src/lib/vote-transfers-copy.ts`. Headings are rules:
  the party that keeps the fewest, a loss or a gain only when its margin stays clear of zero as printed, never which party gains
  "the most" (the margins overlap), "ganhava e agora perde" only when every earlier pair went the other way. `months`,
  `least_changed`, `came` in a past pair and `run.memory` are optional in the file: without one its block or sentence is left out.
  - **The files**, `vote_transfers.json` and `vote_transfers_places.json` beside `nowcast.json`, are written by the Mac job
    (estimador-elections `docs/vote_transfers.md`), which publishes them since 24 December 2026 on the owner's word. **They come
    from unpublished ERC breakdowns. Never commit them by hand, nor a figure from them in a test, a comment or a pull request.**
    Without the first file (`loadVoteTransfers()` is null) the page says it is not published, is noindex, and is out of the tab
    row, the Resumo link and the sitemap; without the second the município block is left out. A bad file stops the release: the
    loader and `validate-data` share one set of rules, `src/lib/vote-transfers-rules.mjs`.
  - Grey `#c4c4c4` is other lists with blank and null votes, `#8a8a8a` not voting; both always have their name beside them. A
    group with fewer than 100 people interviewed in all the polls together has no row in the file (`people`), and the page names
    those groups. The numbers in "Como testámos" come from estimador-elections `docs/vote_transfers.md`: change them only with new
    tests. The share of switchers who misremember is calculated there from the studies (`memory_prior.py`), never picked by hand.
- The homepage leads with it (`NowcastHero`, see "Homepage"): one hundred of the seat draws and the Resumo page's seats
  (`nowcastOverview`, `src/lib/nowcast-overview.ts`).

### Election night

`/eleicoes/noite-eleitoral` (`src/components/night/`, helpers and texts in `src/lib/election-night.ts`) shows the
estimador-elections projection (`src/election_night`, method in `docs/election_night.md` there) moment by moment: the
needle (who wins and by how much, in votes or seats), each party's chances, the count against the projection, the
parishes still out by size, and Portugal drawn by votes with each parish's surprise. The four past nights are
`public/data/elections/election-night/replay-{year}.json` and `-parishes.json`, written by its `export_web.py`.

- **A live night** comes from outside the static export: `LIVE_NIGHT_URL` (`src/lib/config/live-night.ts`, null
  between elections) is the folder that holds `live.json`, `live-map.json` and `live-parishes.json`, written through
  the night by `src/election_night/live.py`. With it set, the page opens on "Em direto", asks again every 30 seconds
  (`useLiveNight`, one request for the whole page) and stays on the latest moment until the reader goes back to an
  earlier one. A file that fails `liveProblems` is ignored and the last good one stays, with a line saying so from the
  second miss in a row; one about a vote on another day than `ELECTION`, set beside the address, fails too (what a
  rehearsal left there). The title carries the time of the figures (`liveAge`), and says so when they have not moved for
  40 minutes with parishes still out. The host must allow the site's origin (CORS), let the page read its clock
  (`Access-Control-Expose-Headers: Date`: a reader's device may run behind), send an ETag and not cache for more than a
  few seconds. The address is
  built into the page, so setting it is a deploy: do it in the days before, and name the host on `/privacidade` in
  the same change, because every reader's browser asks it directly.
- **Nothing before 20:00.** Forecasts made from polls may not be published from midnight before the eve of the vote
  until the last polls close, at 20:00 in Lisbon (Lei 10/2000, articles 1 and 10). Until then the live file has no
  moments and the page only says when it opens; `keepSilence` empties one that has them, by the file's clock and by
  the reader's.
- **Before the eve of an election, by midnight**: deploy `HOMEPAGE = { mode: 'night' }` (the same law keeps polls off
  homepages in those hours) with the address in `live-night.ts` and its host on `/privacidade`; stop the nowcast's job
  and hold the social posts on the Mac, so that nothing new made from polls goes out before 20:00 on the day.
- **To rehearse**: run `rehearsal.py` and `live.py` there, serve the folder with CORS and start the site with
  `NEXT_PUBLIC_NIGHT_URL=http://localhost:… npm run dev` (and `HOMEPAGE_MODE=night` for the homepage).

### Who voted for whom

`/eleicoes/quem-votou-em-quem`, in the Eleições menu after the simulator (`elections.navVoters`; a test holds the item to its file; `src/components/voters/`,
reading in `src/lib/voter-groups.ts`, every word in `voter-groups-copy.ts`, both tested on an invented country) is the simulator's group table read with its margins: the
reader writes a group into a sentence (sex, age, education, place, each with an "all"; `InlineSelect`, `src/components/brand/`)
and sees its votes as a hundred squares, each party's 90% band beside the place's official result, and a grid of the 36
smallest groups in the colour of who was ahead, two colours where the lead is within the margin. Then where each party's
votes come from, in grey where a share is above everyone's by more than the margin. The choice lives in the address
(`#g=women.25-34.tertiary.Setúbal`).

- **The file** is `simulator-groups.json`, written by estimador-elections `src/voter_groups.py` (`docs/voter_groups.md` there).
  Version 2 has `precision`: margins for 84 groups in the whole country, how often each party leads, and what one
  district adds (`district_stray`: a district's margins are the country's, wider). The simulator reads the same file.
- **Version 2 rests on the pollster's exit-poll table in its ERC deposit**; the owner said yes to it here and in the
  simulator on 24 December 2026. The pollster's own table stays out of the repositories. Without `precision` in the file
  `loadVoterGroups()` is null and the page says it is not published, is noindex, is out of the sitemap and has no links.
- **Headings are rules**: the h1 names the ages that parties other than the winner clearly led, the grid's heading its largest
  block of clear wins, the last one the party whose votes lean most to one age. A lead is told as a win only from
  95 in 100 (`CLEAR`, the site's one bar for "sure"; `leadChance` widens the margin of a lead as two shares of one sample need).
- People are Portuguese citizens of 18 or more living in Portugal in 2021, so fewer stay at home here than in the
  official turnout, which counts everyone registered.

### How governments and leaders are rated

`/eleicoes/popularidade`, next in the menu (`elections.navRatings`, held to its file the same way; `src/components/popularity/`, rules in
`src/lib/popularity.ts`, every sentence that depends on a figure in `popularity-copy.ts`, both tested on invented figures) draws the governments since 2009 and the three Presidents
as one line a month (`RatingLines`: the margin in a pale tint of the line, each poll a light square, an upright line on
each election day), each government's rating beside what its party's vote did next, with the one in office in its place,
and the party leaders today and a year before (`RatingRows`). The measure is how many of 100 people who rate somebody well
or badly rate them well. The file, `public/data/elections/popularity.json`, is written by estimador-elections
`src/popularity.py` from the released ERC ratings (owner's yes, 24 December 2026) and made again by hand after each new
release: its docstring has the command. The released ratings themselves stay out of the repositories. The heading, the
sentences and the row of the government in office follow the file and the live nowcast, so no test pins a figure. Without
the file `loadPopularity()` is null and the page says it is not published, is noindex, is out of the sitemap and has no
links.

### Election Chart Components (`src/components/charts/`)
- **HouseEffects.tsx**: Custom HTML/CSS matrix with no hover tooltip (an exception to the hover-tip rule above): each cell's `title` and the `<ChartTable>` twin carry the exact values; the cell colours come from `src/lib/election-heatmap.ts` (one grey ramp by the size of the deviation, the sign printed, ink text at 4.5:1 or more on every cell, `election-heatmap.test.ts` sweeps them)
- **CoalitionDotPlot.tsx**: the two blocs' seat totals as a histogram of stacked squares (`drawnSeatIndices`, every 12th model draw with its three emigration scenarios, 750 squares, about 200 on phones; never every k-th row, which drew only the 2024 scenario); the bloc colours are PS's and AD's (under 3:1 on white, so every row names its bloc)
- **DistrictSummary.tsx**: ENSC methodology for contested seats (`seatChangeBaseline` replaces the archive's note, which names 2024 and Castelo Branco); each district card shows every party above 5% (`seatChangesOf`, `SEAT_CHANGE_SHOWN`) with its chance of a seat more or fewer (`forecast.seatGain`, `forecast.seatLoss`); the third tile is "Abaixo do limiar (ENSC ≤ 0,8)", with a watch line for districts between 0,4 and 0,8 (`districtsToWatch`); `CONTESTED_ENSC` and `WATCH_ENSC` live in `election-aggregates.ts`
- **PollingChart.tsx**: takes a columnar `TrendSeries` (`compactTrendSeries` in `election-aggregates.ts`) instead of long rows, so the page payload stays small; `band` names the band's coverage (the archive's 94% HDI by default, the nowcast's central 90%); `polls` draws each poll as a light square under the lines (the nowcast passes them on the line's own base)
- **ParliamentBar.tsx**: one parliament as a single bar, parties left to right, the majority marked by ticks above and below (never across a party's figures), narrow parties in a key under it
- **Numbers** (`src/lib/election-display.ts`): election probabilities print "menos de 1%" / "mais de 99%" ("under 1%" / "over 99%") everywhere, tables and twins included, never "<1%" or 0% and 100% (`formatElectionProbability`, `electionProbabilityParts` for a headline figure); counts group from four digits (`formatElectionNumber` uses `useGrouping: 'always'`: "9 000" with a no-break space in Portuguese, like `formatInteger` and `formatCount`), and the methodology MDX writes its counts the same way by hand ("9 000", "8 000", "1 000"). Dates: `formatElectionDate` for table columns ("09/01/2026", dd/mm/aaaa so the column lines up; "9 Jan 2026"), `formatElectionShortDate` for chart ticks and tips ("6 fev. 2026"), `formatElectionLongDate` for readouts and footers. `PARLIAMENTARY_PARTY_ORDER` (AD PS CH IL L CDU BE PAN) and `sortByPartyOrder` are the archive's one party order, so the left bloc reads PS + L + CDU + BE (`src/lib/config/blocs.ts` still lists it PS, BE, CDU, L: sort it before showing it). The round switch is choice boxes made of links (`choiceClass`, `?round=1`, `aria-current`; without JavaScript `?round=1` still shows round 2, a static export serves one file). The archived charts have no filters (the "Mover votos" simulator below is a tool on the official 2025 result, badged as a scenario, not an archived chart): every line is named at its end (the presidential lines with their last estimate and 90% interval; `PollingChart` draws every party, with bands on the three largest only), and the district map's readout sits beside the map (under it on a phone) in a live region present from load.
- **Last seats and "Mover votos"** (from the official 2025 count, not the forecast's run): the last seats are `#ultimos-mandatos` on `/eleicoes/legislativas`, after the forecast; the simulator has a page of its own, `/eleicoes/simulador` (moved there on 4 December 2026, the night it went live in the archive: its readers are on the live estimate, not on a 2025 archive), in the Eleições menu after Próximas legislativas (`elections.navSimulator`), linked from the nowcast's Deputados page (with a line saying it starts from 2025, not from the estimate) and from the archive's `#mover-votos` block, whose `ScenarioForward` sends a scenario link made there (`#s=`, `#g=`) on to the page; its link preview is the parliament of 2025. It does not start from the nowcast's shares: its rule would not give the seats the estimate prints, and the site would show two seat counts for one day. `simulator.json` (written by estimador-elections `src/simulator_export.py`: 2025 valid votes per list in the 22 circles, the 2025 seat map, official seats, registered voters, each circle's last seat with the next list and the votes it needed, and in `small` the votes of each list inside "outras listas"; `validate-data` requires 22 circles, 230 seats, registered voters in the 20 domestic circles and small lists that add up) feeds a server-rendered `LastSeatsTable` (finding from `closeLastSeats`, `src/lib/simulator/last-seats.ts`) and the client `MoveVotes` (`src/components/simulator/`, copy inline in `copy.ts`).
  - **Engine.** The engine (`src/lib/simulator/engine.ts`) is blend swing from `district_swing.py` ported line for line (tested to 1e-10 against `__fixtures__/blend-swing.json`, written by estimador-elections `scripts/simulator_fixture.py`) and D'Hondt with the exporter's tie and margin rules; with no vote moved it reproduces the 2025 parliament seat for seat.
  - **"Por partido".** "Por partido" is one slider per list for its national share (`setShare`: the others absorb the change pro rata; the other lists, never seated in a circle, stop at `OTHERS_MAX_SHARE`); JPP and the emigration circles stay at 2025; presets lay 2024's or 2022's national shares over 2025's geography. The scenario lives in the address (`#s=AD.30.512~PS.26~…`, three decimals; the rules add `&c=30&l=AD.IL~PS.L`), read after mount only and again when a scenario link is pasted into the same tab (`hashchange`; the page's own writes use `replaceState`, which fires none), and written once it settles (`SETTLE_MS`: Safari refuses more than 100 address changes in 30 seconds).
  - **Layout.** The parliament (`Hemicycle`, 230 squares, 116 at the top) sits beside the controls from 1024px (sticky) and above them on a phone, where a thin seat strip stays in view under the controls; the reader's slider value is a hollow square and 2025's a black one under the rule (`Simulator.module.css`). A `ChoiceGroup` beside it ("Parlamento | Por círculo") swaps the parliament for the seat map (`SeatMap.tsx`; the drawing is `src/lib/simulator/seat-map-layout.json`, read by `seat-map.ts`): mainland Portugal's 18 districts from the site's own TopoJSON, grown 60% of the way to a cartogram of their seats (so Lisboa's 48 and Porto's 40 have room and the country keeps its shape), one square per seat spread evenly in each district and filled like a tally, in rows, the largest list first (`circleSeats`; a key line says a seat's place inside a circle says nothing about where its votes were); the country's outline is graphite, darker than the borders between districts; the islands sit in the sea at lower left with their seats on their outlines, and the emigration circles in one row under a rule at the foot. Crowded coastal districts have their label in the sea, the rest near their middle on a paper halo, in a hole no seat enters. `scripts/build-seat-map.py` (numpy and Pillow; deterministic) writes the JSON: rerun it and commit the file if the seats per circle change. A seat that changed hands against 2025 is ringed in ink and its circle's name turns from graphite to ink; only the chosen circle's name is bold. A tap on a district, or on an inset's box, chooses it (seats and labels let the pointer through; off every district, the nearest seat within 12 units, `nearestSeat`), and `CirclePanel` beside it (a native select for the keyboard and screen readers) gives that circle's shares, seats and last seat; with none chosen it lists the circles whose seats change, each line a button that chooses it (folded in a `Disclosure` below 1024px). From 1280px the map takes the wider column with the panel beside it, and stays in view while the controls scroll. The frame is cropped to the drawing (about 256 units wide), and `.mapFrame` (`Simulator.module.css`) never draws it narrower than 280px, so the 11-unit labels print at 12px or more; below 1280px it is held to 58% of the screen's height, from 1280px to the screen less 250px, up to 420px wide. `seat-map.test.ts` checks every seat inside its district, seats at least 7.8 units apart (a ring reaches 3.9 out), labels (and the emigration heading) inside the frame, apart and off every seat, the inset tap boxes clear of each other and of the mainland, and the seats in rows. Circle names in English go through `circleName` (Lisbon, Azores, Europe, Outside Europe).
  - **"Mudar as regras"** (24 December 2026, `RulesPanel`, `src/lib/simulator/rules.ts`) sits under either mode and counts its votes in another way. A national circle of 10, 30 or 37 deputies (what BE, IL and Livre proposed in May 2024): the seats come out of the 226, the other circles share the rest by D'Hondt on registered voters (which gives the official map when there is none), and each national seat goes to the next largest quotient of the 20 circles' votes, after the ones a list already used (the Azores' rule; no threshold, emigration left out). There the small lists stand one by one, so ADN takes seats: draw and name any list `inSeatOrder` returns, never a fixed ten. Joint lists (`JOINT_LISTS`; AD with IL, and four on the left; none with Chega) add up their parties' votes in every circle; a joint list's key joins its parties with "+" (`jointKey`, `listParties` in `lists.ts`), and `listName`, `listColor` and `withArticle` read it. 2025 is compared with the same parties added up (`joinLists`). The map draws the national seats in a row under the emigration's (`nationalRow`) and the seats a circle gives up as hollow squares. `NationalCircle` prints who gets the seats and the share of votes that elect nobody (9.8% in 2025, 1.5% with 30). `rules.test.ts` holds the seats worked out apart in Python. The method is `### Mudar as regras do simulador` (`simulatorRules` anchor).
  - **Honesty.** It is a scenario with no margin: drawn hollow, badged "Apenas cenário", and the methodology (`### O simulador «Mover votos»`) states the rule's error (3 to 8 of 226 seats given the right national vote, 2019 to 2025). No majority percentages.
  - **"Por grupo de eleitores"** is the simulator's second mode (`ChoiceGroup` "Por partido | Por grupo de eleitores"): `simulator-groups.json` (estimador-elections `src/voter_groups.py`; fetched only when the mode opens, its shape checked by `isGroupData`, and a bad file or a failing scenario shows "could not be loaded" instead of taking the section down; a request that fails or stalls past 20 s offers "Tentar de novo") holds, for the 20 domestic circles, 42 groups (sex × 7 age bands × 3 education levels, resident citizens 18+ from Censos 2021) × 12 options (the ten lists, `BLANK_NULL`, `ABS`), with gaps from the 2025 exit poll and, for who stayed at home, the EEP 2024 (see "Who voted for whom"), and levels raked to each circle's 2025 result. Each move is a sentence the reader edits in place (inline selects over the words, a share slider), and the seats follow live. A move (`GroupMove` in `src/lib/simulator/groups.ts`) takes a share of a group's 2025 option and gives it to another in every circle; scenario votes are the official votes plus those deltas, so no blend swing is involved and no move gives 2025 exactly. Its address is `#g=x.18a34.x.ABS.CH.25~…` (sex, age, education, from, to, %); the methodology section is `### Mover votos por grupos` (`simulatorGroups` anchor). EEP-derived figures are non-commercial (ICS licence), like the site's.
- **Sections with one chart**: an h2 finding (`src/lib/election-findings.ts`: "António José Seguro vencia a 2.ª volta em mais de 99% das simulações") or statement, then the `<DataCard>`, whose subtitle carries the explanation; no grey lede between them.
- The election methodology is its own page, `/eleicoes/metodologia` (`src/content/methodology/eleicoes/{pt,en}.mdx`, dated). Every h2 and h3 there and on `/economia/metodologia` gets a slug id (`headingSlug`, `headingText` in `src/lib/election-methodology.ts`), so keep heading texts unique; charts deep-link through `ELECTION_METHOD_ANCHORS` and `electionMethodHref(section, locale)`, and `election-methodology.test.ts` keeps the anchors and the MDX in step; the `/metodologia` page's elections row carries the old `#eleicoes` and `#segunda-volta-2026` anchors.

## Azure Static Web Apps Configuration

### staticwebapp.config.json
- 301 redirects: old URLs, locale-less section paths and the bare root (see "Route Structure")
- Rewrites: `/{locale}/populacao/freguesia/*` to the parish shell, after two exact rules that serve the shell's own RSC payload (`/{pt,en}/populacao/freguesia/_/index.txt`) as itself rather than as the shell's HTML; `/pt/populacao/v/*` and `/en/populacao/v/*` to each locale's consultation page, and the locale-less `/populacao/v/*` (the producer's `canonical_path`) to the Portuguese one
- Cache headers: `/_next/static/*` immutable for a year; `/favicon.ico` a day; `/data/population/v*` immutable (a release never changes, its `manifest.json` included, and the deploy checks it: see "Deployment"; there is no rule for anything else under `/data/population`, and `host-config.test.ts` keeps it that way); `/data/population-geography/*` a day; `/images/*`, `/brand/*`, `/branding/*` a week with stale-while-revalidate; everything else `max-age=0, must-revalidate`
- MIME types for `.json`, `.txt` (RSC payloads), `.wasm`, `.parquet`, `.xml`, `.avif`
- 404s rewrite to `/404.html`; there is no navigation fallback
- Bare `"statusCode": 404` rules for the pages the export must write but nobody should reach: `/{pt,en}/artigos/sem-artigos/` and `/{pt,en}/artigos/tema/sem-temas/` (placeholders while nothing is published) and `/404/`. `scripts/smoke-check.mjs` reads these rules, probes each for a 404 and leaves them out of its 200 walk.
- `/og-image-*.png`, the addresses of the share cards before 26 December 2026, answer with a 301 to the site's own preview.

## Development Workflow

### Git Branch Strategy
**DEFAULT WORKFLOW**: Use feature branches for development.

**DIRECT TO MAIN**: Allowed for small fixes, docs, config tweaks.

```bash
git checkout -b feature/your-feature-name
# Work on changes...
git push -u origin feature/your-feature-name
gh pr create --title "Feature: Your feature name" --body "Description"
```

### Adding a New Section

1. **Define section** in `src/lib/config/sections.ts`
2. **Create types** in `src/types/{section}.ts`
3. **Create config** in `src/lib/config/{section}.ts` (colors, names)
4. **Create data loader** in `src/lib/utils/{section}-data-loader.ts`
5. **Create chart components** in `src/components/charts/{section}/`
6. **Create route** at `src/app/[locale]/{slug}/page.tsx`
7. **Add i18n keys** to `messages/pt.json` and `messages/en.json`
8. **Add data files** to `public/data/{section}/`
9. **Update the navigation** in `src/components/brand/site-navigation.ts` (header and 404) and the footer in `src/components/SiteFooter.tsx`
10. **Update sitemap** in `src/app/sitemap.ts`
11. **Add routes** to `staticwebapp.config.json`
12. **Update sync script** `scripts/sync-data.sh`

### Publishing Written Analysis

`/artigos/` carries two registers, distinguished by `kind` in the MDX metadata:

- **`nota`** — dated ad-hoc analysis. Listed newest-first under "Notas", date shown first.
- **`explicador`** — evergreen reference pieces. Listed separately, not date-led. This is the default when `kind` is omitted.

An optional `section` files a piece under the forecast surface it is about, so
it appears there and not only in the feed:

- Values are the section registry's own types — `football`, `elections`,
  `economics`, `demographics` (`SectionConfig['type']`, imported by the loader).
  Anything else throws at parse time. Omit it for a piece about the site itself.
  `npm run note` does not scaffold it yet: add the line to the header by hand.
- `getArticlesBySection(section, locale)` returns that section's pieces,
  newest first, with the same draft filtering as every other listing.
- `<SectionNotes>` renders them at the end of `/desporto/liga`, `/economia`,
  `/eleicoes/presidenciais` and `/eleicoes/legislativas`, and renders nothing
  when the section has published nothing. The four pages share no layout, so it
  takes `className` (the block's frame) and `containerClassName` (the page's
  width and padding) from the page it is mounted on.

Scaffold one rather than hand-writing the metadata block (the loader parses it
as strict JSON and a malformed header fails the production build):

```bash
npm run note -- "Onde o modelo errou na jornada 5" --tags "Liga Portugal,Modelo"
npm run note -- "How to read a poll" --locale en --kind explicador
```

It scaffolds `"draft": true` and a `TODO:` excerpt, so the file can be
committed half-written. A draft:

- renders under `npm run dev`, at its real URL, so it can be written and previewed;
- appears in no listing the production build emits — the `/artigos` index, both
  RSS feeds, the sitemap and `generateStaticParams`. The filtering lives in
  `getMDXArticlesByLocale` / `getArticlesByKind` (keyed off `NODE_ENV`), so no
  page has to guard against it;
- is exempt from the `TODO` placeholder test. A published piece is not.

The metadata header is still parsed and validated for a draft — what a draft
may leave unfinished is the prose. Publish by deleting `"draft": true` and
replacing the excerpt.

Inside a piece, `<Figure>` (caption, source, as-of) and `<Callout kind="context|caveat|method">`
are available, alongside the election chart components (`CoalitionDotPlot`, `PollingChart`,
`SeatChart`, `HouseEffects`, `DistrictSummary`), which take inline data:

```mdx
<Figure caption="…" source="CNE" asOf="2026-09-08">
  <SeatChart data={[{ party: "PS", seats: 78 }]} />
</Figure>
```

The chart components reach MDX only through the article page: they are `ARTICLE_CHARTS`
(`src/components/mdx/article-charts.ts`), which `artigos/[slug]/page.tsx` passes as
`getMDXComponents(ARTICLE_CHARTS)`. `src/mdx-components.tsx` does not import them, so the
prose pages (about, privacy, the methodologies) do not load Observable Plot or d3 (SP2-01);
a chart a piece needs goes into that list, never into `mdx-components.tsx`.

Optional `updated: "YYYY-MM-DD"` renders an "atualizado a" line and sets `modifiedTime`.

**Byline:** every piece is signed `"author": "estimador.pt"` (the owner's name appears only in the
footer credit and on `/sobre`); the JSON-LD makes that byline the site's Organization
(`articleAuthor` in `src/lib/structured-data.ts`), and `content.test.ts` holds it.

**Until a locale publishes:** the chrome offers articles only once that locale has at
least one published piece (`getMDXArticlesByLocale(locale).length > 0`; in the client
Header, `useHasArticles` from `src/lib/article-navigation.tsx`). Before that the header
nav item, the footer's articles link and RSS link, and the `/artigos` hero's RSS link are
hidden; `/artigos` and `/artigos/tema` render an empty state (`<EmptyStateMark>`, next step), are
noindex, carry no Blog JSON-LD and are left out of the sitemap. The feed routes keep
working and the `rel=alternate` feed link stays in every page's head.

**Feeds:** `/pt/feed.xml` and `/en/feed.xml` are generated by
`src/app/[locale]/feed.xml/route.ts`; every page advertises its locale feed via
`createPageMetadata`. `/feed.xml` redirects to the Portuguese one.

**Email:** the subscribe card reads `NEXT_PUBLIC_NEWSLETTER_ENDPOINT` (a
`NEWSLETTER_ENDPOINT` GitHub secret in CI). Unset, it renders the feed link
only and no email field. The privacy page (`src/content/privacy/{pt,en}.mdx`) names
Buttondown as the processor; keep that section true to what the card actually does.

### Data Updates
- **Football**: Run `./scripts/sync-data.sh football` to copy from `~/code/estimador-football/output/`; it drops the model's `cards.json`, which is not a published feed. After a round's last game, sync and deploy the next `mdNN` within 24 hours: the reader's clock (`ClockSwitch`) covers the gap on the pages, but the static meta descriptions of that round's match pages keep the pre-match odds until the rebuild. Dates and the season's other chores: `docs/football-runbook.md`; asks for the model repository: `docs/football-producer-asks.md`
- **Elections**: the archives are frozen in `public/data/elections/`; the live nowcast is written by a job (see "Live legislative nowcast"), never by hand
- **Economics**: Run `./scripts/sync-data.sh economics` to copy `dashboard_latest.json` (and `stories_latest.json`) from `~/code/estimador-economics/output/`. Not part of `all`, and a no-op until `economy-status.json` says `published: true`: publishing is the flag, not the sync.

### Ecosystem Architecture
All data acquisition is centralized in `estimador-data`. Model repos (`estimador-football`, `estimador-elections`, `estimador-economics`, `estimador-microsynthesis`) are pure modeling — they consume data from `estimador-data`, run models, and output JSONs that `estimador-web` displays.

### Portuguese Electoral Context
- **Parties**: AD (center-right), PS (center-left), CH (right), IL (liberal), BE (left), CDU (communist), L (green), PAN (animal rights)
- **System**: Proportional representation using D'Hondt method across multiple districts

### Liga Portugal Context
- **18 teams** in Primeira Liga
- **Bayesian model**: Attack/defense parameters, squad value priors, home advantage
- **Data**: Matchday predictions (md*.json) + scenarios (md*_scenarios.json)
- **Key metrics**: p_champion, p_top3, p_relegation, title_swing, win_uplift
