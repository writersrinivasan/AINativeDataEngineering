"""Check rows against a data contract (contracts/*.contract.yaml).

    python tools/contract_check.py contracts/bank_transactions.contract.yaml data/raw/transactions.csv --layer raw
    python tools/contract_check.py contracts/bank_transactions.contract.yaml data/curated/bank_txn_step --layer curated

Column rules: nullable, unique, range, min, allowed. Classification:
  * layer=curated: a column classified pii/phi with masking must NOT be present (it must be tokenized or dropped).
Quality rules are prose in the contract. The ones this checker knows are enforced; the others are reported as
NOT AUTOMATED, which is the point: a rule nobody automated is a rule nobody enforces.
"""
from __future__ import annotations

import argparse
import csv
import re
import sys
from pathlib import Path
from typing import Dict, List

import yaml


def load_rows(path: Path) -> List[Dict[str, str]]:
    files = [path] if path.is_file() else sorted(path.glob("**/*.csv"))
    rows: List[Dict[str, str]] = []
    for f in files:
        part = {}
        m = re.search(r"(\w+)=([^/\\]+)", str(f.parent.relative_to(path))) if path.is_dir() else None
        if m:
            part = {m.group(1): m.group(2)}  # hive-style partition column, e.g. step=12
        with open(f, newline="", encoding="utf-8") as fh:
            rows.extend({**r, **part} for r in csv.DictReader(fh))
    return rows


def _num(v: str):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def check(rows: List[Dict[str, str]], contract: dict, layer: str = "raw") -> Dict[str, List[str]]:
    failures: List[str] = []
    not_automated: List[str] = []
    present = set(rows[0].keys()) if rows else set()
    for col in contract.get("columns", []):
        name = col["name"]
        cls = col.get("classification", "internal")
        if layer == "curated" and cls in ("pii", "phi") and col.get("masking"):
            if name in present:
                failures.append(f"{name}: classified {cls} with masking '{col['masking']}' but present raw in the curated layer")
            continue
        if name not in present:
            if layer == "raw":
                failures.append(f"{name}: column missing")
            continue
        values = [r.get(name) for r in rows]
        if col.get("nullable") is False and any(v in (None, "") for v in values):
            failures.append(f"{name}: {sum(v in (None, '') for v in values)} null value(s) but nullable: false")
        if col.get("unique"):
            dup = len(values) - len(set(values))
            if dup:
                failures.append(f"{name}: {dup} duplicate value(s) but unique: true")
        nums = [_num(v) for v in values if v not in (None, "")]
        if "min" in col and any(n is not None and n < col["min"] for n in nums):
            failures.append(f"{name}: {sum(n is not None and n < col['min'] for n in nums)} value(s) below min {col['min']}")
        if "range" in col:
            lo, hi = col["range"]
            bad = sum(n is not None and not (lo <= n <= hi) for n in nums)
            if bad:
                failures.append(f"{name}: {bad} value(s) outside range [{lo}, {hi}]")
        if "allowed" in col:
            bad = {v for v in values if v not in (None, "") and v not in col["allowed"]}
            if bad:
                failures.append(f"{name}: values not allowed: {sorted(bad)[:5]}")

    for rule in contract.get("quality", []):
        m_dup = re.fullmatch(r"duplicate (\w+) = 0", rule)
        m_null = re.fullmatch(r"null (\w+) < (\d+(?:\.\d+)?)%", rule)
        m_only = re.fullmatch(r"(\w+) only on (.+)", rule)
        if m_dup:
            key = m_dup.group(1)
            if key in present:
                vals = [r[key] for r in rows]
                if len(vals) != len(set(vals)):
                    failures.append(f"quality '{rule}': {len(vals) - len(set(vals))} duplicates")
        elif m_null:
            key, pct = m_null.group(1), float(m_null.group(2))
            if key in present and rows:
                share = 100 * sum(r[key] in (None, "") for r in rows) / len(rows)
                if share >= pct:
                    failures.append(f"quality '{rule}': {share:.2f}% null")
        elif m_only:
            flag, types = m_only.group(1), [t.strip() for t in re.split(r",| or ", m_only.group(2)) if t.strip()]
            if flag in present and "type" in present:
                bad = sum(1 for r in rows if _num(r[flag]) == 1 and r["type"] not in types)
                if bad:
                    failures.append(f"quality '{rule}': {bad} row(s) violate it")
        else:
            not_automated.append(rule)
    return {"failures": failures, "not_automated": not_automated}


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("contract")
    p.add_argument("data", help="CSV file or a partitioned folder of CSVs")
    p.add_argument("--layer", choices=["raw", "clean", "curated"], default="raw")
    a = p.parse_args()
    contract = yaml.safe_load(Path(a.contract).read_text())
    res = check(load_rows(Path(a.data)), contract, a.layer)
    for f in res["failures"]:
        print("FAIL ", f)
    for r in res["not_automated"]:
        print("NOT AUTOMATED ", r)
    print("OK" if not res["failures"] else f"{len(res['failures'])} contract failure(s)")
    return 1 if res["failures"] else 0


if __name__ == "__main__":
    sys.exit(main())
