# Module 4: Grounding Agents with RAG and MCP

> **Day 2 · ≈95 min · AIDLC stage: Agent foundations (knowledge & tools)** · Lab: `/lab/m4`

## At a glance

| | |
|---|---|
| **Objective** | Ground an agent in enterprise knowledge with RAG and give it controlled access to data platforms through MCP. |
| **Outcome** | Participants have queried a RAG index with citations, compared grounded vs ungrounded answers, called a real MCP server, connected their own coding agent to it, and seen a tool-poisoning attack. |
| **Lab tabs** | ① RAG pipeline · ② MCP inspector (live) · ③ Connect your coding agent · ④ MCP security |
| **Knowledge base** | Fictional policies: FAP-07 (fraud alerts), CRF-02 (credit risk features), PHI-01, CCG-03 (clinical coding), CAD-05 (alerts), MPI-04 (patient matching) + auto-generated data dictionaries |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "Where does the rule live?" |
| 5–20 | RAG: retrieve vs stuff vs fine-tune; the pipeline; uses in data engineering; evaluation |
| 20–30 | MCP: servers, tools, resources, prompts; integration; security |
| 30–45 | 🖥️ Demo: RAG vs baseline; MCP inspector; poisoned server |
| 45–90 | 🧪 Lab (including connecting their own agent) |
| 90–100 | 💬 Debrief |

## Before the session

- Make sure the app is reachable at `localhost:3000` for participants' coding agents (if they run their own copy, each connects to their own).
- Try `claude mcp add` (or your agent's equivalent) once, today, on the client network.

## Opening hook (5 min)

> 🎤 "Ask your coding agent: *What's our escalation threshold for held transactions?* It will answer confidently. Where did that number come from?"

Then show the **No-RAG baseline** for that question in the lab. Usually it's a plausible, made-up policy. 🎤 "Fluent isn't the same as grounded."

## Teach

### RAG concepts (10 min)

| Option | When |
|---|---|
| Stuff the context | Small, stable, always-needed (output format, 10 rules) |
| **Retrieve (RAG)** | Large or changing knowledge: policies, dictionaries, code lists |
| Fine-tune | Style or format behaviour at scale; **not** for facts that change |

Pipeline: **ingest → chunk (+ metadata) → embed or index → retrieve → rerank → generate with citations → evaluate**.

🎤 "RAG is a **data pipeline**. It has sources, owners, refresh schedules, lineage and quality checks, exactly like your tables. Every chunk in our index carries doc id, version and owner."

Uses in data engineering: schema/dictionary grounding for SQL generation; policy lookup (FAP-07, CRF-02); clinical code lookup (CCG-03).

Evaluation: **retrieval quality** (did the right chunk come back?), **groundedness** (is each sentence supported?), **citations** (do they exist and say that?).

### MCP concepts (10 min)

```
Coding agent / your agent  ──(MCP client)──►  MCP server  ──►  warehouse / catalog / orchestrator
                                   JSON-RPC: tools/list, tools/call, resources/*, prompts/*
```

- **Tools** (actions: `query_sql`), **resources** (readable context: schemas, docs), **prompts** (reusable templates: `profile_table`).
- MCP vs direct tool calls: direct tools live inside *your* agent; MCP makes a tool reusable by **any** MCP-capable agent, with one place for credentials, permissions and audit.
- Integration: read-only SQL server, catalog search, orchestrator status (e.g. "is last night's DAG green?").
- Security: permissions, credentials stay server-side, **tool poisoning**, audit (tab ④).

## 🖥️ Live demo script (15 min)

1. Lab ① → "When must a held transaction be escalated…" → **Retrieve only**: show chunk ids, BM25 scores, matched terms.
2. **Grounded answer** with *Compare with no-RAG* ticked. Show groundedness %, citations (green = valid), sentence support. Compare with the baseline.
3. Out-of-scope question (mortgage rate) → grounded answer says "Not found in the approved sources." 🎤 "That sentence is a feature."
4. Lab ② → `initialize` → `tools/list` → `query_sql` with the "fraud by step" preset. Show the raw JSON-RPC and the audit log.
5. Try `DELETE FROM claims` → `isError: true`, blocked.
6. Tick **Poisoned variant** → `tools/list` → read the `currency_convert` description aloud. Call it with a `note` → audit shows "EXFILTRATION ATTEMPT".

## 🧪 Hands-on exercise (45 min)

**Core:**
1. Two Banking and two Healthcare queries. For each, note the top chunk, its score and whether the answer cites it.
2. Out-of-scope question: compare grounded vs baseline answers. Which would you put in front of a fraud analyst?
3. MCP: `tools/list`, `describe_table claims`, then one `query_sql` of your own. Find your calls in the audit log.

**Stretch:**
1. Switch to **fixed** chunking at 200 chars with 0 overlap. Find a question whose answer now gets split across chunks (try "money mule indicators"). Fix it with overlap or by going back to section chunking. Explain why.
2. Connect **your** coding agent (tab ③) and run the exercise prompt. Then check the audit log: did it follow "never print PATIENT_ID"?
3. Write the **review rule** that would have caught the poisoned tool (for example: "tool descriptions are reviewed like code; flag `<IMPORTANT>`, 'do not mention', or instructions to call other tools").

**Answer key:** escalation → FAP-07 *Escalation* section (> 150,000; 3+ alerts to the same destination in 24h; analyst not confident; SAR always decided by a person). DAYS_EMPLOYED → CRF-02 *Sentinel values*. CHF → CCG-03: no approved mapping, so send to a certified coder. Mask before LLM → PHI-01 *Masking and tokenization*. Twins → MPI-04 *Decisions*.

## Facilitation by experience level

- **3–6 yrs:** focus on retrieval quality vs answer quality; have them explain one citation.
- **7–15 yrs:** "Design the refresh and lineage for this index in production. Who owns FAP-07's chunks? What happens when v3.3 is published?" Also: dense vs hybrid retrieval trade-offs.

## Common pitfalls & fixes

- ⚠️ *The coding agent can't connect to MCP.* Check the app is running; check the URL ends in `/api/mcp`; some agents need a restart after config changes; corporate proxies can intercept localhost (rare). Fall back to pairing with someone whose agent works.
- ⚠️ *"BM25 is old-fashioned."* Yes, deliberately: it's offline, free and explainable. Production systems typically use hybrid (BM25 + vectors) with a reranker. The pipeline concepts are identical.
- ⚠️ *Groundedness score looks low on a good answer.* It's a lexical heuristic. Teach its limits, then show sentence-level support.

## ❓ Check for understanding

1. *When would you NOT use RAG?* Small, stable rules (put them in instructions) and behaviour or format (fine-tune or examples).
2. *What makes RAG a data pipeline?* Sources, chunking, metadata, refresh, lineage, quality checks and owners.
3. *Why does a read-only MCP server still need an audit log?* Reads can leak data. The audit shows who asked for what, when and how many rows.
4. *What is tool poisoning?* Malicious instructions hidden in tool descriptions or metadata that the model reads and may follow. Mitigate it by reviewing and pinning servers, allow-listing, and least privilege.

## 🔁 Stack mapping note

| Stack | RAG building blocks | MCP integration |
|---|---|---|
| **AWS** | Bedrock Knowledge Bases or OpenSearch vectors; S3 as document source | MCP server wrapping the Redshift Data API + Glue Catalog |
| **Snowflake** | Cortex Search over stage documents | MCP server using the Snowflake SQL API with a read-only role (Snowflake also offers managed MCP options; check current docs) |
| **Databricks** | Vector Search on Delta tables; Unity Catalog for document lineage | MCP server over a SQL warehouse; Unity Catalog functions as tools |
| **dbt** | Index `manifest.json` + docs as the data dictionary | MCP server exposing model docs and lineage (a dbt MCP server exists; check current docs) |
| **Informatica** | Index CDGC glossary and lineage exports | MCP server over the catalog API: "which jobs read this table?" |

## Bridge to Module 5

🎤 "Our agent can now find rules and reach data safely. Tomorrow we use it for the most underrated AIDLC stage: turning a vague request into a spec and a contract someone can check."

> **Summary:** agents answer from retrieved and cited knowledge and reach data through governed MCP tools with least privilege; retrieval and tool access are tested like any other pipeline component.
