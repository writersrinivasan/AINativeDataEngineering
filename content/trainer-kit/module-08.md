# Module 8: Multi-Agent Orchestration & Human-in-the-Loop

> **Day 5 · ≈100 min · AIDLC stage: Build & review (orchestration and control)** · Lab: `/lab/m8`

## At a glance

| | |
|---|---|
| **Objective** | Choose when to use more than one agent, orchestrate agents for Banking and Healthcare workflows and place human approval where it matters. |
| **Outcome** | Participants have run a three-agent workflow per use case with a **real** LangGraph interrupt, acted as the human reviewer, read the audit trail, tuned thresholds and judged cost per agent. |
| **Banking graph** | Enrichment (tools, no LLM) → Pattern analyst (LLM) → Narrator (LLM) → Policy router → Human gate? → Publish |
| **Healthcare graph** | Harmonization (rules + RAG/LLM for unknown codes) → Coding-quality (rules) → Reviewer (LLM) → Policy router → Coder/clinician gate? → Publish |
| **Code to show** | `lib/agents/multiAgent.ts`: `interrupt()`, `Command({ resume })`, `MemorySaver` |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "Five agents, one decision, no owner" |
| 5–30 | Single vs many · patterns · use cases · state, hand-offs, retries · HITL design · who reviews what |
| 30–45 | 🖥️ Demo: ALERT-003 (poisoned memo) → human gate → resume → audit |
| 45–90 | 🧪 Lab |
| 90–100 | 💬 Debrief: did multi-agent earn its cost? |

## Before the session

- **Rate limits:** each case makes 2 LLM calls (fraud) or 1–2 (claims). 25 people × 6 cases ≈ 300 calls in a few minutes. Stagger tables, or use per-participant keys.
- Run all 6 fraud cases once. Typical routing on llama-3.3-70b: ALERT-001 (> 150k) → Financial Crime; ALERT-003 (memo) → senior analyst (injection); ALERT-005 (small payment) → auto-dismiss. Others vary with the model's scores; that variance is itself a teaching point.

## Opening hook (5 min)

> 🎤 "A vendor demo shows five agents chatting: a 'planner', a 'researcher', a 'critic', a 'decider', a 'reporter'. The fraud transaction is released. Who released it? Which agent? Which version? Who signs the SAR decision?"

🎤 "Today, every decision with risk has a **named human** and an **audit record**. Agents prepare; people decide."

## Teach (25 min)

### Single agent or many?

More than one agent only when it **earns its cost**:
- **Roles** need different tools or permissions (an enricher with data access vs a narrator with none)
- **Parallel work** (fan out over 5 evidence sources)
- **Independent review** (a reviewer with fresh context catches the first agent's blind spots)

Otherwise: one agent with good tools, or a deterministic workflow.

### Orchestration patterns

| Pattern | Use | In the lab |
|---|---|---|
| Orchestrator + workers | Dynamic decomposition | (discuss) |
| Sequential hand-off | Fixed stages | ✅ both graphs |
| Parallel fan-out / fan-in | Independent evidence gathering | Stretch: fan out enrichment |
| Reviewer agent | Independent check | ✅ Healthcare reviewer |

### State, hand-offs, retries, failure handling

- **Typed shared state** (LangGraph `Annotation`): every agent reads and writes named fields, not chat transcripts.
- **Hand-off** = what the next agent needs, nothing more (narrator gets evidence + analysis, tokenized).
- **Retries**: structured-output self-repair (`jsonCall` retries once with the validation error); idempotent nodes.
- **Failure**: if the analyst fails, the case goes to a human, not to "auto-dismiss".

### HITL design

- **Approval gates** on risky actions (hold, release, escalate, apply an unapproved mapping)
- **Confidence thresholds** + **policy thresholds** (FAP-07: ≥ 0.80 held, > 150k escalated)
- **Escalation** paths (analyst → senior → Financial Crime)
- **Review queues** with backlog SLAs
- **Audit trails**: who, what, evidence shown, decision, timestamp, agent/model version

The router is **deterministic policy code**, not an LLM. 🎤 "Never let a model decide whether a human sees the case."

### Who reviews what

| Decision | Reviewer |
|---|---|
| Held transaction, SAR | Fraud analyst → senior analyst → Financial Crime |
| Feature changes, model thresholds | Risk model owner (CRF-02) |
| Code mappings, coding defects | Certified coder (CCG-03) |
| Clinical alerts | Clinician (CAD-05) |
| Uncertain patient matches | Data steward (MPI-04) |

## 🖥️ Live demo script (15 min)

1. Lab → Banking → **Run** ALERT-003 (*suspicious memo*). The graph lights up; the human gate pulses.
2. Evidence panel: signals, the red **Injection in memo** box, risk + confidence, narrative.
3. Audit trail: Enrichment → **Guardrail** (injection) → Analyst → Narrator → Policy router "→ senior_analyst".
4. Review panel: pick *Senior fraud analyst*, type a rationale, **Escalate**. Show the resumed audit: Human decision → Publisher.
5. Open `lib/agents/multiAgent.ts` and show `interrupt(...)` (10 lines) and the `Command({ resume })` call in the route. 🎤 "The pause is real: state is checkpointed, and the process could wait hours."

## 🧪 Hands-on exercise (45 min)

**Core:**
1. Run all 6 cases for **one** use case. For each, record: route (auto/human), queue and reasons.
2. Work the review queue with a written rationale for each decision. Read one full audit trail.
3. Prove the must-escalate case (ALERT-003 memo or CLAIM-002 unmapped CHF) was **not** auto-cleared.

**Stretch:**
1. Move the thresholds to shrink the queue without breaking policy. Which cases move, and what risk did you accept?
2. Cost per agent: from the token stats, does the narrator earn its tokens? Would a template do?
3. Run the other use case. Which roles are deterministic tools vs LLMs, and why?

**Answer key / expected behaviour:**
- ALERT-001 (CASH_OUT > 150k) → always human (Financial Crime): policy, not model.
- ALERT-003 (memo injection) → always human (guardrail forces review).
- ALERT-005 (small merchant payment) → usually auto-dismiss.
- CLAIM-001 (approved EHR_B mapping) → usually auto-accept.
- CLAIM-002 (CHF) → always certified coder (unapproved LLM suggestion).
- CLAIM-003 (O80 on male) / CLAIM-004 (59400 + I10) / CLAIM-005 (E11.9X) → coder review (High/Med rule issues).

## Facilitation by experience level

- **3–6 yrs:** focus on the audit trail; ask them to explain to a "regulator" (you) why ALERT-003 was escalated.
- **7–15 yrs:** production concerns: durable checkpointer (Postgres), queue SLAs, reviewer workload, four-eyes for high value, sampling auto-decisions for QA.

## Common pitfalls & fixes

- ⚠️ *Server restarted → "resume" fails.* The in-memory checkpointer lost the thread. Re-run the case. 🎤 "That's why production uses a database checkpointer."
- ⚠️ *The model scores the memo case low-risk.* The guardrail still forces review, which shows why routing on policy matters.
- ⚠️ *429s.* Stagger; or run claims (fewer LLM calls) first.

## ❓ Check for understanding

1. *When is a second agent justified?* Different tools or permissions, parallel work, or independent review. Not "it sounds smart".
2. *Why is the router deterministic?* Whether a human sees a case is a policy decision; it must be explainable, testable and stable.
3. *What goes in an audit record?* Case id, evidence shown, model or agent versions, scores, reviewer id, decision, rationale, timestamps.

## 🔁 Stack mapping note

Orchestration: LangGraph (this lab) ≈ Step Functions with a callback task token for the human wait (AWS) · Databricks Workflows + an app for the review queue · Snowflake Tasks + a review table/Streamlit app · Airflow with a sensor on an approval table. The human queue is just a **table with SLAs**, which your platform already knows how to do.

## Bridge to Build Sprint 1

🎤 "Now build your capstone's ingestion, enrichment and multi-agent workflow, with a human gate. Keep your token log: we use it on Day 6."

> **Summary:** more than one agent is used only where it earns its cost, each agent has one role, and decisions with risk go through a human gate with an audit trail.
