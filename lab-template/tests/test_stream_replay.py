"""Streaming mechanics: watermark, late data, idempotent consumer, and reconciliation with batch."""
from pipelines.stream_replay import reconcile, replay
from pipelines.transforms import hourly_aggregate, read_transactions, run_batch
from tests.conftest import require_raw


def _rows():
    return [r for r in read_transactions(require_raw("transactions.csv")) if int(r["step"]) <= 48]


def test_no_late_data_and_same_contract_reconciles_with_batch():
    rows = _rows()
    stream = replay(rows, late_pct=0, allowed_lateness=0, apply_contract=True)
    batch = hourly_aggregate(run_batch(rows)["curated"])
    assert stream["late_dropped"] == 0
    assert reconcile(stream["hourly"], batch) == []


def test_tight_watermark_drops_late_events():
    tight = replay(_rows(), late_pct=30, allowed_lateness=0)
    loose = replay(_rows(), late_pct=30, allowed_lateness=3)
    assert tight["late_dropped"] > 0
    assert loose["late_dropped"] == 0  # delays are at most 3 steps
    assert loose["late_accepted"] > 0


def test_consumer_ignores_producer_retries():
    res = replay(_rows(), late_pct=0, allowed_lateness=0)
    assert res["duplicates_ignored"] > 0
