/**
 * The language-model half of src/lib/social/rewrite.ts: one call rewrites a
 * post, the pure checks test it (figures, names, voice, length), a second call
 * checks that every figure stays with its club, party or poll. Any failure
 * leaves the template's own text: a post never waits on the model.
 *
 * Env: ANTHROPIC_API_KEY (without it nothing is rewritten), SOCIAL_LLM_MODEL
 * (default claude-opus-5-6; any Claude model id), SOCIAL_LLM_EFFORT (default medium).
 */
import Anthropic from '@anthropic-ai/sdk';
import type { SocialPost } from '@/lib/social/post';
import { checkRewrite, REWRITE_SCHEMA, rewriteRequest, VERIFY_SCHEMA, verifyRequest } from '@/lib/social/rewrite';

export const rewriteModel = () => process.env.SOCIAL_LLM_MODEL || 'claude-opus-5-6';
export const rewriteConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);
const effort = () => (['low', 'medium', 'high', 'xhigh', 'max'] as const).find(e => e === process.env.SOCIAL_LLM_EFFORT) ?? 'medium';

let client: Anthropic | null = null;

/** One structured call; null when the model refused, stopped short or returned no valid JSON. */
async function ask(request: { system: string; user: string }, schema: Record<string, unknown>): Promise<unknown> {
  // A slow or failing call ends here and the template goes out; an hourly job must not hang.
  client ??= new Anthropic({ timeout: 120_000, maxRetries: 2 });
  const response = await client.beta.messages.create({
    model: rewriteModel(),
    max_tokens: 8000,
    // A refusal is re-run on another model inside the same call; the template is the last resort.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: effort(), format: { type: 'json_schema', schema } },
    system: request.system,
    messages: [{ role: 'user', content: request.user }],
  });
  if (response.stop_reason !== 'end_turn') return null;
  const text = response.content.flatMap(block => (block.type === 'text' ? [block.text] : [])).join('');
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * The post's paragraphs reworded, or null with the reason. Two tries: the
 * second is told what the first got wrong.
 */
export async function rewritePost(post: SocialPost, { recent, entities }: { recent: string[]; entities: Iterable<string> }): Promise<{ paragraphs: string[] | null; note: string }> {
  if (!rewriteConfigured()) return { paragraphs: null, note: 'no ANTHROPIC_API_KEY' };
  const names = [...entities];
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
    return { paragraphs: null, note: `the model call failed (${(error as Error).message})` };
  }
  return { paragraphs: null, note: `the rewrite failed its checks (${problems.join('; ')})` };
}
