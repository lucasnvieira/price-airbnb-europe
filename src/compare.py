"""Compares two versions of app/data.js number by number (relative tolerance 0.5%).
Used by the check workflow, so small floating-point differences between library versions pass
but a real change in the results fails."""
import json
import math
import sys


def load(path):
    s = open(path, encoding="utf-8").read()
    return json.loads(s[s.index("{"):s.rindex("}") + 1])


def walk(a, b, path="DATA"):
    if isinstance(a, dict):
        assert set(a) == set(b), f"{path}: keys differ"
        for k in a:
            yield from walk(a[k], b[k], f"{path}.{k}")
    elif isinstance(a, list):
        assert len(a) == len(b), f"{path}: lengths differ"
        for i, (x, y) in enumerate(zip(a, b)):
            yield from walk(x, y, f"{path}[{i}]")
    elif isinstance(a, (int, float)) and not isinstance(a, bool):
        # NaN (a median of a room type a city lacks) never equals itself: same place, same value.
        both_nan = isinstance(b, float) and math.isnan(a) and math.isnan(b)
        if not both_nan and not math.isclose(a, b, rel_tol=5e-3, abs_tol=1e-3):
            yield f"{path}: {a} != {b}"
    elif a != b:
        yield f"{path}: {a!r} != {b!r}"


diffs = list(walk(load(sys.argv[1]), load(sys.argv[2])))
print("\n".join(diffs[:20]) or "data.js matches")
sys.exit(1 if diffs else 0)
