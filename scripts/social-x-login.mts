/**
 * Signs the X browser's profile in to @estimadorpt, once, on the owner's Mac.
 * It opens a Chrome window on X's sign-in page; the owner signs in there and
 * the window closes by itself once the page shows @estimadorpt (or after ten
 * minutes). scripts/social.mts then posts through that profile, headless.
 *
 *   npx tsx scripts/social-x-login.mts
 *   npx tsx scripts/social-x-login.mts --check   (headless: who is signed in)
 *   npx tsx scripts/social-x-login.mts --try shot.png
 *     (headless: writes the opening post in X's composer, saves a screenshot
 *      and stops before the button; nothing is posted)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fitTo } from '@/lib/social/post';
import { OPENING, openingPost } from '@/lib/social/opening';
import { openXBrowser, postToXBrowser, SIGNED_IN_MARK, signedInAs, X_HANDLE, xProfile } from './lib/social-x-browser.mjs';

async function main() {
  if (process.argv.includes('--try')) {
    const shot = process.argv[process.argv.indexOf('--try') + 1];
    if (!shot || !OPENING) throw new Error('--try needs a screenshot path and an opening post');
    const result = await postToXBrowser({ text: fitTo('x', openingPost(OPENING, Date.now())), png: null, alt: '', dryRun: shot });
    console.log(result);
    return;
  }
  const check = process.argv.includes('--check');
  const context = await openXBrowser({ headless: check });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    if (check) {
      const handle = await signedInAs(page);
      console.log(handle ? `Signed in as @${handle}.` : 'Not signed in.');
      process.exitCode = handle?.toLowerCase() === X_HANDLE ? 0 : 1;
      return;
    }
    console.log(`Profile: ${xProfile()}\nSign in as @${X_HANDLE} in the window that opened.`);
    await page.goto(`${process.env.SOCIAL_X_BASE || 'https://x.com'}/i/flow/login`, { waitUntil: 'domcontentloaded' });
    const account = page.locator('[data-testid="SideNav_AccountSwitcher_Button"]').first();
    const deadline = Date.now() + 10 * 60_000;
    while (Date.now() < deadline) {
      try {
        await account.waitFor({ timeout: 5_000 });
        const handle = (await account.innerText()).match(/@(\w+)/)?.[1];
        if (handle?.toLowerCase() === X_HANDLE) {
          // scripts/social-reword-mac.sh posts to X only once this mark exists.
          fs.writeFileSync(path.join(xProfile(), SIGNED_IN_MARK), `${new Date().toISOString()}\n`);
          console.log(`Signed in as @${handle}.`);
          return;
        }
        if (handle) {
          console.log(`Signed in as @${handle}: switch to @${X_HANDLE}.`);
          await page.waitForTimeout(10_000);
        }
      } catch {
        if (page.isClosed()) break;
      }
    }
    console.log(`Not signed in as @${X_HANDLE}.`);
    process.exitCode = 1;
  } finally {
    await context.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
