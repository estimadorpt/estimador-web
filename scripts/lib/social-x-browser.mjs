/**
 * Posting to X through a browser on the owner's Mac, in place of X's paid API
 * (owner, 24 Dec 2026: "I don't want to pay", knowing X's automation rules
 * allow suspension for scripting its website). Used by scripts/social.mts when
 * SOCIAL_X_BROWSER=1.
 *
 * The browser is the Mac's own Google Chrome on a profile of its own, never the
 * owner's everyday profile: he signs in to @estimadorpt there once, with
 * scripts/social-x-login.mts, and the profile keeps the session. A run that
 * finds another account, or none, refuses to post.
 *
 * Its window is on screen for the seconds a post takes, and only then (owner,
 * 26 Dec 2026): X answers a headless Chrome with an error page. Nothing here
 * disguises the automation, and nothing should: if X refuses the window too,
 * the post goes on hold.
 *
 * Env, for tests: SOCIAL_X_PROFILE (the profile folder), SOCIAL_X_CHROME (a
 * Chrome binary in place of the installed Google Chrome), SOCIAL_X_BASE
 * (another address for x.com) and SOCIAL_X_HEADLESS=1 (no window).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const X_HANDLE = 'estimadorpt';
/** Written into the profile by scripts/social-x-login.mts once it is signed in. */
export const SIGNED_IN_MARK = 'signed-in-estimadorpt';

const base = (env = process.env) => (env.SOCIAL_X_BASE || 'https://x.com').replace(/\/$/, '');

export function xProfile(env = process.env) {
  return env.SOCIAL_X_PROFILE || path.join(os.homedir(), 'Library', 'Application Support', 'estimador-social', 'x-profile');
}

export function xBrowserConfigured(env = process.env) {
  return env.SOCIAL_X_BROWSER === '1';
}

/** The profile's browser, in a window (see above). */
export async function openXBrowser({ env = process.env } = {}) {
  const { chromium } = await import('playwright-core');
  const dir = xProfile(env);
  fs.mkdirSync(dir, { recursive: true });
  return chromium.launchPersistentContext(dir, {
    ...(env.SOCIAL_X_CHROME ? { executablePath: env.SOCIAL_X_CHROME } : { channel: 'chrome' }),
    headless: env.SOCIAL_X_HEADLESS === '1',
    viewport: { width: 1280, height: 900 },
  });
}

/**
 * The handle the X page is signed in as, or null. It is read from the menu's
 * Profile link: the account button at the foot of the menu shows the handle
 * only on a wide window.
 */
export async function signedInAs(page, env = process.env) {
  await page.goto(`${base(env)}/home`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const profile = page.locator('a[data-testid="AppTabBar_Profile_Link"]').first();
  try {
    await profile.waitFor({ state: 'attached', timeout: 30_000 });
  } catch {
    return null;
  }
  const handle = (await profile.getAttribute('href'))?.match(/^\/(\w+)\/?$/)?.[1] ?? null;
  if (handle) await refuseCookies(page);
  return handle;
}

/** X's cookie banner covers the foot of the window until it is answered; the answer is no. */
async function refuseCookies(page) {
  const refuse = page.getByRole('button', { name: /refuse|recusar|rejeitar/i }).first();
  await refuse.click({ timeout: 5_000 }).catch(() => {});
}

const normalise = (text) => text.replace(/\s+/g, ' ').trim();

/**
 * Posts `text` (with the card, when there is one) as @estimadorpt. Returns the
 * post's address; when the post went out but its address cannot be read, the
 * profile's, so the ledger still counts it as posted and never posts it twice.
 * With `dryRun` it writes the post, saves a screenshot to `dryRun` and stops
 * before the button.
 */
export async function postToXBrowser({ text, png, alt, dryRun = null, env = process.env }) {
  const context = await openXBrowser({ env });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    const handle = await signedInAs(page, env);
    if (handle?.toLowerCase() !== X_HANDLE) {
      throw new Error(handle
        ? `the X browser is signed in as @${handle}, not @${X_HANDLE}`
        : `the X browser is not signed in (run scripts/social-x-login.mts once)`);
    }

    await page.goto(`${base(env)}/compose/post`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const box = page.locator('[data-testid="tweetTextarea_0"]').first();
    await box.waitFor({ timeout: 30_000 });
    await box.click();
    // The editor takes a line break as Enter; typed text arrives whole with insertText.
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) await page.keyboard.press('Enter');
      if (lines[i]) await page.keyboard.insertText(lines[i]);
    }
    const typed = normalise(await box.innerText());
    if (typed !== normalise(text)) throw new Error(`the X editor holds other text than the post: "${typed.slice(0, 120)}…"`);

    if (png) {
      await page.locator('input[data-testid="fileInput"]').first().setInputFiles({ name: 'estimador.png', mimeType: 'image/png', buffer: png });
      await page.locator('[data-testid="attachments"] img').first().waitFor({ timeout: 60_000 });
      if (alt) await addAltText(page, alt);
    }

    const button = page.locator('[data-testid="tweetButton"]').first();
    await button.waitFor({ timeout: 30_000 });
    if (dryRun) {
      await page.screenshot({ path: dryRun });
      return { skipped: `dry run, screenshot in ${dryRun}` };
    }
    if (!await button.isEnabled()) throw new Error('X\'s post button is disabled (too long, or the card did not load)');
    await button.click();
    // The composer closes once X has taken the post; it stays open when X refuses it.
    try {
      await box.waitFor({ state: 'detached', timeout: 60_000 });
    } catch {
      const toast = await page.locator('[data-testid="toast"]').first().innerText().catch(() => '');
      // The composer can outlive a post X did take: look on the profile before calling it failed.
      const url = await findPost(page, text, env);
      if (url) return { url };
      throw new Error(`X did not take the post${toast ? `: ${toast}` : ''}`);
    }
    const url = await findPost(page, text, env);
    if (!url) console.log(`Posted to X; its address could not be read, so the profile's stands in.`);
    return { url: url ?? `https://x.com/${X_HANDLE}` };
  } finally {
    // A browser that fails to close must never turn a post that went out into a failure.
    await context.close().catch(() => {});
  }
}

/** The card's description, through X's own media editor. */
async function addAltText(page, alt) {
  const edit = page.locator('[data-testid="attachments"] a[href*="/media/edit"], [data-testid="altTextLabel"]').first();
  await edit.click({ timeout: 15_000 });
  const field = page.locator('textarea[name="altTextInput"], [data-testid="altTextInput"]').first();
  await field.waitFor({ timeout: 15_000 });
  await field.fill(alt);
  await page.locator('[data-testid="endEditingButton"]').first().click({ timeout: 15_000 });
  await field.waitFor({ state: 'detached', timeout: 15_000 });
}

/**
 * The address of the profile's newest post whose words are the post's, link
 * aside (X prints a link shortened), or null. The whole body must match: posts
 * of one template share their opening, never their figures, and X refuses a
 * second post with the same text, so a match is this post.
 */
async function findPost(page, text, env) {
  const start = normalise(text.replace(/https?:\/\/\S+/g, ''));
  try {
    await page.goto(`${base(env)}/${X_HANDLE}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.locator('article [data-testid="tweetText"]').first().waitFor({ timeout: 30_000 });
    for (const article of await page.locator('article').all()) {
      const words = normalise(await article.locator('[data-testid="tweetText"]').first().innerText().catch(() => ''));
      if (!start || !words.startsWith(start)) continue;
      const href = await article.locator('a[href*="/status/"]:has(time)').first().getAttribute('href').catch(() => null);
      if (href) return new URL(new URL(href, base(env)).pathname, 'https://x.com').href;
    }
  } catch {
    // The post went out; only its address is unknown.
  }
  return null;
}
