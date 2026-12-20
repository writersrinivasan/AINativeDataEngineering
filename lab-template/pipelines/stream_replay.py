"""Streaming replay of PaySim by step (1 step = 1 hour of event time), in micro-batches.

    python pipelines/stream_replay.py                                   # 10% late events, 1 step allowed lateness
    python pipelines/stream_replay.py --late-pct 30 --allowed-lateness 0
    python pipelines/stream_replay.py --apply-contract --reconcile      # compare hourly results with the batch path

Concepts (Module 6 and Module 7):
  * event time = step; processing time = the micro-batch the event ARRIVES in (step + delay if late)
  * watermark  = max event time seen so far - allowed lateness
  * an event older than the watermark is LATE-DROPPED (it needs a late-data path or a batch correction)
  * idempotent consumer: producers retry, so dedup on txn_id

This engine is plain Python so the mechanics are visible and testable on any laptop.
The equivalent Spark Structured Streaming job (needs Java 17):

    events = (spark.readStream.schema(schema).csv("data/stream_in/")            # files dropped by a replayer
              .withColumn("event_time", F.timestamp_seconds(F.col("step") * 3600)))
    hourly = (events.withWatermark("event_time", "1 hour")
              .dropDuplicates(["txn_id", "event_time"])
              .groupBy(F.window("event_time", "1 hour"))
              .agg(F.count("*").alias("txns"), F.sum("isFraud").alias("frauds"), F.sum("amount").alias("amount")))
    (hourly.writeStream.outputMode("append").format("parquet")
           .option("checkpointLocation", "data/checkpoints/hourly").start("data/curated/bank_txn_hourly"))
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path
from typing import Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from pipelines.transforms import Row, hourly_aggregate, read_transactions, run_batch, validate  # noqa: E402


def replay(rows: List[Row], late_pct: float = 10, allowed_lateness: int = 1, seed: int = 7,
           apply_contract: bool = False, max_step: Optional[int] = None) -> Dict[str, object]:
    rnd = random.Random(seed)
    if max_step:
        rows = [r for r in rows if int(r["step"]) <= max_step]
    # each event arrives in the micro-batch of its step, or 1..3 steps later if it is late
    arrivals: Dict[int, List[Row]] = {}
    for r in rows:
        delay = rnd.randint(1, 3) if rnd.random() < late_pct / 100 else 0
        arrivals.setdefault(int(r["step"]) + delay, []).append(r)

    agg: Dict[int, Dict[str, float]] = {}
    seen = set()
    max_event_time = 0
    late_accepted = late_dropped = duplicates = rejected = processed = 0
    for t in sorted(arrivals):                     # one micro-batch per processing step
        batch = arrivals[t]
        if apply_contract:
            batch, rejects = validate(batch)
            rejected += len(rejects)
        watermark = max_event_time - allowed_lateness  # watermark from the PREVIOUS batches
        for r in batch:
            step = int(r["step"])
            if r["txn_id"] in seen:                # idempotent consumer
                duplicates += 1
                continue
            if step < watermark:
                late_dropped += 1
                continue
            if step < t:
                late_accepted += 1
            seen.add(r["txn_id"])
            processed += 1
            a = agg.setdefault(step, {"txns": 0, "frauds": 0, "amount": 0.0})
            a["txns"] += 1
            a["frauds"] += int(r.get("isFraud") or 0)
            a["amount"] = round(a["amount"] + float(r["amount"] or 0), 2)
        max_event_time = max([max_event_time] + [int(r["step"]) for r in batch])
    return {"processed": processed, "late_accepted": late_accepted, "late_dropped": late_dropped,
            "duplicates_ignored": duplicates, "rejected_by_contract": rejected, "hourly": agg}


def reconcile(stream_hourly: Dict[int, Dict[str, float]], batch_hourly: Dict[int, Dict[str, float]]) -> List[Dict[str, object]]:
    diffs = []
    for step in sorted(set(stream_hourly) | set(batch_hourly)):
        s = stream_hourly.get(step, {"txns": 0})
        b = batch_hourly.get(step, {"txns": 0})
        if s["txns"] != b["txns"]:
            diffs.append({"step": step, "batch_txns": b["txns"], "stream_txns": s["txns"], "diff": s["txns"] - b["txns"]})
    return diffs


def main(argv: Optional[List[str]] = None) -> Dict[str, object]:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--input", default=str(ROOT / "data/raw/transactions.csv"))
    p.add_argument("--late-pct", type=float, default=10)
    p.add_argument("--allowed-lateness", type=int, default=1)
    p.add_argument("--seed", type=int, default=7)
    p.add_argument("--max-step", type=int)
    p.add_argument("--apply-contract", action="store_true", help="apply the same contract rules as the batch path")
    p.add_argument("--reconcile", action="store_true", help="compare hourly counts with the batch path")
    a = p.parse_args(argv)

    rows = read_transactions(Path(a.input))
    res = replay(rows, a.late_pct, a.allowed_lateness, a.seed, a.apply_contract, a.max_step)
    summary = {k: v for k, v in res.items() if k != "hourly"}
    print(json.dumps({"late_pct": a.late_pct, "allowed_lateness": a.allowed_lateness, **summary}, indent=2))
    if a.reconcile:
        batch = run_batch([r for r in rows if not a.max_step or int(r["step"]) <= a.max_step])
        diffs = reconcile(res["hourly"], hourly_aggregate(batch["curated"]))
        print(f"\nBatch vs stream: {len(diffs)} hour(s) differ. Explain every one.")
        for d in diffs[:20]:
            print(f"  step {d['step']:>4}: batch {d['batch_txns']:>4}  stream {d['stream_txns']:>4}  diff {d['diff']:+d}")
        summary["reconcile_diffs"] = diffs
    return summary


if __name__ == "__main__":
    main()
