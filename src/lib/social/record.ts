/**
 * What the scheduler's own comments on a post's issue say about each network
 * (scripts/social.mts writes them): posted (a link), failed, or started with
 * no result recorded, which means a run died between the call and its record
 * and the post may be out. The double-post guard rests on this reading.
 */
export type NetworkName = 'Bluesky' | 'X';

export const postingLine = (network: NetworkName) => `Posting to ${network}...`;

export function readNetworkRecord(bodies: readonly string[]): { done: Set<NetworkName>; unknown: Set<NetworkName> } {
  const done = new Set<NetworkName>();
  const tried = new Set<NetworkName>();
  const failed = new Set<NetworkName>();
  for (const body of bodies) {
    for (const m of body.matchAll(/^- (Bluesky|X): https:\/\//gm)) done.add(m[1] as NetworkName);
    for (const m of body.matchAll(/^Posting to (Bluesky|X)\.\.\./gm)) tried.add(m[1] as NetworkName);
    for (const m of body.matchAll(/^- (Bluesky|X): failed/gm)) failed.add(m[1] as NetworkName);
  }
  return { done, unknown: new Set([...tried].filter(n => !done.has(n) && !failed.has(n))) };
}

/**
 * Whether an issue or a comment is the scheduler's own. It writes as whoever's token it runs
 * with: the workflow's bot, or, on the owner's Mac, the owner's own account. What anybody else
 * writes on the public repository is never read as the record.
 */
export const writtenByScheduler = (login: string | null | undefined, owner: string): boolean =>
  login === 'github-actions[bot]' || (Boolean(login) && login!.toLowerCase() === owner.toLowerCase());
