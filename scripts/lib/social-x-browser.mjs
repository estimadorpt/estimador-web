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
 * X's page has no test ids (Dec 2026): everything is found by role and label,
 * as read on the live page signed in, in English, on 26 Dec 2026.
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
  const profile = page.locator('a[aria-label="Profile"]').first();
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
 * Posts `text` (with `images`, each a { png, alt }) as @estimadorpt. Returns the
 * post's address; when the post went out but its address cannot be read, the
 * profile's, so the ledger still counts it as posted and never posts it twice.
 * With `dryRun` it writes the post, saves a screenshot to `dryRun` and stops
 * before the button.
 */
export async function postToXBrowser({ text, images = [], dryRun = null, env = process.env }) {
  const context = await openXBrowser({ env });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    const handle = await signedInAs(page, env);
    if (handle?.toLowerCase() !== X_HANDLE) {
      throw new Error(handle
        ? `the X browser is signed in as @${handle}, not @${X_HANDLE}`
        : `the X browser is not signed in (run scripts/social-x-login.mts once)`);
    }

    // X's own share address opens the composer with the text in it, over the home
    // page, whose inline composer has the same controls: stay inside the dialog.
    await page.goto(`${base(env)}/intent/post?text=${encodeURIComponent(text)}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const box = page.locator('[role="dialog"] textarea[aria-multiline="true"]').first();
    await box.waitFor({ timeout: 30_000 });
    const composer = page.locator('[role="dialog"]').filter({ has: page.locator('textarea[aria-multiline="true"]') }).first();
    const typed = (await box.inputValue()).trimEnd();
    if (typed !== text.trimEnd()) throw new Error(`the X editor holds other text than the post: "${typed.slice(0, 120)}…"`);

    if (images.length) {
      await composer.locator('input[type="file"]').first().setInputFiles(images.map(({ png }, i) => ({ name: fileName(i), mimeType: 'image/png', buffer: png })));
      await composer.locator('img[alt^="Preview of "]').nth(images.length - 1).waitFor({ timeout: 60_000 });
      await describeImages(page, composer, images.map(i => i.alt));
    }

    const button = composer.getByRole('button', { name: 'Post', exact: true });
    await button.waitFor({ timeout: 30_000 });
    // The button waits for the images to load; a post that is too long never enables it.
    for (let i = 0; i < 60 && !await button.isEnabled(); i++) await page.waitForTimeout(1_000);
    if (!await button.isEnabled()) throw new Error('X\'s post button is disabled (too long, or an image did not load)');
    if (dryRun) {
      await page.screenshot({ path: dryRun });
      return { skipped: `dry run, screenshot in ${dryRun}` };
    }
    await button.click();
    // The composer closes once X has taken the post; it stays open when X refuses it.
    try {
      await box.waitFor({ state: 'detached', timeout: 60_000 });
    } catch {
      const said = await page.locator('[role="alert"]').first().innerText({ timeout: 2_000 }).catch(() => '');
      // The composer can outlive a post X did take: look on the profile before calling it failed.
      const url = await findPost(page, text, env);
      if (url) return { url };
      throw new Error(`X did not take the post${said ? `: ${said}` : ''}`);
    }
    const url = await findPost(page, text, env);
    if (!url) console.log(`Posted to X; its address could not be read, so the profile's stands in.`);
    return { url: url ?? `https://x.com/${X_HANDLE}` };
  } finally {
    // A browser that fails to close must never turn a post that went out into a failure.
    await context.close().catch(() => {});
  }
}

/** Looks at the profile for a new post before giving up on its address. */
const FIND_TRIES = 4;

/** The name an image is attached under: X's button to edit it carries the name. */
const fileName = i => `estimador-${i + 1}.png`;

/**
 * Each image's description, through X's media editor. The composer's own button ("Add
 * description", "Add descriptions" for several) opens the first image only, with no way on to
 * the next, so each image is opened by its own Edit button (seen on X on 26 December 2026).
 */
async function describeImages(page, composer, alts) {
  const editor = page.locator('[role="dialog"]').filter({ has: page.getByRole('tab', { name: 'Edit image description' }) }).last();
  for (const [i, alt] of alts.entries()) {
    await composer.getByRole('button', { name: `Edit ${fileName(i)}`, exact: true }).click({ timeout: 15_000 });
    await editor.getByRole('tab', { name: 'Edit image description' }).click({ timeout: 15_000 });
    // On its first use X lays a tip over the editor, which hides the field from its role: find it by label.
    const field = editor.locator('textarea[aria-label="Description"]').first();
    await field.waitFor({ timeout: 15_000 });
    // X takes a thousand characters.
    await field.fill(alt.slice(0, 1000));
    await editor.getByRole('button', { name: 'Save', exact: true }).click({ timeout: 15_000 });
    await editor.waitFor({ state: 'detached', timeout: 15_000 });
  }
  // The composer then counts them ("2 image descriptions"); with one image it may show its text instead.
  const done = alts.length === 1 ? /^(1 image description|Image description: .*)$/s : new RegExp(`^${alts.length} image descriptions$`);
  await composer.getByRole('button', { name: done }).first().waitFor({ timeout: 15_000 });
}

/**
 * The address of the profile's newest post whose words are the post's, link
 * aside (X prints a link shortened), or null. The whole body must match: posts
 * of one template share their opening, never their figures, and X refuses a
 * second post with the same text, so a match is this post.
 */
async function findPost(page, text, env) {
  const start = normalise(text.replace(/https?:\/\/\S+/g, ''));
  if (!start) return null;
  // The profile can take a little while to list a new post (the first one, on 26 December 2026, was missed).
  for (let attempt = 0; attempt < FIND_TRIES; attempt++) {
    try {
      if (attempt) await page.waitForTimeout(8_000);
      await page.goto(`${base(env)}/${X_HANDLE}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await page.locator('article a[href*="/status/"]').first().waitFor({ timeout: 15_000 });
      for (const article of await page.locator('article').all()) {
        // The whole article: X may not have marked a new post's language yet, so its words have no element of their own to ask for.
        const words = normalise(await article.innerText({ timeout: 2_000 }).catch(() => ''));
        if (!words.includes(start)) continue;
        const href = await article.locator(`a[href*="/${X_HANDLE}/status/" i]`).first().getAttribute('href', { timeout: 2_000 }).catch(() => null);
        const status = href?.match(/\/\w+\/status\/\d+/)?.[0];
        if (status) return `https://x.com${status}`;
      }
    } catch {
      // The post went out; only its address is unknown.
    }
  }
  return null;
}
