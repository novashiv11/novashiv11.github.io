// Demo tour (only with ?demo; see demo.js). It plays by itself, in the order of the OSS ONE pitch:
// sign-in and roles, one search, ask, approve, estimate, the plan, patch once. Pause, Space or a tap stops it.
window.DEMO && DEMO.on && DEMO.tour([
  { go: () => OSS.signOut(), sel: matchMedia("(max-width:780px)").matches ? "#sso .pri" : ".roles", title: "One sign-in, roles decide",
    text: "Every legacy tool had its own login. Here you sign in once, and your role decides which modules you see." },
  { go: () => OSS.as("desk", "m-chargeable"), sel: ".locked", title: "Switch role, modules change",
    text: "Signed in as the service desk: billing is locked, with a one-tap access request. Roles live in one place." },
  { go: () => OSS.signIn("admin"), sel: ".kpis", title: "Your work, across every module",
    text: "Back as the admin: forms waiting for approval, drafts and open P1s, from every module, on one home screen." },
  { go: () => OSS.ask("Coastline Data Centre"), sel: ".results", title: "One search",
    text: "We searched one customer: its forms, tickets and estimates, together in one list." },
  { go: () => OSS.ask("forms waiting for approval"), sel: ".split", title: "Ask, don't hunt",
    text: "We typed \"forms waiting for approval\". OSS ONE opened the right module with the right filter." },
  { go: () => OSS.open("JB-1039"), tap: "[data-act=approve]", sel: ".detail", title: "Approve in one tap",
    text: "We just approved JB-1039. The form shows its history and the linked incident: before, that was two apps and two logins." },
  { go: () => OSS.as("admin", "m-ecalc"), sel: "#ebox", title: "Estimate to form, no retyping",
    text: "Quote Calculator prices the job with VAT, and turns it into a billing form in one tap." },
  { go: () => OSS.as("admin", "apps"), sel: ".stages", title: "Every app, one plan",
    text: "Launch (1 week), Orbit (15 days), Constellation (3 months): 22 made-up apps become modules, with a go / no-go after each stage." },
  { go: () => OSS.as("admin", "patch"), tap: "#scan", wait: 2200, sel: ".scanres", title: "Patch once",
    text: "A new CVE: every app checked from one place in seconds. Modules on the platform are fixed by one patch." },
  { go: () => OSS.as("admin", "trust"), sel: ".trust", title: "Trust and audit, on one screen",
    text: "What a security review asks first: one sign-in, least privilege, every action audited, patch once. The log below records this demo, live." },
]);
