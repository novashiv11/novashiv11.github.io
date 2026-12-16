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
  var day = 864e5;
  function status(a, i) {
    var d = Math.floor(rnd() * (i < 10 ? 6 : 40));
    return { up: a.soon ? null : !(a.sample && rnd() < 0.04), date: new Date(Date.now() - d * day - rnd() * day).toISOString(), msg: pick(MSGS), count: 1 + Math.floor(rnd() * (d < 7 ? 60 : 12)), html: "" };
  }
  return {
    build: function () {
      var apps = ideas.slice(0, 50), gh = {};
      apps.forEach(function (a, i) { gh[a.id] = status(a, i); });
      return { cfg: { apps: apps, ignore: [] }, gh: gh,
        fresh: [{ name: "recipe-swap", url: "#", repo: "recipe-swap", path: "", sample: true }, { name: "running-coach", url: "#", repo: "running-coach", path: "", sample: true }] };
    },
  };
})());
