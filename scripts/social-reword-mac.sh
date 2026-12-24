#!/bin/bash
# Rewords the open social drafts with Gemini Neon, on the owner's Mac (GitHub
# Actions has no Gemini). Run hourly by launchd (ops/launchd/pt.estimador.social-reword.plist).
#
# It works in its own worktree, detached at origin/main, so it never touches a
# checkout someone is working in; installs dependencies only when the lock file
# changes; and takes the GitHub token from the gh CLI's sign-in. A run that
# fails changes nothing: the drafts keep the template's text, which is what
# goes out without a rewrite.
set -euo pipefail

# All in one function: bash reads it whole before running, so the checkout below
# can change this file under a running job.
main() {

  REPO="${ESTIMADOR_WEB_REPO:-$HOME/code/estimador-web}"
  WT="${SOCIAL_REWORD_WORKTREE:-$HOME/code/estimador-web-social}"
  LOCK="/tmp/pt.estimador.social-reword.lock"

  # One run at a time: a slow Gemini call can outlast the hour. The lock holds the
  # run's process id, so a run that was killed (sleep, crash, launchd) does not
  # leave a lock that skips every later run.
  if ! mkdir "$LOCK" 2>/dev/null; then
    HOLDER=$(cat "$LOCK/pid" 2>/dev/null || true)
    if [ -n "$HOLDER" ] && kill -0 "$HOLDER" 2>/dev/null; then echo "$(date -u +%FT%TZ) run $HOLDER still going"; exit 0; fi
    echo "$(date -u +%FT%TZ) taking over a stale lock (${HOLDER:-no pid})"
    rm -rf "$LOCK" && mkdir "$LOCK"
  fi
  echo $$ > "$LOCK/pid"
  trap 'rm -rf "$LOCK"' EXIT

  echo "$(date -u +%FT%TZ) start"
  git -C "$REPO" fetch --quiet origin main
  # FETCH_HEAD belongs to each worktree; origin/main is shared by them all.
  if [ ! -d "$WT" ]; then git -C "$REPO" worktree add --detach "$WT" origin/main; fi
  git -C "$WT" checkout --quiet --detach origin/main

  cd "$WT"
  STAMP=node_modules/.package-lock.sha
  SUM=$(shasum package-lock.json | cut -d' ' -f1)
  if [ ! -f "$STAMP" ] || [ "$(cat "$STAMP")" != "$SUM" ]; then
    # No install scripts: the job needs only tsx and the site's TypeScript, and a
    # dependency's script would run with the owner's login on his Mac.
    npm ci --no-audit --no-fund --ignore-scripts
    echo "$SUM" > "$STAMP"
  fi

  export GITHUB_TOKEN="$(gh auth token)"
  export GITHUB_REPOSITORY=estimadorpt/estimador-web
  npx tsx scripts/social.mts --reword
  echo "$(date -u +%FT%TZ) done"
}
main "$@"
