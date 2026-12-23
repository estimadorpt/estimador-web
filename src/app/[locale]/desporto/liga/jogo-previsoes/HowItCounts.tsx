import { Link } from "@/i18n/routing";
import { Disclosure } from "@/components/viz/Disclosure";
import { formatPercent } from "@/lib/football-format";
import { CONFIDENCE_WEIGHT } from "@/lib/utils/prediction-game";

function listOfRounds(rounds: number[], pt: boolean): string {
  if (rounds.length === 1) return `${rounds[0]}`;
  return `${rounds.slice(0, -1).join(", ")} ${pt ? "e" : "and"} ${rounds[rounds.length - 1]}`;
}

/**
 * The rule of the game, in a few sentences, behind one "Como se conta".
 * Server-rendered and a native <details>, so it reads without JavaScript.
 * The weights are the game's own (CONFIDENCE_WEIGHT), not typed here.
 */
export function HowItCounts({ locale, frozenRounds }: { locale: string; frozenRounds: number[] }) {
  const pt = locale !== "en";
  const { leve, media, alta } = CONFIDENCE_WEIGHT;
  const pct = (p: number) => formatPercent(p, locale);
  const linkClass = "font-semibold text-ink underline underline-offset-4";
  const frozen = frozenRounds.length > 0 ? listOfRounds(frozenRounds, pt) : null;

  return (
    <Disclosure summary={pt ? "Como se conta" : "How scoring works"}>
      <div className="max-w-3xl space-y-3 pb-2 pt-1 text-[15px] leading-relaxed text-ink">
        {pt ? (
          <>
            <p>
              Em cada jogo escolhes vitória da casa, empate ou vitória de fora. A tua escolha fica com {pct(media)}, ou com{" "}
              {pct(leve)} se indicares pouca certeza e {pct(alta)} se indicares muita; o resto divide-se pelos outros dois resultados.
            </p>
            <p>
              As percentagens do modelo ficam fixas quando a jornada abre e só aparecem aqui quando começa o primeiro jogo. Até lá, podes
              vê-las na{" "}
              <Link href="/desporto/liga" locale={locale} className={linkClass}>página da Liga Portugal</Link>.
            </p>
            <p>
              Depois de cada jogo comparamos as tuas percentagens com as do modelo usando o Ranked Probability Score, a mesma medida
              que serve para{" "}
              <Link href="/desporto/liga/modelo" locale={locale} className={linkClass}>avaliar o modelo</Link>. Conta sobretudo quanto
              deste ao resultado certo, e errar por pouco custa menos. Se ganhar a equipa de fora, escolher empate penaliza menos do
              que escolher vitória da casa.
            </p>
            <p>
              Entre os jogos que escolheste, ganhas a jornada se ficares mais perto em mais jogos do que o modelo. Para a época contam
              apenas as jornadas com todos os jogos disputados.
            </p>
            {frozen && (
              <p className="text-[14px] text-graphite">
                As percentagens do modelo {frozenRounds.length > 1 ? "das jornadas" : "da jornada"} {frozen} foram fixadas antes de
                terminar a jornada anterior, sem os resultados que faltavam.
              </p>
            )}
          </>
        ) : (
          <>
            <p>
              For each match you pick a home win, a draw or an away win. Your pick gets {pct(media)}, or {pct(leve)} if you are less
              sure and {pct(alta)} if you are very sure; the rest is split between the other two outcomes.
            </p>
            <p>
              The model’s percentages are fixed when the matchday opens and appear here only after the first kickoff. Until then, they
              are on the{" "}
              <Link href="/desporto/liga" locale={locale} className={linkClass}>Liga Portugal page</Link>.
            </p>
            <p>
              After each match we compare your percentages with the model’s using the Ranked Probability Score, the same measure used
              to{" "}
              <Link href="/desporto/liga/modelo" locale={locale} className={linkClass}>evaluate the model</Link>. What counts most is
              the share given to the right result, and near misses cost less. If the away side wins, picking a draw costs less than
              picking a home win.
            </p>
            <p>
              Across the matches you picked, you win the matchday if you come closer in more games than the model. Over the season,
              only matchdays with every match played count.
            </p>
            {frozen && (
              <p className="text-[14px] text-graphite">
                The model&rsquo;s percentages for {frozenRounds.length > 1 ? "matchdays" : "matchday"} {frozen} were fixed before the
                previous matchday ended, without the remaining results.
              </p>
            )}
          </>
        )}
      </div>
    </Disclosure>
  );
}
