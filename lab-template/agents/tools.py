"""Framework-neutral tools for the profiling & quality-triage agent (Module 3 port exercise).

Wrap these plain functions with the tool decorator of the framework you are trying
(LangGraph @tool, OpenAI Agents SDK @function_tool, Claude Agent SDK @tool, Google ADK FunctionTool, CrewAI @tool).
Keep the names, docstrings and return shapes the same as the lab app's agent (lib/agents/dataAgent.ts) so you can
compare trajectories and run the same golden set (agents/golden_set.yaml).

Design rules: small single-purpose tools, read-only, bounded output, errors returned as data (not exceptions).
"""
from __future__ import annotations

import csv
from collections import Counter
from functools import lru_cache
from pathlib import Path
from typing import Dict, List

RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
MAX_ROWS = 50


@lru_cache(maxsize=None)
def _load(table: str) -> List[Dict[str, str]]:
    with open(RAW / f"{table}.csv", newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def list_tables() -> List[Dict[str, object]]:
    """List available tables and their row counts."""
    return [{"table": p.stem, "rows": len(_load(p.stem))} for p in sorted(RAW.glob("*.csv"))]


def get_schema(table: str) -> Dict[str, object]:
    """Column names of a table. Call this before writing any query or naming any column."""
    if not (RAW / f"{table}.csv").exists():
        return {"error": f"Unknown table '{table}'. Call list_tables."}
    return {"table": table, "columns": list(_load(table)[0].keys())}


def profile_column(table: str, column: str) -> Dict[str, object]:
    """Null share, distinct count, min/max (numeric) and top values of one column."""
    schema = get_schema(table)
    if "error" in schema:
        return schema
    if column not in schema["columns"]:
        return {"error": f"Column '{column}' does not exist in {table}. Do not guess: check get_schema."}
    values = [r[column] for r in _load(table)]
    non_null = [v for v in values if v != ""]
    nums = []
    for v in non_null:
        try:
            nums.append(float(v))
        except ValueError:
            break
    out = {"table": table, "column": column, "rows": len(values), "null_pct": round(100 * (1 - len(non_null) / max(len(values), 1)), 2),
           "distinct": len(set(non_null)), "top": Counter(non_null).most_common(5)}
    if nums and len(nums) == len(non_null):
        out.update({"min": min(nums), "max": max(nums)})
    return out


def quality_check(table: str, key: str) -> Dict[str, object]:
    """Duplicate keys and null shares for all columns: the first checks a data engineer runs."""
    schema = get_schema(table)
    if "error" in schema:
        return schema
    rows = _load(table)
    keys = Counter(r.get(key) for r in rows)
    return {"table": table, "key": key, "duplicate_keys": sum(1 for c in keys.values() if c > 1),
            "null_pct": {c: round(100 * sum(r[c] == "" for r in rows) / len(rows), 2) for c in schema["columns"]}}
