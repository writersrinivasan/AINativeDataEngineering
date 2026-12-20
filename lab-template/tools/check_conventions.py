"""Enforce conventions/layers.yaml and basic contract hygiene. Run by `make check` and CI.

Conventions as configuration: the same YAML the agent reads is what fails the build.
"""
from __future__ import annotations

import ast
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    conv = yaml.safe_load((ROOT / "conventions/layers.yaml").read_text())
    table_re = re.compile(conv["naming"]["table"])
    col_re = re.compile(conv["naming"]["column"])
    col_exceptions = set(conv["naming"].get("column_exceptions", []))
    problems = []

    # 1. every TARGET_TABLE declared in pipelines/ follows the naming convention
    for py in sorted((ROOT / "pipelines").glob("*.py")):
        tree = ast.parse(py.read_text())
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "TARGET_TABLE" for t in node.targets):
                name = node.value.value if isinstance(node.value, ast.Constant) else None
                if not name or not table_re.match(name):
                    problems.append(f"{py.name}: TARGET_TABLE '{name}' does not match {table_re.pattern}")
            if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "CURATED_COLS" for t in node.targets):
                for elt in getattr(node.value, "elts", []):
                    if isinstance(elt, ast.Constant) and not col_re.match(elt.value) and elt.value not in col_exceptions:
                        problems.append(f"{py.name}: curated column '{elt.value}' does not match {col_re.pattern}")

    # 2. every contract has an owner, and every pii/phi column says how it is protected
    for c in sorted((ROOT / "contracts").glob("*.yaml")):
        doc = yaml.safe_load(c.read_text())
        for key in ("dataset", "owner", "columns"):
            if key not in doc:
                problems.append(f"{c.name}: missing '{key}'")
        for col in doc.get("columns", []):
            if col.get("classification") in ("pii", "phi") and not col.get("masking"):
                problems.append(f"{c.name}: column '{col['name']}' is {col['classification']} but has no masking rule")

    for p in problems:
        print("CONVENTION ", p)
    print("conventions OK" if not problems else f"{len(problems)} convention problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
