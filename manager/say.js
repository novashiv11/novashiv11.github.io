// MGRSAY(text, max): a short title from a raw queue line (DIRECTOR RULE 'text budget'). Shared by the Quests board and the cockpit. No dependencies.
// Uses up to the first ":" "(" ";" ". " " | " " -> ", drops chat quotes, URLs, IPs, file names and "Shiv 19 Dec 23:05:" stamps, then cuts at a word boundary (no ellipsis).
(function () {
  var SMALL = /^(and|or|the|a|an|of|to|for|with|in|on|at|by|from|is|are|but|so|then|when|after|before|that|this|it|as|via|into)$/i;
  function clean(s) {
    return String(s || "")
      .replace(/https?:\/\/\S+|www\.\S+/gi, " ")
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, " ")
      .replace(/(?:[\w.-]*[\/\\])*[\w-]+\.(?:md|json|jsonl|js|cjs|mjs|css|html?|sh|py|ps1|txt|png|jpg|yml|yaml|toml|lock)\b/gi, " ")
      .replace(/^\s*(?:Shiv|Claude|Director)?\s*\d{1,2}\s+[A-Z][a-z]{2}\s+\d{1,2}:\d{2}\s*(?:\([^)]*\))?\s*:?\s*/, "")
      .replace(/^\s*queued by \w+\s*:?\s*/i, "")
      .replace(/["“”«»]/g, " ").replace(/(^|[\s(\[])['‘’]+|['‘’]+(?=[\s,.;:!?)\]]|$)/g, "$1 ")
      .replace(/\s*->\s*/g, " -> ").replace(/\s+/g, " ").trim();
  }
  function cut(s, max) {
    if (s.length > max) { s = s.slice(0, max + 1); var i = s.lastIndexOf(" "); s = i > max * 0.4 ? s.slice(0, i) : s.slice(0, max); }
    var w = s.split(" "); if (w.length > 8 && max <= 60) w = w.slice(0, 8);
    while (w.length > 1 && SMALL.test(w[w.length - 1])) w.pop();
    return w.join(" ").replace(/[\s,:;.\-–—&+/]+$/, "");
  }
  window.MGRSAY = function (text, max) {
    max = max || 60; var c = clean(text);
    var head = c.split(/\s*(?::\s|\(|;|\.\s| \| | -> )\s*/)[0].replace(/:$/, "").trim();
    if (head.replace(/[^\p{L}\p{N}]/gu, "").length < 4) head = c.replace(/[():;|]/g, " ").replace(/\s+/g, " ").trim();
    return cut(head, max) || cut(String(text || "").trim(), max);
  };
  // MGRNEWS(event): the line of a log event. "cr2 is live" names a build, not a thing he knows: it says the version when the event has one,
  // else "A release went live". Real names ("Kissa is live") and every longer line stay as written.
  window.MGRNEWS = function (e) {
    var s = String(e && e.t != null ? e.t : "").replace(/\s+/g, " ").trim(), m = /^(\S+) is live\.?$/.exec(s); if (!m || e.k !== "ship") return s;
    var n = m[1], v = /^(?:mgr-)?(v\d+)$/.exec(String(e.v || "")) || /^(?:mgr-)?(v\d+)(?:-[a-z]+)?$/.exec(n);
    return !/^[a-z][a-z0-9-]*$/.test(n) ? s : v ? v[1] + " went live" : "A release went live";
  };
})();
