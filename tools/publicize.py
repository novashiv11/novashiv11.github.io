#!/usr/bin/env python3
"""Build ShivOps' PUBLIC plan.json + pulse.json from the PRIVATE ones in the tijori repo.

    python3 tools/publicize.py /path/to/tijori

The real plan and pulse live only in the private repo novashiv11/tijori. This writes the curated showcase
into manager/ and refuses (exit 1, nothing written) if anything private would leak.
Rules:
  plan  - drop items marked "private": true; drop "you" (needs-you) items unless marked "pub": true;
          drop the owner's how-to fields (why, how, links).
  pulse - drop "block" events (they say what is unprotected or waiting) and events marked "private": true.
  leak check - emails, phone/ID/IBAN-like numbers, every token format in tools/leakcheck.py, and every word in tijori/private-words.txt.
"""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from leakcheck import PATTERNS  # same secret + personal-email formats ship.sh blocks

ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1] if len(sys.argv) > 1 else "../tijori")
plan = json.loads((src / "plan.json").read_text())
pulse = json.loads((src / "pulse.json").read_text())

for ph in plan["phases"]:
    keep = []
    for it in ph["items"]:
        if it.get("private") or (it.get("you") and not it.get("pub")):
            continue
        keep.append({k: v for k, v in it.items() if k not in ("why", "how", "links", "pub", "private")})
    ph["items"] = keep
pulse["events"] = [{k: v for k, v in e.items() if k != "private"} for e in pulse["events"]
                   if e.get("k") != "block" and not e.get("private")]

out = {"plan.json": json.dumps(plan, ensure_ascii=False, indent=1), "pulse.json": json.dumps(pulse, ensure_ascii=False, indent=1)}
words = []
wf = src / "private-words.txt"
if wf.exists():
    words = [w.strip() for w in wf.read_text().splitlines() if w.strip() and not w.startswith("#")]
pats = [r"[\w.+-]+@[\w-]+\.[\w.]+", r"\+\d[\d ]{8,}\d|\b0\d{2,3}[ -]?\d{3}[ -]?\d{3,4}\b", r"\b\d{7}[A-Z]{1,2}\b", r"\bIE\d{2}[A-Z]{4}", r"github_pat_|ghp_"]
rxs = [("email/number/token", re.compile(p)) for p in pats] + list(PATTERNS)
rxs += [("private word", re.compile(r"(?i)\b" + re.escape(w) + r"\b")) for w in words]
leaks = [(n, kind) for n, t in out.items() for kind, rx in rxs for _ in rx.finditer(t)]  # kind only, never the value
if leaks:
    print("STOP: private data would go public:", *[f"  {n}: {k}" for n, k in leaks], sep="\n")
    sys.exit(1)
for n, t in out.items():
    (ROOT / "manager" / n).write_text(t + "\n")
print("public plan:", sum(len(p["items"]) for p in plan["phases"]), "items · pulse:", len(pulse["events"]), "events · leak check clean")
