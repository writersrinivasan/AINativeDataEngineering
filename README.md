# AI-Native for Data Engineers: Lab App & Trainer Kit

A hands-on course platform for **"AI-Native for Data Engineers"** (32 hours: 8 half-days, 11 modules + capstone),
with every exercise set in **Banking** (fraud, credit risk) and **Healthcare** (claims, patient master index, clinical alerts).

- **Next.js 16** app with 11 interactive labs, a capstone workspace, a dataset explorer and the full trainer kit
- **LangGraph** agents: a data-profiling agent (M3), multi-agent workflows with a real human-in-the-loop interrupt (M8), and a Course Copilot
- **BYOK Groq**: each user's key stays in their own browser and goes only to Groq, never stored on the server
- A real **MCP server** (`/api/mcp`) that Claude Code, Cursor, VS Code or Gemini CLI can connect to
- **`lab-template/`**: a Python reference repository for doing the labs with your own coding agent

> All data is **synthetic** (seeded, shaped like PaySim, Home Credit, Synthea, and the MIMIC-IV demo). Policies (FAP-07, CRF-02, PHI-01, CCG-03, CAD-05, MPI-04) are fictional.
> No production, personal or patient data, ever.

## Run it

```bash
npm install
npm run dev                 # http://localhost:3000
```

Click **🔑** (top right) and paste a Groq API key (console.groq.com → API Keys). Optional: set `GROQ_API_KEY` in `.env.local`
as a server-side fallback for a shared instance. About 70% of the labs work **without any key**; see `/trainer/troubleshooting`.

| Command | What it does |
|---|---|
| `npm run smoke` | 17 offline checks (guardrails, RAG, agent loop with a fake model, HITL interrupt/resume, MDM). No key needed |
| `npm run answer-key` | Prints every number the exercises expect (duplicates, fraud counts, wrong-tile values …) |
| `npm run export-samples` | Writes the seeded datasets to `lab-template/data/raw/*.csv` |
| `npm run build && npm start` | Production build, e.g. on one VM for the whole room |

## Where to start (trainer)

1. `/trainer` → **Start here**, then **Pre-course checklist**, **Run sheet** and **Environment setup**
2. One playbook per module (`/trainer/module-01` … `module-11`): timing, hook, teaching script, demo script, exercise + answer key, pitfalls, check questions, stack mapping
3. **Capstone** (briefs, checkpoint questions, incident catalogue, change requests, rubric), **Tough questions**, **Troubleshooting**
4. Toggle **Trainer / Participant** in the sidebar: trainer callouts and answer keys show only in trainer mode

The kit is plain Markdown in `content/trainer-kit/` and can be printed from each page.

## Map

| Day | Labs |
|---|---|
| 1 | M1 Foundations & portable setup · M2 Agent threats & guardrails |
| 2 | M3 Agent anatomy & evaluation · M4 RAG & MCP |
| 3 | M5 Discover & specify · M6 Batch vs streaming (+ capstone design) |
| 4 | M7 Building pipelines (+ checkpoint 1) |
| 5 | M8 Multi-agent & human-in-the-loop (+ build sprint 1) |
| 6 | M9 Test, operate, evolve · M10 Governance, MDM, tokenomics |
| 7 | M11 Dashboards (+ build sprint 2, deploy, incident + change request) |
| 8 | Capstone finalization & reviews |

## Code layout

```
app/                    pages (labs, trainer kit, capstone, datasets) and API routes
  api/mcp               MCP server (Streamable HTTP, stateless, read-only SQL + policy search)
  api/agent             M3 LangGraph data agent       api/multiagent  M8 fraud & claims graphs (interrupt/resume)
  api/rag               M4 BM25 retrieval + answers   api/redteam     M2 injection red-team
  api/generate          spec / ADR / plan / incident / chart / MDM adjudication drafts
  api/assistant         Course Copilot (LangGraph, searches the trainer kit + policies)
components/labs/        M1–M11 lab UIs
lib/agents/             dataAgent.ts, multiAgent.ts, assistant.ts
lib/                    datasets, guardrails, rag, sql sandbox, mdm, pricing, llm (BYOK)
content/trainer-kit/    the trainer kit (Markdown)
lab-template/           Python reference track (see its README)
scripts/                smoke test, answer key, sample export
```

## Notes before delivery

- Check the **model list** (🔑 → Load models) and `lib/pricing.ts` against Groq's current models and prices.
- Check the **coding-agent calibration table** (M1) against each vendor's current documentation; these products change monthly.
- M8 keeps paused cases in memory: run **one long-lived server** (local or a VM), not serverless, for the room.
- Agree the **capstone rubric weights** with the client sponsor before Day 1.
