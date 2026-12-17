#!/usr/bin/env bash
# Copy the one shared demo engine into every app in this repo that this session owns. Kissa copies its own (kissa-hq rules).
set -euo pipefail; cd "$(dirname "$0")/.."
for d in oss-one manager biketheory-ie; do cp demo-kit/demo.js "$d/demo.js"; done
echo "engine synced: oss-one manager biketheory-ie (bump each app's sw.js VERSION before shipping)"
