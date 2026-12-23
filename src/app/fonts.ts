/**
 * The site's one face, served from estimador.pt itself: no page view asks
 * Google (or any other font host) for anything.
 *
 * IBM Plex Sans sets everything, long reading included (one
 * variable file per subset, the weight axis). It comes from @fontsource,
 * whose @font-face rules keep the plain family name ('IBM Plex Sans
 * Variable'), which matters: Plot charts, SVG scenes and the canvas share
 * card name the family directly through FONT_STACK and DISPLAY_FONT_STACK
 * (src/lib/brand), and next/font would register it under a hashed name those
 * call sites cannot see. unicode-range keeps a browser to the subsets it
 * needs (Portuguese and English are wholly latin): about 45 KB.
 *
 * The logo needs no font: LogoHorizontal draws the published wordmark as
 * outlined paths (src/lib/brand/wordmark.ts).
 */
import '@fontsource-variable/ibm-plex-sans/wght.css';
