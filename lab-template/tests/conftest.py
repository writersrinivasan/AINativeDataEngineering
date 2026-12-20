import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

RAW = ROOT / "data" / "raw"


@pytest.fixture
def txn_fixture():
    """Small hand-written fixture with every edge case the contract cares about."""
    base = {"nameOrig": "C1", "nameDest": "C2", "oldbalanceDest": 0.0, "newbalanceDest": 0.0, "isFlaggedFraud": 0, "memo": None}
    rows = [
        {"txn_id": "T1", "step": 1, "type": "TRANSFER", "amount": 200_000.0, "oldbalanceOrg": 200_000.0, "newbalanceOrig": 0.0, "isFraud": 1},
        {"txn_id": "T1", "step": 1, "type": "TRANSFER", "amount": 200_000.0, "oldbalanceOrg": 200_000.0, "newbalanceOrig": 0.0, "isFraud": 1},  # producer retry
        {"txn_id": "T2", "step": 2, "type": "CASH_OUT", "amount": 50.0, "oldbalanceOrg": None, "newbalanceOrig": 0.0, "isFraud": 0},          # null balance
        {"txn_id": "T3", "step": 2, "type": "PAYMENT", "amount": -5.0, "oldbalanceOrg": 10.0, "newbalanceOrig": 15.0, "isFraud": 0},           # negative
        {"txn_id": "T4", "step": 3, "type": "PAYMENT", "amount": 10.0, "oldbalanceOrg": 100.0, "newbalanceOrig": 90.0, "isFraud": 0, "nameDest": "M9"},
        {"txn_id": "T5", "step": 3, "type": "CASH_OUT", "amount": 1000.0, "oldbalanceOrg": 1000.0, "newbalanceOrig": 0.0, "isFraud": 1},
    ]
    return [{**base, **r} for r in rows]


def require_raw(name: str) -> Path:
    path = RAW / name
    if not path.exists():
        pytest.skip(f"{path} missing: run `python scripts/export_lab_samples.py` first")
    return path
