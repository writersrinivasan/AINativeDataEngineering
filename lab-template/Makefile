# `make check` is the gate: agents run it before saying "done", and CI runs the same target.
PY ?= python3

.PHONY: check lint conventions contracts test data run stream snapshot clean

check: lint conventions contracts test

lint:            ## syntax check every Python file
	$(PY) -m compileall -q pipelines legacy tools hooks mcp agents scripts tests

conventions:     ## conventions/layers.yaml + contract hygiene
	$(PY) tools/check_conventions.py

contracts:       ## run the pipeline into a temp folder and validate the curated output
	@rm -rf .check && $(PY) pipelines/batch_paysim.py --target .check/cur --quarantine .check/q --log .check/runs.jsonl > /dev/null
	$(PY) tools/contract_check.py contracts/bank_transactions.contract.yaml .check/cur --layer curated
	@rm -rf .check

test:
	$(PY) -m pytest -q

data:            ## put the teaching datasets into data/raw/
	$(PY) scripts/export_lab_samples.py

run:             ## batch pipeline, idempotent overwrite
	$(PY) pipelines/batch_paysim.py

stream:          ## streaming replay + reconciliation with batch
	$(PY) pipelines/stream_replay.py --reconcile

snapshot:        ## re-record the legacy characterization snapshot (a deliberate decision!)
	RECORD_SNAPSHOT=1 $(PY) -m pytest -q tests/test_legacy_characterization.py

clean:
	rm -rf data/curated/* data/quarantine data/logs .check .pytest_cache
