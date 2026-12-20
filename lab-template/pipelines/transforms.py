"""Pure-Python transform logic for the PaySim batch and streaming pipelines.

Keeping the business logic in small pure functions means:
  * unit tests run in milliseconds without Spark or Java (the base of the test pyramid),
  * the PySpark engine in batch_paysim.py mirrors these functions one to one,
  * a reviewer (human or agent) can read each rule in isolation.
"""
from __future__ import annotations

import csv
import hashlib
import json
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

Row = Dict[str, object]

ALLOWED_TYPES = {"PAYMENT", "CASH_OUT", "CASH_IN", "TRANSFER", "DEBIT"}
RISKY_TYPES = {"TRANSFER", "CASH_OUT"}  # PaySim fraud only occurs on these two types
FAP07_ESCALATION_AMOUNT = 150_000  # FAP-07 (fictional fraud policy): escalate above this amount
TOKEN_SALT = "aidlc-lab-salt"  # sandbox only; in production the salt lives in a secrets manager

INT_COLS = {"step", "isFraud", "isFlaggedFraud"}
FLOAT_COLS = {"amount", "oldbalanceOrg", "newbalanceOrig", "oldbalanceDest", "newbalanceDest"}


def _convert(col: str, value: str) -> object:
    if value == "":
        return None
    if col in INT_COLS:
        return int(float(value))
    if col in FLOAT_COLS:
        return float(value)
    return value


def read_transactions(path: Path) -> List[Row]:
    """Read a PaySim-shaped CSV with typed columns; empty strings become None."""
    with open(path, newline="", encoding="utf-8") as f:
        return [{k: _convert(k, v) for k, v in row.items()} for row in csv.DictReader(f)]


def tokenize(value: Optional[str], salt: str = TOKEN_SALT) -> Optional[str]:
    """Deterministic pseudonymisation: same input -> same token, so joins still work; raw id never leaves."""
    if value is None:
        return None
    return "tok_" + hashlib.sha256((salt + str(value)).encode()).hexdigest()[:12]


def validate(rows: Iterable[Row]) -> Tuple[List[Row], List[Tuple[Row, str]]]:
    """Apply the contract rules. Rejected rows are returned with a reason (quarantine), never dropped silently."""
    valid: List[Row] = []
    rejects: List[Tuple[Row, str]] = []
    for r in rows:
        if r.get("amount") is None or float(r["amount"]) < 0:
            rejects.append((r, "amount < 0"))
        elif r.get("oldbalanceOrg") is None:
            rejects.append((r, "oldbalanceOrg is null"))
        elif r.get("type") not in ALLOWED_TYPES:
            rejects.append((r, "type not allowed"))
        else:
            valid.append(r)
    return valid, rejects


def dedup(rows: Iterable[Row], key: str = "txn_id") -> Tuple[List[Row], int]:
    """Keep the first occurrence of each key (producer retries re-send identical events)."""
    seen = set()
    unique: List[Row] = []
    removed = 0
    for r in rows:
        k = r[key]
        if k in seen:
            removed += 1
            continue
        seen.add(k)
        unique.append(r)
    return unique, removed


def curate(r: Row) -> Row:
    """Features + enrichment for the curated layer. PII (nameOrig, nameDest) is tokenized or dropped."""
    old = float(r["oldbalanceOrg"])
    amount = float(r["amount"])
    new = float(r["newbalanceOrig"] or 0)
    return {
        "txn_id": r["txn_id"],
        "step": int(r["step"]),
        "type": r["type"],
        "amount": round(amount, 2),
        "origin_tok": tokenize(r.get("nameOrig")),
        "dest_is_merchant": str(r.get("nameDest", "")).startswith("M"),
        "balance_error": round(old - amount - new, 2),
        "emptied_account": new == 0 and old > 0,
        "high_value_policy": "FAP-07 escalate" if amount > FAP07_ESCALATION_AMOUNT else "",
        "isFraud": int(r.get("isFraud") or 0),
    }


def run_batch(rows: List[Row], steps: Optional[Tuple[int, int]] = None) -> Dict[str, object]:
    """validate -> dedup -> curate for the step range. Returns curated rows plus run-log counts."""
    lo, hi = steps or (1, 10**9)
    in_range = [r for r in rows if lo <= int(r["step"]) <= hi]
    valid, rejects = validate(in_range)
    unique, removed = dedup(valid)
    curated = [curate(r) for r in unique]
    reasons: Dict[str, int] = {}
    for _, why in rejects:
        reasons[why] = reasons.get(why, 0) + 1
    return {"input": len(in_range), "rejected": reasons, "rejects": rejects, "deduped": removed, "curated": curated}


def content_hash(rows: Iterable[Row]) -> str:
    """Order-independent content hash: the proof of idempotency (same input + same code -> same hash)."""
    lines = sorted(json.dumps(r, sort_keys=True, default=str) for r in rows)
    return hashlib.sha256("\n".join(lines).encode()).hexdigest()[:12]


def hourly_aggregate(rows: Iterable[Row]) -> Dict[int, Dict[str, float]]:
    """Per step (= hour): transactions, frauds, amount. Used by dashboards and batch-vs-stream reconciliation."""
    agg: Dict[int, Dict[str, float]] = {}
    for r in rows:
        a = agg.setdefault(int(r["step"]), {"txns": 0, "frauds": 0, "amount": 0.0})
        a["txns"] += 1
        a["frauds"] += int(r.get("isFraud") or 0)
        a["amount"] = round(a["amount"] + float(r["amount"]), 2)
    return agg
