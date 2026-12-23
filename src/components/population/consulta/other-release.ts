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
  return locale === 'pt' ? `A versão ${release} não está publicada` : `Release ${release} is not published`;
}

/**
 * The page's text. `equivalent` says whether the page can link to the same
 * question for the same place in the current release.
 */
export function otherReleaseText(release: string, locale: Locale, equivalent = false): string {
  const pt = locale === 'pt';
  if (!isReplacedRelease(release)) {
    return pt
      ? `Este endereço aponta para a versão ${release}, que não está publicada no site. A versão disponível é a ${POPULATION_RELEASE}. Procura a freguesia diretamente.`
      : `This link points to release ${release}, which is not published on the site. The current release is ${POPULATION_RELEASE}. Look the parish up directly.`;
  }
  const replaced = pt
    ? `Este link aponta para uma resposta da versão ${release}, entretanto substituída pela versão ${POPULATION_RELEASE}. O site mantém apenas a versão atual, pelo que a resposta antiga já não está disponível e os números entre versões podem não coincidir.`
    : `This link points to an answer from release ${release}, which has been replaced by release ${POPULATION_RELEASE}. The site only serves the current release, so the old answer is no longer available and figures may differ between releases.`;
  const next = equivalent
    ? (pt ? 'Podes abrir abaixo a mesma pergunta para o mesmo lugar na versão atual.' : 'You can open the same question for the same place in the current release below.')
    : (pt ? 'Como o link não identifica a freguesia, procura-a diretamente na versão atual.' : 'Because the link does not identify the parish, look it up directly in the current release.');
  return `${replaced} ${next}`;
}
