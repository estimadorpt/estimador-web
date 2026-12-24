/**
 * The pure half of scripts/gemini-copy.mjs: what is asked of Gemini, and what is wrong with a change it
 * sends back. A change is `{ file, old, new }`, where `old` is a text as it stands in the file.
 */

/** The `${…}` parts of a text, in order of their letters: a rewrite may move them, never add or drop one. */
export function holes(text) {
  const found = [];
  for (let i = text.indexOf('${'); i >= 0; i = text.indexOf('${', i)) {
    let depth = 0;
    let end = i + 1;
    for (; end < text.length; end += 1) {
      if (text[end] === '{') depth += 1;
      if (text[end] === '}') depth -= 1;
      if (depth === 0) break;
    }
    found.push(text.slice(i, end + 1));
    i = end + 1;
  }
  return found.sort();
}

/** A text without its `${…}` parts. */
const words = text => holes(text).reduce((rest, hole) => rest.replace(hole, ' '), text);
const figures = text => (words(text).match(/\d+/g) ?? []).sort();
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Every place that holds `old` is changed at once, so a repeated one must be a whole text between quotes each time. */
function everywhereWhole(old, source) {
  const pieces = source.split(old);
  return pieces.length === 2 || pieces.slice(1).every((after, i) => {
    const quote = pieces[i].at(-1);
    return ['\'', '"', '`'].includes(quote) && after[0] === quote;
  });
}

/** Why a change cannot go into `source`, the file's text, or null. */
export function copyProblem({ old, new: text }, source) {
  if (typeof old !== 'string' || typeof text !== 'string' || !old.trim() || !text.trim()) return 'not a change: "old" and "new" must both hold text';
  const at = source.indexOf(old);
  if (at < 0) return '"old" is not in the file as written';
  if (!everywhereWhole(old, source)) return '"old" is in the file more than once, inside other text: copy more of the text around it';
  if (!same(holes(old), holes(text))) return 'the ${…} parts are not the same';
  if (!same(figures(old), figures(text))) return 'the figures are not the same';
  const quote = source[at - 1];
  if (['\'', '"', '`'].includes(quote) && source[at + old.length] === quote && words(text).includes(quote)) return `a ${quote} inside a text between ${quote}`;
  if (/[—·!]/.test(words(text)) && !/[—·!]/.test(words(old))) return 'a dash, a middle dot or an exclamation mark';
  if (/você|média das sondagens/i.test(text)) return 'words the site does not use';
  return null;
}

/** The request. `files` are ready to print: a whole new file, or the branch's changes to an old one. */
export function copyRequest({ about, voice, files, refused = [] }) {
  return [
    'You write the text of estimador.pt, a Portuguese site of data and models. Claude wrote the first version of the text below and it reads as machine-made. Rewrite it, in Portuguese (Portugal) and in English (en-GB), as a good newspaper would print it.',
    `The page: ${about}`,
    `The site's voice:\n${voice}`,
    'What the reader wants: the finding first, in few words that anyone understands. Insightful but easy. No statistical terms outside the method notes. Portuguese and English say the same thing, each in its own natural way. A heading is a plain name or a whole sentence with a verb.',
    [
      'Rules for the changes:',
      '- The text is inside TypeScript, JSX or MDX. Give each change as {"file", "old", "new"}. "old" is the text as it stands in the file, copied character by character: everything between its quotes or backticks, or a whole JSX text or MDX paragraph. "new" takes its place.',
      '- Every ${…} in "old" stays in "new", unchanged, and none is added; you may move it. Conditions, code, class names, comments, addresses, ids, MDX tags and headings that begin with # stay as they are.',
      '- Every figure, date, name and source stays true. Add no fact, drop none that the reader needs, and keep the test a sentence states (above, below, more than, between).',
      '- Between single quotes write ’, never \'. No em dash, no middle dot, no exclamation mark.',
      '- Leave out what you would not change, short labels that are already right among it.',
    ].join('\n'),
    ...(refused.length ? [`These changes of yours were refused. Send them again put right, and only them:\n${JSON.stringify(refused, null, 1)}`] : []),
    'Answer with a JSON object only: {"changes": [{"file": "…", "old": "…", "new": "…"}]}',
    ...files,
  ].join('\n\n');
}
