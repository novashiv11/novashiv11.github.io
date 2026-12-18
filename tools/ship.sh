#!/usr/bin/env bash
# Ship safely in one command: commit the given paths as the founder, rebase on main, push. Retries on a race.
# Usage: tools/ship.sh "message" path [path...]      Never force-pushes; never touches files you didn't name.
#        SHIP_DRY=1 tools/ship.sh ...                 leak check only, no commit/push
set -euo pipefail
msg="$1"; shift; [ $# -gt 0 ] || { echo "name the paths to ship"; exit 2; }
# Leak check first: secrets or personal emails in any shipped file = no ship (prints file:line + kind only).
PY=$(command -v python || command -v python3) || { echo "no python: leak check cannot run, not shipped"; exit 3; }
"$PY" "$(dirname "$0")/leakcheck.py" "$@" || { echo "NOT SHIPPED: leak check failed"; exit 4; }
[ -z "${SHIP_DRY:-}" ] || { echo "dry run: leak check clean, stopping before commit"; exit 0; }
git add -- "$@"
git -c user.name="Shiv" -c user.email="340319757+novashiv11@users.noreply.github.com" commit -q -m "$msg" -m "Co-Authored-By: Claude <noreply@anthropic.com>" || { echo "nothing to commit"; exit 0; }
for i in 1 2 3 4; do
  git pull -q --rebase --autostash origin main && git push -q origin main && { git log -1 --format='shipped %h by %an'; exit 0; }
  echo "push raced, retry $i"; sleep $((i * 2))
done
echo "could not push after 4 tries"; exit 1
