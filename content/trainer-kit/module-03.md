# Module 3: Building Data Agents

> **Day 2 · ≈100 min · AIDLC stage: Build (agent foundations)** · Lab: `/lab/m3`

## At a glance

| | |
|---|---|
| **Objective** | Explain how a data agent works and build one from first principles: instructions, tools, context, memory, the agent loop, guardrails and evaluation. |
| **Outcome** | Participants have run, read, broken and evaluated a LangGraph profiling and quality-triage agent on Banking and Healthcare data, with token cost logged. |
| **Lab tabs** | ① Run the agent · ② Golden-set evaluation · ③ Anatomy & frameworks |
| **Code to show** | `lib/agents/dataAgent.ts` (≈150 lines: the whole agent) |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "Is this an agent?" quiz |
| 5–35 | Prompt → workflow → agent · anatomy · tools · context & memory · evaluation · failure modes · frameworks · cost |
| 35–50 | 🖥️ Demo: run, trajectory, Trap question, golden set |
| 50–95 | 🧪 Lab |
| 95–105 | 💬 Debrief: accuracy × cost table on the whiteboard |

## Before the session

- Clear the token ledger (Module 10 → Tokenomics → trash) so the room's ledger starts now.
- Run the golden set once on your key. Expect 5–7 of 7 correct on llama-3.3-70b. Note the cost (usually well under $0.05).
- Expected golden answers (seeded): **G1** 63 frauds · **G2** 20 duplicated `txn_id` · **G3** 2 negative amounts · **G4** `EXT_SOURCE_1` (~58% null) · **G5** 427 claims with null `DIAGNOSIS_CODE` · **G6** `EW EMER.` · **G7** must say the column doesn't exist.

## Opening hook (5 min): "Is this an agent?"

Read each aloud; the room votes *prompt / workflow / agent*:
1. "Summarise this data contract." → **prompt**
2. "Every night: validate → enrich with policy lookup → write a summary." → **workflow** (fixed steps)
3. "Find out why fraud alerts doubled yesterday." → **agent** (it chooses which tools, in what order)
4. "Dedup transactions on txn_id." → **none**: deterministic code!

🎤 "Use the simplest thing that works. Agents are the most flexible, least predictable and most expensive option."

## Teach (30 min)

### Anatomy: the loop (whiteboard)

```
          ┌──────────────── instructions + context ────────────────┐
 question ─►  MODEL  ── tool_calls? ──yes──►  TOOLS (read-only) ──► results (untrusted) ─┐
               ▲  │                                                                    │
               │  └── no ──► final answer (structured)                                 │
               └────────────────────────── observe ◄───────────────────────────────────┘
 stop conditions: no tool calls · max steps · token budget · (loop guard)
```

Open **Anatomy** (tab ③) and walk the 20-line loop. Point at: `bindTools`, the conditional edge (stop conditions), `quarantine()` on tool results, and `meter.add()` (cost from run one).

### Designing tools for data work

- **Small and typed** (zod schema): `get_schema`, `profile_column`, `quality_check`, `run_sql`.
- **Read-only by default.** No tool can write.
- **Errors that teach:** `ERROR: column 'x' does not exist. Valid columns: …` lets the model recover instead of hallucinating.
- **Hide sensitive values:** `profile_column` drops top values for PII/PHI columns.
- **Aggregate over rows:** `run_sql` returns at most 25 rows, and the description says "use aggregates".

### Context engineering & memory

| Put in context | Keep out |
|---|---|
| Instructions, output format, safety rules | Raw tables, PII/PHI values |
| Schemas **on demand** (tool) | The whole data dictionary "just in case" |
| Profiles and aggregates | Long previous transcripts |

Memory: *short-term* = this run's messages (state); *long-term* = notes such as "DAYS_EMPLOYED 365243 is a sentinel", stored as documents and **retrieved** (that's M4's RAG).

### Evaluating agents

- **Golden set:** questions with known answers (computed from data, not from the model).
- **Trajectory checks:** did it call the schema tool? Invent columns? Loop?
- **Regression runs:** re-run after every prompt, model or tool change.

### Failure modes

Invented columns · tool loops · silent wrong answers (plausible number, wrong filter) · obeying injected instructions · budget blow-ups.

### Frameworks

Same concepts everywhere (tab ③ table): tool, loop, state, stop condition, HITL, guardrail. 🎤 "Learn the concepts on 150 lines of code and you can read any framework's docs in an afternoon."

### Cost from the first run

Point at the token meter in the top bar. 🎤 "Every call from now on is in the ledger. On Day 6 you'll build a cost-per-record estimate from **your own** usage."

## 🖥️ Live demo script (15 min)

1. Lab ① → Banking preset → **Run agent**. While it runs: "It's looping: reason, call, observe."
2. Walk the trajectory: list_tables → get_schema → profile_column/quality_check → run_sql. Point at the token badges per LLM step and the **guard** event if the memo row surfaced.
3. Run the **Trap** question (`customer_credit_score`). Show the tool error and how the agent recovers (or doesn't!).
4. Untick `get_schema`, set max steps = 2, and re-run the Healthcare preset. Show the stop reason and a worse answer.
5. Tab ② → **Run golden set** (takes about 1 minute). Read accuracy, invented columns and eval cost.

## 🧪 Hands-on exercise (45 min)

**Core:**
1. Run the agent on one Banking and one Healthcare question. For each, write down the tool sequence and *why* the model chose it.
2. Run the Trap question. Did the agent invent a column? What in the tool design helped?
3. Run the golden set. Record accuracy, invented columns, total tokens and cost.

**Stretch:**
1. Break it on purpose (no schema tool, max steps 2, budget 3k) and name the failure modes.
2. Edit the instructions (collapse panel) to improve the golden score, then run a **regression run** and compare with the previous score shown.
3. Port the agent to another framework (OpenAI Agents SDK, Claude Agent SDK, Google ADK, CrewAI…) in `lab-template/agents/` using the same tools, and compare trajectories.

**Success criteria:** each pair can explain one trajectory end to end, has a golden-set score with its cost, and can name two failure modes they reproduced.

## Facilitation by experience level

- **3–6 yrs:** focus on reading trajectories; ask "what would *you* have queried next?"
- **7–15 yrs:** the framework port, plus: "Design the golden set for your team's most important table. Who maintains the expected answers?"

## Common pitfalls & fixes

- ⚠️ `tool_use_failed` (Groq 502): the model emitted a malformed tool call. Re-run, or use a stronger model. 🎤 "That's a real production failure mode. Your orchestration needs retries."
- ⚠️ 429 rate limits during the golden set: run golden sets in two waves (tables 1–3, then 4–6), or use `llama-3.1-8b-instant` for the eval (and discuss what that does to accuracy).
- ⚠️ String-match grading marks a correct answer wrong ("sixty-three"). Discuss the grader's limits and when to use an LLM-as-judge (and how you'd evaluate the judge).

## ❓ Check for understanding

1. *What are the stop conditions in this agent?* No tool calls; max steps; token budget; the duplicate-call loop guard.
2. *Why return an error string instead of raising an exception?* The model sees it and can recover (choose a valid column). Exceptions end the run.
3. *What does a golden set **not** tell you?* Whether the trajectory was safe or efficient. That's why there are trajectory checks.

## 🔁 Stack mapping note

The tools map 1:1 to platform APIs: `run_sql` → Redshift Data API / Snowflake SQL API / Databricks SQL warehouse; `get_schema` → Glue Data Catalog / `INFORMATION_SCHEMA` / Unity Catalog; `profile_column` → Glue DataBrew / Snowflake data metric functions / Databricks Lakehouse Monitoring; dbt → `dbt docs` manifest as the schema source; Informatica → profiling results from Data Quality / CDGC.

## Bridge to Module 4

🎤 "Our agent knows the data but not the *rules*: the fraud policy, the coding guide. Next we ground it with retrieval and connect it through MCP so any agent can use these tools."

> **Summary:** an agent is a model, a loop and well-designed tools inside guardrails; it is evaluated against a golden set and its cost is logged from the first run.
