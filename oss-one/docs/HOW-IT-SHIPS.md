# How OSS ONE ships

One page, plain words. This is how a change travels from an idea to the live app, and what
stops a bad change on the way. It is the same shape a professional team uses, scaled to a
small static app.

## The pipeline

```mermaid
flowchart LR
  A[Idea] --> B[Pull request<br/>a proposed change on its own branch]
  B --> C{Automatic checks}
  C -->|any red| B
  C -->|all green| D[Preview<br/>download and try the exact files]
  D --> E[Human approves<br/>code owner]
  E --> F[Ship<br/>merge to main, GitHub Pages publishes]
  F --> G[Monitor]
  G -->|problem| H[Rollback<br/>git revert + redeploy]
  H --> F
```

The same thing as text:

```
idea -> pull request -> automatic checks -> preview -> human approve -> ship -> monitor
                            |  red: fix and push again                           |
                            +----------------------------------------------------+
                                        problem live: rollback (git revert, ships again)
```

## The automatic checks

They run on a clean GitHub machine for every pull request that touches `oss-one/`, in about 5 minutes.

| Check | Plain meaning | Where it lives |
|---|---|---|
| Lint | The HTML, CSS and JavaScript are valid and will load. | `oss-one-ci.yml` job `lint` |
| Journeys | A robot uses the app like a person: walks the tour, signs in, approves a form, turns an estimate into a draft, exits the demo. Once at phone size, once at laptop size. | `oss-one/tests/app.spec.js`, `tour.spec.js` |
| Accessibility | axe-core scans the main screens against WCAG 2.1 AA. | `oss-one/tests/a11y.spec.js` |
| Lighthouse budget | Speed, quality and size stay inside agreed limits (for example: scripts under 150 KB, zero third-party requests). | `oss-one/tests/lighthouserc.json` |
| Link check | Every file and link the app points at loads. | job `links` |
| CodeQL | GitHub's security scanner looks for known kinds of vulnerability. | `codeql.yml` |
| AI review (off) | Claude reads the change and leaves advice as comments. Advisory only: it can never block, approve or change code. | job `ai-review`, disabled |

All of them feed one result called **OSS ONE checks passed**. That single name is what gets marked as required.

## Safety measures

| Safety measure | What it stops |
|---|---|
| Pull request instead of pushing straight to main | A change going live that nobody else has seen. |
| Required checks before merge | Broken journeys, invalid code, slow or bloated pages reaching users. |
| Tests on phone and laptop sizes | "Works on my screen" bugs. |
| Test: nothing stored, nothing sent to another host | The sample quietly starting to keep or leak data. |
| Code owner approval | Changes to the app or to the automation itself without the owner's yes. |
| Workflows are read-only (`permissions: contents: read`) | A compromised tool or test using the pipeline to change the code. |
| Actions pinned to exact commits, tools pinned to exact versions | Someone swapping the code of a tool we depend on (supply-chain attack). |
| Dependabot weekly updates, through the same checks | Running old tools with known holes; updates that break things. |
| CodeQL on every change and weekly | Known kinds of security bug in the JavaScript. |
| Secret scanning with push protection | A password, key or token being committed. |
| AI review has no write access and is never required | An AI (or text hidden in a change that tries to instruct it) altering code or deciding a merge. |
| Timeouts and cancel-in-progress | Stuck or duplicate runs wasting minutes. |
| Rollback by `git revert` | A long outage: undoing is one command and keeps the full history. |

## Preview: what GitHub Pages can and cannot do

- **Cannot:** plain GitHub Pages publishes one site per repo, from one branch. It has no "preview link per pull request".
- **What we do instead (built):** each pull request attaches the exact files that would ship as a zip called `oss-one-preview-pr-<number>`. Open the pull request > **Checks** > **OSS ONE CI** > **Summary** > **Artifacts**, download, unzip, and serve the folder (for example `node oss-one/tests/serve.js`). The Playwright report with screenshots is attached the same way.
- **Option, not built:** a second repo (say `oss-one-preview`) with its own Pages site, where a workflow publishes each pull request into a folder such as `/pr-12/`. That gives a real clickable link, but the workflow then needs a deploy key with write access to that repo, which is one more secret to guard.
- **Also cannot:** Pages has no staged or percentage rollout and no instant "previous version" button. Rollback is a new commit.

## Ship, monitor, rollback

- **Ship:** merging the pull request into `main` is the release. GitHub Pages publishes it in about a minute. The app's service worker asks the network first, so visitors get the new version on their next load.
- **Monitor:** the same checks run again on `main` after the merge; CodeQL re-scans weekly; Dependabot watches the tools; the App Manager already checks that the live app loads. Not built yet: a scheduled smoke test against the live address.
- **Rollback:** `git revert <commit>` then ship that revert through the same path (or push it directly in an emergency if the rules allow the owner to bypass). Nothing is deleted, history stays intact. Never force-push.

## What is switched on today, and what needs a click

Nothing here is enforced until the owner turns it on. The files are prepared on the branch `ci/oss-one-pro`.

| Thing | State |
|---|---|
| CI workflow, CodeQL workflow, Dependabot config, CODEOWNERS, PR template | Start working when the branch is merged into `main`. |
| Required checks, required review | Need GitHub settings (below). |
| Secret scanning, Dependabot alerts, private vulnerability reports | Need GitHub settings (below). |
| AI review | Off (`if: false`). Needs a secret and a one-line edit; steps are in the workflow file. |

### Settings only the owner can click

GitHub moves these menus now and then; the names below are the ones to look for.

1. **Branch protection with required checks.** Repo > **Settings** > **Branches** > **Add classic branch protection rule** > Branch name pattern `main` > tick **Require a pull request before merging** (and **Require review from Code Owners**) > tick **Require status checks to pass before merging** > search and select **OSS ONE checks passed** > **Create**. The check only appears in the search after it has run once.
2. **Secret scanning.** Repo > **Settings** > **Advanced Security** (older name: Code security) > **Secret Protection** > **Enable**, then **Push protection** > **Enable**.
3. **Dependabot alerts.** Same page > **Dependabot alerts** > **Enable**, and **Dependabot security updates** > **Enable**.
4. **Private vulnerability reporting.** Same page > **Private vulnerability reporting** > **Enable** (this is what `SECURITY.md` points people to).
5. **AI review (optional).** Repo > **Settings** > **Secrets and variables** > **Actions** > **New repository secret** > name `ANTHROPIC_API_KEY`. Then follow the four steps in the comment above the `ai-review` job.

### Honest caveats before clicking number 1

- **This repo holds several apps.** The CI only runs when `oss-one/` changes. If its check is marked required, a pull request that touches only another app would wait forever for a check that never starts. Either remove the two `paths:` blocks so it runs on every pull request, or give OSS ONE its own repo (the cleanest setup for a work demo).
- **Today changes are pushed straight to `main`** by `tools/ship.sh`. Branch protection blocks that for everyone, including the other helper sessions, unless the owner is allowed to bypass. Switch it on knowingly.
- **A solo owner cannot approve their own pull request.** At work, with a team, "1 approval required" is the four-eyes rule. Alone, keep required checks and leave the approval count at 0.
- **Known issue the checks found:** white text on the brand green (`#00a862`) has a contrast of about 3:1; WCAG AA asks for 4.5:1. It is listed as a known issue in `a11y.spec.js` and reported as advice, not hidden. Fixing it is a design choice for the owner.

## Run the checks on your own machine

```
cd oss-one/tests
npm ci
npx playwright install chromium
npx playwright test
```

Needs Node 22 or newer. To use an installed Edge instead of downloading a browser: `PW_CHANNEL=msedge npx playwright test`.
