'use client';
/** Browser-side fetches of the municipalities' files, each once per page load. */
import { MUNICIPALITIES_DATA, MUNICIPALITIES_ESTIMATE } from './routes';
import type { MunicipalitiesEstimate, MunicipalityFile, MunicipalityIndex } from './types';

declare global {
  /** Requests the municipality shell's early script started before hydration (shell-script.ts). */
  interface Window { __municipalityPrefetch?: Record<string, Promise<Response>> }
}

const cache = new Map<string, Promise<unknown>>();

function load<T>(url: string): Promise<T> {
  let pending = cache.get(url) as Promise<T> | undefined;
  if (!pending) {
    const early = window.__municipalityPrefetch?.[url];
    if (early) delete window.__municipalityPrefetch![url];
    pending = (early ?? fetch(url)).then(response => {
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response.json() as Promise<T>;
    });
    pending.catch(() => cache.delete(url));
    cache.set(url, pending);
  }
  return pending;
}

export const fetchMunicipality = (slug: string) => load<MunicipalityFile>(`${MUNICIPALITIES_DATA}/${slug}.json`);
export const fetchMunicipalityIndex = () => load<MunicipalityIndex>(`${MUNICIPALITIES_DATA}/index.json`);
export const fetchMunicipalitiesEstimate = () => load<MunicipalitiesEstimate>(MUNICIPALITIES_ESTIMATE);
