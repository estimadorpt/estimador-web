#!/usr/bin/env node
/**
 * Has Gemini Neon rewrite the text a branch adds to the site (CLAUDE.md, "Communications"). It runs on the
 * owner's Mac, where the Antigravity CLI (`agy`) is signed in:
 *
 *   node scripts/gemini-copy.mjs --about "what the page is" [--base origin/main] <file> …
 *
 * Gemini gets the files (only the branch's changes, when a file was there before) and the site's voice.
 * Every change it sends back is checked (scripts/lib/gemini-copy.mjs: the figures, the ${…} parts and the
 * punctuation) and the good ones are written into the files; the refused ones go back to it once. Nothing is
 * committed: read the diff, put right what is wrong, and give the tests the new sentences.
 *
 * Env: SOCIAL_AGY (default `agy`) and SOCIAL_LLM_MODEL (default gemini-4-neon-xhigh), as in
 * scripts/lib/social-rewrite.mts.
 */
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { copyProblem, copyRequest } from './lib/gemini-copy.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const TIMEOUT_S = 1500;
const { values: { about, base }, positionals: files } = parseArgs({
  options: { about: { type: 'string' }, base: { type: 'string', default: 'origin/main' } },
  allowPositionals: true,
});
if (!about || files.length === 0) {
  console.error('usage: node scripts/gemini-copy.mjs --about "what the page is" [--base origin/main] <file> …');
  process.exit(2);
}

const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const jsonIn = text => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));

/** The voice rules, as CLAUDE.md states them. */
const [voice] = read('CLAUDE.md').match(/- \*\*Communications\*\*[\s\S]*?(?=\n- \*\*Licences\*\*)/) ?? [];
if (!voice) {
  console.error('CLAUDE.md no longer has the "Communications" point just before "Licences", which holds the voice rules');
  process.exit(1);
}

function printed(file) {
  const diff = execFileSync('git', ['-C', ROOT, 'diff', '-U4', `${base}...HEAD`, '--', file], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return /^new file mode/m.test(diff)
    ? `### ${file} (a new file: every text in it)\n\`\`\`\n${read(file)}\n\`\`\``
    : `### ${file} (only text on the lines that begin with +)\n\`\`\`diff\n${diff}\n\`\`\``;
}

/** One call, in a folder of its own: agy cannot read stdin, and in plan mode it only reads. */
async function ask(request) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-copy-'));
  try {
    fs.writeFileSync(path.join(dir, 'request.md'), request);
    const prompt = 'Read request.md in this folder, all of it, and do what it asks. You have no shell: do not run any command or script, and do not write any file or plan. '
      + 'Answer directly in your reply with the JSON object only.';
    const model = process.env.SOCIAL_LLM_MODEL || 'gemini-4-neon-xhigh';
    const stdout = await new Promise((resolve, reject) => {
      execFile(process.env.SOCIAL_AGY || 'agy', ['-p', prompt, '--model', model, '--mode', 'plan', '--output-format', 'json', '--print-timeout', `${TIMEOUT_S}s`],
        { cwd: dir, timeout: (TIMEOUT_S + 60) * 1000, maxBuffer: 1 << 26 },
        (error, reply, stderr) => (error ? reject(new Error((stderr || error.message).trim().slice(0, 300))) : resolve(reply)));
    });
    const { response } = jsonIn(stdout);
    return typeof response === 'string' ? jsonIn(response) : response;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const texts = files.map(printed);
let refused = [];
let written = 0;
for (let round = 0; round < 2; round += 1) {
  const { changes = [] } = await ask(copyRequest({ about, voice, files: texts, refused }));
  refused = [];
  for (const change of changes) {
    const why = files.includes(change.file) ? copyProblem(change, read(change.file)) : 'not one of the files';
    if (why) { refused.push({ why, ...change }); continue; }
    if (change.old === change.new) continue;
    fs.writeFileSync(path.join(ROOT, change.file), read(change.file).replaceAll(change.old, () => change.new));
    written += 1;
  }
  if (refused.length === 0) break;
}
console.log(`${written} texts rewritten, ${refused.length} refused`);
for (const { why, file, old } of refused) console.log(`  ${why}: ${file}: ${String(old).slice(0, 120)}`);
