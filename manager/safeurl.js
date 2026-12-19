// Safe links: any href built from data goes through SAFEURL first. Only http(s), mailto and
// relative/#hash links pass; javascript:, data:, vbscript: and every other scheme become "#".
// Browsers ignore tabs, newlines and control chars inside a scheme ("java\tscript:"), so those are stripped before the check.
(function () {
  window.SAFEURL = function (u) {
    var s = String(u == null ? "" : u).trim();
    var bare = s.replace(/[\u0000- \u007f-\u009f]/g, "");
    var m = /^([a-z][a-z0-9+.\-]*):/i.exec(bare);
    if (m && !/^(https?|mailto)$/i.test(m[1])) return "#";
    return s;
  };
})();
