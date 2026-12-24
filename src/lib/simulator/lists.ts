/**
 * A list's key in the simulator: a party's ("AD"), or a joint list's, its parties joined by "+"
 * with the one that names its colour first ("AD+IL"). Kept apart from the engine so that the
 * drawings' order (hemicycle.ts, seat-map.ts) and the names (copy.ts) read it too.
 */

export function jointKey(parties: readonly string[]): string {
  return parties.join('+');
}

export function listParties(list: string): string[] {
  return list.split('+');
}
