// SOULFORGE teaser: owner-only (lives inside #ideas, which the Owner Lock hides from everyone else). UI only.
(function () {
  var ideas = document.getElementById("ideas"); if (!ideas) return;
  var c = document.createElement("div"); c.className = "sf"; c.setAttribute("aria-label", "Soulforge, coming soon");
  c.innerHTML = '<div class="sf-t">SOULFORGE</div><p class="sf-s">Not another intelligence. Something that learns the architecture behind yours.</p>' +
    '<div class="sf-k">PERSONAL COGNITIVE MODEL</div><div class="sf-c">' +
    ["PREDICTIVE INTELLIGENCE", "SUPERVISED LEARNING", "BEHAVIOURAL MODELLING", "NEURAL PATTERN RECOGNITION", "ADAPTIVE DECISION ENGINE", "COGNITIVE DIGITAL TWIN"]
      .map(function (k, i) { return '<span><i>SF-0' + (i + 1) + '</i>' + k + "</span>"; }).join("") +
    '</div><code class="sf-cs">&lt;COMING SOON /&gt;</code><b class="sf-f">A NEW FORM OF PERSONAL INTELLIGENCE IS BEING FORGED.</b>';
  ideas.prepend(c);
  var s = document.createElement("style");
  s.textContent = "html:not(.owner) .sf{display:none!important}" +
    ".sf{position:relative;overflow:hidden;margin:0 0 16px;padding:22px 18px;border-radius:18px;background:radial-gradient(120% 80% at 50% 0%,#1d1440 0%,#07070d 70%);border:1px solid #6d5bd044;color:#cfc8ff;text-align:center;font-family:ui-monospace,Menlo,Consolas,monospace}" +
    ".sf::before{content:'';position:absolute;inset:-50%;background:conic-gradient(from 0deg,transparent,#8b7bff22,transparent 30%);animation:sfr 9s linear infinite}.sf>*{position:relative}" +
    "@keyframes sfr{to{transform:rotate(1turn)}}@keyframes sfg{50%{opacity:.55;letter-spacing:.42em}}" +
    ".sf-t{font:800 30px/1 system-ui,sans-serif;letter-spacing:.35em;background:linear-gradient(90deg,#fff,#9d8cff,#5ee1ff);-webkit-background-clip:text;background-clip:text;color:transparent;animation:sfg 4s ease-in-out infinite}" +
    ".sf-s{margin:10px auto 14px;max-width:30em;font:italic 14px/1.5 Georgia,serif;color:#b9b2e8}.sf-k{font-size:11px;letter-spacing:.3em;color:#5ee1ff;margin-bottom:8px}" +
    ".sf-c{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-bottom:14px}.sf-c span{font-size:10px;letter-spacing:.12em;padding:5px 8px;border:1px solid #9d8cff55;border-radius:4px;background:#0c0b1a}.sf-c i{font-style:normal;color:#5ee1ff;margin-right:6px;opacity:.7}" +
    ".sf-cs{display:inline-block;font-size:13px;color:#7dffb3;padding:4px 10px;border:1px dashed #7dffb366;border-radius:6px;margin-bottom:10px}.sf-f{display:block;font:700 11px/1.5 system-ui,sans-serif;letter-spacing:.2em;color:#fff}";
  document.head.appendChild(s);
})();
