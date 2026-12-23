/**
 * The frame the three blocks under the homepage's lead share. Side by side (from 900px) they
 * stand on the same five rows, title, control, drawing, sentences and links, so their
 * drawings start together and every column ends on one line, whatever a reader opens. The
 * drawings take up the slack. On a phone each block is its own height.
 */
export const HOME_BLOCK = 'grid min-w-0 content-start min-[900px]:row-span-5 min-[900px]:grid-rows-subgrid';

/** The line over a block's title that says which part of the site it belongs to, as the lead's does. */
export const HOME_LABEL = 'mb-1 text-[14px] font-semibold leading-[18px] text-ink';
