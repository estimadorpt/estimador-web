/** Where the municipalities' pages and files live. */
export const MUNICIPALITIES_HUB = '/eleicoes/proximas-legislativas/concelhos';
export const MUNICIPALITIES_DATA = '/data/elections/municipalities';
export const MUNICIPALITIES_ESTIMATE = '/data/elections/legislative-nowcast/municipalities.json';

/** The path of a municipality's page, without the locale. */
export const municipalityPath = (slug: string) => `/eleicoes/concelho/${slug}`;

/**
 * The full address of a municipality's page. Link to it with a plain `<a>`, never `next/link`: the 308
 * pages share one exported shell behind a host rewrite, so there is no RSC payload to fetch.
 */
export const municipalityHref = (slug: string, locale: string) => `/${locale === 'en' ? 'en' : 'pt'}${municipalityPath(slug)}/`;

/** The method page's row on the municipalities ("Do país aos concelhos"); `shell-script.test.ts` keeps it in step with the MDX. */
export const municipalitiesMethodHref = (locale: string) => (locale === 'en'
  ? '/en/eleicoes/proximas-legislativas/metodologia/#from-the-country-to-the-municipalities'
  : '/pt/eleicoes/proximas-legislativas/metodologia/#do-pais-aos-concelhos');

/** The slug from the address: in production the shell's params say "_", so the address is the only source. */
export function slugFromPath(pathname: string): string | null {
  const match = /\/eleicoes\/concelho\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  let slug: string;
  try { slug = decodeURIComponent(match[1]).trim().toLowerCase(); } catch { return null; }
  return /^[a-z][a-z0-9-]{1,48}$/.test(slug) ? slug : null;
}
