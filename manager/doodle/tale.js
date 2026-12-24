// tale: the storyteller that needs no internet. It looks at how something was drawn (size, shape, colour, pen) and picks words that fit it
(function (D) {
  "use strict";
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var HUE = { "#F5F0E4": "white", "#FFD23F": "yellow", "#FF8A3D": "orange", "#FF5D5D": "red", "#FF6FB5": "pink", "#A98BFF": "purple", "#54C1FF": "blue", "#5EE08A": "green" };
  // what stands out most about a drawing: huge, tiny, long, tall, busy, round or plain
  D.read = function (list) {
    var b = D.box(list), w = b[2] - b[0], h = b[3] - b[1], big = list.slice().sort(function (x, y) { return y.p.length - x.p.length; })[0], n = big.p.length, unit = Math.min(D.W, D.H), S = Math.max(w, h) / unit;
    var shut = n > 40 && Math.hypot(big.p[0] - big.p[n - 4], big.p[1] - big.p[n - 3]) < Math.max(26, (w + h) * .12);
    var is = S < .13 ? "tiny" : w > h * 2.1 ? "long" : h > w * 1.9 ? "tall" : S > .5 ? "huge" : list.length > 6 ? "busy" : shut ? "round" : "plain";
    return { is: is, hue: big.k === "rainbow" ? "rainbow" : HUE[big.c] || "bright", ink: big.k };
  };
  // {h} the hero, {c} the colour he used
  var LINE = {
    hero: { huge: ["{h} is so big that the ground says ouch", "{h} stands up, and up, and up"], tiny: ["{h} is as small as a button, and as brave as a bear"], long: ["{h} is so long that the tail wakes up after lunch"], tall: ["{h} can see tomorrow from up there"], busy: ["{h} took a while to put on all of that"], round: ["{h} is round, {c} and ready to roll"], plain: ["{h} wakes up, blinks twice and wants to see the world"] },
    gap: { huge: ["That is no plank, that is a motorway. {h} strolls across"], tiny: ["It is small, but {h} breathes in and tiptoes over"], long: ["Long, {c} and only a little wobbly. {h} runs across"], busy: ["So many pieces! {h} hops from one to the next"], plain: ["It bends, it creaks, it holds. {h} runs across"] },
    dark: { huge: ["So bright that the owls put on sunglasses"], tiny: ["A tiny {c} light. In the dark, tiny is a lot"], round: ["A little {c} sun, and it is only theirs"], tall: ["The tallest lamp in the land. Even the moths clap"], busy: ["It sparkles in every corner. The dark packs its bags"], plain: ["Click. Everybody can see, and everybody says wow"] },
    lonely: { huge: ["At last, somebody the robot can look up to"], tiny: ["The robot holds out one finger. The new friend sits on it"], round: ["A {c} friend who rolls! The robot laughs so much it needs oil"], long: ["The best hugs come from long friends"], tall: ["They measure who is taller. It is a draw, says the robot kindly"], plain: ["The robot stands up tall, for the first time in a hundred years"] },
    rain: { huge: ["Half the village fits under it. The rain gives up"], tiny: ["One ear stays dry. It is the thought that counts"], long: ["A {c} roof for the whole walk. How very smart"], round: ["Plop, plop, plop, says the rain on the {c} roof"], plain: ["Dry at last. The rain is quite offended"] },
    hungry: { huge: ["The monster eats for a week and asks for the recipe"], tiny: ["One bite. The monster says it is watching its figure"], long: ["Slurp! It goes in like a very long noodle"], round: ["Round, {c} and gone. That was a good one"], busy: ["Seven flavours at once. The monster has to sit down"], plain: ["Munch, munch, burp. The monster bows and lets {h} pass"] },
    wall: { huge: ["Boing! They wave at a passing plane"], tiny: ["A small bounce, a big wish, and over they go"], round: ["The {c} ball does it. Boing, and over"], long: ["Like a diving board, but with better manners"], plain: ["Boing! {h} saw the whole world for a second"] },
    shadow: { huge: ["The Big Dark has never seen anything so big. It shrinks to a puddle"], tiny: ["The Big Dark bends down to look at it, and starts to giggle"], round: ["Something round and {c}! The Big Dark only wanted to play ball"], long: ["It tickles the Big Dark from end to end. It laughs itself small"], busy: ["The Big Dark tries to count all the lines and forgets to be scary"], tall: ["Taller than the night itself. The Big Dark says sorry"], plain: ["The Big Dark was only scared of the dark. Now it comes along"] },
    lift: { huge: ["It lifts the ship, the grass and one surprised cow"], tiny: ["It puffs, it goes {c} in the face, and up they go"], long: ["It flaps like a scarf in the wind. Up, up, up"], round: ["The {c} balloon knows the way"], busy: ["All of them pull at once. What a team"], plain: ["Up they go, and the world gets very small"] } };
  var NAME = {
    hero: { huge: ["Moose", "Mountain", "Boomer"], tiny: ["Pip", "Crumb", "Bean"], long: ["Noodle", "Scarf"], tall: ["Stretch", "Beanpole"], busy: ["Fuzz", "Zigzag"], round: ["Dumpling", "Momo"], plain: ["Biscuit", "Zuzu", "Bolt", "Tiko"] },
    gap: ["bridge"], dark: ["lamp"], lonely: ["friend"], rain: ["roof"], hungry: ["snack"], wall: ["bouncer"], shadow: ["surprise"], lift: ["lift"] };
  D.words = function (kind, list) {
    var r = D.read(list), L = LINE[kind], N = NAME[kind]; return { is: r.is, hue: r.hue, name: Array.isArray(N) ? r.hue.charAt(0).toUpperCase() + r.hue.slice(1) + " " + pick(N) : pick(N[r.is] || N.plain), line: pick(L[r.is] || L.plain).replace(/\b(A|a) \{c\}/g, function (_, a) { return (r.hue === "orange" ? a + "n " : a + " ") + r.hue; }).replace(/\{c\}/g, r.hue) };
  };
  // the last lines of the book
  D.moral = function () { return pick(["The star is back in the sky. It winks, but only at you.", "Look up tonight. The one that blinks twice is saying thank you.", "And if a star ever falls near you, you know who to draw."]); };
})(window.DD);
