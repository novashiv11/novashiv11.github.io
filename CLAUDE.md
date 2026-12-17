# novashiv11.github.io

Read README.md first: it has the folder, pull-before-push and demo-file rules.

## How to work (founder's standing rules)
- **Lean on tokens, never on safety.** Read only what you need (grep, `sed -n`, tail logs); don't re-read unchanged files or rerun passing tests when nothing changed. Never skip the gate tests, the privacy check, or pull-before-push to save tokens.
- **Reuse first.** Use what exists before writing new: the shared demo engine (`demo-kit/demo.js` on the github.io repo), existing tests, scripts and components. Copy, don't fork.
- **Modular.** Small files with one job each; shared pieces live once and are copied in, not rewritten per app.
- **No gaps.** Before saying "done": tests green, live or mirror checked, loose ends listed.
- **Never permanently delete anything critical.** Repos, branches, history, data, files, sessions and the founder's apps: archive, disable, back up or make a restore point first, so every step can be undone. No force-push, no history rewrite, no emptying the recycle bin. If something can only be removed for good, stop and ask.
- **Never share secrets.** Passwords, 2-step codes, recovery codes, tokens and keys never go into chat, commits, logs, issues, test files or any site. Keys stay on the founder's own device; scan for them before every ship.
- **Commit as the founder** (author `Shiv <340319757+novashiv11@users.noreply.github.com>`), so every change is tracked as his work; Claude goes only in the Co-Authored-By line.
- **Front door.** Every new feature in any app gets: a stop on the App Manager journey strip (`manager/index.html` `.journey`), an item in the plan (tijori `plan.json`), and a 💡 `w` note quoting the founder idea behind it.
- Replies: short, phone-friendly, end with the single next action.
- **Self-explanatory.** Every screen, tab and button explains itself in one plain line (like the App Manager tab hints). No manual needed.
- **Ship with one command.** `tools/ship.sh "message" <paths>` commits as the founder, rebases and pushes with retries (never force). After editing `demo-kit/demo.js`, run `demo-kit/sync.sh`, then bump each app's `sw.js` VERSION.
- **Compact context.** Start a session by reading only `plan.json` and the last 10 events of `pulse.json` in the PRIVATE repo `novashiv11/tijori` (add it with add_repo; until it exists, use `manager/plan.json` and `manager/pulse.json` here), not old chats. End it by appending its ideas, ships, fails and blocks to tijori `pulse.json` and updating tijori `plan.json`. Those two files are the shared memory.
- **Public vs private.** This site is public. Never hand-edit `manager/plan.json` or `manager/pulse.json`: regenerate them with `python3 tools/publicize.py ../tijori` (it drops private and needs-you items, block events and how-to fields, and stops on any leak). Mark anything personal or security-sensitive `"private": true` in tijori. ShivOps shows the real files only in owner mode (read-only key, owner.js); a demo never does.
