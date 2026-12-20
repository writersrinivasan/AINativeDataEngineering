# Tough Questions (and Good Answers)

> Experienced data engineers will push back, and they should. Answer honestly, concede what is true, and bring it back to evidence. Never oversell.

## Scepticism about AI

**"This is hype. My PySpark is better than what the agent writes."**
> Probably true for your best code. The question is the other 70%: boilerplate, tests, docs, profiling, migrations. And the agent doesn't replace your judgement; the AIDLC loop puts you at the review and decision steps. Let's measure it: in the M7 lab, time yourself with and without the agent, and count the defects the tests catch.

**"How much faster does this really make us?"**
> It depends on the task, and studies disagree. Some show large gains on well-scoped tasks and others show slowdowns for experts in familiar codebases. Don't trust a number from me or a vendor. Measure your own team (lead time, rework, defects escaped) with a pilot. M10's ledger gives you the cost side.

**"The model hallucinates. How can we use it in banking or healthcare?"**
> We design for that: retrieval with citations (M4), deterministic tools for facts (M3), golden-set evals (M3), human gates on any risky decision (M8), and reconciliation of every figure (M11). The model drafts; checks and people decide.

**"Won't this de-skill junior engineers?"**
> It can, if juniors accept output they can't review. That's why the course makes them *explain* the agent's trajectory and *seed defects* their tests must catch. Reviewing is a skill we train deliberately.

## Security, privacy and compliance

**"Can we send our data to Groq / OpenAI / anyone?"**
> Not by default, and not in this course: we use synthetic data only. In production, it's a decision for your security, privacy and legal teams: approved vendor, data processing agreement, data residency, retention, and for US health data a BAA. Many teams use models inside their cloud boundary (Bedrock, Azure OpenAI, Vertex, Databricks/Snowflake-hosted models) for this reason.

**"What stops an agent dropping a table?"**
> Least privilege first: a read-only role, not a prompt asking nicely. Then a guard (M2's strict SQL guard: parse, allowlist, single statement), an MCP server that only exposes read tools (M4), hooks that block commands (lab-template `hooks/guard_sql.py`), and human approval for any write. Defence in depth: prompts are the weakest layer.

**"Is prompt injection a real risk in a data pipeline?"**
> Yes. Any free-text field (memos, clinical notes, ticket text, web data) can carry instructions. M2 and M8 show a memo that tries to clear a fraud alert. Treat data as data: quarantine tags, an injection detector, no tools that act on the result without policy checks, and human review when it trips.

**"What about the EU AI Act / model risk management / HIPAA?"**
> Important, and outside what I should advise on. That's why Module 10 has an SME slot. What engineering can do: audit trails, documented agent versions, human oversight, data minimisation, and evaluation evidence, which every regime asks for in some form.

**"Who is accountable when the agent gets it wrong?"**
> A named person, always. The agent has an owner, a version and an audit trail; the decision has a reviewer. "The AI did it" is not an answer a regulator accepts, and our designs never need it.

## Architecture and engineering

**"Why LangGraph? We use [X]."**
> The concepts transfer: state, nodes, tools, interrupts, checkpoints. LangGraph makes them visible, which is good for teaching. In your stack you might use Bedrock Agents, Databricks Agent Framework, Snowflake Cortex Agents, the Claude/OpenAI agent SDKs or plain code. The course is tool-agnostic on purpose; see the stack mapping notes in each module.

**"Why not one agent for everything?"**
> A single agent with good tools is often the right answer (M8). Split only for different permissions, parallel work or independent review. More agents mean more tokens, more failure modes and harder debugging.

**"Isn't BM25 outdated? Everyone uses vectors."**
> For policy lookups with exact terms (codes, thresholds, policy ids), BM25 is strong and explainable. In production, hybrid (BM25 + vectors) with a reranker usually wins. We used BM25 so you can see *why* a chunk matched.

**"Why not fine-tune a model on our data instead of RAG?"**
> For facts that change (policies, thresholds), retrieval is easier to update, cite and audit. Fine-tuning is for style or format, or narrow tasks at scale. It also bakes data into weights, which is a governance problem for regulated data.

**"MCP sounds like another integration standard that'll die."**
> Maybe. But it's broadly adopted across coding agents and IDEs today, and the underlying idea (one governed tool server, many clients) survives even if the protocol changes. Build your tools so they don't depend on the transport.

**"How do you test something non-deterministic?"**
> Test the deterministic parts normally. For the model parts: golden sets with checkable expectations (tool used, citation present, number correct, refusal when it should), run on every change, with thresholds rather than exact matches. Also track scores over time (M9).

## Cost

**"What will this cost at our volume?"**
> Use M10's calculator with *your* numbers: records per day × share that needs an LLM × calls per record × tokens per call × price. The biggest lever is not calling the model for cases deterministic logic can decide. Check current prices on the vendor's page; they change often.

**"Our team's usage bill tripled last month."**
> Usual causes: agent loops re-sending large tool results, no step or budget limits, big models for small tasks, no caching. Log tokens per feature (as the app's ledger does), set budgets, route to smaller models.

## When you don't know

> "I don't know. Let's find out." Then either test it live in the lab app, or write it on the parking-lot board and answer the next morning. Seniors respect that far more than a confident guess.
