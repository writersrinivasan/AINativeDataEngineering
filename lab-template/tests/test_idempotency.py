"""Idempotency: same input + same code -> same output hash. Append mode is the counter-example."""
from tests.test_contract_curated import _run


def test_overwrite_twice_gives_same_hash(tmp_path):
    first = _run(tmp_path)
    second = _run(tmp_path)
    assert first["output_hash"] == second["output_hash"]
    assert first["target_rows"] == second["target_rows"]


def test_naive_append_twice_duplicates_rows(tmp_path):
    first = _run(tmp_path, mode="append")
    second = _run(tmp_path, mode="append")
    assert second["target_rows"] == 2 * first["target_rows"]
    assert first["output_hash"] != second["output_hash"]


def test_backfill_rewrites_only_its_partitions(tmp_path):
    full = _run(tmp_path)
    backfill = _run(tmp_path, steps="10-12")
    assert backfill["written"] < full["written"]
    assert backfill["output_hash"] == full["output_hash"]  # unchanged input -> unchanged table
