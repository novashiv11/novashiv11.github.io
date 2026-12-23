// App Manager demo (only with ?demo): a "future vision" portfolio of 50 made-up projects. Kept apart from the real
// list: no real app, note or GitHub data is used, nothing is fetched, and Exit deletes it all.
window.DEMO && DEMO.on && (window.MGR_DEMO = (function () {
  var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  var pick = function (l) { return l[Math.floor(rnd() * l.length)]; };
  var IDEAS = [
    ["Bin Day", "🗑️", "Which bin goes out tonight, with a reminder the evening before."],
    ["Meter Reader", "🔌", "Snap the meter, track use and spot a bill that looks wrong."],
    ["Warranty Vault", "🧾", "Receipts and warranties in one place, with expiry alerts."],
    ["Vet Book", "🐕", "Vaccines, worming and vet visits for every pet, shared with a sitter."],
    ["Guitar Coach", "🎸", "Ten minutes a day: chords, a song plan and a streak."],
    ["Multicooker Recipes", "🍛", "Pressure-cooker recipes with timers and a shopping list."],
    ["Commute Planner", "🚌", "Bus, bike or walk: the best way in, with weather."],
    ["Bill Splitter", "💶", "Split a bill with friends and see who still owes."],
    ["Savings Jars", "🏺", "Monthly savings goals as jars that fill up."],
    ["Plant Care", "🪴", "Water and feed reminders per plant, with photos."],
    ["Move Checklist", "📦", "Everything to change when you move: utilities, address, post."],
    ["Car-free Errands", "🛒", "Group errands by area so one trip does them all."],
    ["Language Sprint", "🗣️", "Five new words a day in the language you are learning."],
    ["Habit Garden", "🌱", "Habits as plants that grow when you keep them."],
    ["Sleep Diary", "😴", "Bed time, wake time and how you felt, as a weekly chart."],
    ["Gym Log", "🏋️", "Sets and weights with progress per lift."],
    ["Trip Packer", "🧳", "Packing lists by trip type and weather."],
    ["Gift Ideas", "🎁", "Ideas per person through the year, so birthdays are easy."],
    ["Home Inventory", "🏠", "What you own, where it is and what it cost, for insurance."],
    ["Repair Log", "🔧", "Every repair and tradesperson, with quotes and photos."],
    ["Quote Checker", "📋", "Compare tradesperson quotes side by side, with a checklist."],
    ["Energy Switcher", "⚡", "See if a cheaper energy plan would save you money."],
    ["Read Later", "📚", "Save articles offline and read them on the bus."],
    ["Recipe Scaler", "⚖️", "Scale any recipe to the people you are feeding."],
    ["Walk Routes", "🗺️", "Favourite walking routes with length and time."],
    ["Dog Park Finder", "🦮", "Parks where dogs can run, with notes from others."],
    ["Pet Sitter Swap", "🤝", "Swap pet sitting with neighbours you trust."],
    ["Study Timer", "⏱️", "Focus timer with breaks and a daily total."],
    ["Flashcards", "🃏", "Spaced repetition for anything you want to remember."],
    ["Family Calendar", "📅", "Birthdays and anniversaries across time zones."],
    ["Call Home", "📞", "A gentle nudge to call family, with the best time there."],
    ["Festival Dates", "🪔", "Festival dates each year, with reminders."],
    ["Doc Scanner", "📄", "Scan letters into searchable PDFs on the phone."],
    ["Password Hints", "🔐", "Which account uses which login method, without storing secrets."],
    ["Subscriptions", "🔁", "Every subscription, its price and when it renews."],
    ["Car Share Calc", "🚗", "Is a car-share cheaper than owning one for your trips?"],
    ["Weather Walks", "🌦️", "The driest hour today for a walk."],
    ["Mood Notes", "🙂", "One word a day and a monthly mood map."],
    ["Party Planner", "🎉", "Guests, food and a budget for a small party."],
    ["Learn to Code", "💻", "Tiny daily coding lessons that build a real app."],
    ["Volunteer Board", "🙌", "Local volunteering ideas, sorted by time needed."],
    ["Second-hand Finder", "♻️", "Watch for a second-hand item at the right price."],
    ["Theory Quiz Club", "🏍️", "Quiz your friends on the theory test, with a leaderboard."],
    ["Pocket Budget", "👛", "A weekly spending limit that resets every Monday."],
    ["Garden Planner", "🥕", "What to sow and when, for a small garden or balcony."],
    ["Neighbourhood Board", "📌", "Lost pets, lifts and spare tools on your street."],
    ["Photo Book", "📸", "Pick the year's best photos and make a printed book."],
    ["Allergy Tracker", "🤧", "Pollen days and symptoms, side by side."],
    ["Bike Service Log", "🚲", "Services, parts and kilometres for your bike."],
    ["Tea Timer", "🍵", "Steep times per tea, with a gentle chime."],
  ];
  var MSGS = ["Faster start screen", "Fix dark mode contrast", "Add offline support", "New onboarding", "Export to CSV", "Big text option",
    "Hindi translation", "Share card", "Weekly summary", "Fix a crash on old phones", "Smaller download", "Reminders at a chosen time"];
  var COLORS = [["#0b0f0d", "#b6f36a"], ["#1f4e6e", "#f3f2eb"], ["#7a1f2b", "#f6efe0"], ["#0b0b10", "#00a862"], ["#2563eb", "#eef4ff"], ["#f59e0b", "#0b0f17"], ["#5b21b6", "#f5f3ff"], ["#0f766e", "#ecfeff"]];
  var ideas = IDEAS.map(function (x, i) {
    var c = COLORS[i % COLORS.length], id = "idea-" + (i + 1);
    return { id: id, name: x[0], emoji: x[1], desc: x[2] + " (sample project)", url: "#", repo: "future-" + (i + 1), path: "", color: c[0], ink: c[1], demo: rnd() < 0.7, soon: rnd() < 0.15, sample: true };
  });
  // Real apps, with what it really took to build them, mixed in with the imagined ones (marked "Real").
  var REAL = [
    { id: "novas-pack", private: true, name: "Nova's Pack", emoji: "🐾", color: "#0b0f0d", ink: "#b6f36a", url: "https://novashiv11.github.io/novas-pack/", repo: "novas-pack", since: "9 Oct", took: "End-to-end, accessibility (14 screens) and demo tests on every release. Pivoted once, from one city to worldwide." },
    { id: "lifeos", private: true, name: "LifeOS", emoji: "🧠", color: "#1f4e6e", ink: "#f3f2eb", url: "https://novashiv11.github.io/lifeos/", repo: "lifeos", since: "Nov", took: "122 automated tests, CI on every change, money and papers encrypted on the phone." },
    { id: "kissa", name: "Kissa", emoji: "📖", color: "#f6efe0", ink: "#7a1f2b", url: "https://novashiv11.github.io/kissa/", repo: "novashiv11.github.io", path: "kissa", since: "7 Dec", took: "1,000+ automated checks per release: unit 204, e2e 272, visual 132, accessibility, soak and more." },
    { id: "roadtheory", name: "RoadTheory IE", emoji: "🏍️", color: "#f59e0b", ink: "#0b0f17", url: "https://novashiv11.github.io/biketheory-ie/", repo: "novashiv11.github.io", path: "biketheory-ie", since: "7 Dec", took: "Theory test trainer, rebuilt with a framework; its demo is copied in on every build." },
    { id: "oss-one", name: "OSS ONE", emoji: "1️⃣", color: "#00a862", ink: "#0b0b10", url: "https://novashiv11.github.io/oss-one/", repo: "novashiv11.github.io", path: "oss-one", since: "16 Dec", took: "Work-hub sample: 6 modules, 3 roles, audit log, 53 checks. Fictional data, stores nothing." }
  ].map(function (r) { return { id: r.id, name: r.name, emoji: r.emoji, desc: "Real app · building since " + r.since + ". What it took: " + r.took, url: r.url, repo: r.repo, path: r.path || "", color: r.color, ink: r.ink, demo: !r.private, real: true, private: !!r.private }; }).sort(function (a, b) { return a.private - b.private; }); // private: its page is switched off, so no Open that leads to "not found"; open doors first
  var day = 864e5;
  function status(a, i) {
    var d = Math.floor(rnd() * (i < 10 ? 6 : 40));
    return { up: a.soon ? null : (rnd(), true), date: new Date(Date.now() - d * day - rnd() * day).toISOString(), msg: pick(MSGS), count: 1 + Math.floor(rnd() * (d < 7 ? 60 : 12)), html: "" };
  }
  return {
    build: function () {
      var apps = REAL.concat(ideas.slice(0, 45)), gh = {};
      apps.forEach(function (a, i) { gh[a.id] = a.real ? { up: true, date: new Date(Date.now() - (i + 1) * 3600e3).toISOString(), msg: "Real commit: shipped and tested", count: 20 + i * 7, html: "" } : status(a, i); });
      return { cfg: { apps: apps, ignore: [] }, gh: gh,
        fresh: [{ name: "recipe-swap", url: "#", repo: "recipe-swap", path: "", sample: true }, { name: "running-coach", url: "#", repo: "running-coach", path: "", sample: true }] };
    },
  };
})());
// ONE made-up sample for visitors and the demo: every screen that shows a number to a non-owner reads it from here, so they all tell one story.
// The jobs and his moves are the quest board's own sample (projects.js), the stages are the road's own (map.js); the counts are worked out, never typed twice.
// Everything is invented. The owner never reads this.
window.MGRSAMPLE = (function () {
  var W = window, M = 6e4, D1 = 864e5, T0 = Date.now(), two = function (n) { return ("0" + n).slice(-2); };
  var day = function (ms) { var d = new Date(ms); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
  var iso = function (min) { return new Date(Date.now() + min * M).toISOString(); }, mid = new Date(T0).setHours(0, 0, 0, 0);
  // [minutes ago, kind, title, detail, version]: old to new. The last four happened today, also when the page opens just after midnight.
  var events = [[8 * 1440, "idea", "Grow tomatoes up the railing", "Noted on the balcony, one line"], [7 * 1440, "ask", "Which shelf gets the most sun?", "Answer: the top one, from noon"], [6 * 1440, "ship", "Balcony plan on one page", "Two programs, three projects", "v10"],
    [5 * 1440, "fail", "Drip line leaked in the test", "The top shelf stayed dry"], [4 * 1440, "pass", "Drip line holds water", "Ten litres, no leak"], [3 * 1440, "ship", "Drip line sketch", "Three shelves, one tap", "v11"], [2 * 1440, "idea", "Maybe a small chilli plant too", "Parked for the summer"], [1 * 1440, "block", "Shelf paint needs a colour", "Two tins to choose from"],
    [240, "ship", "Pots picked for the tomato wall", "Four pots, one spare", "v12"], [130, "ship", "Shopping list template", "Five lunches, one list", "v13"], [21, "pass", "Security scan clean", "20 checks, one thing to look at"], [18, "ship", "Garden app 1.3 live", "Watering reminders, 212 checks passed", "v14"]]
    .map(function (e, i, l) { var late = l.length - i <= 4, at = T0 - e[0] * M; if (late) at = Math.max(at, Math.min(T0, mid + (4 - l.length + i) * 1e3)); return { d: day(at), at: new Date(at).toISOString(), k: e[1], t: e[2], x: e[3], v: e[4] }; });
  var board = function () { return (W.MGRPROJ || {}).SAMPLE || null; }, road = function () { return (W.MGRMAP || {}).SAMPLE || null; };
  // Claude's jobs, one line each, in the queue's own shape; the open counts the district tiles show come from the same lines
  function jobs() { var out = []; ((board() || {}).programs || []).forEach(function (g) { g.open = 0; g.projects.forEach(function (p) { p.open = p.running = 0; p.items.forEach(function (i) { if (i.st === "open") { p.open++; g.open++; } if (i.st === "running") p.running++;
    if (i.st !== "done") out.push({ id: i.id, st: i.st === "running" ? "~" : " ", t: i.t, note: g.name + ", " + p.name }); }); }); }); return out; }
  var you = function () { return (board() || {}).you || []; };
  function stages() { var r = road(); if (!r) return null; return { as_of: iso(-60), stages: r.stages.map(function (x) { var c = x.checks || [], p = c.filter(function (k) { return k.proven; }).length; return { id: x.id, name: x.name, gloss: x.gloss, here: x.here, checks_total: c.length, checks_proven: p, percent: c.length ? Math.round(100 * p / c.length) : 0 }; }) }; }
  var findings = [{ severity: "high", what: "The garden app still asks for a location it does not need." }, { severity: "normal", what: "The recipe photos have no short description." }, { severity: "normal", what: "The backup was last tried out five weeks ago." }, { severity: "normal", what: "Two pages use the old button colour." }];
  var limits = { s5h: 41, wkall: 58, wkfable: 72, reset: 150, week: 3700 }, dates = [{ d: day(T0 + 3 * D1), n: 3, t: "Driving test", next: "one 10-minute mock test" }, { d: day(T0 + 12 * D1), n: 12, t: "Tax refund claim", next: "find last year's P60" }];
  document.addEventListener("DOMContentLoaded", function () { if (document.documentElement.classList.contains("owner") || !board() || !road()) return; jobs(); W.MGRMAP.render(); }); // the district tiles count the same lines
  return { live: { task: "Fix the drip line", step: "testing it", pct: 62, eta: "4m" }, events: events, jobs: jobs, you: you, stages: stages, findings: findings, limits: limits, dates: dates, iso: iso, today: function () { var d = day(Date.now()); return events.filter(function (e) { return e.d === d; }).length; },
    ready: function () { return !!(board() && road()); }, when: function (fn) { if (board() && road()) fn(); else document.addEventListener("DOMContentLoaded", fn); },
    cost: { hours: 12, days: 5, ships: events.filter(function (e) { return e.v; }).length } };
})();
