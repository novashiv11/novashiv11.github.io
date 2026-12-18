# Security: OSS ONE

OSS ONE is a sample app with a fictional company and made-up data. It has no server, no
accounts and no database, and it stores nothing on your device. That keeps the risk small,
but the same care is applied as for a real product.

## Report a problem

Please do not open a public issue for a security problem.

1. Go to the repo's **Security** tab and choose **Report a vulnerability** (private, only the owner sees it).
2. Say what you found, how to reproduce it, and which browser and device you used.

You can expect a first reply within 7 days. This is a personal project, so there is no bug bounty.

## What protects the app

| Layer | What is in place |
|---|---|
| The page itself | A strict Content-Security-Policy in `index.html`: scripts, styles and images load only from the app's own address. No third-party scripts, fonts or trackers. |
| Data | Nothing is stored and nothing is sent. A test (`tests/app.spec.js`) fails the build if the app starts storing data or calling another host. |
| Every change | Automatic checks on each pull request: lint, user journeys on phone and laptop, accessibility, Lighthouse budget, link check (`.github/workflows/oss-one-ci.yml`). |
| Code scanning | CodeQL scans the JavaScript on every change and every Monday (`.github/workflows/codeql.yml`). |
| Supply chain | Every GitHub Action is pinned to an exact commit, every tool to an exact version; Dependabot proposes updates weekly and they pass the same checks. |
| Automation rights | Workflows can only read the repo. No enabled job uses a secret. |
| Review | `CODEOWNERS` asks the owner to review any change to `oss-one/` or to the automation in `.github/`. |
| Secrets | No keys, passwords or tokens belong in this repo, ever. GitHub secret scanning with push protection blocks them at the door once switched on (see `docs/HOW-IT-SHIPS.md`). |

## In scope

Anything under `oss-one/` and the workflows that check it. The demo data is fictional, so
"I can read the sample data" is not a vulnerability.

## Known, accepted limits

- The CSP allows inline styles (`style-src 'unsafe-inline'`), which the app's layout uses. Scripts stay locked to the app's own files.
- GitHub Pages does not let a site set its own HTTP security headers, so the CSP is set with a `<meta>` tag. Headers such as `frame-ancestors` cannot be set this way.
