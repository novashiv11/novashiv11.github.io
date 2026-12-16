// Demo tour (only with ?demo; see js/demo.js). Each step opens a screen and spotlights one of Kissa's best parts.
window.DEMO && DEMO.on && DEMO.tour([
  { go: "#/", sel: "form.capture", fill: [["#qc", "Finished the first design homework a day early"]], title: "One line, and it's a page",
    text: "We typed one for you. Tap → and Kissa files it as today's page, with a narrator line and its place in the book." },
  { go: "#/", sel: ".cover-strip", title: "Your life is the book", text: "Every year is a volume with its own title, earned from what you write. This one: \"Honest Adventurer\"." },
  { go: "#/", sel: ".loops", title: "Cliffhangers bring you back", text: "A decision due for review, an open question, a fight not yet resolved. Kissa asks how each story ended." },
  { go: "#/", sel: ".year-card", title: "Your year in Kissa", text: "A short film of your year, made only on this phone. Share a card with names hidden by default." },
  { go: "#/story", sel: [".month.chapter", ".entries"], title: "Months become chapters", text: "Every page lands in a chapter with a title and a narrator line. Search and filter the whole story." },
  { go: "#/e/demo-8", sel: [".card.flat + .card.flat", ".quote"], title: "Forks, epilogues and morals", text: "Write down a decision and what you expect. Later, Kissa asks what happened and keeps the moral, then quizzes you on it." },
  { go: "#/you", sel: ".sheet-stats", title: "You, as a character", text: "Wisdom, courage, bonds, resilience: every page adds a little. A character sheet for a real life." },
  { go: "#/more", sel: [".card.stack:has(.section-title)", ".group"], title: "Private by design", text: "No account, no server, no tracking. An optional PIN lock and sealed backups. Nothing leaves your phone." },
]);
