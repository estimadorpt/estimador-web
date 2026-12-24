'use client';

import { Link } from '@/i18n/routing';
import { ChoiceGroup } from '@/components/brand/Choice';
import { formatElectionNumber } from '@/lib/election-display';
import { jointKey, listParties } from '@/lib/simulator/lists';
import { JOINT_LISTS, NATIONAL_SIZES, type Rules } from '@/lib/simulator/rules';
import { listName, type Locale } from './copy';

type Side = keyof typeof JOINT_LISTS;

/**
 * "Mudar as regras": the same votes with a national circle, or with parties in one list
 * (rules.ts). It sits under the controls that move votes and works with either of them.
 */
export function RulesPanel({ rules, onChange, locale, methodHref }: {
  rules: Rules;
  onChange: (rules: Rules) => void;
  locale: Locale;
  /** The methodology's section on the rules. */
  methodHref?: string;
}) {
  const pt = locale === 'pt';
  const chosen = (side: Side) => JOINT_LISTS[side].find(g => rules.joint.some(j => jointKey(j) === jointKey(g)));
  const choose = (side: Side, key: string) => {
    const other = chosen(side === 'right' ? 'left' : 'right');
    const own = JOINT_LISTS[side].find(g => jointKey(g) === key);
    onChange({ ...rules, joint: (side === 'right' ? [own, other] : [other, own]).filter(g => g != null) });
  };
  const jointOptions = (side: Side) => [
    { value: '', label: pt ? 'Nenhuma' : 'None' },
    ...JOINT_LISTS[side].map(g => ({
      value: jointKey(g),
      label: listParties(jointKey(g)).length === 5 ? (pt ? 'Os cinco' : 'All five') : listName(jointKey(g), locale),
    })),
  ];
  const labelClass = 'mb-1 block text-sm text-ink';
  return (
    <section aria-labelledby="simulator-rules" className="border-t border-ink pt-3">
      <h3 id="simulator-rules" className="text-lg font-bold text-ink">{pt ? 'Mudar as regras' : 'Change the rules'}</h3>
      <div className="mt-3 space-y-4">
        <div>
          <span aria-hidden="true" className={labelClass}>{pt ? 'Deputados no círculo nacional' : 'Seats in a national district'}</span>
          <ChoiceGroup
            label={pt ? 'Deputados no círculo nacional' : 'Seats in a national district'}
            options={[
              { value: '0', label: pt ? 'Nenhum' : 'None' },
              ...NATIONAL_SIZES.map(n => ({ value: String(n), label: formatElectionNumber(n, locale) })),
            ]}
            value={String(rules.national)}
            onChange={v => onChange({ ...rules, national: Number(v) })}
          />
          <p className="mt-2 max-w-[68ch] text-sm text-graphite">
            {pt
              ? 'Um círculo nacional soma os votos de todo o país e atribui deputados às listas que elegeram menos do que a sua votação daria. Esses lugares saem dos outros círculos. Em 2024, o BE propôs 10, a IL 30 e o Livre 37.'
              : 'A national district pools votes across the country and awards seats to lists that won fewer than their share of the vote would give them. Those seats come out of the other districts. In 2024, BE proposed 10, IL 30 and Livre 37.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          {(['right', 'left'] as const).map(side => {
            const label = side === 'right'
              ? (pt ? 'Lista conjunta à direita' : 'Joint list on the right')
              : (pt ? 'Lista conjunta à esquerda' : 'Joint list on the left');
            const own = chosen(side);
            return (
              <div key={side}>
                <span aria-hidden="true" className={labelClass}>{label}</span>
                <ChoiceGroup label={label} options={jointOptions(side)} value={own ? jointKey(own) : ''} onChange={v => choose(side, v)} />
              </div>
            );
          })}
        </div>
        <p className="max-w-[68ch] text-sm text-graphite">
          {pt
            ? 'Uma lista conjunta soma os votos dos seus partidos em cada círculo. O cálculo assume que nenhum eleitor muda de voto.'
            : 'A joint list combines its parties’ votes in each district. The calculation assumes no one changes their vote.'}
          {methodHref && (
            <>
              {' '}
              <Link href={methodHref} locale={locale} className="font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
                {pt ? 'Como fazemos estas contas' : 'How we count the seats'}
              </Link>
            </>
          )}
        </p>
      </div>
    </section>
  );
}
