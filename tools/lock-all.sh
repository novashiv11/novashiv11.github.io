#!/usr/bin/env bash
# Lock every repo of yours in one go: nobody can delete the main branch or force-push over its history.
# Run on your own laptop, once, and again whenever you add new repos (repos already locked are skipped).
#   Needs the GitHub CLI, signed in:  gh auth login
#   Then:  bash <(curl -s https://raw.githubusercontent.com/novashiv11/novashiv11.github.io/main/tools/lock-all.sh)
set -uo pipefail
me=$(gh api user --jq .login) || { echo "Sign in first: gh auth login"; exit 1; }
rule='{"name":"protect","target":"branch","enforcement":"active","conditions":{"ref_name":{"include":["~DEFAULT_BRANCH"],"exclude":[]}},"rules":[{"type":"deletion"},{"type":"non_fast_forward"}]}'
for r in $(gh repo list "$me" --limit 200 --no-archived --source --json name --jq '.[].name'); do
  if gh api "repos/$me/$r/rulesets" --jq '.[].name' 2>/dev/null | grep -qx protect; then echo "✓ $r (already locked)"; continue; fi
  if echo "$rule" | gh api -X POST "repos/$me/$r/rulesets" --input - >/dev/null 2>&1; then echo "🔒 $r locked"
  else echo "– $r skipped (private repos need GitHub Pro for rules; public ones are covered)"; fi
done
echo "Done."
