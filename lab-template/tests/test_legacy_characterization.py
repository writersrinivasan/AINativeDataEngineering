"""Characterization tests for legacy/claims_nightly.py (Module 9).

They pin CURRENT behaviour, including the odd parts, so any refactor that changes behaviour fails loudly
and the change becomes a decision (change request) instead of an accident.

Record a new snapshot only on purpose:  RECORD_SNAPSHOT=1 pytest tests/test_legacy_characterization.py
"""
import json
import os

import pytest

from legacy import claims_nightly
from tests.conftest import ROOT, require_raw

SNAPSHOT = ROOT / "tests" / "snapshots" / "claims_nightly.json"


@pytest.fixture(scope="module")
def output():
    return claims_nightly.run(claims_nightly.load(require_raw("claims.csv")))


def test_matches_recorded_snapshot(output):
    if os.environ.get("RECORD_SNAPSHOT") == "1" or not SNAPSHOT.exists():
        SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
        SNAPSHOT.write_text(json.dumps(output, indent=0))
        pytest.skip("snapshot recorded; re-run to compare")
    assert output == json.loads(SNAPSHOT.read_text())


# Named behaviours: each one is something downstream may rely on. Keep them explicit.
def test_denied_claims_are_dropped(output):
    raw = claims_nightly.load(require_raw("claims.csv"))
    denied = {c["CLAIM_ID"] for c in raw if c["STATUS"] == "DENIED"}
    assert denied and not denied & {o["id"] for o in output}


def test_unknown_local_code_becomes_R69():
    out = claims_nightly.run([{"STATUS": "PAID", "DIAGNOSIS_CODE": "", "LOCAL_CODE": "NOPE", "AMOUNT": 10.5, "CLAIM_ID": "X", "PAYER": "Aetna"}])
    assert out[0]["dx"] == "R69"


def test_amounts_above_1000_lose_their_cents():
    out = claims_nightly.run([{"STATUS": "PAID", "DIAGNOSIS_CODE": "I10", "LOCAL_CODE": "", "AMOUNT": 1234.99, "CLAIM_ID": "X", "PAYER": "Aetna"},
                              {"STATUS": "PAID", "DIAGNOSIS_CODE": "I10", "LOCAL_CODE": "", "AMOUNT": 999.99, "CLAIM_ID": "Y", "PAYER": "Aetna"}])
    assert out[0]["amt"] == 1234 and out[1]["amt"] == 999.99


def test_payer_is_upper_cased_and_cut_to_4_chars():
    out = claims_nightly.run([{"STATUS": "PAID", "DIAGNOSIS_CODE": "I10", "LOCAL_CODE": "", "AMOUNT": 1.0, "CLAIM_ID": "X", "PAYER": "Medicare"}])
    assert out[0]["payer"] == "MEDI"
