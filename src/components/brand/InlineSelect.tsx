import styles from './InlineSelect.module.css';

/**
 * A choice written into a sentence ("Mulheres de 25 a 34 anos"): the words stay words, with an ink
 * underline and a chevron, over an invisible native select, so the keyboard, the phone's picker and
 * screen readers get a real one. It takes an onChange, so only a client component can render it.
 */
export function InlineSelect<T extends string>({ label, value, options, words, onChange, className = '' }: {
  label: string;
  value: T;
  options: readonly T[];
  words: (o: T) => string;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <span className={`${styles.choice} ${className}`}>
      <span aria-hidden="true">{words(value)}</span>
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value as T)}>
        {options.map(o => <option key={o} value={o}>{words(o)}</option>)}
      </select>
    </span>
  );
}
