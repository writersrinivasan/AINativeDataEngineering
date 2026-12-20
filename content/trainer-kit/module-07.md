# Module 7: Building Data Pipelines: Batch & Streaming

> **Day 4 · ≈150 min (longest build lab) · AIDLC stage: Build** · Lab: `/lab/m7` + `lab-template/`

## At a glance

| | |
|---|---|
| **Objective** | Plan first, then build batch and streaming ingestion, transformation and orchestration with agents, and keep the result documented and traceable. |
| **Outcome** | An approved build plan; a batch pipeline that is idempotent (same hash on re-run); a streaming replay with windows, a watermark and late data; reconciliation of the two. |
| **Lab tabs** | ① Plan first · ② Batch pipeline · ③ Streaming replay · ④ Reconcile |
| **Reference code** | `lab-template/pipelines/batch_paysim.py`, `stream_replay.py` |

## Timing plan

| Min | Activity |
|---|---|
| 0–20 | Teach: plan-then-build · batch & streaming concepts · enrichment via RAG/MCP · idempotency, checkpoints, backfills · logging, lineage · subagents |
| 20–35 | 🖥️ Demo: plan → approve; append ×2 vs overwrite ×2; stream with late data |
| *break* | |
| 35–110 | 🧪 Lab: lab app, then the same in `lab-template/` with the coding agent |
| 110–130 | 🧪 Stretch: reconcile + backfill |
| 130–145 | 💬 Debrief: "show me your run log and second-run hash" |

## Teach (20 min)

### Plan-then-build

```
Ask for a PLAN → review (small steps? test per step? idempotent? PII in logs? sandbox only?) → APPROVE → build step 1 → test → commit → step 2…
```

🎤 "The plan is the cheapest artefact to review. Reviewing 400 lines of PySpark you didn't ask for is the most expensive."

The lab locks the **Run** buttons until a plan is approved, the same as a team rule. Participants can generate the plan here or **paste the plan their own coding agent produced**.

### Batch

Ingest raw → validate against the contract (reject to quarantine, never drop silently) → dedup on the key → transform (features) → enrich → publish curated (tokenized ids).

### Streaming

- Replay PaySim **by step** (1 step = 1 hour): event time = `step`.
- **Micro-batches**, **tumbling windows**, **watermark** = max event time − allowed lateness.
- Late data: accepted if within the watermark, else dropped or sent to a late-data path.
- Idempotent consumer: dedup on `txn_id` (producer retries happen).

### Orchestration, idempotency, checkpoints, backfills

- **Idempotent** = re-running gives the same result. Overwrite partitions (or MERGE on keys); never blind-append.
- **Checkpoints**: streaming offsets and state; in batch, a high-water mark.
- **Backfill**: recompute a range of partitions, and prove the others didn't change.

### Logging, lineage, documentation

Each run logs: inputs, rejects per rule, dedup count, outputs, output hash, duration, code version. Lineage: source → layer → target.

### Subagents for data work

Use subagents for **independent review** (a "contract reviewer" subagent that only reads the contract and the diff) and for **parallel** tasks (one writes tests while another writes the transform). Each gets narrow context and tools.

## 🖥️ Live demo script (15 min)

1. Tab ① → **Generate plan** → read 2 steps → **Approve plan**.
2. Tab ② → **Append** mode → Run → Run again. Point at target rows (doubled), duplicates, and a changed hash.
3. **Reset**, switch to **Overwrite partitions** → Run → Run again → same hash ✓. 🎤 "This is idempotency, and you can see it."
4. Backfill steps 10–12 → only those partitions are rewritten (hash unchanged when the input is unchanged).
5. Tab ③ → late events 20%, watermark 0 → Play → watch *late dropped* rise. Watermark 2 → reset → fewer drops, later results.

## 🧪 Hands-on exercise (75 + 20 min)

**Core (lab app, 25 min):**
1. Generate (or paste) and approve a plan.
2. Run batch twice in APPEND, then twice in OVERWRITE; explain the row counts and hashes.
3. Replay the stream with 10% and 30% late data at watermarks 0 and 2; record late-dropped counts.

**Core (lab-template with your coding agent, 50 min):**
4. Give your agent the approved plan and have it implement `pipelines/batch_paysim.py` step by step (it exists as a reference; ask it to extend it, e.g. add the hourly aggregate). It must run `make check` after each step.
5. Run the pipeline twice; show the run log and identical output.

**Stretch:**
1. Tab ④: reconcile batch vs streaming per hour and explain **every** difference.
2. Make the streaming path apply the same contract as batch, and watch the diffs shrink.
3. Add an enrichment step that calls the MCP `search_policies` tool (or RAG) to tag FAP-07 escalations.

**Answer key: reconciliation differences:** (1) late events beyond the watermark are dropped in streaming; (2) streaming doesn't apply the null-balance contract rule while batch rejects those 20 rows, so the paths have inconsistent contracts; (3) hours the replay hasn't reached yet. System of record for regulatory numbers = batch; SLA for alerts = streaming. That is the hybrid ADR.

## Facilitation by experience level

- **3–6 yrs:** make sure they can say what idempotent means and show the hash proof.
- **7–15 yrs:** exactly-once vs at-least-once + idempotent sinks; state store sizing; backfill strategy with streaming state.

## Common pitfalls & fixes

- ⚠️ *PySpark won't start (Java).* `java -version` must show 17 (or 11); set `JAVA_HOME`. Use the lab app while fixing it.
- ⚠️ *The agent writes the whole pipeline in one go.* Stop it, and point back to the plan: "Step 1 only, then tests."
- ⚠️ *Laptop memory with full PaySim.* Use the 200k sample (`scripts/sample_paysim.py`).

## ❓ Check for understanding

1. *How do you prove a pipeline is idempotent?* Run it twice on the same input and compare output hashes or row-level checksums.
2. *What does the watermark trade off?* Completeness (waiting for late data) against latency and state size.
3. *Why must rejected rows go to quarantine?* Silent drops break reconciliation and hide upstream problems; quarantine is auditable.

## 🔁 Stack mapping note

| | Batch idempotency | Streaming |
|---|---|---|
| **Databricks** | `MERGE INTO` / `replaceWhere` on Delta | Structured Streaming + checkpoints + `withWatermark`, `dropDuplicates` |
| **AWS** | Glue job bookmarks; overwrite S3 partitions; Redshift `MERGE` | Kinesis/MSK + Glue streaming or Managed Flink |
| **Snowflake** | `MERGE`, `INSERT OVERWRITE`; Tasks | Snowpipe Streaming + Dynamic Tables (target lag) |
| **dbt** | Incremental models with `unique_key` + `merge` strategy; `--full-refresh` for backfills | n/a (pair with streaming ingest) |
| **Informatica** | Update strategy / upsert targets; parameterized backfill workflows | CDC + streaming ingestion |

## Bridge to Module 8

🎤 "Our stream now produces alerts. Tomorrow: who looks at them? Several agents, and a human with the final say."

> **Summary:** pipelines are built from an approved plan, can be re-run safely, serve both batch and streaming paths and leave logs, lineage and documentation behind.
