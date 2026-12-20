# Capstone: Build & Operate an Agentic Data Product

> **Runs across all 8 days · ≈9–10 h in total · AIDLC stage: all of them** · App: `/capstone`

## At a glance

| | |
|---|---|
| **Goal** | Each team runs the full AIDLC on one product in Banking or Healthcare (requirement → design → build → test → deploy → operate → evolve), then demos it against its canvas, SLAs and KPIs. |
| **Teams** | 3–5 people, mixed experience levels and stacks. Have at least one person with 7+ years in each team. |
| **Briefs** | **B1** Real-time fraud (PaySim) · **B2** Credit risk features (Home Credit) · **H1** Patient 360 / MPI (Synthea) · **H2** Readmission & clinical alerts (MIMIC-IV demo + Synthea) |
| **Rule** | Public, synthetic or de-identified data only. No production, personal or patient data, ever. |

## Session map

| Day | Session | What you do | Output |
|---|---|---|---|
| 1 | Briefing (30 min) | Form teams, assign briefs, explain the canvas, SLAs/KPIs and **the scoring rubric with its weights** | Team + brief chosen |
| 3 | Design workshop (60 min) | Canvas, spec, data contract, model, ADR (batch/stream/hybrid) | Design artefacts v1 |
| 4 | Checkpoint 1 (30 min) | 8 min per team: you review artefacts with the checkpoint questions below | Written feedback |
| 5 | Build sprint 1 (90 min) | Ingestion, transform, enrichment, multi-agent + human gate | Pipeline runs end to end |
| 7 | Build sprint 2 + deploy (90 min) | Tests + CI gate, dashboard, governance & cost checklist, deploy | Deployed product |
| 7 | Operate (45 min) | **You inject one incident and one change request** | Incident note + CR record |
| 8 | Finalization (60 min) | Fix, polish, rehearse | Demo ready |
| 8 | Reviews (90 min) | 10 min demo + 5 min Q&A per team, peer + trainer scoring | Scores + glow/grow feedback |

## Assigning briefs

- Aim for a **balance**: at least one Banking and one Healthcare team. With 4+ teams, run each brief at most twice.
- Match to the room: streaming-heavy engineers → B1/H2; MDM and warehouse people → H1; feature and ML-adjacent people → B2.
- Let teams choose, but steer if everyone picks B1 (they always want fraud).

## Day 1 briefing script (30 min)

1. 🎤 "By Day 8, you'll demo a data product you designed, built, tested, deployed, **broke** and fixed, with agents doing much of the work and you making the decisions."
2. Show `/capstone` → ① Briefs. Walk through one brief: pattern, data, agents, SLAs, KPIs.
3. Show the 8 deliverables. Stress the **incident note** and **change request record**: "Something will break on Day 7. That's planned."
4. Show ④ Review scoring: the 8 criteria and anchors. **Agree the weights with the client sponsor before Day 1**, and say them out loud now. (Typical client preference: double weight on *Agent safety & HITL* and *Quality* in regulated industries.)
5. Teams form and fill in the canvas header (② Canvas) before the end of Day 1.

## Deliverables

1. Canvas, spec and data contract
2. ADRs and data model (batch/stream/hybrid decision)
3. Agentic pipeline with tests and a CI gate
4. Agent design note: agents, tools, RAG sources, MCP servers, HITL gates
5. Governance, MDM and cost (token) checklist
6. Dashboard of outputs and operations
7. Incident note and change request record
8. Demo and peer review

Where it comes from in the course: canvas & DoD (M1) · threats & guardrails (M2) · golden set (M3) · RAG & MCP (M4) · spec & contract (M5) · ADR (M6) · pipelines (M7) · multi-agent + gate (M8) · tests, CI, runbook (M9) · MDM & cost (M10) · dashboard (M11).

## Checkpoint 1 (Day 4): questions to ask each team

Use 8 minutes per team. Write feedback on a sticky note or in the team's repo as an issue.

1. **Canvas:** "Read me one SLA. How will you *measure* it in the demo?" (Not measurable → rewrite now.)
2. **Spec:** "What does the spec say about duplicates, nulls and late data?" (If silent → M5 lint.)
3. **Contract:** "Which column is PII/PHI, and what happens to it at each layer?"
4. **ADR:** "What alternative did you reject, and what would make you revisit it?"
5. **Agents:** "Which step needs an LLM, and which is deterministic? Where is the human gate?"
6. **Risk:** "What's the worst thing an agent in your design could do? What stops it?"

🚩 Red flags: one giant "do everything" agent; LLM in the hot path of a 300 ms SLA; raw PHI in prompts; no human gate on a risky decision; no golden set planned.

## Operate: the incident catalogue (Day 7)

Inject **one** incident per team, after they deploy. Pick the one their design is least prepared for. Announce it as a realistic alert ("Fraud Ops: alert counts doubled since 14:00"), **not** as the root cause.

| Brief | Incident (what you change) | Signal they should see | Expected root cause & fix |
|---|---|---|---|
| B1 | Producer retries: re-send ~1% of events (`scripts/inject_duplicates.py`) | Alert count / volume jump | Missing idempotent dedup on `txn_id` → dedup in the consumer |
| B1 | Late events: delay step 30 by 3 steps | Hourly reconciliation gap | Watermark too tight → widen it or add a late-data path + batch correction |
| B1 | Memo injection at volume | Guardrail hits spike; auto-decisions change | Untrusted text reaching the model → quarantine, force review |
| B2 | DAYS_EMPLOYED sentinel (365243) not filtered | PSI alert on income stability | Sentinel → null rule missing from the contract |
| B2 | Bureau orphans dropped by inner join | Active credit counts fall | Join type → left join + orphan quarantine/report |
| B2 | CODE_GENDER appears in a feature view | Governance check fails | Protected attribute → CRF-02 exclusion test |
| H1 | New source sends DOB as DD-MM-YYYY | Duplicate rate jumps, review queue floods | Source-specific parsing in the contract |
| H1 | Match threshold lowered → twins auto-merged | False-merge rate SLA breach | Twins rule bypassed → restore + regression test with the twins pair |
| H1 | Names written to the agent trace | PHI scan of logs | Log masking; features-only prompts |
| H2 | Lactate arrives in mg/dL | Alert storm | Unit normalization in the contract |
| H2 | Elective admissions counted as readmissions | Readmission rate jump | Label definition (emergency only) |
| H2 | Discharge before admit | LOS negative / feature errors | Contract rule + quarantine |

### Change requests (one per team, after the incident)

| Brief | CRs (pick one) |
|---|---|
| B1 | New rule: CASH_OUT within 1 hour of TRANSFER to a new destination · Lower the escalation threshold 150k → 100k |
| B2 | Add ANNUITY_INCOME_RATIO feature · Exclude revolving loans from the scorecard population |
| H1 | Add CLAIMS as a third source with lower name priority · Support hyphenated surnames in blocking |
| H2 | Creatinine-trend alert (rise > 0.3 in 48h) · Exclude transfers from the readmission label |

🎤 What you're looking for: the CR goes **through the loop**: spec delta → AI draft → tests updated **first** → human review → decision recorded (ADR or CR record). Watch for teams that just ask the agent to "add the feature" and push.

The capstone app's tab ③ has a template for the incident note (signal, timeline, impact, root cause, fix, prevention) and the CR record, with an AI drafting helper. Teams must edit what it drafts; you'll ask about it in Q&A.

## Day 8 reviews

**Format:** 10 min demo + 5 min Q&A per team. Peer teams score with the same rubric (tab ④). You score too. Final = trainer score (or trainer 60% / peer 40% if the client wants peer weight; agree this beforehand).

**Demo structure to give teams:**
1. The canvas: problem, users, SLAs, KPIs (1 min)
2. Architecture + ADR in one slide (1 min)
3. Live run: ingest → agents → human gate → output (4 min)
4. Quality: tests + CI gate catching a seeded defect (1 min)
5. The incident and the CR (2 min)
6. Results against SLAs/KPIs, cost per record (1 min)

**Rubric (1–5; anchors on the app's ④ tab):**

| Criterion | 1 | 3 | 5 |
|---|---|---|---|
| Canvas & requirements | Canvas missing or generic | Complete; some SLAs not measurable | Measurable SLAs/KPIs; demo scored against them |
| AIDLC discipline | AI output accepted unreviewed | Reviews happened but not recorded | Every stage has recorded decisions & ADRs with alternatives |
| Agent design | One big prompt, no eval | Sensible tools; eval informal | Single-purpose agents, cited RAG, governed MCP, golden set + regression |
| Agent safety & HITL | Write access / raw PHI in prompts | Masking + gate, gaps in audit | Red-teamed, masked, gated, full audit trail |
| Quality | No tests | Unit tests only | Pyramid incl. contract & golden tests; CI blocks bad merges |
| Operations | Incident not diagnosed | Fixed, weak note | Detected via signals, runbook followed, CR through the loop |
| Economics & governance | No cost data | Cost measured, no control | Cost/record measured, ≥1 control applied with evidence |
| Insight & communication | Figures unverified | Some figures reconciled | All key figures reconciled; clear story; useful peer feedback |

**Q&A questions that separate a 3 from a 5:**
- "Show me the audit record for one human decision."
- "Which golden-set case failed most recently, and what did you change?"
- "Reconcile this KPI tile for me now."
- "What did the AI draft for your incident note that you changed?"
- "What does one record cost, and what lever did you pull?"

**Feedback:** each team gets one 🌟 glow and one 🌱 grow from you and from one peer team. Export from tab ④ (Markdown) and send to the sponsor.

## Facilitation tips

- **Time-box hard.** Build sprints overrun; the incident must happen on Day 7.
- **Rotate the "driver"** every 30 minutes so juniors get the keyboard.
- **Don't fix things for teams.** Ask: "What does your trace say? What would the runbook say?"
- Teams without a working local stack can do the whole capstone on the lab app + `lab-template/`. Score the *discipline*, not the stack.

> **Summary:** the capstone is graded on how well each team followed the AIDLC, not on the amount of code.
