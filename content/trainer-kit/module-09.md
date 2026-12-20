# Module 9: Test, Validate, Operate and Evolve

> **Day 6 · ≈95 min · AIDLC stage: Test, validate, review, operate and evolve** · Lab: `/lab/m9`

## At a glance

| | |
|---|---|
| **Objective** | Design a data test pyramid, review agent-written changes against automated gates, operate a data product with observability and runbooks, and evolve existing pipelines safely. |
| **Outcome** | A detection matrix (defect × test layer), a classified characterization diff of a legacy job, a CI gate in the team repo, and a runbook step for a drift signal. |
| **Lab tabs** | ① Seed a defect · test pyramid · CI gate · ② Legacy job: characterization tests · ③ Observability & runbook |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "All green, still wrong" |
| 5–30 | Pyramid · meaningful tests · PR review + CI gates · observability for data and agents · incidents and runbooks · evolving legacy |
| 30–40 | 🖥️ Demo: seed D3; record the snapshot for the legacy job |
| 40–90 | 🧪 Lab |
| 90–100 | 💬 Debrief: the detection matrix on the whiteboard |

## Opening hook (5 min)

> 🎤 "An agent opens PR #42: *'Speed up feature pipeline'*. Unit tests: green. Linter: green. Coverage: up 4%. It removed the dedup step." Seed **D3** in the lab and show unit tests passing while contract and data-quality tests fail.

## Teach (25 min)

### The data test pyramid

```
            ▲  Golden / snapshot tests (agents, RAG, aggregates): few, broad
           ▲▲  Data-quality tests on real data (reconciliation, distributions)
          ▲▲▲  Contract tests (schema, nullability, uniqueness, ranges)
         ▲▲▲▲  Unit tests on small fixtures (logic): many, fast
```

Agents and RAG get **golden-set tests** (M3) at the top: same idea, different subject.

### Generating meaningful tests

AI writes tests fast, and many of them are **wishful**: they assert what the code does, not what it should do. A meaningful test:
- comes from the **contract or spec** (not the implementation)
- fails when the defect is seeded (check this: **seed defects** on purpose; it's cheap mutation testing)
- uses fixtures with edge cases (nulls, duplicates, negative amounts, CASH_OUT)

### PR review with agents + CI gates

- **CI gate** = required checks: unit + contract + data-quality + golden. Merge is blocked if any fail.
- **Reviewer agent** comments on the diff against the contract and the DoD; a **person** approves.
- 🎤 "CI checks what you thought to test. Review checks intent: why did 'speed up' remove dedup?"

### Observability for data and for agents

| Data | Agents |
|---|---|
| Freshness, volume, schema changes | Latency per step, tool errors |
| Distribution drift (PSI) | Tokens per run/decision, cost |
| Contract rejects | Golden-set score over time, refusal and escalation rates |

### Incidents, runbooks, change requests

Detect (signal) → triage (runbook) → mitigate → communicate → root cause → **change request** for the fix through the AIDLC loop.

### Evolving existing pipelines

1. **Reverse-engineer**: have the agent explain the legacy job; verify the explanation against data.
2. **Characterization tests**: pin *current* behaviour (even the weird parts).
3. **Incremental migration**: change one behaviour at a time, each as a recorded decision.

## 🖥️ Live demo script (10 min)

1. Tab ① → **D3 Dedup step removed** → unit tests ✓, contract ✗ (txn_id unique), data quality ✗ (reconciliation), snapshot ✗ → CI gate **BLOCKED**. Record it in the matrix.
2. Tab ② → read the legacy code aloud (drops DENIED, R69 for unknown codes, truncates cents > 1000, 4-char payer).
3. **Record legacy snapshot** → see the diffs from the AI refactor → classify one as an "intended fix (needs CR)" and one as a "regression".

## 🧪 Hands-on exercise (50 min)

**Core:**
1. Seed D1–D5 one by one; fill in the detection matrix.
2. Record the legacy snapshot; classify **every** difference, with a one-line justification.
3. Tab ③: pick the runbook step for the PSI value and the anomalous hours.

**Stretch:**
1. Write one new test that would catch the defect that only one layer catches (e.g. a unit fixture with CASH_OUT for D5).
2. In `lab-template/`, ask your coding agent to generate tests for `legacy/claims_nightly.py`. Are they characterization tests or wishful tests? Compare with `tests/test_legacy_characterization.py`.
3. Add or verify the CI gate in `lab-template/.github/workflows/ci.yml` and make it block on contract failures.

**Answer key: detection matrix:**

| Defect | Unit | Contract | Data quality | Snapshot |
|---|---|---|---|---|
| D1 off-by-one hour | 🟥 | 🟥 (hour ≥ 1) | ⬜ | 🟥 |
| D2 nulls → 0 | 🟥 | ⬜ | ⬜ | 🟥 (aggregates change) |
| D3 dedup removed | ⬜ | 🟥 | 🟥 | 🟥 |
| D4 amount / 1000 | ⬜ | ⬜ | 🟥 (max) | 🟥 |
| D5 'CASH-OUT' typo | ⬜ | ⬜ | 🟥 (fraud invariant) | ⬜ |

(D2's snapshot may or may not change depending on the null rows' hours. Have participants verify rather than trust this table, which is the lesson in miniature.)

**Legacy diffs:** DENIED claims now included · unknown local code R69 → null · cents kept above 1000 · payer full name. All four could be relied on downstream (finance reconciliations, payer files), so each needs a change request with business sign-off, or the refactor must preserve the behaviour.

## Facilitation by experience level

- **3–6 yrs:** focus on *why* a layer missed a defect.
- **7–15 yrs:** bring a real legacy job (Informatica mapping, stored procedure). How would you characterize it at scale? (Golden input/output datasets, row-level checksums, a shadow run.)

## Common pitfalls & fixes

- ⚠️ *"Snapshots catch everything, why bother with the rest?"* Snapshots say *that* something changed, not *why* or whether it's wrong. They are brittle to legitimate change.
- ⚠️ *Agent-generated tests that pass on buggy code.* Seed the defect and show they still pass.

## ❓ Check for understanding

1. *What's a characterization test?* A test that pins current behaviour (not intended behaviour) so any change becomes visible and deliberate.
2. *What should a CI gate for agent-written data code include?* Unit + contract + data-quality + golden or regression checks, plus human approval.
3. *Name two agent observability signals.* Tokens per decision and golden-set score over time (also tool error rate, latency, escalation rate).

## 🔁 Stack mapping note

Tests: pytest + chispa (PySpark) · dbt tests and unit tests · DLT expectations / Lakehouse Monitoring (Databricks) · Glue Data Quality + CloudWatch (AWS) · data metric functions + alerts (Snowflake) · Informatica DQ scorecards. CI: GitHub Actions / GitLab CI / Azure DevOps running the same `make check`.

## Bridge to Module 10

🎤 "Tests keep the pipeline correct. Next: keep it **governed** (ownership, master data) and **affordable** (tokens)."

> **Summary:** AI-written code and tests are trusted only after automated checks and human review, failures are found through observability and handled with a runbook, and an existing system is covered by tests before it is changed.
