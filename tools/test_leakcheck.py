#!/usr/bin/env python3
"""Proves the ship leak check works: a planted fake token blocks, a clean file passes.
Fake secrets are built here at runtime by concatenation and written only to a temp dir, never committed.

    python tools/test_leakcheck.py      exit 0 only if every check passes
"""
import os, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from leakcheck import scan_text

fails = 0
def ok(cond, name):
    global fails
    print(("✓ " if cond else "✗ ") + name)
    fails += not cond

fake = {  # every kind the check must block, assembled at runtime
    "github token": "ghp_" + "A1" * 18,
    "anthropic key": "sk-" + "ant-" + "Z9" * 15,
    "aws key": "AK" + "IA" + "Q7" * 8,
    "jwt": "ey" + "J" + "x1" * 8 + ".ey" + "J" + "y2" * 8 + ".sig",
    "private key": "-----BEGIN RSA " + "PRIVATE KEY-----",
    "personal email": "shiv.real" + "@" + "gmail.com",
    "phone number": "08" + "7 123 " + "4567",
    "id number": "123" + "4567" + "TA",
    "iban": "IE" + "29" + "AIBK" + "93115212345678",
}
for kind, val in fake.items():
    ok([k for _, k in scan_text("x = '" + val + "'\n")] == [kind], "blocks " + kind)
ok(scan_text("contact: firstname" + "@gmail.com, team@example.com\n") == [], "allows placeholder emails")
ok(scan_text('const k = "ghp_" + "A1".repeat(20);\n') == [], "allows concatenation test fixtures")
ok([k for _, k in scan_text('const pad = "A1".repeat(20), k = "' + fake["github token"] + '";\n')] == ["github token"], "no .repeat( loophole: a real token on a fixture line is still blocked")

with tempfile.TemporaryDirectory() as d:
    bad, good = Path(d, "planted.js"), Path(d, "clean.js")
    bad.write_text("// line 1\nconst key = '" + fake["github token"] + "';\n")
    good.write_text("const greeting = 'hello';\n")
    env = dict(os.environ, SHIP_DRY="1")
    sh = [shutil.which("bash") or "bash", str(HERE / "ship.sh"), "test"]
    r = subprocess.run(sh + [str(bad)], capture_output=True, text=True, env=env)
    ok(r.returncode != 0 and "planted.js:2 github token" in r.stdout and "NOT SHIPPED" in r.stdout, "ship.sh blocks planted token (file:line + kind)")
    ok(fake["github token"] not in r.stdout + r.stderr, "ship.sh never prints the token value")
    r = subprocess.run(sh + [str(good)], capture_output=True, text=True, env=env)
    ok(r.returncode == 0 and "leak check clean" in r.stdout, "ship.sh passes clean file")

print("leakcheck test:", "GREEN" if not fails else f"RED ({fails})")
sys.exit(1 if fails else 0)
