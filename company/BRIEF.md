# Kissa: CEO brief v1 (the contract every agent builds against)

**Kissa** (Hindi/Urdu: "a story, something that happened"). Tagline: *Your life, and how it went.*
A private life log on your phone: write down big and small things that happen, the choices you make, fights,
the people, pets, jobs and places in your life. Later, record **how it went**. Over time you see your own patterns.

Live at `https://novashiv11.github.io/kissa/` (GitHub Pages, repo `novashiv11/novashiv11.github.io`, folder `kissa/`).

## Non-negotiables
1. **Data stays on the device** (IndexedDB), like Nova's Pack. No accounts, no server, no analytics, no external
   requests at all (no Google Fonts, no CDNs). Backup = export a JSON file; import it back; delete everything.
2. **Fast capture**: a new entry needs only a title. Everything else is optional. Under 10 seconds for a minor event.
3. **Honest and calm**: no streaks, no guilt, no gamification. Warm, plain English. Short sentences.
4. **Phone first** (390px wide), works offline, installable PWA. Keyboard and screen-reader usable.
5. **Small and finished beats big and broken.** v1 ships only what is in this brief. No photos in v1.
6. **Public repo**: no real names, places or personal details anywhere in code, docs, samples or screenshots.
7. **Security**: strict CSP, user text only via `textContent` (or one escape helper), no `innerHTML` with user data,
   no `eval`, no inline `<script>`, no `style="..."` attributes in HTML strings (use classes or `el.style` via JS).

## v1 scope (screens + routes, hash router)
| Route | Screen |
|---|---|
| `#/` | **Timeline** (home): "How did it go?" card for due reviews; search box; filter chips (All · Major · Decisions · Fights · area); entries grouped by month, newest first. Floating **+ New**. |
| `#/new` (`?kind=decision`, `?cast=<id>` optional) | **New entry** form. |
| `#/e/<id>` | **Entry** view: all fields, linked cast, review block (or "How did it go?" button). Edit / Delete. |
| `#/e/<id>/edit` | Edit form (same as new). |
| `#/e/<id>/review` | **How did it go?** form. |
| `#/cast` | **People & things**: grouped by type (People, Pets, Jobs, Places, Groups, Other). + Add. |
| `#/cast/new`, `#/cast/<id>/edit` | Cast form. |
| `#/cast/<id>` | Cast page: details, small stats (entries, fights, unresolved, avg feeling), their timeline. "+ New entry with them". |
| `#/insights` | **Patterns**: decisions scorecard, feeling by month (bar list, CSS only), fights by person, chapters (major entries by year), lessons learned list, entries by area. |
| `#/more` | Backup (export/import), storage status (persist), delete everything (type DELETE to confirm), privacy note, about, version. |

Bottom nav (4): **Timeline · People · Patterns · More**. First run: an empty state that explains in 2 lines and
offers "Add your first entry" (no sample data in the DB; never fake data).

## Data contract (Data Engineer implements; UI Engineer consumes. Do not change without CEO.)
IndexedDB name `kissa`, version `1`. Stores:

**entries** (keyPath `id`; indexes `date`, `kind`)
```
{ id, kind: "event"|"decision"|"fight"|"win"|"change"|"note",
  title (string, required, trimmed, ≤140), date "YYYY-MM-DD" (default today),
  size: "major"|"minor" (default "minor"), feel: -2|-1|0|1|2|null, area: AREA id|null,
  castIds: string[], body: string, tags: string[],
  decision?: { options, chose, why, expect: string, reviewBy: "YYYY-MM-DD"|null },   // kind=decision
  fight?:    { about, myPart: string, resolved: boolean, howResolved: string },       // kind=fight
  review?:   { at: ISO, result: "better"|"as-expected"|"mixed"|"worse",
               what: string, lesson: string, again: "yes"|"no"|"maybe"|null },     // any kind
  createdAt: ISO, updatedAt: ISO }
```
**cast** (keyPath `id`): `{ id, name (required, ≤80), type: "person"|"pet"|"job"|"place"|"group"|"other",
relation: string (free text; suggestions per type), since: "YYYY-MM-DD"|null, until: "YYYY-MM-DD"|null, note: string,
archived: boolean, createdAt, updatedAt }`

**settings** (keyPath `key`): `{ key, value }` (e.g. `theme`: "system"|"light"|"dark").

### `kissa/js/model.js` (pure, no DOM, no IndexedDB; unit-tested with `node --test kissa/tests/`)
```
KINDS      [{id, label, emoji, hint}]  event 📍, decision 🔀, fight ⚡, win 🏆, change 🔁 (moved, new job, ended…), note 📝
AREAS      [{id, label, emoji}]  people, family, love, home (incl. neighbours), work, money, health, pets, growth, fun, admin
CAST_TYPES [{id, label, emoji, relations: [suggestions]}]  person (friend, family, partner, neighbour, colleague, boss…),
           pet, job, place, group, other
RESULTS    [{id, label, emoji}]  better, as-expected, mixed, worse
FEELS      [{value -2..2, emoji, label}]
today(): "YYYY-MM-DD" in local time
newId(): string (crypto.randomUUID with fallback)
normalizeEntry(raw, now?) -> entry      // trims, coerces, fills defaults; throws Error("title") if empty title
normalizeCast(raw, now?) -> cast        // throws Error("name") if empty name
normalizeReview(raw, now?) -> review
dueReviews(entries, today) -> entries   // decisions with reviewBy <= today and no review, oldest first
filterEntries(entries, {q, kind, area, castId, size}) -> entries (q matches title/body/tags/decision/fight text, case-insensitive)
sortEntries(entries) -> newest date first, then newest createdAt
groupByMonth(entries) -> [{month:"YYYY-MM", label:"December 2026", entries}]
castStats(castId, entries) -> {count, fights, unresolved, avgFeel|null, first|null, last|null}
insights(entries, cast, today) -> {
  total, majors,
  decisions: {total, reviewed, pending, due, better, asExpected, mixed, worse, wouldAgain},
  feelByMonth: [{month, label, avg, n}] (last 12 months that have data),
  fightsByCast: [{castId, name, count, unresolved}] (desc),
  chapters: [{year, entries:[major entries]}] (desc),
  lessons: [{entryId, title, lesson, date}] (newest first),
  areaCounts: [{area, label, emoji, count}] (desc, only >0) }
```
### `kissa/js/db.js` (IndexedDB wrapper; async; never throws raw DOMExceptions at the UI: wrap with friendly messages)
```
open(), all(store), get(store, id), put(store, obj), del(store, id), clearAll(),
getSetting(key, fallback), setSetting(key, value),
deleteCast(id)                         // removes the cast and its id from every entry's castIds
exportBackup() -> {app:"kissa", schema:1, exportedAt, entries, cast, settings}
importBackup(obj, {mode:"merge"|"replace"}) -> {entries:n, cast:n}   // validates via model.normalize*, rejects non-kissa files
persist() -> boolean, isPersisted() -> boolean, estimate() -> {usage, quota}|null
```

## Files and owners
| Path | Owner |
|---|---|
| `company/SPEC.md` (stories, acceptance criteria, copy) | Product Lead |
| `company/DESIGN.md`, `kissa/app.css` (tokens + components, class contract) | Design Lead |
| `kissa/js/model.js`, `kissa/js/db.js`, `kissa/tests/*.test.mjs` | Data Engineer |
| `kissa/index.html`, `kissa/js/app.js`, `kissa/js/ui.js`, `kissa/js/views/*.js`, `kissa/sw.js`, `kissa/manifest.webmanifest`, icons | UI Engineer |
| `company/reports/qa.md` (+ small bug fixes anywhere) | QA Lead |
| `company/reports/privacy.md` (report only) | Privacy & Security |
| `company/BRIEF.md`, `CLAUDE.md`, `.claude/agents/*`, git, deploy, report to founder | CEO |

Tech: vanilla ES modules, no build step, no dependencies, system font stack. `sw.js` precaches every app file and is
versioned (`VERSION`); bump it on every app change.
