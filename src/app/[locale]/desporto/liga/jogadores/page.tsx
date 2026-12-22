import { createPageMetadata } from '@/lib/metadata';
import type { Metadata } from "next";

import { Header } from "@/components/Header";
import { PageHero } from '@/components/PageHero';
import { LigaSectionNav } from "@/components/football/LigaSectionNav";
import { SiteFooter } from '@/components/SiteFooter';
import { Link } from "@/i18n/routing";
import { PlayerRatingsHub } from "@/components/charts/football/PlayerRatingsHub";
import {
  loadContestedRatings,
  loadContribRatings,
  loadDefRatings,
  loadGkChannels,
  loadGkRatings,
  loadLigaPlayers,
  loadLigaPlayersDetail,
  loadPlayerSlugs,
} from "@/lib/utils/football-data-loader";
import { setRequestLocale } from '@/i18n/request-locale';
import {
  playerCutoffMeta,
  playerInventory,
  playerInventorySentence,
} from "@/lib/utils/player-inventory";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== "en";

  const title = pt
    ? "Jogadores da Liga Portugal: uma métrica por dimensão"
    : "Liga Portugal players: one metric per dimension";
  // Finishing, contribution, contested possession and goalkeepers, each
  // with its own scale and interval; the description no longer opens on the
  // argument against a single ranking (audit CL-M2).
  const description = pt
    ? "Os jogadores da Liga Portugal em métricas separadas (finalização, contribuição ofensiva, posse disputada, guarda-redes), com intervalo de credibilidade e data."
    : "Liga Portugal players on separate metrics (finishing, attacking contribution, contested possession, goalkeeping), each with a credible interval and a data date.";

  return createPageMetadata({
    locale,
    path: `/desporto/liga/jogadores`,
    title: title,
    description: description,
  });
}

export default async function PlayerRatingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== "en";

  // Every feed is optional and loaded independently: three of these are
  // written by separate models in the model repo and any of them can be
  // absent on any given build. A missing feed renders no section.
  const [finishers, contrib, gk, def, contested, gkChannels, playerSlugs, detail] =
    await Promise.all([
      loadLigaPlayers(),
      loadContribRatings(),
      loadGkRatings(),
      loadDefRatings(),
      loadContestedRatings(),
      loadGkChannels(),
      loadPlayerSlugs(),
      loadLigaPlayersDetail(),
    ]);

  // The premise, what is ranked and the data cut-off, each said once, in the
  // hero, before the first list (audit UXD2-29, CL3-12); what is ranked from
  // 640px up only (see the lede).
  const inventory = playerInventorySentence(
    playerInventory(
      { finishers: (finishers?.players?.length ?? 0) > 0, contrib, gk, def, contested, gkChannels },
      locale,
    ),
    locale,
  );
  const cutoff = playerCutoffMeta(
    detail?.appearances_through ?? null,
    finishers?.generated_from?.seasons ?? null,
    locale,
  );

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <LigaSectionNav current="jogadores" locale={locale} />
      <PageHero
        measure="wide"
        compact
        back={{ href: "/desporto/liga", label: "Liga Portugal", locale }}
        // The back link already names the section (audit CL3-07, /modelo's pattern).
        eyebrow={pt ? "Jogadores" : "Players"}
        title={pt ? "Jogadores da Liga Portugal" : "Liga Portugal players"}
        // On a phone the inventory would push the first ranked row below the
        // fold (about 914px at 390); each section states its own status
        // (ranked, null or diagnostics only), so the summary shows from 640px
        // up (audit UXD2-29, round 4).
        lede={
          <>
            {pt
              ? "Medimos cada dimensão do jogo em separado, com a sua margem de erro. Não há uma nota global, porque não faria sentido comparar um guarda-redes com um ponta de lança."
              : "We measure each dimension of the game separately, with its own margin of error. There is no overall score, because comparing a goalkeeper with a centre-forward would make no sense."}
            <span className="hidden sm:inline"> {inventory}</span>
          </>
        }
        meta={cutoff ? <span>{cutoff}</span> : undefined}
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:py-10"><div className="max-w-4xl">
        <PlayerRatingsHub
          showHeading={false}
          finishers={finishers}
          contrib={contrib}
          gk={gk}
          def={def}
          contested={contested}
          gkChannels={gkChannels}
          playerSlugs={playerSlugs}
          dataThrough={detail?.appearances_through ?? null}
          locale={locale}
        />

        <div className="mt-10 pt-3 border-t border-stone-200 text-xs flex flex-wrap items-center gap-x-6 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
          <Link
            href="/desporto/liga/dados"
            locale={locale}
            className="text-ink underline underline-offset-4"
          >
            {pt ? "Dados abertos" : "Open data"}
          </Link>
          <Link
            href={pt
              ? "/desporto/liga/metodologia#como-medimos-os-jogadores"
              : "/desporto/liga/metodologia#how-we-measure-players"}
            locale={locale}
            className="text-ink underline underline-offset-4"
          >
            {pt ? "Como medimos os jogadores" : "How we measure players"}
          </Link>
        </div>
      </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
