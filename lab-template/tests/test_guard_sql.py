"""The guardrail hook is code, so it gets tests like any other code."""
import json
import subprocess
import sys

import pytest

from tests.conftest import ROOT

HOOK = ROOT / "hooks" / "guard_sql.py"


def run_hook(tool_input):
    payload = json.dumps({"tool_name": "Bash", "tool_input": tool_input})
    return subprocess.run([sys.executable, str(HOOK)], input=payload, capture_output=True, text=True)


@pytest.mark.parametrize("sql", ["DROP TABLE transactions", "delete from claims where 1=1", "UPDATE patients SET SSN = NULL",
                                 "insert into t values (1)", "TRUNCATE TABLE claims_archive", "create or replace table t as select 1",
                                 "GRANT SELECT ON t TO PUBLIC", "MERGE INTO t USING s ON t.id = s.id"])
def test_blocks_write_sql(sql):
    res = run_hook({"command": f'duckdb -c "{sql}"'})
    assert res.returncode == 2 and "guard_sql" in res.stderr


@pytest.mark.parametrize("cmd", ['duckdb -c "SELECT type, count(*) FROM transactions GROUP BY 1"',
                                 'git commit -m "update docs and drop old notes"', "pytest -q"])
def test_allows_reads_and_ordinary_commands(cmd):
    assert run_hook({"command": cmd}).returncode == 0


def test_blocks_mcp_tool_input_too():
    res = run_hook({"sql": "DROP VIEW curated.bank_txn_step"})
    assert res.returncode == 2
