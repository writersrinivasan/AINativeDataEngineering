# Environment, datasets & the lab app

## The lab app (this Next.js app)

```bash
# Node.js 20+ (tested on Node 24)
npm install
npm run smoke        # offline checks of agents, HITL graphs, RAG, SQL guard, MDM (no API key needed)
npm run dev          # http://localhost:3000   (development)
npm run build && npm start   # production mode: steadier for a full training day
npm run answer-key   # prints every expected number used in the answer keys
```

**BYOK (bring your own key):** each participant clicks **Add Groq key** in the top bar. The key is stored only in their browser's localStorage and is sent on each request in the `x-groq-key` header; the server uses it for that request only and never stores or logs it.

**Trainer fallback key:** for demos you can put `GROQ_API_KEY=gsk_...` in `.env.local`. It is used when no browser key is present. **Never** do this on a shared or deployed server, because everyone would spend your key.

**Models:** default `llama-3.3-70b-versatile` (reliable tool calling). Use **Test & fetch models** in the key dialog to list what the key can access. If Groq retires a model, pick another from that list; nothing is hard-wired.

### Architecture (for the curious participant)

```
Browser (React)  ──fetch + x-groq-key──►  Next.js route handlers (Node)
                                            ├─ /api/agent        LangGraph StateGraph: agent ⇄ tools (M3/M4)
                                            ├─ /api/multiagent   LangGraph graphs + interrupt() + MemorySaver (M8)
                                            ├─ /api/assistant    Course Copilot agent (kit + policies + SQL tools)
                                            ├─ /api/rag          BM25 retrieval + grounded answers (M4)
                                            ├─ /api/mcp          REAL MCP server (Streamable HTTP) (M4)
                                            ├─ /api/redteam      guarded vs unguarded agent (M2)
                                            ├─ /api/generate     spec, ADR, plan, chart, MDM adjudication, incident
                                            └─ /api/sql          read-only SQL sandbox (alasql, in memory)
lib/data/datasets.ts → seeded synthetic PaySim, Home Credit, Synthea, claims, MIMIC-demo-shaped data
```

> **HITL state note:** Module 8 keeps paused graphs in an in-memory checkpointer. That's fine for a training server; a restart loses paused cases. In production you would use a database-backed checkpointer (Postgres or Redis). That makes a good discussion point.

### Swapping the LLM provider (if Groq is not approved)

All model construction happens in `lib/llm.ts → getLLM()`. To use another provider, install its LangChain package (for example `@langchain/openai` for an OpenAI-compatible gateway, `@langchain/anthropic` or `@langchain/google-genai`) and return that chat model instead of `ChatGroq`. The agents only need `.invoke()` and `.bindTools()`.

## Connecting coding agents to the lab MCP server

The app hosts a real MCP server at `http://localhost:3000/api/mcp` (read-only tools: `list_tables`, `describe_table`, `query_sql`, `search_policies`, plus the prompt `profile_table`).

| Agent | Config |
|---|---|
| Claude Code | `claude mcp add --transport http aidlc-lab http://localhost:3000/api/mcp` or a project `.mcp.json` |
| GitHub Copilot (VS Code) | `.vscode/mcp.json` → `{"servers":{"aidlc-lab":{"type":"http","url":"http://localhost:3000/api/mcp"}}}` |
| Gemini CLI | `.gemini/settings.json` → `{"mcpServers":{"aidlc-lab":{"httpUrl":"http://localhost:3000/api/mcp"}}}` |

Config formats change between versions. If one fails, check the agent's current MCP docs, then fall back to the Python **stdio** server in `lab-template/mcp/`.

## Reference lab track (`lab-template/`)

A small PySpark + DuckDB project that mirrors the labs, for participants who want to do it "for real" with their coding agent.

```bash
cd lab-template
python3 -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-ci.txt                       # pytest + pyyaml: pipelines (python engine), contracts, tests
python scripts/export_lab_samples.py                     # same seeded data as the app (CSVs are already in data/raw/)
make check                                               # lint + conventions + contracts + 33 tests
pip install -r requirements.txt                          # optional: DuckDB + MCP SDK (Python 3.10+), PySpark (Java 17/11)
```

Only the MCP server needs Python 3.10+, and only the `--engine spark` option needs Java. Everything else runs on any Python 3.9+, so laptops without Java can still do every exercise.

| Path | What it is | Module |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` | Portable agent context | M1 |
| `conventions/*.yaml`, `contracts/*.yaml` | Conventions and data contracts as configuration | M1, M5 |
| `hooks/guard_sql.py`, `.claude/settings.json` | Deterministic guardrail hook | M2 |
| `mcp/readonly_sql_server.py` | Starter MCP server (FastMCP + DuckDB, read-only) | M4 |
| `pipelines/transforms.py`, `batch_paysim.py`, `stream_replay.py` | Batch (python or PySpark engine) and streaming replay reference pipelines | M7 |
| `legacy/claims_nightly.py` + `tests/test_legacy_characterization.py` | Legacy job and characterization tests | M9 |
| `tests/`, `.github/workflows/ci.yml` | Test pyramid and CI gate | M9 |
| `scripts/export_lab_samples.py`, `sample_paysim.py`, `inject_duplicates.py` | Dataset preparation and incident injection | Pre-course, Capstone |
| `agents/`, `.claude/agents/dq-reviewer.md` | Framework-neutral agent tools + golden set; reviewer subagent | M3, M9 |
| `docs/adr/`, `docs/definition_of_done.md` | Decision records and DoD | M1, M6 |

## Deploying the app for the room (optional)

- **Simplest:** each participant runs it locally (they have Node for the coding agents anyway).
- **Shared instance:** `npm run build && npm start` on one VM inside the client network. BYOK still applies: each browser sends its own key. A single long-running Node process keeps the M8 in-memory checkpointer working.
- **Serverless hosting** (for example Vercel) works for everything **except** pausing and resuming M8 cases across different server instances. Use a VM for training.
- **Corporate SSL inspection:** set `NODE_EXTRA_CA_CERTS=/path/to/corp-ca.pem` before `npm start`.
