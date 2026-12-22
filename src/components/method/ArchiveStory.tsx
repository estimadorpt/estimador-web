'use client';

import { useMemo, type ReactNode } from 'react';
import { archiveScenes, type ArchiveStoryData } from './archive-scenes';
import { ScrollStage } from './ScrollStage';

/** The three archived models as one drawing: a trend at three speeds, pairs counted out of 100, and a runoff against 50%. */
export function ArchiveStory({ data, locale, children }: { data: ArchiveStoryData; locale: string; children: ReactNode }) {
  const scenes = useMemo(() => archiveScenes(data, locale), [data, locale]);
  return <ScrollStage scenes={scenes}>{children}</ScrollStage>;
}
