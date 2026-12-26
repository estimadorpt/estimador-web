/**
 * Signs the X browser's profile in to @estimadorpt, once, on the owner's Mac.
 * It opens an ordinary Chrome on that profile, with no script attached (X's
 * sign-in page does nothing in a scripted window); the owner signs in there and
 * quits that Chrome with Cmd+Q. The script then opens the profile the way the
 * posts do, reads who is signed in and, when it is @estimadorpt, leaves the
 * mark that switches the posts on.
 *
 *   npx tsx scripts/social-x-login.mts
 *   npx tsx scripts/social-x-login.mts --check
 *     (who is signed in; leaves the mark when it is @estimadorpt)
 *   npx tsx scripts/social-x-login.mts --try shot.png [image.png ...]
 *     (writes the opening post in X's composer, with the images
 *      named, saves a screenshot and stops before the button; nothing is posted)
 *
 * Each of them shows a Chrome window for some seconds.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fitTo } from '@/lib/social/post';
import { OPENING, openingPost } from '@/lib/social/opening';
import { openXBrowser, postToXBrowser, SIGNED_IN_MARK, signedInAs, X_HANDLE, xProfile } from './lib/social-x-browser.mjs';

/** Opens the ordinary Chrome and waits until the owner quits it. */
function signIn() {
  if (process.platform !== 'darwin') throw new Error('the sign-in window opens on a Mac only');
  fs.mkdirSync(xProfile(), { recursive: true });
  console.log(`Sign in as @${X_HANDLE} in the Chrome window that opens, then quit that Chrome with Cmd+Q.`);
  // The two storage flags are the ones Playwright passes: without them the posts could not read the session.
  const { status, error } = spawnSync('open', ['-W', '-n', '-a', 'Google Chrome', '--args',
    `--user-data-dir=${xProfile()}`, '--use-mock-keychain', '--password-store=basic',
    '--no-first-run', '--no-default-browser-check', 'https://x.com/i/flow/login'], { stdio: 'inherit' });
  if (error || status !== 0) throw error ?? new Error(`Chrome did not open (open exited with ${status})`);
}

/** Reads the account: @estimadorpt leaves the mark, another account removes it, a page that shows none changes nothing. */
async function check() {
  const context = await openXBrowser();
  try {
    const handle = await signedInAs(context.pages()[0] ?? await context.newPage());
    const ok = handle?.toLowerCase() === X_HANDLE;
    // scripts/social-reword-mac.sh posts to X only while this mark exists.
    const mark = path.join(xProfile(), SIGNED_IN_MARK);
    if (ok) fs.writeFileSync(mark, `${new Date().toISOString()}\n`);
    else if (handle) fs.rmSync(mark, { force: true });
    console.log(handle ? `Signed in as @${handle}.${ok ? '' : ` The posts need @${X_HANDLE}.`}` : 'Not signed in.');
    process.exitCode = ok ? 0 : 1;
  } finally {
    await context.close();
  }
}

async function main() {
  if (process.argv.includes('--try')) {
    const [shot, ...images] = process.argv.slice(process.argv.indexOf('--try') + 1);
    if (!shot || !OPENING) throw new Error('--try needs a screenshot path and an opening post');
    console.log(await postToXBrowser({ text: fitTo('x', openingPost(OPENING, Date.now())), images: images.map((file, i) => ({ png: fs.readFileSync(file), alt: `Teste ${i + 1}` })), dryRun: shot }));
    return;
  }
  if (!process.argv.includes('--check')) signIn();
  await check();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
