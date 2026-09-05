#!/usr/bin/env bash
# Enter the third-party credentials once, from your own terminal.
#
# Prompts for each value (hidden), stores it on Vercel for Production and
# Preview, then redeploys so the running functions pick it up. Values never
# touch disk or your scrollback. Press Enter on an empty prompt to leave a
# variable as it is, so you can rerun this for a single key later.
#
# Why this exists: on a team that enforces *sensitive* environment variables,
# a variable saved with an empty value is indistinguishable from one with a
# real value — the dashboard, the CLI and `vercel env pull` all hide it. The
# only place the truth shows is the running app (see /dashboard/system).
set -euo pipefail
cd "$(dirname "$0")/.."

SECRET_VARS=(DATABASE_URL RESEND_API_KEY ASSEMBLYAI_API_KEY ANTHROPIC_API_KEY STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET)
PLAIN_VARS=(EMAIL_FROM)

store() {
  local name="$1" value="$2"
  vercel env rm "$name" --yes >/dev/null 2>&1 || true
  for target in production preview; do
    printf '%s' "$value" | vercel env add "$name" "$target" >/dev/null
  done
  echo "    saved for production + preview"
}

echo "Walkthrough — set credentials on the linked Vercel project"
echo "(Enter on an empty prompt = skip)"
echo
for name in "${SECRET_VARS[@]}"; do
  read -r -s -p "  $name: " value; echo
  [ -n "$value" ] && store "$name" "$value" || echo "    skipped"
  unset value
done
for name in "${PLAIN_VARS[@]}"; do
  read -r -p "  $name (e.g. reports@yourdomain.com): " value
  [ -n "$value" ] && store "$name" "$value" || echo "    skipped"
  unset value
done

echo
echo "Redeploying so the new values are in the environment snapshot…"
vercel deploy --prod --yes | tail -3
echo
echo "Now sign in at the production URL and open /dashboard/system — every row should be green."
