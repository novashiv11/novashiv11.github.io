# novashiv11.github.io

Shiv's apps, hosted on GitHub Pages.

## What's here

| Path | What it is |
|---|---|
| `index.html` | Public homepage: https://novashiv11.github.io/ |
| `apps.json` | The list of apps shown on the homepage and in the App Manager |
| `manager/` | App Manager (installable app): https://novashiv11.github.io/manager/ |
| `biketheory-ie/` | RoadTheory IE: https://novashiv11.github.io/biketheory-ie/ |
| `kissa/` | Kissa: https://novashiv11.github.io/kissa/ |
| `demo-kit/` | Demo mode engine (`demo.js`, shared by every app) and RoadTheory's demo files |

Nova's Pack (`novas-pack` repo) and LifeOS (`lifeos` repo) are separate repos served at `/novas-pack/` and `/lifeos/`.

## App Manager

- Open https://novashiv11.github.io/manager/ in Chrome, then tap **Install** (or menu → **Add to Home screen**).
- Every time it opens it checks GitHub: is each app loading, when it was last updated, what changed, how many changes in 30 days.
- It spots new GitHub Pages repos and new folders here that aren't in `apps.json` yet, and gives a prompt to add them.
- **Notes** on each app are saved on the phone only. **Copy Claude Code prompt** turns a note into a ready task.
- GitHub allows about 60 checks an hour without signing in, so results are cached for 10 minutes.

## Demo mode (show an app off)

Add `?demo` to any app's address, e.g. https://novashiv11.github.io/kissa/?demo. The app opens with sample data and a short spotlight tour of its best features. The visitor's real data is never read or changed: storage goes to separate `demo:` copies. A pill at the top has **Tour**, **Reset** and **Exit**. The App Manager has a **✨ Demo** button and **Copy demo link** on each app with `"demo": true` in `apps.json`.

- Engine: `demo-kit/demo.js` (one file, the same copy in every app: Nova's Pack `js/demo.js`, LifeOS `app/ui/demo.js`, Kissa `kissa/js/demo.js`). Each app has its own seed and tour file next to it.
- RoadTheory IE is a built site, so its demo lives in `demo-kit/roadtheory/`. **After every RoadTheory rebuild, run `node demo-kit/inject-roadtheory.mjs`**: it refreshes the question ids, copies the files in and adds the script tags to every page. Test: `node demo-kit/test-roadtheory.mjs`.

## Add, edit or hide an app

Edit `apps.json`. Each app has: `id`, `name`, `emoji`, `desc`, `url`, `repo` (repo name), `path` (folder inside the repo, or empty), `color` (card), `ink` (text), `hidden` (true to hide), `demo` (true if `?demo` works). Folders listed in `ignore` are never flagged as new.

## Who changes what (avoid clashes)

More than one Claude Code session pushes to this repo, so:

- **Always pull right before you commit, and push without force.** If a push is rejected, `git pull --rebase` and push again.
- **Stay in your own folder.** Commit only the files of the app you're working on; check with
  `git show --name-only --format= HEAD` before pushing.
- **`biketheory-ie/` is a build output.** Its source is the RoadTheory IE project, and each deploy replaces the whole
  folder (except the demo files). Don't hand-edit its HTML, `sw.js` or `_next/`: those changes are lost on the next deploy.
  Ask for the change in the RoadTheory IE project instead.
- **Demo files are the App Manager's.** `biketheory-ie/demo.js`, `demo-seed.js` and `demo-tour.js` can be edited here.
  RoadTheory deploys copy them into the app before building, add their `<script>` tags to every page and put their
  hash in the service-worker cache name. So edit just those three files: no need to touch the HTML or `sw.js`.
- RoadTheory IE storage keys: `bt-vehicle`, `bt-progress-v1` (seeded by the demo), `bt-plan-v1`, `bt-mock-active`, `bt-sound`.

## Handy sentences for Claude Code

- "In novashiv11/novashiv11.github.io, add my new app X to apps.json and push."
- "Update the description of LifeOS in apps.json."
- "Hide Kissa from the homepage (set hidden to true in apps.json)."
- "Check all my apps in apps.json still load and fix any that don't."
- After changing anything in `manager/`, bump `VERSION` in `manager/sw.js` AND the `?v=` on the script tags in `manager/index.html` (same number), so phones never mix old and new scripts.
- ShivOps look and feel lives in one file, `manager/ui.css` (spacing, type and colour variables; every card, chip and button reads them). Style there, not inline. Detail text goes behind an ⓘ or a ⋯, not on the screen.
