/**
 * The language-model half of src/lib/social/rewrite.ts and headlines.ts, run on the owner's Mac
 * by Gemini Neon through the Antigravity CLI (`agy`): one call rewrites a post,
 * the pure checks test it (figures, names, voice, length), a second call checks
 * that every figure stays with its club, party or poll. Any failure leaves the
 * template's own text: a post never waits on the model.
 *
 * GitHub Actions has no Gemini, so it never rewrites: the Mac's job
 * (`scripts/social-reword-mac.sh`, `--reword`) adds the words to drafts the
 * scheduler wrote, and the scheduler uses them at posting time if they still pass.
 *
 * Env: SOCIAL_AGY (default `agy`), SOCIAL_LLM_MODEL (default gemini-4-neon-xhigh),
 * SOCIAL_LLM_TIMEOUT (seconds per call, default 600).
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SocialPost } from '@/lib/social/post';
import {
  checkHeadline, chooseHeadlines, HEADLINES_SCHEMA, headlinesRequest, VERIFY_HEADLINES_SCHEMA, verifyHeadlinesRequest,
  type HeadlineOption,
} from '@/lib/social/headlines';
import { checkRewrite, jsonIn, REWRITE_SCHEMA, rewriteRequest, VERIFY_SCHEMA, verifyRequest } from '@/lib/social/rewrite';

export const rewriteModel = () => process.env.SOCIAL_LLM_MODEL || 'gemini-4-neon-xhigh';
const agy = () => process.env.SOCIAL_AGY || 'agy';
const timeoutSeconds = () => Number(process.env.SOCIAL_LLM_TIMEOUT) || 600;


/**
 * One call. agy cannot read stdin, so the request is a file in a fresh folder
 * that it reads with its file tools, in plan mode (read-only, no shell).
 */
async function ask(request: { system: string; user: string }, schema: Record<string, unknown>): Promise<unknown> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'social-rewrite-'));
  try {
    fs.writeFileSync(path.join(dir, 'request.md'), [
      request.system, '', '---', '', request.user, '', '---', '',
      'Responde só com um objeto JSON que siga este esquema, sem mais nada:', JSON.stringify(schema),
    ].join('\n'));
    const prompt = 'Read request.md in this folder and do what it asks. You have no shell: do not run any command or script, and do not write any file or plan. '
      + 'Answer directly in your reply with the JSON object only.';
    const stdout = await new Promise<string>((resolve, reject) => {
      execFile(agy(), ['-p', prompt, '--model', rewriteModel(), '--mode', 'plan', '--output-format', 'json', '--print-timeout', `${timeoutSeconds()}s`],
        { cwd: dir, timeout: (timeoutSeconds() + 60) * 1000, maxBuffer: 16 * 1024 * 1024 },
        (error, out, err) => (error ? reject(new Error(`${agy()} failed: ${(err || error.message).trim().split('\n')[0].slice(0, 200) || `exit ${error.code}`}`)) : resolve(out)));
    });
    const reply = (jsonIn(stdout) as { response?: unknown } | null)?.response;
    return typeof reply === 'string' ? jsonIn(reply) : null;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The post's paragraphs reworded, or null with the reason. Two tries: the
 * second is told what the first got wrong.
 */
export async function rewritePost(post: SocialPost, { recent, entities }: { recent: string[]; entities: Iterable<string> }): Promise<{ paragraphs: string[] | null; note: string }> {
  const names = [...entities];
  if (!names.length) return { paragraphs: null, note: 'no club, party or pollster names were loaded' };
  let problems: string[] = [];
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const answer = await ask(rewriteRequest(post, recent, problems), REWRITE_SCHEMA) as { paragraphs?: unknown } | null;
      const paragraphs = Array.isArray(answer?.paragraphs) ? (answer!.paragraphs as unknown[]).map(String) : null;
      if (!paragraphs) { problems = ['no answer in the requested form']; continue; }
      problems = checkRewrite(post, paragraphs, names);
      if (problems.length) continue;
      const verdict = await ask(verifyRequest(post, paragraphs), VERIFY_SCHEMA) as { faithful?: boolean; problem?: string } | null;
      if (verdict?.faithful === true) return { paragraphs, note: `rewritten by ${rewriteModel()}` };
      problems = [`the check found: ${verdict?.problem || 'no verdict'}`];
    }
  } catch (error) {
    return { paragraphs: null, note: `the model call failed (${(error as Error).message.split('\n')[0]})` };
  }
  return { paragraphs: null, note: `the rewrite failed its checks (${problems.join('; ')})` };
}

/**
 * A headline for each image, not like the recent ones, or null with the reason. The model offers
 * several for each; those that pass the checks and fit the image (`fits`) go to a second call that
 * says which are true. An image left with none keeps the rule's own headline.
 */
export async function writeHeadlines(post: SocialPost, { recent, entities, fits }: { recent: string[]; entities: Iterable<string>; fits: (image: number, title: string) => boolean }): Promise<{ titles: string[] | null; note: string }> {
  const names = [...entities];
  if (!post.images.length) return { titles: null, note: 'no images' };
  if (!names.length) return { titles: null, note: 'no club, party or pollster names were loaded' };
  const good: HeadlineOption[] = [];
  let problems: string[] = [];
  const missing = () => post.images.some((_, i) => !good.some(o => o.image === i));
  try {
    for (let attempt = 0; attempt < 2 && missing(); attempt++) {
      const answer = await ask(headlinesRequest(post, recent, problems), HEADLINES_SCHEMA) as { images?: unknown } | null;
      problems = [];
      const lists = Array.isArray(answer?.images) ? answer!.images as unknown[] : [];
      const options: HeadlineOption[] = [];
      post.images.forEach((_, image) => {
        for (const title of Array.isArray(lists[image]) ? (lists[image] as unknown[]).map(t => String(t).trim()) : []) {
          const wrong = checkHeadline(post, image, title, recent, names);
          if (!wrong.length && !fits(image, title)) wrong.push('it does not fit the image');
          if (wrong.length) problems.push(`"${title}": ${wrong.join(', ')}`);
          else options.push({ image, title });
        }
      });
      if (!options.length) { problems.push('no headline passed'); continue; }
      const verdict = await ask(verifyHeadlinesRequest(post, options), VERIFY_HEADLINES_SCHEMA) as { true?: unknown; problems?: unknown } | null;
      const passed = new Set(Array.isArray(verdict?.true) ? (verdict!.true as unknown[]).map(Number) : []);
      good.push(...options.filter((_, n) => passed.has(n + 1)));
      if (Array.isArray(verdict?.problems)) problems.push(...(verdict!.problems as unknown[]).map(String));
    }
  } catch (error) {
    if (!good.length) return { titles: null, note: `the model call failed (${(error as Error).message.split('\n')[0]})` };
  }
  if (!good.length) return { titles: null, note: `no headline passed (${problems.join('; ')})` };
  return { titles: chooseHeadlines(post, good, names), note: `written by ${rewriteModel()}` };
}
