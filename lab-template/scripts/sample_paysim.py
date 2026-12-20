"""Make a laptop-sized PaySim sample from the full Kaggle file (~6.3M rows, ~470 MB).

    python scripts/sample_paysim.py PS_20174392719_1491204439457_log.csv --rows 200000

Keeps EVERY fraud row (they are rare, ~0.13%) plus a uniform random sample of the rest, preserves step order
(for streaming replay), and adds the two teaching columns used in the course: txn_id and memo.
Reads the file in one pass, line by line, so it works on 8 GB laptops.
PaySim is synthetic; check the dataset's licence terms on Kaggle before sharing copies.
"""
from __future__ import annotations

import argparse
import csv
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("source")
    p.add_argument("--rows", type=int, default=200_000)
    p.add_argument("--total", type=int, default=6_362_620, help="rows in the source (for the sampling rate)")
    p.add_argument("--out", default=str(ROOT / "data/raw/transactions.csv"))
    p.add_argument("--seed", type=int, default=42)
    a = p.parse_args()

    rnd = random.Random(a.seed)
    rate = a.rows / a.total
    kept = frauds = 0
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    with open(a.source, newline="") as src, open(a.out, "w", newline="") as dst:
        reader = csv.DictReader(src)
        writer = csv.DictWriter(dst, fieldnames=["txn_id"] + reader.fieldnames + ["memo"])
        writer.writeheader()
        for i, row in enumerate(reader):
            is_fraud = row["isFraud"] == "1"
            if is_fraud or rnd.random() < rate:
                writer.writerow({"txn_id": f"T{i:08d}", **row, "memo": ""})
                kept += 1
                frauds += is_fraud
    print(f"kept {kept:,} rows ({frauds:,} frauds, {frauds / max(kept, 1):.2%}) -> {a.out}")
    print("Next: python scripts/inject_duplicates.py to add producer retries and a poisoned memo for the labs.")


if __name__ == "__main__":
    main()
