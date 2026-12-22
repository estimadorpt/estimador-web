'use client';

import { useMemo, type ReactNode } from 'react';
import { ligaScenes, type LigaStoryData } from './liga-scenes';
import { ScrollStage } from './ScrollStage';

/** The Liga model as one drawing: games become clubs, clubs a game, the game a season, seasons a percentage and a margin. */
export function LigaStory({ data, locale, children }: { data: LigaStoryData; locale: string; children: ReactNode }) {
  const scenes = useMemo(() => ligaScenes(data, locale), [data, locale]);
  return <ScrollStage scenes={scenes}>{children}</ScrollStage>;
}
