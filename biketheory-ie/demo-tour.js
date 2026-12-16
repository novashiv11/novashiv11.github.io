// RoadTheory IE demo tour (only with ?demo; see demo.js). Pages load one by one; the tour resumes on each.
window.DEMO && DEMO.on && DEMO.tour([
  { page: "/biketheory-ie/", sel: "main section.card", title: "Theory practice that feels like a game",
    text: "Two weeks in: Level 9, a 13-day streak, 83% correct, and the last mock test was 37 out of 40." },
  { page: "/biketheory-ie/", sel: "main section.card a.btn-primary", title: "Always one smart next step",
    text: "A quick 10, your weakest topic, or the 14 questions you got wrong. No planning needed, just tap and go." },
  { page: "/biketheory-ie/quick/", tap: ["main button.btn-primary", "main button:has(span)"], sel: ["main [role=status]", "main [aria-live]", "main"], title: "Real test format, explained answers",
    text: "Original questions for the Irish test. Every answer comes with a plain-English reason and its Rules of the Road source." },
  { page: "/biketheory-ie/progress/", sel: "main section:has(.justify-center)", title: "Ready to sit? It tells you honestly",
    text: "Readiness looks at your last 3 mock tests. One pass isn't enough: score 37+ three times and it says go book it." },
  { page: "/biketheory-ie/progress/", sel: "main section:has(ul.space-y-2) a.card", title: "Weak topics, worst first",
    text: "Penalty points and the law is at 37%. Tap any topic to practise just that." },
  { page: "/biketheory-ie/review/", sel: "main .grid", title: "Wrong answers come back",
    text: "Spaced repetition: a missed question returns the next day, then after 3 and 7 days, until it sticks." },
  { page: "/biketheory-ie/mock/", sel: "main ul.card", title: "Full mock tests",
    text: "40 questions, 45 minutes, pass mark 35, like the real thing. Car, truck and bus tests too. Free, no account needed." },
]);
