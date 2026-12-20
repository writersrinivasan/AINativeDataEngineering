# Troubleshooting & Fallbacks

> Keep this page open on your second screen. Every live demo in this course has a fallback.

## 1. What works without a Groq key?

Most of the course still runs if keys, network or rate limits fail. Plan for that.

| Area | Works with **no key** | Needs a key (LLM) |
|---|---|---|
| Home, Trainer kit, Datasets explorer | ✅ all | — |
| M1 Foundations | ✅ templates, calibration, DoD builder, MCP preview | — |
| M2 Threats & guardrails | ✅ SQL guard (naive/strict), masking, injection detector | Red-team *model answers* (unguarded vs guarded) |
| M3 Agent anatomy | ✅ anatomy, golden-set definitions | Running the agent + golden-set regression |
| M4 RAG & MCP | ✅ **retrieval** (BM25 hits, chunking), **live MCP inspector**, configs, tool-poisoning demo | Generated answers + no-RAG baseline |
| M5 Discover & specify | ✅ requests, profiling, spec lint, item review | AI spec draft |
| M6 Batch vs streaming | ✅ decision matrix, reference architecture, flawed designs, checklist | AI ADR draft |
| M7 Pipelines | ✅ **paste a plan** to unlock; batch, backfill, hash, stream replay, reconcile | AI plan draft |
| M8 Multi-agent + HITL | ✅ graph view, settings only | Running cases (analyst/narrator/reviewer are LLMs) |
| M9 Test & operate | ✅ **entire lab** | — |
| M10 Governance, MDM, tokens | ✅ ER scoring, steward queue, golden records, tokenomics calculator, checklist | AI adjudicator |
| M11 Dashboards | ✅ both dashboards, reconcile, fixes | AI chart generator |
| Capstone | ✅ briefs, canvas, review scoring | AI drafting helper |
| Course Copilot (chat) | — | ✅ needs key |
| `/api/mcp` for Claude Code / Cursor / VS Code | ✅ no LLM involved | — |

🎤 Fallback line: "The model is the least interesting part of this step. Let's look at what the system around it does." Then use the no-key parts, and show screenshots of your pre-run output from the dress rehearsal (take them; see the pre-course checklist).

## 2. Groq / LLM errors

| Symptom | Cause | Fix |
|---|---|---|
| "No Groq API key" (401 NO_KEY) | Key not set in this browser | 🔑 button top-right → paste key. Keys are per browser (localStorage). |
| 401 invalid key | Typo, revoked, wrong account | Re-create at console.groq.com → API Keys. |
| **429 rate limit** | Free-tier limits per key (requests/min and tokens/min or per day) | Stagger tables; participants use their **own** keys; switch to `llama-3.1-8b-instant` for exercises; wait 60 s. |
| "tool_use_failed" | The model produced malformed tool-call JSON | Re-run; use `llama-3.3-70b-versatile` (most reliable for tools); shorten the question. |
| Model not found / decommissioned | Groq retired the model | Key dialog → **Load models** → pick a current one. Update `lib/pricing.ts` defaults after the course. |
| Agent stops with "max steps" | Loop or vague question | That's the guard working; discuss it (M3), then ask a more specific question. |
| Answers vary between runs | Sampling, model differences | Expected; that's why we have golden sets. |
| Slow responses | Provider load | Use the 8B model for demos; pre-run long ones. |

Corporate network: if `api.groq.com` is blocked, set `GROQ_API_KEY` on a server outside the proxy (e.g. a Vercel deployment) and have participants use that URL. Clear it with the client's security team first; see the environment setup page.

## 3. App / server issues

| Symptom | Fix |
|---|---|
| `npm install` fails behind a proxy | `npm config set proxy …` / `https-proxy`; or install on a hotspot and copy `node_modules`. |
| Port 3000 in use | `npm run dev -- -p 3100` |
| Page blank or 500 after editing code | Check the terminal; `rm -rf .next && npm run dev`. |
| M8 "resume" fails / case vanished | The dev server restarted and the in-memory checkpointer lost the thread. Re-run the case (teaching point: production uses a durable checkpointer). |
| Token meter empty | It's per browser; participants on a different browser start fresh. |
| MCP client can't connect | URL must be `http://localhost:3000/api/mcp` (or your deployed URL); restart the client after editing its config; check `/lab/m4` → inspector works first. |
| Deployed app times out on long agent runs | Hosting function time limit; routes set `maxDuration = 60`. Raise it on your plan, or keep runs short. |

Health check before each day:

```bash
npm run smoke        # 17 offline checks (no key needed): guardrails, RAG, agent loop, HITL, MDM
npx tsc --noEmit     # types
```

## 4. Participant laptop issues (lab-template / Python track)

| Symptom | Fix |
|---|---|
| PySpark: "Java gateway process exited" | Install JDK 17; `export JAVA_HOME=$(/usr/libexec/java_home -v 17)` (macOS) |
| `make` missing (Windows) | Use the commands in the Makefile directly, or Git Bash / WSL. |
| DuckDB / FastMCP install fails | `pip install -r requirements.txt` in a fresh venv; Python 3.10+ recommended. |
| Kaggle download blocked | Use the in-app synthetic data or the export script: `python scripts/export_lab_samples.py` (instructions in the README); you can pre-share a zip on the client's file share. |
| Coding agent not licensed / blocked | Pair them with someone; the lab app covers every core exercise. |

## 5. Room issues

| Situation | What to do |
|---|---|
| Half the room is ahead | Stretch exercises + "be a reviewer for a neighbour" |
| Half the room is behind | Pause, demo the step on the projector, everyone does it together |
| A senior challenges "this is hype" | Welcome it; see *Tough questions*. Make them the red-team lead for the next lab. |
| Silent room | Switch to pairs; ask a specific person a low-risk question ("which tile looks off to you?") |
| Someone pastes real data | Stop kindly but firmly; delete it; restate the rule. Report per the client's policy if PHI/PII was sent to an external service. |
