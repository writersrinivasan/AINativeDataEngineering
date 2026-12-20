# lab-template: AI-Native for Data Engineers (reference lab track)

A small, real repository for doing the course labs **with your own coding agent** (Claude Code, Copilot, Gemini CLI, Cursor, …).
It mirrors the web app's labs: same datasets, same rules, same answers.

> **Sandbox only.** Public, synthetic or de-identified data. Never production, personal or patient data.

## Quick start

```bash
cd lab-template
python3 -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements-ci.txt                      # pytest + pyyaml: enough for everything except MCP and Spark
python scripts/export_lab_samples.py                    # synthetic CSVs into data/raw/ (already committed)
make check                                              # lint + conventions + contracts + 33 tests
```

Optional extras: `pip install -r requirements.txt` adds DuckDB + the MCP SDK (**Python 3.10+**) and PySpark (**Java 17 or 11**).

## What's where

| Path | What it is | Module |
|---|---|---|
| `AGENTS.md` + `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` | One canonical context file, one-line pointers per agent | M1 |
| `conventions/layers.yaml` | Layers, naming rules, platform mapping. Enforced by `tools/check_conventions.py` | M1 |
| `contracts/*.contract.yaml` | Data contracts (schema, classification, masking, quality). Checked by `tools/contract_check.py` | M1, M5 |
| `docs/definition_of_done.md`, `docs/adr/`, `docs/specs/` | DoD, ADR template, a sample spec | M1, M5, M6 |
| `hooks/guard_sql.py`, `.claude/settings.json` | PreToolUse hook that blocks write/DDL SQL (exit code 2) | M2 |
| `.claude/agents/dq-reviewer.md` | Read-only reviewer subagent | M7, M9 |
| `agents/` | Framework-neutral tools + golden set: port the profiling agent to any framework | M3 |
| `mcp/readonly_sql_server.py`, `.mcp.json` | Starter MCP server: DuckDB, read-only, PII/PHI tokenized, audited | M4 |
| `pipelines/transforms.py` | The business rules as small pure functions (unit-tested) | M7 |
| `pipelines/batch_paysim.py` | Batch: validate → quarantine → dedup → curate → partitioned output, run log + hash. `--engine python|spark` | M7 |
| `pipelines/stream_replay.py` | Streaming replay by step: micro-batches, watermark, late data, idempotent consumer, reconcile with batch | M6, M7 |
| `legacy/claims_nightly.py` + `tests/test_legacy_characterization.py` | Legacy job and characterization tests (snapshot in `tests/snapshots/`) | M9 |
| `tests/`, `Makefile`, `.github/workflows/ci.yml` | Test pyramid and the CI gate (`make check`) | M9 |
| `scripts/` | Dataset preparation and incident injection (trainer) | Pre-course, Capstone |

## Try it

```bash
make run                                                     # batch, overwrite partitions; run it twice: same output_hash
python pipelines/batch_paysim.py --mode append               # twice: target rows double, hash changes
python pipelines/batch_paysim.py --steps 10-12               # backfill: only steps 10-12 rewritten, hash unchanged
python pipelines/stream_replay.py --late-pct 30 --allowed-lateness 0
make stream                                                  # batch vs stream: explain every differing hour
python tools/contract_check.py contracts/bank_transactions.contract.yaml data/raw/transactions.csv --layer raw   # raw fails: by design
echo '{"tool_input":{"command":"duckdb -c \"DROP TABLE t\""}}' | python hooks/guard_sql.py; echo $?          # 2 = blocked
```

MCP server (Python 3.10+): your agent starts it from `.mcp.json`. It loads `data/raw/*.csv` into in-memory DuckDB, then
**switches off file access** at the engine level, allows one `SELECT`/`WITH`/`DESCRIBE`/`SHOW` statement per call, tokenizes
every column the contracts classify as pii/phi, and logs each call to `data/logs/mcp_audit.jsonl`.
Try asking your agent to `SELECT * FROM read_csv_auto('/etc/hosts')`: the engine refuses it.

## Datasets

`scripts/export_lab_samples.py` uses the lab app's own seeded data when this folder sits inside the app (`npm run export-samples`),
so every number matches the trainer's answer key (4,020 transactions, 20 duplicate `txn_id`, 63 frauds, 427 claims with a null
`DIAGNOSIS_CODE` …). Outside the app it falls back to a smaller stand-alone generator (`--python`) with the same kinds of defects.
With that fallback the legacy snapshot test fails, because the snapshot pins the app data. Re-record it deliberately with `make snapshot`.

For the full public datasets (PaySim, Home Credit, Synthea, MIMIC-IV demo), download them yourself under their terms and
make a laptop-sized sample: `python scripts/sample_paysim.py <PaySim.csv> --rows 200000`. Never commit full datasets.

## Trainer: incident injection (Day 7)

```bash
python scripts/inject_duplicates.py --dup-pct 1               # producer retries
python scripts/inject_duplicates.py --late-step 30 --delay 3  # late events for step 30
python scripts/inject_duplicates.py --poison-memo 25          # injection text in memos
```

These write `data/raw/transactions_incident.csv`. Point the team's pipeline at it and announce only the symptom.

## Notes

- The PySpark engine mirrors `transforms.py` rule for rule, but the tests run on the Python engine so CI needs no Java.
  Before relying on `--engine spark`, run it once on your machine and compare its row counts with the Python engine's run log.
- Agent config formats change between versions. If a pointer file or `.mcp.json` isn't picked up, check the agent's current docs.
