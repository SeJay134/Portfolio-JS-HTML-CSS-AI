"""Private operator-maintained film catalog; only the authorized API reads it."""
import json
import re
from pathlib import Path
from copy import deepcopy

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "data" / "retain-film-catalog.json"
# Starter rules explicitly supplied by owner. Not a complete production catalog.
DEFAULT = [
    {"code": "AM1", "formula": "APEX-L-38", "aliases": ["AMT"], "by_line": {}},
    {"code": "AML", "formula": "", "aliases": [], "by_line": {}},
    {"code": "EHB", "formula": "", "aliases": [], "by_line": {
        "P100": "EHB-M-20", "P400": "EHB-L-20", "P500": "EHB-L-20"}},
]

def code(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Z0-9-]{1,24}", value):
        raise ValueError("Invalid catalog code.")
    return value

def formula(value):
    if not isinstance(value, str) or len(value) > 60 or (value and not re.fullmatch(r"[A-Z0-9][A-Z0-9 ._/-]*", value)):
        raise ValueError("Invalid catalog formula.")
    return value

def validate_catalog(entries):
    if not isinstance(entries, list) or not 1 <= len(entries) <= 500:
        raise ValueError("Catalog must contain 1–500 entries.")
    seen, aliases, clean = set(), set(), []
    for entry in entries:
        if not isinstance(entry, dict) or set(entry)-{"code","formula","aliases","by_line"}:
            raise ValueError("Invalid catalog entry.")
        c = code(entry.get("code"))
        if c in seen: raise ValueError("Duplicate film code.")
        seen.add(c)
        a = entry.get("aliases", [])
        lines = entry.get("by_line", {})
        if not isinstance(a,list) or len(a)>50 or not isinstance(lines,dict) or len(lines)>100:
            raise ValueError("Invalid aliases or lines.")
        for item in a:
            code(item)
            if item in aliases: raise ValueError("Duplicate alias.")
            aliases.add(item)
        if any(not re.fullmatch(r"P[0-9]{3}", line) for line in lines):
            raise ValueError("Invalid line prefix.")
        clean.append({"code":c,"formula":formula(entry.get("formula","")),"aliases":a,
                      "by_line":{line:formula(value) for line,value in lines.items()}})
    if seen & aliases: raise ValueError("Alias conflicts with a valid film code.")
    return clean

def load_catalog(path=None):
    path = Path(path) if path is not None else CATALOG_PATH
    if not path.exists():
        return {"films": validate_catalog(deepcopy(DEFAULT)), "source": "starter"}
    if not path.is_file() or path.stat().st_size > 256000:
        raise ValueError("Invalid catalog file.")
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    return {"films": validate_catalog(data), "source": "private"}
