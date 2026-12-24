import { partyColors } from '@/lib/config/colors';

/** A party's colour; a list outside the eight (JPP in Madeira) takes the colour of "others". */
export const listColour = (party: string) => partyColors[party as keyof typeof partyColors] ?? partyColors.OTH;

export function ListSquare({ party }: { party: string }) {
  return <i aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0" style={{ background: listColour(party) }} />;
}
