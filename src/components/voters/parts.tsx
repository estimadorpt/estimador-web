import { listColor } from '@/components/simulator/copy';
import { ABSTENTION } from '@/lib/simulator/engine';
import { REST } from '@/lib/voter-groups';

/** The party's colour. Other lists with blank and null votes, and not voting, have the two greys of "Quem mudou" (transfer-parts.tsx). */
export function voterColour(list: string): string {
  return list === REST ? '#c4c4c4' : list === ABSTENTION ? '#8a8a8a' : listColor(list);
}

export function Swatch({ list }: { list: string }) {
  return <i aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0" style={{ background: voterColour(list) }} />;
}
