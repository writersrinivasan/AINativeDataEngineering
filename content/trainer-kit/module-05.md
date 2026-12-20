# Module 5: Discover, Define and Specify

> **Day 3 · ≈80 min · AIDLC stage: Discover, define, specify** · Lab: `/lab/m5`

## At a glance

| | |
|---|---|
| **Objective** | Turn a request into a reviewed requirement, canvas, specification and data contract, starting from real-world data. |
| **Outcome** | Each pair exports a reviewed spec with a decision record: every AI-drafted item accepted, changed or rejected with a reason. |
| **Lab flow** | Pick request → deterministic profile → AI drafts canvas, spec and contract → automated spec lint → item-by-item human review → export |
| **Requests** | R1 fraud alert latency · R2 risk model features · R3 patient record linkage · R4 readmission & alerts |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "the 1-minute requirement" |
| 5–25 | Request → requirement · profiling with the agent · canvas, SLAs, KPIs · specs, acceptance criteria, contracts · reviewing AI-written specs |
| 25–35 | 🖥️ Demo: R1 end to end |
| 35–75 | 🧪 Lab |
| 75–85 | 💬 Debrief: "what only a human caught" |

## Before the session

- Run R1 and R3 once; note which lint checks fail on today's model (often: invented derived columns, under-classified PII, vague criteria).
- Print or share a blank **data product canvas** (Capstone page ② has the fields).

## Opening hook (5 min)

> 🎤 Read R1 aloud: *"We need alerts on risky transfers within 1 minute, with fewer false positives than the current rule."* Ask: "What's 'risky'? One minute from what: transaction time, or ingestion? Fewer false positives measured how, and over what period?"

🎤 "That sentence would take an agent 30 seconds to 'implement'. It would take you three weeks to find out it built the wrong thing."

## Teach (20 min)

### From request to requirement

| Request words | Requirement question | Becomes |
|---|---|---|
| "within 1 minute" | p50 or p99? From which timestamp? | SLA: alert p99 ≤ 60 s from txn event time |
| "fewer false positives" | Baseline? Measured how? | KPI: precision ≥ 30% at recall ≥ 70% on a back-test |
| "risky transfers" | Which types? Which signals? | Scope: TRANSFER + CASH_OUT (fraud only occurs there in PaySim) |
| "analysts must see why" | What evidence? | Output: reason codes + evidence fields in the alert |

### Profile first, with the agent from M3/M4

Profile **before** the spec: nulls, skew, class imbalance, duplicates, identifiers. 🎤 "The data tells you which requirements are impossible. A 1.6% fraud rate means accuracy is a useless KPI."

### Canvas, SLAs, KPIs

Problem · users · decisions supported · inputs · outputs · SLAs · KPIs · risks. SLAs are promises about the **product** (freshness, latency, availability); KPIs measure **value** (fraud $ prevented, analyst minutes).

### Specs, acceptance criteria, contracts

- Acceptance criteria are **testable**: they contain a number and a measurement method.
- The data contract: schema, nullability, classification, quality rules, freshness, owner.
- 🎤 "The contract is the spec that CI can read."

### Reviewing AI-written specs

What AI drafts get wrong, in order of frequency:
1. Invented or derived columns presented as existing
2. Under-classified sensitive fields
3. Vague, untestable criteria ("ensure high quality")
4. Plausible but wrong business meaning (wrong owner, wrong latency anchor)
5. Missing negative requirements ("must never auto-block")

Items 1–3 can be **linted** (the lab does this). Items 4–5 need a **person**.

## 🖥️ Live demo script (10 min)

1. Lab → **R1 Fraud alert latency** → read the profile tiles: 20 duplicate `txn_id`, fraud ≈ 1.6%, identifiers `nameOrig`/`nameDest`.
2. **AI drafts canvas + spec + contract**: walk the canvas quickly.
3. Spec lint: read each failed check aloud.
4. Review three items live: accept one, change one ("anchor latency on event time"), reject one (an invented column). Show that export stays locked until everything has a decision.

## 🧪 Hands-on exercise (40 min)

**Core:**
1. Each pair takes a different request (spread R1–R4 across the room).
2. Read the profile; write down 3 facts that constrain the requirement.
3. Draft with AI, read the lint, then review **every** item with a reason. Export the decision record.

**Stretch:**
1. Find one acceptance criterion that sounds right but is untestable, and rewrite it.
2. Add a contract rule that would have caught one injected defect (for example "`txn_id` unique" or "`DIAGNOSIS_CODE` matches `^[A-Z][0-9]{2}[0-9A-Z]{0,4}$`").
3. Write your own request from your day job (sanitized) and repeat.

**Answer key: facts from the profile:**
- R1 PaySim: fraud 63/4,020 ≈ 1.57%; 20 duplicate keys; 20 null balances; 2 negative amounts; free-text memo is untrusted.
- R2 Home Credit: TARGET ≈ 7.9%; `DAYS_EMPLOYED` sentinel 365243 in 257 rows; `EXT_SOURCE_1` ~58% null; `CODE_GENDER` is protected (CRF-02 excludes it from features).
- R3 Patients: 441 records from 3 sources, ~40 duplicate people; nearly every column is PHI.
- R4 Admissions: readmission ≈ 11.3%; impossible age 212; one discharge before admit; ~93 distinct patients.

## Facilitation by experience level

- **3–6 yrs:** coach on making criteria measurable.
- **7–15 yrs:** ask them to play the *business owner* for another pair and reject vague SLAs.

## Common pitfalls & fixes

- ⚠️ *"The AI draft is good, I accepted everything."* Ask them to defend one item to the room, with evidence from the profile.
- ⚠️ *JSON/structured output failure.* The route retries once automatically; if it still fails, re-run or switch model. 🎤 "Structured output is a contract with the model, and contracts get validated."

## ❓ Check for understanding

1. *Why profile before specifying?* The data constrains what is achievable (imbalance, nulls, identifiers) and exposes quality rules you'll need.
2. *SLA vs KPI?* An SLA is the product's operational promise; a KPI measures the business value delivered.
3. *Which AI spec errors can be linted automatically?* Invented columns, classification mismatches, non-numeric criteria and SLAs, a missing owner.

## 🔁 Stack mapping note

Contracts map to dbt model contracts + tests, Databricks DLT expectations, Snowflake data metric functions and tags, AWS Glue Data Quality (DQDL rules), and Informatica Data Quality rule specifications. **Keep the YAML contract as the source and generate the platform rules from it.**

## Bridge to Module 6

🎤 "We know *what* to build and how we'll check it. Next: *how*. Batch, streaming or both, and where the agents go."

> **Summary:** a request becomes a requirement, a canvas and a contract that can be checked, and the AI draft is reviewed by a person before it is accepted.
