import type { Ref } from 'react';
import styles from './InlineSelect.module.css';

/**
 * A choice written into a sentence ("Mulheres de 25 a 34 anos"): the words stay words, with an ink
 * underline and a chevron, over an invisible native select, so the keyboard, the phone's picker and
 * screen readers get a real one. It takes an onChange, so only a client component can render it.
 */
export function InlineSelect<T extends string>({ label, value, options, words, listed = words, onChange, className = '', ref }: {
  label: string;
  value: T;
  options: readonly T[];
  words: (o: T) => string;
  /** What the open list says, where it differs from the words in the sentence. */
  listed?: (o: T) => string;
  onChange: (v: T) => void;
  className?: string;
  /** The native select, for a page that moves the focus to it. */
  ref?: Ref<HTMLSelectElement>;
}) {
  return (
    <span className={`${styles.choice} ${className}`}>
      <span aria-hidden="true">{words(value)}</span>
      <select ref={ref} aria-label={label} value={value} onChange={e => onChange(e.target.value as T)}>
        {options.map(o => <option key={o} value={o}>{listed(o)}</option>)}
      </select>
    </span>
  );
}
