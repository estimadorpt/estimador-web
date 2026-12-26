'use client';

import { useId, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { CHOICE_GROUP_CLASS, ChoiceCheck, choiceClass } from '@/components/brand/Choice';
import { PAGE, TOPIC_NAMES, WORDS } from '@/lib/crosses/copy';
import { TOPICS, choices, type Cross, type Part, type QuestionId } from '@/lib/crosses/questions';
import type { Locale } from '@/lib/population/labels';

/** A box as wide as its words, over an invisible native select: the browser's own is as wide as its longest option. */
function Pick({ label, words, strong = false, value, onPick, children }: { label: string; words: string; strong?: boolean; value: string; onPick: (q: QuestionId) => void; children: ReactNode }) {
  return (
    <span className="relative inline-flex min-h-11 min-w-0 items-center gap-1.5 border border-ink bg-paper px-3 text-sm leading-5 text-ink hover:bg-field has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-solid has-[select:focus-visible]:outline-ink">
      <span aria-hidden="true" className={strong ? 'font-semibold' : ''}>{words}</span>
      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
      <select aria-label={label} value={value} onChange={e => onPick(e.target.value as QuestionId)} className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0">{children}</select>
    </span>
  );
}

/** The questions by topic, those that cannot go here greyed out. */
function Questions({ open, locale }: { open: readonly QuestionId[]; locale: Locale }) {
  return TOPICS.map(topic => (
    <optgroup key={topic.id} label={TOPIC_NAMES[topic.id][locale]}>
      {topic.questions.map(q => <option key={q} value={q} disabled={!open.includes(q)}>{WORDS[q].label[locale]}</option>)}
    </optgroup>
  ));
}

/** What the table is made of: any questions in the rows, in the columns and as filters. */
export function CrossBuilder({ cross, onChange, locale }: { cross: Cross; onChange: (cross: Cross) => void; locale: Locale }) {
  const id = useId();
  const parts = [
    { part: 'rows', name: PAGE.rows, add: PAGE.addRow, list: cross.rows },
    { part: 'columns', name: PAGE.columns, add: PAGE.addColumn, list: cross.columns },
    { part: 'only', name: PAGE.only, add: PAGE.addOnly, list: cross.only.map(o => o.question) },
  ] as const satisfies ReadonlyArray<{ part: Part; list: readonly QuestionId[]; [key: string]: unknown }>;
  const put = (part: Part, list: readonly QuestionId[]) => onChange(part === 'only'
    ? { ...cross, only: list.map(q => cross.only.find(o => o.question === q) ?? { question: q, answers: [] }) }
    : { ...cross, [part]: list });
  return (
    <div className="divide-y divide-rule">
      {parts.map(({ part, name, add, list }) => {
        const more = choices(cross, part);
        return (
          <div key={part} role="group" aria-labelledby={`${id}-${part}`} className="grid gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[5rem_minmax(0,1fr)]">
            <p id={`${id}-${part}`} className="text-base font-semibold text-ink sm:leading-[2.75rem]">{name[locale]}</p>
            <div className="flex min-w-0 flex-wrap items-start gap-2">
              {list.map((q, i) => (
                <div key={q} className={part === 'only' ? 'w-full min-w-0' : 'flex min-w-0 max-w-full'}>
                  <div className="flex min-w-0 max-w-full">
                    <Pick label={`${name[locale]} ${i + 1}`} words={WORDS[q].label[locale]} strong value={q} onPick={next => put(part, list.map(x => (x === q ? next : x)))}>
                      <Questions open={[q, ...choices(cross, part, q)]} locale={locale} />
                    </Pick>
                    {(part === 'only' || list.length > 1) && (
                      <button
                        type="button" aria-label={`${PAGE.remove[locale]}: ${WORDS[q].label[locale]}`} onClick={() => put(part, list.filter(x => x !== q))}
                        className="-ml-px inline-flex min-h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-ink bg-paper text-ink hover:bg-field"
                      ><X aria-hidden="true" className="h-4 w-4" /></button>
                    )}
                  </div>
                  {part === 'only' && <Answers question={q} chosen={cross.only[i].answers} locale={locale}
                    onChange={answers => onChange({ ...cross, only: cross.only.map((o, k) => (k === i ? { ...o, answers } : o)) })} />}
                </div>
              ))}
              {more.length > 0 && (
                <Pick label={add[locale]} words={add[locale]} value="" onPick={q => put(part, [...list, q])}>
                  <option value="" disabled>{add[locale]}</option>
                  <Questions open={more} locale={locale} />
                </Pick>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The answers a filter lets in: any number of them, and none chosen lets everyone in. */
function Answers({ question, chosen, onChange, locale }: { question: QuestionId; chosen: readonly number[]; onChange: (answers: number[]) => void; locale: Locale }) {
  return (
    <div role="group" aria-label={WORDS[question].label[locale]} className={`${CHOICE_GROUP_CLASS} mt-2`}>
      {WORDS[question].answers.map((answer, a) => {
        const on = chosen.includes(a);
        return (
          <button key={a} type="button" aria-pressed={on} className={choiceClass(on)}
            onClick={() => onChange((on ? chosen.filter(x => x !== a) : [...chosen, a]).sort())}>
            {on && <ChoiceCheck />}{answer[locale][0]}
          </button>
        );
      })}
    </div>
  );
}
