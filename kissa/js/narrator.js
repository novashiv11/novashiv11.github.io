// Kissa: the narrator. Pure, no AI, no network: fills templates with the user's own titles and cast names.
// Variety comes from seeded picks (by date, or by entry id), so the same day always reads the same.
// Every function takes a template table `tpl` (default EN). Locale files pass their own `narrator` block;
// any key a locale leaves out falls back to EN. Template wording is placeholder until SPEC.md fixes it.

import { KINDS, addDays, seededRandom, sortEntries } from "./model.js";

/**
 * The English template table. Strings may use {title}, {names}, {with}, {plural}, {year}.
 * A value may be a string or an array of variants (one is picked by a seeded random choice).
 */
export const EN = {
  and: " and ",
  previously: {
    intro: ["Previously, on your kissa…", "Last time, in your story…", "The story so far…"],
    quiet: ["A quiet fortnight. The next page is yours.", "The last two weeks kept their secrets. Write the next scene."],
    conflictOpen: ["{names} and you had a conflict. Still unresolved.", "Tension with {names}. No ending yet."],
    conflictSorted: ["{names} and you had a conflict. It's sorted now."],
    kind: {
      event: ["A scene: “{title}”.", "Somewhere in there: “{title}”."],
      win: ["A triumph: “{title}”.", "Our hero won one: “{title}”."],
      setback: ["A dark chapter: “{title}”.", "A rough patch: “{title}”."],
      oops: ["Comic relief: “{title}”.", "A blooper for the reel: “{title}”."],
      fight: ["A conflict: “{title}”."],
      change: ["A turning point: “{title}”.", "Things changed: “{title}”."],
      thought: ["An inner monologue: “{title}”."],
      question: ["A mystery appeared: “{title}”", "Someone asked: “{title}”"],
      curiosity: ["A discovery: “{title}”.", "Down a rabbit hole: “{title}”."],
      pattern: ["A recurring theme: “{title}”."],
      meta: ["The fourth wall cracked: “{title}”."],
      decision: ["A fork in the road: “{title}”.", "A choice was made: “{title}”."],
      note: ["A footnote: “{title}”."],
    },
  },
  nextTime: {
    review: ["Next time: will “{title}” turn out better than you hoped?", "Next time: what happened after “{title}”?"],
    question: ["Next time: the mystery of “{title}”. Will it be solved?"],
    fight: ["Next time: can “{title}” be sorted out?"],
    none: ["Next time: a blank page, and whatever you put on it.", "Next time: who knows? You write it."],
  },
  narrate: {
    with: " with {names}",
    planned: ["In which our hero plans a scene{with}."],
    kind: {
      event: ["In which our hero lives a scene{with}.", "In which something happens{with}."],
      win: ["In which our hero triumphs{with}.", "In which things go right{with}."],
      setback: ["In which our hero has a hard day{with}.", "In which the clouds roll in{with}."],
      oops: ["In which our hero provides comic relief{with}.", "In which nobody is perfect{with}."],
      fight: ["In which our hero clashes{with}.", "In which tempers rise{with}."],
      change: ["In which the story turns{with}.", "In which nothing stays the same{with}."],
      thought: ["In which our hero thinks out loud.", "In which a thought wanders by."],
      question: ["In which our hero wonders.", "In which a mystery is born."],
      curiosity: ["In which our hero discovers something{with}.", "In which a rabbit hole opens{with}."],
      pattern: ["In which our hero spots a pattern.", "In which a theme returns."],
      meta: ["In which our hero looks at the story itself.", "In which the narrator gets noticed."],
      decision: ["In which our hero chooses a path{with}.", "In which the road forks{with}."],
      note: ["In which a note is left in the margin{with}."],
    },
  },
  plural: {
    event: "Scenes", win: "Triumphs", setback: "Dark Chapters", oops: "Comic Relief", fight: "Conflicts",
    change: "Turning Points", thought: "Inner Monologues", question: "Mysteries", curiosity: "Discoveries",
    pattern: "Recurring Themes", meta: "Fourth Walls", decision: "Forks in the Road", note: "Footnotes",
  },
  reply: {
    empty: "Page 0. Every kissa starts blank. This one starts with you.",
    pages: ["Page {n}. I've read every one of them.", "{n} pages so far. The story is getting good."],
    mysteriesOpen: ["You've asked {asked} mysteries and answered {answered}. Maybe the answers are in your Discoveries?"],
    mysteriesDone: ["Every mystery you've asked has an answer. Time for a stranger one?"],
    conflicts: ["{open} conflicts are still waiting for an ending. Endings can be small."],
    forks: ["You've looked back on {reviewed} of your {total} forks in the road. Hindsight makes a good co-author."],
    lighter: ["Lately the pages feel lighter. I noticed."],
    heavier: ["Lately the pages feel heavy. I'm still here, turning them with you."],
    themes: ["You've named {n} recurring themes. You notice more than you think."],
    character: ["{name} shows up on {n} pages. A main character, it seems."],
  },
  chapter: { major: "The one with “{title}”", kind: "The Month of {plural}", empty: "A Quiet Month" },
  volume: { major: "Volume {year}: the year of “{title}”", kind: "Volume {year}: the Year of {plural}", empty: "Volume {year}" },
};

// ---------- helpers ----------

/** A template from `tpl`, falling back to EN, by dotted path. */
function get(tpl, path) {
  const walk = (o) => path.split(".").reduce((x, k) => (x && typeof x === "object" ? x[k] : undefined), o);
  const v = walk(tpl);
  return v !== undefined && v !== null && v !== "" ? v : walk(EN);
}
/** One variant (seeded) of the template at `path`, filled with `vars`. */
function say(tpl, path, vars, seed) {
  let v = get(tpl, path);
  if (Array.isArray(v)) v = v.length ? v[Math.floor(seededRandom(seed)() * v.length)] : "";
  return fill(String(v ?? ""), vars);
}
/** Replace {key} placeholders with values (unknown keys become ""). */
function fill(str, vars = {}) {
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined || vars[k] === null ? "" : String(vars[k])));
}
/** A title cut to `max` code points with "…". */
function short(title, max = 60) {
  const a = Array.from(String(title || ""));
  return a.length > max ? `${a.slice(0, max - 1).join("").trim()}…` : a.join("");
}
/** "Sam", "Sam and Alex", "Sam, Alex and Pixel" (at most 3 names) from an entry's cast links. */
function namesOf(entry, cast, tpl) {
  const byId = new Map((cast || []).map((c) => [c.id, c.name]));
  const names = [...new Set(entry.castIds || [])].map((id) => byId.get(id)).filter(Boolean).slice(0, 3);
  if (names.length < 2) return names[0] || "";
  return `${names.slice(0, -1).join(", ")}${get(tpl, "and")}${names[names.length - 1]}`;
}
/** The most frequent kind in a list (ties break by KINDS order), or null. */
function topKind(entries) {
  const counts = new Map();
  for (const e of entries) counts.set(e.kind, (counts.get(e.kind) || 0) + 1);
  let best = null;
  for (const k of KINDS) if ((counts.get(k.id) || 0) > (best ? counts.get(best) : 0)) best = k.id;
  return best;
}

// ---------- the narrator ----------

/**
 * A TV-style recap of the last 14 days: 2–4 lines, an intro then up to 3 pages (major pages, open conflicts and
 * decisions first, then newest). With nothing in the window: intro + a quiet line. Stable for the day.
 */
export function previouslyOn(entries, cast, today, tpl = EN) {
  const from = addDays(today, -13);
  const score = (e) => (e.size === "major" ? 3 : 0) + (e.kind === "fight" && !(e.fight && e.fight.resolved) ? 2 : 0) + (e.kind === "decision" ? 2 : 0);
  const recent = sortEntries((entries || []).filter((e) => e.date >= from && e.date <= today && (!e.status || e.status === "happened")));
  const picked = recent.map((e, i) => ({ e, i })).sort((a, b) => score(b.e) - score(a.e) || a.i - b.i).slice(0, 3).map((x) => x.e);
  const lines = [say(tpl, "previously.intro", {}, `${today}:prev`)];
  if (!picked.length) return [...lines, say(tpl, "previously.quiet", {}, `${today}:quiet`)];
  picked.forEach((e, i) => {
    const seed = `${today}:prev:${i}`;
    const names = namesOf(e, cast, tpl);
    if (e.kind === "fight" && names) lines.push(say(tpl, e.fight && e.fight.resolved ? "previously.conflictSorted" : "previously.conflictOpen", { names, title: short(e.title) }, seed));
    else lines.push(say(tpl, `previously.kind.${e.kind}`, { title: short(e.title), names }, seed));
  });
  return lines;
}

/** A cliffhanger teaser from openLoops() output: one open loop picked by the date, or a "blank page" line. */
export function nextTime(loops, today = "", tpl = EN) {
  const l = loops || {};
  const items = [
    ...(l.dueReviews || []).map((e) => ["review", e]),
    ...(l.openQuestions || []).map((e) => ["question", e]),
    ...(l.unresolvedFights || []).map((e) => ["fight", e]),
  ];
  if (!items.length) return say(tpl, "nextTime.none", {}, `${today}:next`);
  const [type, e] = items[Math.floor(seededRandom(`${today}:next`)() * items.length)];
  return say(tpl, `nextTime.${type}`, { title: short(e.title) }, `${today}:next:${e.id}`);
}

/** A one-line third-person caption for a page ("In which our hero…"), stable per entry (seeded by its id). */
export function narrate(entry, cast, tpl = EN) {
  if (!entry) return "";
  const names = namesOf(entry, cast, tpl);
  const withPart = names ? fill(String(get(tpl, "narrate.with")), { names }) : "";
  const kind = KINDS.some((k) => k.id === entry.kind) ? entry.kind : "event";
  if (entry.status === "planned") return say(tpl, "narrate.planned", { with: withPart, names, title: short(entry.title) }, `narrate:${entry.id}`);
  return say(tpl, `narrate.kind.${kind}`, { with: withPart, names, title: short(entry.title) }, `narrate:${entry.id}`);
}

/** A title for one month's chapter: from its newest major page, else its most common kind, else a quiet title. */
export function chapterTitle(monthEntries, tpl = EN) {
  const list = sortEntries(monthEntries || []);
  const major = list.find((e) => e.size === "major");
  if (major) return say(tpl, "chapter.major", { title: short(major.title) }, "");
  const k = topKind(list);
  return k ? say(tpl, "chapter.kind", { plural: get(tpl, `plural.${k}`) }, "") : say(tpl, "chapter.empty", {}, "");
}

/** A title for a year's volume (only that year's entries are used): newest major page, else most common kind. */
export function volumeTitle(year, entries, tpl = EN) {
  const y = String(year);
  const list = sortEntries((entries || []).filter((e) => typeof e.date === "string" && e.date.startsWith(`${y}-`)));
  const major = list.find((e) => e.size === "major");
  if (major) return say(tpl, "volume.major", { year: y, title: short(major.title) }, "");
  const k = topKind(list);
  return k ? say(tpl, "volume.kind", { year: y, plural: get(tpl, `plural.${k}`) }, "") : say(tpl, "volume.empty", { year: y }, "");
}

/**
 * The narrator's reply to a page addressed "to the narrator": one reflective line from the user's own numbers,
 * chosen by a seed from the date and page count (so a new page can get a new line). Templates in `tpl.reply`.
 */
export function narratorReply(entries, cast, today, tpl = EN) {
  const all = entries || [];
  if (!all.length) return say(tpl, "reply.empty", {}, "");
  const seed = `${today}:reply:${all.length}`;
  const options = [["reply.pages", { n: all.length }]];
  const qs = all.filter((e) => e.kind === "question");
  const answered = qs.filter((e) => e.answer && e.answer.text).length;
  if (qs.length >= 2 && answered < qs.length) options.push(["reply.mysteriesOpen", { asked: qs.length, answered }]);
  if (qs.length >= 2 && answered === qs.length) options.push(["reply.mysteriesDone", {}]);
  const open = all.filter((e) => e.kind === "fight" && !(e.fight && e.fight.resolved)).length;
  if (open >= 2) options.push(["reply.conflicts", { open }]);
  const forks = all.filter((e) => e.kind === "decision");
  const reviewed = forks.filter((e) => e.review).length;
  if (forks.length >= 2 && reviewed >= 1) options.push(["reply.forks", { reviewed, total: forks.length }]);
  const recent = all.filter((e) => typeof e.feel === "number" && e.date >= addDays(today, -29) && e.date <= today).map((e) => e.feel);
  if (recent.length >= 3) {
    const avg = recent.reduce((s, f) => s + f, 0) / recent.length;
    if (avg >= 0.5) options.push(["reply.lighter", {}]);
    if (avg <= -0.5) options.push(["reply.heavier", {}]);
  }
  const themes = all.filter((e) => e.kind === "pattern").length;
  if (themes >= 2) options.push(["reply.themes", { n: themes }]);
  const counts = new Map();
  for (const e of all) for (const id of new Set(e.castIds || [])) counts.set(id, (counts.get(id) || 0) + 1);
  const byId = new Map((cast || []).map((c) => [c.id, c]));
  const top = [...counts.entries()].filter(([id]) => byId.has(id)).sort((a, b) => b[1] - a[1] || byId.get(a[0]).name.localeCompare(byId.get(b[0]).name))[0];
  if (top && top[1] >= 3) options.push(["reply.character", { name: byId.get(top[0]).name, n: top[1] }]);
  const [path, vars] = options[Math.floor(seededRandom(seed)() * options.length)];
  return say(tpl, path, vars, `${seed}:v`);
}
