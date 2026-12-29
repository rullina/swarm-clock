"""Explicit installation test. Never part of startup or normal test discovery."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

here = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory(prefix="navigation-test-") as tmp:
    work = Path(tmp) / "checkout"
    src = work / "src"
    src.mkdir(parents=True)
    helpers = work / ".agents"
    helpers.mkdir()
    for name in ("nav.py", "lookup.py"):
        shutil.copyfile(here / name, helpers / name)
    (src / "calc.py").write_text("def final_price(amount):\n    return amount * 2\n", "utf8")
    (src / "cart.py").write_text("from calc import final_price\n\ndef checkout():\n    return final_price(4)\n", "utf8")
    cache = Path(tmp) / "cache"
    env = dict(os.environ, XDG_CACHE_HOME=str(cache), PYTHONUTF8="1")

    def invoke(*args, ok=True):
        r = subprocess.run([sys.executable, ".agents/nav.py", *args], cwd=work,
                           env=env, capture_output=True, encoding="utf8", errors="replace")
        if (r.returncode == 0) != ok:
            raise SystemExit(r.stderr[-2400:] + r.stdout[-600:])
        return r.stdout, r.stderr

    status = invoke("status")[0]
    cold = {"graphify": "graphify []" in status, "serena": "serena []" in status}
    print("Initial tools:", status, flush=True)
    invoke("serena", "src", "../.agents/nav.py", "main", ok=False)
    assert not cache.exists()
    print("PASS idle, invalid path: no tools installed", flush=True)
    out, log = invoke("graphify", "src")
    graph = json.loads(Path(out.splitlines()[-2]).read_text("utf8"))
    assert any(e["relation"] == "calls" and e["source"] == "cart_checkout" and
               e["target"] == "calc_final_price" for e in graph["links"])
    assert ("Installing graphifyy" in log) == cold["graphify"]
    assert ("serena []" in invoke("status")[0]) == cold["serena"]
    print("PASS Graphify: checkout -> final_price, Serena untouched", flush=True)
    assert "Installing " not in invoke("graphify", "src")[1]
    print("PASS Graphify reuse", flush=True)
    args = ("serena", "src", "calc.py", "final_price", "--language", "python")
    out, log = invoke(*args)
    if "return amount * 2" not in out or "cart.py:4:" not in out:
        raise SystemExit(out[-800:] + log[-800:])
    assert ("Installing serena-agent" in log) == cold["serena"]
    print("PASS Serena: definition and cart.py:4", flush=True)
    (src / "calc.py").write_text("def final_price(amount):\n    return amount * 3\n", "utf8")
    out, log = invoke(*args)
    assert "Installing " not in log and "return amount * 3" in out
    assert {p.name for p in src.iterdir()} == {"calc.py", "cart.py"}
    print("PASS Serena reuse, local edits, no project metadata", flush=True)
