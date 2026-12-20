"""Unit tests (base of the pyramid): fast, small fixtures, written from the CONTRACT, not from the code."""
from pipelines.transforms import curate, dedup, hourly_aggregate, run_batch, tokenize, validate


def test_validate_quarantines_with_a_reason(txn_fixture):
    valid, rejects = validate(txn_fixture)
    reasons = sorted(why for _, why in rejects)
    assert reasons == ["amount < 0", "oldbalanceOrg is null"]
    assert len(valid) == 4  # nothing silently dropped: valid + rejects == input
    assert len(valid) + len(rejects) == len(txn_fixture)


def test_dedup_keeps_first_and_counts_removed(txn_fixture):
    unique, removed = dedup(txn_fixture)
    assert removed == 1
    assert [r["txn_id"] for r in unique].count("T1") == 1


def test_curate_features_and_policy(txn_fixture):
    t1 = curate(txn_fixture[0])
    assert t1["emptied_account"] is True
    assert t1["balance_error"] == 0.0
    assert t1["high_value_policy"] == "FAP-07 escalate"      # > 150k
    assert curate(txn_fixture[5])["high_value_policy"] == ""  # 1,000 is below the threshold
    assert curate(txn_fixture[4])["dest_is_merchant"] is True


def test_curate_never_carries_raw_account_ids(txn_fixture):
    row = curate(txn_fixture[0])
    assert "nameOrig" not in row and "nameDest" not in row
    assert row["origin_tok"].startswith("tok_") and "C1" not in row["origin_tok"]


def test_tokenize_is_deterministic_and_salted():
    assert tokenize("C123") == tokenize("C123")
    assert tokenize("C123") != tokenize("C124")
    assert tokenize("C123", salt="other") != tokenize("C123")
    assert tokenize(None) is None


def test_hourly_aggregate_uses_event_hour(txn_fixture):
    # seeded defect D1 (step - 1) would move these counts to the wrong hour
    curated = run_batch(txn_fixture)["curated"]
    agg = hourly_aggregate(curated)
    assert agg[1]["txns"] == 1 and agg[1]["frauds"] == 1
    assert agg[3]["txns"] == 2 and agg[3]["frauds"] == 1
    assert 0 not in agg


def test_risky_types_carry_all_fraud(txn_fixture):
    # seeded defect D5 ('CASH-OUT' typo) breaks this invariant
    from pipelines.transforms import RISKY_TYPES
    curated = run_batch(txn_fixture)["curated"]
    assert all(r["type"] in RISKY_TYPES for r in curated if r["isFraud"] == 1)
    assert RISKY_TYPES == {"TRANSFER", "CASH_OUT"}
