'use client';

import { ParishSearch } from '@/components/population/ParishSearch';
import { fetchMunicipalityIndex } from '@/lib/municipalities/client';
import { MUNICIPALITIES_HUB, municipalityHref } from '@/lib/municipalities/routes';

/** The site's place search, opening a municipality's election page: a parish leads to its own municipality. */
export function MunicipalitySearch({ locale, label, className }: { locale: string; label?: string; className?: string }) {
  const pt = locale !== 'en';
  const open = async (code: string, anchor = '') => {
    try {
      const place = (await fetchMunicipalityIndex()).places.find(p => p[0] === code);
      window.location.assign(place ? `${municipalityHref(place[2], locale)}${anchor}` : `/${pt ? 'pt' : 'en'}${MUNICIPALITIES_HUB}/`);
    } catch {
      window.location.assign(`/${pt ? 'pt' : 'en'}${MUNICIPALITIES_HUB}/`);
    }
  };
  return (
    <ParishSearch
      locale={pt ? 'pt' : 'en'}
      label={label ?? (pt ? 'Procurar concelho ou freguesia' : 'Find a municipality or parish')}
      placeholder={pt ? 'Concelho ou freguesia' : 'Municipality or parish'}
      onChoose={parish => void open(parish.code.slice(0, 4), '#freguesias')}
      onChooseMunicipality={code => void open(code)}
      className={className}
    />
  );
}
