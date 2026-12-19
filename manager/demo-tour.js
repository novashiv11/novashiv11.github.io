// ShivOps demo tour (only with ?demo; starts from the header's Tour chip, or at once with ?demo&tour): walks the SAME screens the owner uses,
// filled with made-up sample data. A compact dark card at the bottom (shell.css skins the shared engine). No emoji.
window.DEMO && DEMO.on && DEMO.tour([
  { go: () => TAB("hq", true), sel: "#cockpit .ck-hero", wait: 300, title: "Control: one look",
    text: "The ring is the last ship. Green only when the gate really passed." },
  { go: () => TAB("hq", true), sel: "#cockpit .ck-move", title: "Your move",
    text: "The one thing that needs you next, in plain words." },
  { go: () => TAB("hq", true), sel: "#cockpit .ck-gauges", title: "Four gauges",
    text: "Limits, queue, stage and guard. Each number says how old it is." },
  { go: () => TAB("map", true), sel: "#road", wait: 400, title: "Map: the road",
    text: "Six stages. Rings fill only with proven checks. You are here." },
  { go: () => TAB("quests", true), sel: "#projects", wait: 300, title: "Quests",
    text: "Programs and their projects: what is running, open and done." },
  { go: () => TAB("dak", true), sel: "#ideas[data-sample],#le-soon", title: "Dak",
    text: "Notes to Claude go out here and replies come back." },
  { go: () => TAB("you", true), sel: "#le-you-exit", title: "You",
    text: "Exit the demo here. It deletes the sample copy; nothing real was touched." },
]);
