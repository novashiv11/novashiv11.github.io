#!/usr/bin/env python3
"""Leak check for anything about to go public. Prints only file:line + kind, never the matched value.

    python tools/leakcheck.py path [path...]     exit 1 if any file holds a secret or a personal email

Blocks: GitHub tokens (ghp_, gho_, github_pat_), OpenAI/Anthropic keys (sk-, sk-ant-), AWS keys (AKIA),
Supabase keys (sbp_, the service-role key name), Google API keys (AIza), JWTs (eyJ.eyJ.), PRIVATE KEY blocks,
personal emails (gmail/outlook/hotmail/yahoo/icloud/proton) unless a placeholder (firstname@..., you@...),
phone numbers, PPS-like ID numbers and Irish IBANs (the same ID rules publicize.py uses; publicize imports them from here).
No skip list: a line is never let off because of what else is on it. Test fixtures stay clean by building fake keys
at runtime from pieces ("ghp_" + "A1".repeat(20)), so the literal token never appears in the source.
"""
import re, sys
from pathlib import Path

PATTERNS = [
    ("github token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}")),
    ("github token", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{30,}")),
    ("anthropic key", re.compile(r"\bsk-ant-[A-Za-z0-9_-]{20,}")),
    ("openai-style key", re.compile(r"\bsk-(?!ant-)[A-Za-z0-9_-]{24,}")),
    ("aws key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("supabase key", re.compile(r"\bsbp_[a-f0-9]{30,}")),
    ("supabase service-role key", re.compile(r"service_" r"role")),  # split so this file passes its own check
    ("google api key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}")),
    ("jwt", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*")),
    ("private key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("phone number", re.compile(r"\+\d[\d ]{8,}\d|\b0\d{2,3}[ -]?\d{3}[ -]?\d{3,4}\b")),
    ("id number", re.compile(r"\b\d{7}[A-Z]{1,2}\b")),
    ("iban", re.compile(r"\bIE\d{2}[A-Z]{4}")),
    ("personal email", re.compile(r"\b([A-Za-z0-9._%+-]+)@(?:gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail|pm)\.[a-z.]{2,6}\b", re.I)),
]
PLACEHOLDER = re.compile(r"^(?:first(?:name)?(?:[._]?last(?:name)?)?|name|your?(?:[._]?name)?|user(?:name)?|someone|example|test|me|email)$", re.I)
SKIP_EXT = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".pdf", ".woff", ".woff2", ".ttf", ".mp4", ".zip"}


def scan_text(text):
    """-> [(line_no, kind)] for every leak in text."""
    hits = []
    for no, line in enumerate(text.splitlines(), 1):
        for kind, rx in PATTERNS:
            for m in rx.finditer(line):
                if kind == "personal email" and PLACEHOLDER.match(m.group(1)):
                    continue
                hits.append((no, kind))
                break
    return hits


def files_of(paths):
    for p in map(Path, paths):
        if p.is_dir():
            yield from (f for f in sorted(p.rglob("*")) if f.is_file() and ".git" not in f.parts)
        elif p.is_file():
            yield p


def main(paths):
    bad = 0
    for f in files_of(paths):
        if f.suffix.lower() in SKIP_EXT:
            continue
        try:
            text = f.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        for no, kind in scan_text(text):
            print(f"LEAK {f.as_posix()}:{no} {kind}")
            bad += 1
    if bad:
        print(f"leak check: {bad} hit(s) - nothing shipped")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
