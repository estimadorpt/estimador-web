'use client';

import { useState, type ReactNode } from 'react';
import { ChoiceGroup } from '@/components/brand/Choice';

/** Where last time's voters would go, or where today's came from: two server-rendered views of one table. */
export function TransferViews({ label, toLabel, fromLabel, to, from }: { label: string; toLabel: string; fromLabel: string; to: ReactNode; from: ReactNode }) {
  const [view, setView] = useState<'to' | 'from'>('to');
  return (
    <>
      <ChoiceGroup label={label} value={view} onChange={setView} options={[{ value: 'to', label: toLabel }, { value: 'from', label: fromLabel }]} />
      <div className="mt-6" hidden={view !== 'to'}>{to}</div>
      <div className="mt-6" hidden={view !== 'from'}>{from}</div>
    </>
  );
}
