"""Contract tests: the curated output of the real pipeline must satisfy contracts/bank_transactions.contract.yaml."""
from pathlib import Path

import yaml

from pipelines import batch_paysim
from tests.conftest import ROOT, require_raw
from tools.contract_check import check, load_rows


def _run(tmp_path: Path, **kw):
    args = ["--input", str(require_raw("transactions.csv")), "--target", str(tmp_path / "cur"),
            "--quarantine", str(tmp_path / "q"), "--log", str(tmp_path / "runs.jsonl")]
    for k, v in kw.items():
        args += [f"--{k}", str(v)]
    return batch_paysim.main(args)


def test_curated_satisfies_contract(tmp_path):
    _run(tmp_path)
    contract = yaml.safe_load((ROOT / "contracts/bank_transactions.contract.yaml").read_text())
    res = check(load_rows(tmp_path / "cur"), contract, layer="curated")
    assert res["failures"] == []


def test_raw_violates_contract_so_the_pipeline_matters():
    contract = yaml.safe_load((ROOT / "contracts/bank_transactions.contract.yaml").read_text())
    res = check(load_rows(require_raw("transactions.csv")), contract, layer="raw")
    assert any("duplicate" in f for f in res["failures"])


def test_reconciliation_input_equals_written_plus_rejected_plus_deduped(tmp_path):
    log = _run(tmp_path)
    assert log["input"] == log["written"] + sum(log["rejected"].values()) + log["deduped"]
