'use client';

import { useMemo, type ReactNode } from 'react';
import { economyScenes } from './economy-scenes';
import { ScrollStage } from './ScrollStage';

/** The prototype's internal test as one drawing: the series, the quarters replayed, the error against a simple sum. */
export function EconomyStory({ errors, locale, children }: { errors: readonly number[]; locale: string; children: ReactNode }) {
  const scenes = useMemo(() => economyScenes(errors, locale), [errors, locale]);
  return <ScrollStage scenes={scenes}>{children}</ScrollStage>;
}
