# legacy/claims_nightly.py  (2014, author unknown, no tests)
#
# Module 9 exercise: DO NOT "fix" this file. First pin its behaviour with characterization tests
# (tests/test_legacy_characterization.py), then change one behaviour at a time through a change request.
# Some of its "bugs" may be relied on downstream (finance reconciliations, payer files).
import csv
import json
import sys

MAP = {"DM2": "E119", "HTN": "I10", "COPD": "J449", "CHF-SYS": "I5022", "AKI": "N179", "SEPSIS": "A419",
       "DELIV": "O80", "PROST-CA": "C61", "PNEU": "J189", "WELL": "Z0000"}


def run(claims):
    out = []
    for c in claims:
        if c["STATUS"] == "DENIED":
            continue                                   # silently drops denied claims
        code = c["DIAGNOSIS_CODE"] or MAP.get(c["LOCAL_CODE"], "R69")   # unknown -> R69 'illness, unspecified'
        amt = c["AMOUNT"]
        if amt > 1000:
            amt = int(amt)                             # truncates cents above 1000 (!)
        out.append({"id": c["CLAIM_ID"], "dx": code, "amt": amt, "payer": c["PAYER"].upper()[:4]})
    return out


def load(path):
    rows = []
    with open(path, newline="") as f:
        for r in csv.DictReader(f):
            r["AMOUNT"] = float(r["AMOUNT"])
            rows.append(r)
    return rows


if __name__ == "__main__":
    src = sys.argv[1] if len(sys.argv) > 1 else "data/raw/claims.csv"
    json.dump(run(load(src)), sys.stdout, indent=1)
