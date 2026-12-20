# Module 6: Data Architecture & Modeling: Batch vs Streaming

> **Day 3 · ≈80 min · AIDLC stage: Design** · Lab: `/lab/m6`

## At a glance

| | |
|---|---|
| **Objective** | Compare batch, streaming and hybrid architectures for a use case, record the choice in an ADR and design a model that follows agreed conventions. |
| **Outcome** | Each pair has scored one Banking and one Healthcare use case, reviewed a flawed AI design with the checklist, and produced an edited ADR. |
| **Lab tabs** | ① Decision matrix · ② Reference architecture & modeling · ③ Review an AI design · ④ Write the ADR |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "Streaming because it's modern" |
| 5–25 | Drivers · use cases · hybrid · where agents belong · reference architecture · modeling · ADRs · review checklist |
| 25–35 | 🖥️ Demo: fraud on the matrix; flawed B1 design; ADR draft |
| 35–75 | 🧪 Lab |
| 75–85 | 💬 Debrief: the hybrid argument |

## Opening hook (5 min)

Show the **B1 flawed design** (tab ③), line 6: *"Decision: streaming, because it is modern."* 🎤 "We've all seen this ADR. Today you'll write the one that survives an audit."

## Teach (20 min)

### Five drivers (plus one)

Latency · volume · correctness/reconciliation · cost · complexity (team maturity) · **history/back-testing**.

### Use cases (from the plan)

| Batch | Streaming |
|---|---|
| Credit risk features (B2) | Real-time fraud scoring (B1 hot path) |
| Regulatory reporting | Patient-event alerts (H2) |
| Claims reconciliation | |

**Hybrid:** batch for history, features and back-testing; streaming for the hot path. Most real fraud and alerting systems land here.

### Where agents belong

```
BUILD & REVIEW TIME   ✅ generate code, tests, specs; review PRs; investigate DQ failures
HOT PATH (ms)         ❌ no LLM in the synchronous scoring path (latency, cost, non-determinism)
OFF THE HOT PATH      ✅ async alert triage, case narratives, evidence summaries (M8)
```

🎤 "If your 300 ms SLA path calls an LLM, you don't have an architecture. You have a hope."

### Platform-neutral reference architecture (tab ②)

Raw → cleaned → curated (+ streaming hot path, orchestration, quality, catalog and masking), mapped to Spark, Databricks, AWS Glue + Redshift, Snowflake, dbt and Informatica. Ask your **stack experts** to correct the table for their platform.

### Modeling

| Model | Best for | Watch out |
|---|---|---|
| Dimensional (star, SCD2) | BI, KPIs (M11) | Late-arriving dimensions |
| Data vault | Many sources, audit, MDM (H1) | Query complexity: add marts on top |
| Wide/feature table | ML features (B2, H2) | **Point-in-time correctness**, leakage |

Keys, history and partitioning: business keys vs surrogate keys; SCD2 for customer and patient attributes; partition by event date or step.

### ADRs + design review checklist

ADR sections: context · drivers · options (with pros/cons) · decision · consequences · where agents run · platform mapping · checklist result. The 12-item checklist is in tab ③.

## 🖥️ Live demo script (10 min)

1. Tab ① → *Real-time fraud scoring (B1)* → recommendation **hybrid**. Drag *History/back-testing* to 1 → streaming wins. 🎤 "What did we just assume away?"
2. Tab ③ → B1 design → mark 3 checklist fails live → **Reveal answer key** (8 seeded flaws).
3. Tab ④ → **Draft ADR with AI** → **Edit** → change one sentence. 🎤 "An ADR is a human decision; the AI only drafts it."

## 🧪 Hands-on exercise (40 min)

**Core:**
1. Score one Banking and one Healthcare use case. Change at least two drivers from the default and justify each change.
2. Review the B1 **or** H2 flawed design with the checklist; find at least 5 flaws, each with a fix.
3. Generate an ADR, then edit it until you'd sign it. Download it.

**Stretch:**
1. Find the driver values where fraud flips from hybrid to pure streaming. Is that realistic?
2. Correct the reference-architecture row for your stack.
3. Choose dimensional, vault or wide-table modeling for your capstone, with keys, history and partitions.

**Answer key: B1 flaws:** LLM on the hot path · agent blocks payments autonomously (violates FAP-07) · PII in a wide curated table · no idempotency/dedup · late data silently dropped · agent decisions used as labels (leakage and feedback loop) · no partitioning · an ADR with no drivers or alternatives.
**H2 flaws:** LLM decides paging (CAD-05 says rules + clinician) · direct identifiers in prompts and tables (PHI-01) · wrong readmission definition (electives/transfers) · target leakage · agent auto-fixes data (should quarantine) · no back-test or point-in-time path.

## Facilitation by experience level

- **3–6 yrs:** ensure they can explain watermarks and why reconciliation is hard in streaming.
- **7–15 yrs:** ask them to argue *against* the matrix ("what does this heuristic miss?" Answers: org skills, existing platform, vendor lock-in, data residency).

## Common pitfalls & fixes

- ⚠️ *Matrix treated as an oracle.* Say it every time: it's a heuristic to make drivers explicit.
- ⚠️ *Platform debates eat the time.* Park them: "The pattern follows the use case, not the tool."

## ❓ Check for understanding

1. *Why is fraud usually hybrid?* Streaming meets the scoring SLA; batch provides history, features and back-testing, and is the system of record for reconciliation.
2. *Where should an LLM run in a real-time fraud system?* Off the hot path: async triage and narratives, plus build and review time.
3. *What makes an ADR reviewable?* Explicit drivers, alternatives with trade-offs, consequences, and a checklist result.

## 🔁 Stack mapping note

See tab ② for the layer-by-layer table. Streaming specifics: Spark Structured Streaming / Databricks · Kinesis or MSK + Glue streaming / Flink · Snowpipe Streaming + Dynamic Tables · dbt is batch-first (incremental models; pair it with a streaming ingest) · Informatica CDC / streaming ingestion.

## Bridge to Module 7 (tomorrow)

🎤 "Tomorrow you build exactly what your ADR says, starting with a plan the agent must get approved."

> **Summary:** the design is a recorded decision, with its alternatives, that a reviewer can check against a checklist; the processing pattern follows the use case, not the tool.
