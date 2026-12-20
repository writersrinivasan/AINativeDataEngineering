"""Batch pipeline: raw PaySim CSV -> validate (contract) -> dedup -> curate -> partitioned curated table.

    python pipelines/batch_paysim.py                          # all steps, overwrite partitions (idempotent)
    python pipelines/batch_paysim.py --mode append            # naive append: run twice and watch the hash change
    python pipelines/batch_paysim.py --steps 10-12            # backfill: rewrite only steps 10..12
    python pipelines/batch_paysim.py --engine spark           # same logic on PySpark (needs Java 17)

Layers follow conventions/layers.yaml. Every run appends one JSON line to data/logs/runs.jsonl:
inputs, rejects per rule, dedup count, rows written, target row count, output hash, duration, code version.
"""
from __future__ import annotations

import argparse
import csv
import json
import shutil
import subprocess
import sys
import time
import uuid
from pathlib import Path
from typing import Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from pipelines.transforms import (  # noqa: E402
    FAP07_ESCALATION_AMOUNT,
    TOKEN_SALT,
    Row,
    content_hash,
    read_transactions,
    run_batch,
)

TARGET_TABLE = "bank_txn_step"  # must match conventions/layers.yaml naming.table
CURATED_COLS = ["txn_id", "step", "type", "amount", "origin_tok", "dest_is_merchant", "balance_error",
                "emptied_account", "high_value_policy", "isFraud"]


def code_version() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, stderr=subprocess.DEVNULL).decode().strip()
    except Exception:
        return "uncommitted"


def parse_steps(text: Optional[str]) -> Optional[Tuple[int, int]]:
    if not text:
        return None
    lo, _, hi = text.partition("-")
    return int(lo), int(hi or lo)


# ----------------------------------------------------------------------------- python engine
def _read_target(target: Path) -> List[Row]:
    rows: List[Row] = []
    for part in sorted(target.glob("step=*/*.csv")):
        with open(part, newline="", encoding="utf-8") as f:
            rows.extend(csv.DictReader(f))
    return rows


def _write_partitions(target: Path, curated: List[Row], mode: str, steps: Optional[Tuple[int, int]]) -> None:
    by_step: Dict[int, List[Row]] = {}
    for r in curated:
        by_step.setdefault(int(r["step"]), []).append(r)
    if mode == "overwrite":
        # dynamic partition overwrite: replace exactly the partitions this run is responsible for
        lo, hi = steps or (min(by_step, default=0), max(by_step, default=-1))
        for d in target.glob("step=*"):
            if lo <= int(d.name.split("=")[1]) <= hi:
                shutil.rmtree(d)
    run_id = uuid.uuid4().hex[:8]
    for step, rows in by_step.items():
        part_dir = target / f"step={step}"
        part_dir.mkdir(parents=True, exist_ok=True)
        name = "part-0.csv" if mode == "overwrite" else f"part-{run_id}.csv"
        with open(part_dir / name, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=CURATED_COLS)
            w.writeheader()
            w.writerows(rows)


def run_python(src: Path, target: Path, quarantine: Path, mode: str, steps: Optional[Tuple[int, int]]) -> Dict[str, object]:
    result = run_batch(read_transactions(src), steps)
    _write_partitions(target, result["curated"], mode, steps)
    if result["rejects"]:
        quarantine.mkdir(parents=True, exist_ok=True)
        with open(quarantine / f"rejects-{int(time.time())}.jsonl", "w", encoding="utf-8") as f:
            for row, why in result["rejects"]:
                f.write(json.dumps({"reason": why, "txn_id": row.get("txn_id"), "step": row.get("step")}) + "\n")  # ids only: no PII in quarantine logs
    target_rows = _read_target(target)
    return {"input": result["input"], "rejected": result["rejected"], "deduped": result["deduped"],
            "written": len(result["curated"]), "target_rows": len(target_rows), "output_hash": content_hash(target_rows)}


# ----------------------------------------------------------------------------- spark engine
def run_spark(src: Path, target: Path, quarantine: Path, mode: str, steps: Optional[Tuple[int, int]]) -> Dict[str, object]:
    """Same rules as transforms.py, expressed in PySpark. Writes parquet partitioned by step."""
    from pyspark.sql import SparkSession, functions as F, Window

    spark = (SparkSession.builder.appName("batch_paysim").master("local[*]")
             .config("spark.sql.sources.partitionOverwriteMode", "dynamic")  # overwrite only touched partitions
             .getOrCreate())
    raw = spark.read.csv(str(src), header=True, inferSchema=True)
    if steps:
        raw = raw.where(F.col("step").between(steps[0], steps[1]))
    reason = (F.when(F.col("amount").isNull() | (F.col("amount") < 0), F.lit("amount < 0"))
              .when(F.col("oldbalanceOrg").isNull(), F.lit("oldbalanceOrg is null"))
              .when(~F.col("type").isin("PAYMENT", "CASH_OUT", "CASH_IN", "TRANSFER", "DEBIT"), F.lit("type not allowed")))
    tagged = raw.withColumn("_reject", reason).cache()
    rejects = tagged.where(F.col("_reject").isNotNull())
    valid = tagged.where(F.col("_reject").isNull())
    # keep the first occurrence per txn_id (deterministic order, like the python engine)
    first = Window.partitionBy("txn_id").orderBy(F.monotonically_increasing_id())
    unique = valid.withColumn("_rn", F.row_number().over(first)).where("_rn = 1").drop("_rn")
    curated = unique.select(
        "txn_id", "step", "type", F.round("amount", 2).alias("amount"),
        F.concat(F.lit("tok_"), F.substring(F.sha2(F.concat(F.lit(TOKEN_SALT), F.col("nameOrig")), 256), 1, 12)).alias("origin_tok"),
        F.col("nameDest").startswith("M").alias("dest_is_merchant"),
        F.round(F.col("oldbalanceOrg") - F.col("amount") - F.coalesce(F.col("newbalanceOrig"), F.lit(0)), 2).alias("balance_error"),
        ((F.coalesce(F.col("newbalanceOrig"), F.lit(0)) == 0) & (F.col("oldbalanceOrg") > 0)).alias("emptied_account"),
        F.when(F.col("amount") > FAP07_ESCALATION_AMOUNT, F.lit("FAP-07 escalate")).otherwise(F.lit("")).alias("high_value_policy"),
        F.coalesce(F.col("isFraud"), F.lit(0)).cast("int").alias("isFraud"),
    )
    curated.write.mode(mode).partitionBy("step").parquet(str(target))
    rejects.select("txn_id", "step", F.col("_reject").alias("reason")).write.mode("append").json(str(quarantine))
    out = spark.read.parquet(str(target))
    # content hash without collecting the table to the driver: count + sum of row checksums
    stats = out.select(F.count("*").alias("n"), F.sum(F.crc32(F.concat_ws("|", *[F.col(c).cast("string") for c in CURATED_COLS]))).alias("s")).first()
    reject_counts = {r["_reject"]: r["count"] for r in rejects.groupBy("_reject").count().collect()}  # tiny result
    n_valid = valid.count()
    result = {"input": tagged.count(), "rejected": reject_counts, "deduped": n_valid - unique.count(),
              "written": curated.count(), "target_rows": stats["n"], "output_hash": f"{stats['n']}:{stats['s']}"}
    spark.stop()
    return result


def main(argv: Optional[List[str]] = None) -> Dict[str, object]:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--input", default=str(ROOT / "data/raw/transactions.csv"))
    p.add_argument("--target", default=str(ROOT / f"data/curated/{TARGET_TABLE}"))
    p.add_argument("--quarantine", default=str(ROOT / "data/quarantine/bank_txn"))
    p.add_argument("--log", default=str(ROOT / "data/logs/runs.jsonl"))
    p.add_argument("--mode", choices=["overwrite", "append"], default="overwrite")
    p.add_argument("--steps", help="step range for a backfill, e.g. 10-12")
    p.add_argument("--engine", choices=["python", "spark"], default="python")
    a = p.parse_args(argv)

    t0 = time.time()
    steps = parse_steps(a.steps)
    runner = run_spark if a.engine == "spark" else run_python
    stats = runner(Path(a.input), Path(a.target), Path(a.quarantine), a.mode, steps)
    entry = {"pipeline": "batch_paysim", "engine": a.engine, "mode": a.mode, "steps": a.steps or "all",
             "started": time.strftime("%Y-%m-%dT%H:%M:%S"), **stats, "ms": int((time.time() - t0) * 1000),
             "code_version": code_version(), "lineage": f"{a.input} -> {a.target}"}
    Path(a.log).parent.mkdir(parents=True, exist_ok=True)
    with open(a.log, "a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")
    print(json.dumps(entry, indent=2))
    return entry


if __name__ == "__main__":
    main()
