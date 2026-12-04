'use client';

import { useEffect } from 'react';
import { isScenarioHash } from '@/lib/simulator/engine';

/**
 * The simulator lived on the 2025 archive (`/eleicoes/legislativas#s=…` or `#g=…`) from
 * 4 December 2026 until it moved to a page of its own the same night. A scenario link made
 * there still opens the same scenario: the archive mounts this, which sends a scenario
 * fragment, and only a scenario fragment, to `href` (the simulator page, with its locale).
 */
export function ScenarioForward({ href }: { href: string }) {
  useEffect(() => {
    const hash = window.location.hash;
    if (isScenarioHash(hash)) window.location.replace(`${href}${hash}`);
  }, [href]);
  return null;
}
