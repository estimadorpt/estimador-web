/**
 * Server-only: the municipality shell (src/app/[locale]/eleicoes/concelho/[slug]/page.tsx) renders
 * this script in its HTML; client.ts takes the requests it started. The same idea as the parish
 * shell's (src/lib/population/prefetch.ts), for the 308 municipality pages: read the place from the
 * address before any bundle loads, start its two files, and write its canonical and alternates.
 */
import { SITE_URL } from '@/lib/metadata';
import { MUNICIPALITIES_DATA, MUNICIPALITIES_ESTIMATE } from './routes';

/** Where the script leaves its requests: data URL → fetch() promise, each taken once by client.ts. */
export const MUNICIPALITY_PREFETCH_KEY = '__municipalityPrefetch';

/** The attribute head.ts owns its tags by (`PARISH_HEAD_ATTR`, in a 'use client' module, so not importable here). */
const OWNED = 'data-parish-head';

export function municipalityShellScript(locale: string): string {
  const site = JSON.stringify(SITE_URL);
  return `(function(){try{var l=${JSON.stringify(locale)};var m=new RegExp('^/'+l+'/eleicoes/concelho/([^/]+)/?$').exec(location.pathname);if(!m)return;var s=decodeURIComponent(m[1]).trim().toLowerCase();if(!/^[a-z][a-z0-9-]{1,48}$/.test(s))return;var p=window.${MUNICIPALITY_PREFETCH_KEY}=window.${MUNICIPALITY_PREFETCH_KEY}||{};[${JSON.stringify(`${MUNICIPALITIES_DATA}/`)}+s+'.json',${JSON.stringify(MUNICIPALITIES_ESTIMATE)}].forEach(function(u){var r=fetch(u);r.catch(function(){});p[u]=r;});var h=document.head;function u(x){return ${site}+'/'+x+'/eleicoes/concelho/'+s+'/';}function add(a){var e=document.createElement('link');for(var k in a)e.setAttribute(k,a[k]);e.setAttribute('${OWNED}','');h.appendChild(e);}add({rel:'canonical',href:u(l)});add({rel:'alternate',hreflang:'pt',href:u('pt')});add({rel:'alternate',hreflang:'en',href:u('en')});add({rel:'alternate',hreflang:'x-default',href:u('pt')});}catch(e){}})();`;
}
