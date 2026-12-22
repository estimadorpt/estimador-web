'use client';

import { useMemo, type ReactNode } from 'react';
import { nowcastScenes, type NowcastStoryData } from './nowcast-scenes';
import { ScrollStage } from './ScrollStage';

/** The live estimate as one drawing: polls become a line, the line a margin, the margin votes in a district, and those a parliament. */
export function NowcastStory({ data, locale, children }: { data: NowcastStoryData; locale: string; children: ReactNode }) {
  const scenes = useMemo(() => nowcastScenes(data, locale), [data, locale]);
  return <ScrollStage scenes={scenes}>{children}</ScrollStage>;
}
