// RoadTheory IE demo data (only with ?demo; demo.js redirects storage to "demo:" keys, so real progress is never touched).
// Runs synchronously before the app reads localStorage: two weeks of motorbike practice, four mock tests getting better
// (the last one a pass), strong and weak topics, and a few wrong answers due in the review deck.
// QIDS: motorbike question ids with their answer index, by topic, taken from the built question bank (demo-kit/inject-roadtheory.mjs).
(function () {
  if (!window.DEMO || !DEMO.on || !DEMO.needsSeed()) return;
  var QIDS = {"alcohol-drugs-fatigue":"alcohol-001:3 alcohol-002:2 alcohol-003:3 alcohol-004:3 alcohol-005:1 alcohol-006:3 alcohol-007:2 alcohol-008:0 alcohol-009:1 alcohol-010:0 alcohol-011:3 alcohol-012:2 alcohol-013:3 alcohol-014:0 alcohol-015:3 alcohol-016:2 alcohol-017:0 alcohol-018:1 alcohol-019:0 alcohol-020:1 alcohol-021:3 alcohol-022:1 alcohol-023:0 alcohol-024:1 alcohol-025:0 alcohol-026:1 alcohol-027:2 alcg-001:0 alcg-002:0 alcg-003:0 alcg-004:3 alcg-005:3 alcg-006:3 alcg-007:0 alcg-008:3 alcg-009:2 alcg-010:1",
  "bike-control":"control-001:2 control-002:2 control-003:3 control-004:2 control-005:3 control-006:0 control-007:3 control-008:1 control-009:1 control-010:3 control-011:0 control-012:1 control-013:1 control-014:3 control-015:3 control-016:0 control-017:3 control-018:0 control-019:3 control-020:2 control-021:1 control-022:3 control-023:2 control-024:3 control-025:1 control-026:3 control-027:2 control-028:0",
  "eco-riding":"eco-001:1 eco-002:0 eco-003:0 eco-004:1 eco-005:2 eco-006:3 eco-007:1 eco-008:2 eco-009:1 eco-010:2 eco-011:0 eco-012:0 eco-013:3 eco-014:1 eco-015:1 eco-016:3 eco-017:0 eco-018:3 eco-019:0 eco-020:1 eco-021:3 eco-022:0 eco-023:3 eco-024:2 eco-025:2 ecog-001:1 ecog-003:1 ecog-005:3 ecog-006:2 ecog-007:3 ecog-008:1 ecog-009:3 ecog-010:3",
  "emergencies":"emergency-001:1 emergency-002:1 emergency-003:2 emergency-004:1 emergency-005:1 emergency-006:3 emergency-007:1 emergency-008:0 emergency-009:0 emergency-010:1 emergency-011:3 emergency-012:1 emergency-013:1 emergency-014:0 emergency-015:3 emergency-016:3 emergency-017:3 emergency-018:3 emergency-019:1 emergency-020:2 emergency-021:2 emergency-022:1 emergency-023:2 emergency-024:2 emergency-025:0 emergency-026:0",
  "gear-checks":"gear-001:0 gear-002:0 gear-003:2 gear-004:0 gear-005:1 gear-006:1 gear-007:1 gear-008:2 gear-009:0 gear-010:3 gear-011:1 gear-012:0 gear-013:3 gear-014:2 gear-015:1 gear-016:3 gear-017:1 gear-018:3 gear-019:0 gear-020:3 gear-021:2 gear-022:1 gear-023:2 gear-024:3 gear-025:2 gear-026:0 gear-027:2 gear-028:0",
  "hazard-awareness":"hazards-001:2 hazards-002:3 hazards-003:0 hazards-004:3 hazards-005:2 hazards-006:3 hazards-007:0 hazards-008:1 hazards-009:3 hazards-010:1 hazards-011:3 hazards-012:2 hazards-013:3 hazards-014:1 hazards-015:0 hazards-016:1 hazards-017:3 hazards-018:3 hazards-019:3 hazards-020:1 hazards-021:1 hazards-022:0 hazards-023:0 hazards-024:3 hazards-025:0 hazards-026:3 hazards-027:0 hazards-028:2 hazg-001:2 hazg-002:1 hazg-003:3 hazg-005:1 hazg-006:3 hazg-007:1 hazg-008:0 hazg-009:2 hazg-010:2 hazg-011:0 hazg-012:3",
  "law-penalties":"law-001:2 law-002:3 law-003:3 law-004:0 law-005:3 law-006:1 law-007:2 law-008:0 law-009:2 law-010:0 law-011:2 law-012:0 law-013:1 law-014:1 law-015:2 law-016:1 law-017:1 law-018:2 law-019:3 law-020:1 law-021:2 law-022:1 law-023:0 law-024:2 law-025:2 law-026:2 law-027:1 lawg-001:3 lawg-002:2 lawg-003:1 lawg-004:2 lawg-005:1 lawg-006:1 lawg-007:0 lawg-008:3 lawg-009:1 lawg-010:0",
  "learner-rules":"learner-001:0 learner-002:2 learner-003:1 learner-004:1 learner-005:2 learner-006:2 learner-007:3 learner-008:2 learner-009:2 learner-010:2 learner-011:0 learner-012:3 learner-013:0 learner-014:0 learner-015:1 learner-016:3 learner-017:2 learner-018:3 learner-019:3 learner-020:2 learner-021:3 learner-022:0 learner-024:3 learner-025:2 learner-026:2 learner-027:3 learner-028:0",
  "markings-junctions":"junctions-001:3 junctions-002:1 junctions-003:2 junctions-004:0 junctions-005:3 junctions-006:1 junctions-007:3 junctions-008:3 junctions-009:0 junctions-010:3 junctions-011:2 junctions-012:2 junctions-013:1 junctions-014:2 junctions-015:2 junctions-016:2 junctions-017:3 junctions-018:2 junctions-019:2 junctions-020:1 junctions-021:1 junctions-022:1 junctions-023:3 junctions-024:3 junctions-025:3 junctions-026:0 junctions-027:2 junctions-028:1 junctions-029:3 junctions-030:2",
  "road-signs":"signs-001:2 signs-002:1 signs-003:1 signs-004:1 signs-005:1 signs-006:3 signs-007:1 signs-008:2 signs-009:0 signs-010:2 signs-011:2 signs-012:2 signs-013:3 signs-014:3 signs-015:1 signs-016:0 signs-017:1 signs-018:2 signs-019:3 signs-020:1 signs-021:2 signs-022:1 signs-023:0 signs-024:1 signs-025:0 signs-026:1 signs-027:1 signs-028:1 signs-029:0 signs-030:3 signs-031:0 signs-032:3 signs-033:1 signs-034:2 signs-035:2 signs-036:3 signs-037:1 signs-038:2 signs-039:0 signs-040:1 sgn2-001:2 sgn2-002:0 sgn2-003:0 sgn2-004:0 sgn2-005:1 sgn2-006:1 sgn2-007:3 sgn2-008:3 sgn2-009:3 sgn2-010:0 sgn2-011:2 sgn2-012:3 sgn2-013:0 sgn2-014:1 sgn2-015:3 sgn2-016:0 sgn2-019:1",
  "speed-distance":"speed-001:3 speed-002:2 speed-003:3 speed-004:0 speed-005:1 speed-006:3 speed-007:0 speed-008:1 speed-009:2 speed-010:0 speed-011:2 speed-012:1 speed-013:0 speed-014:3 speed-015:3 speed-016:3 speed-017:0 speed-018:0 speed-019:3 speed-020:3 speed-021:0 speed-022:1 speed-023:1 speed-024:3 speed-025:3 speed-026:1",
  "surfaces-weather":"surfaces-001:0 surfaces-002:1 surfaces-003:1 surfaces-004:3 surfaces-005:3 surfaces-006:2 surfaces-007:1 surfaces-008:1 surfaces-009:0 surfaces-010:1 surfaces-011:3 surfaces-012:1 surfaces-013:3 surfaces-014:3 surfaces-015:2 surfaces-016:3 surfaces-017:0 surfaces-018:3 surfaces-019:2 surfaces-020:2 surfaces-021:1 surfaces-022:2 surfaces-023:3 surfaces-024:1 surfaces-025:3 surfaces-026:3 surg-001:3 surg-002:3 surg-003:1 surg-004:0 surg-005:1 surg-006:2 surg-007:0 surg-008:1 surg-009:0 surg-010:2"};
  var now = Date.now(), DAY = 864e5, day = function (ms) { return new Date(ms).toLocaleDateString("en-CA"); };
  var r = 7, rnd = function () { r = (r * 16807) % 2147483647; return r / 2147483647; }; // same demo every time
  // How often each topic is answered right: two weak topics show up on the weak-topic dashboard.
  var SKILL = { "law-penalties": 0.55, "alcohol-drugs-fatigue": 0.62, "road-signs": 0.93, "speed-distance": 0.9 };
  var attempts = {}, deck = {}, all = [];
  Object.keys(QIDS).forEach(function (t) {
    var list = QIDS[t].split(" ").map(function (s) { var p = s.split(":"); return { id: p[0], a: +p[1], t: t }; });
    all = all.concat(list);
    list.slice(0, Math.ceil(list.length * 0.6)).forEach(function (q) {
      var ok = rnd() < (SKILL[t] || 0.82), last = now - Math.floor(rnd() * 13) * DAY - 3600e3;
      attempts[q.id] = { c: ok ? 1 + Math.floor(rnd() * 2) : 0, w: ok ? 0 : 1, last: last, ok: ok };
      if (!ok && Object.keys(deck).length < 14) deck[q.id] = { stage: 0, due: now - 3600e3 };
    });
  });
  var mocks = [29, 32, 34, 37].map(function (score, m) {
    var qs = [], ans = [];
    for (var i = 0; i < 40; i++) { var q = all[(m * 97 + i * 13) % all.length]; qs.push(q.id); ans.push(i < score ? q.a : (q.a + 1) % 4); }
    return { id: "demo-mock-" + (m + 1), at: now - (10 - m * 3) * DAY, score: score, qs: qs, ans: ans, v: "motorbike" };
  });
  var days = {}; for (var d = 12; d >= 1; d--) days[day(now - d * DAY)] = 12 + Math.floor(rnd() * 20); days[day(now)] = 8;
  localStorage.setItem("bt-vehicle", "motorbike");
  localStorage.setItem("bt-progress-v1", JSON.stringify({ v: 1, attempts: attempts, mocks: mocks, deck: deck, xp: 4280, days: days, bestRun: 23, updatedAt: now }));
  DEMO.seeded();
})();
