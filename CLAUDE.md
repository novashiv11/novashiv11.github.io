# CLAUDE.md: novashiv11.github.io (user site) + Kissa

This repo is the founder's GitHub Pages user site. Everything here is **public** (`.nojekyll`: every file is served).
- `.well-known/assetlinks.json`: Android link for Nova's Pack. Don't touch.
- `kissa/`: **Kissa**, a private on-device life log (PWA). Live: https://novashiv11.github.io/kissa/
- `company/`: the agent company that builds Kissa. `BRIEF.md` = the contract (read first). `SPEC.md`, `DESIGN.md`, `reports/`.
- `.claude/agents/*.md`: role cards (product, designer, data-engineer, ui-engineer, qa, privacy). The CEO (main session) writes the brief, runs agents, reviews, ships, and reports to the founder.

## Rules
1. Public repo: no real names, places, emails, IDs or personal life details anywhere (code, docs, samples, screenshots, commits).
2. Kissa data stays on the device. No external requests, no analytics, no accounts.
3. On any `kissa/` change: bump `VERSION` in `kissa/sw.js`, keep its precache list matching real files, run
   `node --test kissa/tests/` and `node kissa/tests/e2e.mjs` (needs `python3 -m http.server 8765` from repo root).
4. Pages deploys `main` root. Work on a branch, then fast-forward `main` when tests pass.
5. Commit as the founder: `git -c user.name=Claude -c user.email=noreply@anthropic.com commit --author="Shiv <340319757+novashiv11@users.noreply.github.com>"`.

## Talking to the founder
Phone reader, Hinglish OK, likes to "just start". Reply in ≤5 short bullets. Ask only for decisions that are his.
