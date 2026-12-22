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
    <Disclosure summary={pt ? "Como se conta" : "How it counts"}>
      <div className="max-w-3xl space-y-3 pb-2 pt-1 text-[15px] leading-relaxed text-ink">
        {pt ? (
          <>
            <p>
              Em cada jogo escolhes vitória da casa, empate ou vitória de fora. O resultado que escolhes fica com {pct(media)}, ou com{" "}
              {pct(leve)} se disseres que tens pouca certeza e {pct(alta)} se tiveres muita. O resto divide-se pelos outros dois.
            </p>
            <p>
              As percentagens do modelo ficam fixas quando a jornada abre. Aqui só aparecem quando a jornada fecha, à hora do
              primeiro jogo. Até lá, estão na{" "}
              <Link href="/desporto/liga" locale={locale} className={linkClass}>página da Liga Portugal</Link>.
            </p>
            <p>
              Depois de cada jogo, comparamos as tuas percentagens com as do modelo, com o Ranked Probability Score, a mesma medida que
              usamos para{" "}
              <Link href="/desporto/liga/modelo" locale={locale} className={linkClass}>avaliar o modelo</Link>. Conta sobretudo a
              percentagem que deste ao resultado certo. Errar por pouco também custa menos: se ganhar a equipa de fora, é melhor ter
              escolhido o empate do que a vitória da casa.
            </p>
            <p>
              Dos jogos que escolheste, ganhas a jornada se ficares mais perto em mais jogos do que o modelo. Na época só contam as
              jornadas com todos os jogos disputados.
            </p>
            {frozen && (
              <p className="text-[14px] text-graphite">
                As percentagens do modelo {frozenRounds.length > 1 ? "das jornadas" : "da jornada"} {frozen} foram fixadas antes
                do fim da jornada anterior, sem os resultados que faltavam.
              </p>
            )}
          </>
        ) : (
          <>
            <p>
              For each game you pick a home win, a draw or an away win. The result you pick gets {pct(media)}, or {pct(leve)} if you
              say you are not very sure and {pct(alta)} if you are. The rest is split between the other two.
            </p>
            <p>
              The model’s percentages are fixed when the matchday opens. They appear here only when the matchday closes, at the
              kickoff of its first game. Until then they are on the{" "}
              <Link href="/desporto/liga" locale={locale} className={linkClass}>Liga Portugal page</Link>.
            </p>
            <p>
              After each game we compare your percentages with the model’s, using the Ranked Probability Score, the same measure we
              use to{" "}
              <Link href="/desporto/liga/modelo" locale={locale} className={linkClass}>evaluate the model</Link>. What counts most is
              the percentage you gave the right result. Near misses cost less too: if the away side wins, it is better to have picked
              the draw than the home win.
            </p>
            <p>
              Among the games you picked, you win the matchday if you come closer in more of them than the model does. Over the
              season, only matchdays whose games have all been played count.
            </p>
            {frozen && (
              <p className="text-[14px] text-graphite">
                The model&rsquo;s percentages for {frozenRounds.length > 1 ? "matchdays" : "matchday"} {frozen} were fixed before
                the previous matchday ended, without the results still to come.
              </p>
            )}
          </>
        )}
      </div>
    </Disclosure>
  );
}
