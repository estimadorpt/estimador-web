/**
 * What a link to another release can say (PRO3-07; DECISIONS §28). A response
 * id hashes its release, and the site serves one release: an earlier
 * release's answers are gone (only its link lookup is kept, when the site
 * served that release), so its links open a "release replaced" page instead of
 * their old answer. The text makes no claim about what stayed the same between
 * the releases: a new release can generate its people and households again,
 * so it says only that the figures may not agree, and points to the same
 * question in the current release when the lookup says which one it was.
 */
import { POPULATION_RELEASE } from '@/lib/config/population';

type Locale = 'pt' | 'en';

/** Release numbers compared part by part (1.0.10 after 1.0.9); null when either is not a plain x.y.z. */
export function compareReleases(a: string, b: string): number | null {
  const parse = (value: string) => (/^\d+\.\d+\.\d+$/.test(value) ? value.split('.').map(Number) : null);
  const left = parse(a);
  const right = parse(b);
  if (!left || !right) return null;
  for (let i = 0; i < 3; i += 1) if (left[i] !== right[i]) return left[i] - right[i];
  return 0;
}

/** True for a release the current one replaced (an earlier x.y.z). */
export function isReplacedRelease(release: string): boolean {
  const order = compareReleases(release, POPULATION_RELEASE);
  return order !== null && order < 0;
}

/** The heading of the page a link from another release opens. */
export function otherReleaseHeading(release: string, locale: Locale): string {
  if (isReplacedRelease(release)) {
    return locale === 'pt' ? `A versão ${release} foi substituída` : `Release ${release} has been replaced`;
  }
  return locale === 'pt' ? 'Este link não é de nenhuma versão publicada' : 'This link is not from a published release';
}

/**
 * The page's text. `equivalent` says whether the page can link to the same
 * question for the same place in the current release.
 */
export function otherReleaseText(release: string, locale: Locale, equivalent = false): string {
  const pt = locale === 'pt';
  if (!isReplacedRelease(release)) {
    return pt
      ? `O link aponta para a versão ${release}, que o site não publica; o site mostra a versão ${POPULATION_RELEASE}. Procura a freguesia diretamente.`
      : `The link points to release ${release}, which the site does not publish; the site shows release ${POPULATION_RELEASE}. Look the parish up directly.`;
  }
  const replaced = pt
    ? `Este link é de uma resposta da versão ${release}, que foi substituída pela versão ${POPULATION_RELEASE}. O site publica só a versão atual, por isso já não mostra a resposta antiga, e os números das duas versões podem não coincidir.`
    : `This link is to an answer from release ${release}, which release ${POPULATION_RELEASE} has replaced. The site publishes only the current release, so it no longer shows the old answer, and the two releases’ figures may not agree.`;
  const next = equivalent
    ? (pt ? 'A mesma pergunta, para o mesmo lugar, na versão atual:' : 'The same question, for the same place, in the current release:')
    : (pt ? 'O link não diz de que freguesia era a resposta: procura-a na versão atual.' : 'The link does not say which parish the answer was for: look it up in the current release.');
  return `${replaced} ${next}`;
}
