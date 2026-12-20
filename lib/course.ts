export interface ModuleInfo {
  num: number;
  slug: string; // lab route: /lab/<slug>
  kit: string; // trainer kit file slug
  title: string;
  short: string;
  day: number;
  stage: string;
  color: string; // tailwind gradient classes
  objective: string;
  summary: string;
  lab: string;
  topics: string[];
}

export const MODULES: ModuleInfo[] = [
  { num: 1, slug: "m1", kit: "module-01", title: "Setting Up an AI-Native Data Project", short: "Project Setup", day: 1, stage: "Set up", color: "from-sky-500 to-indigo-500",
    objective: "Set up a repository any coding agent can work in: repo structure, conventions as configuration, sandbox with real-world datasets and a definition of done.",
    summary: "The project carries its own context, conventions and definition of done, so it doesn't depend on one coding agent.",
    lab: "Explore the portable repo layout, inspect the Banking & Healthcare datasets, and build your Definition of Done.", topics: ["AIDLC", "AGENTS.md", "repo layout", "datasets", "definition of done"] },
  { num: 2, slug: "m2", kit: "module-02", title: "Agent-Safe Data Engineering & Best Practices", short: "Guardrails", day: 1, stage: "Guardrails (all stages)", color: "from-rose-500 to-orange-500",
    objective: "Identify the main risks of agents on Banking & Healthcare data, put guardrails in place and apply a best-practice checklist.",
    summary: "Least privilege, masked sensitive data, data treated as untrusted input, checklist in the DoD.",
    lab: "Red-team the SQL guard, PII/PHI masking and a poisoned record; fix what gets through.", topics: ["threat model", "least privilege", "PII", "PHI", "prompt injection", "hooks"] },
  { num: 3, slug: "m3", kit: "module-03", title: "Building Data Agents", short: "Data Agents", day: 2, stage: "Build (agent foundations)", color: "from-violet-500 to-fuchsia-500",
    objective: "Explain how a data agent works and build one from first principles: instructions, tools, context, memory, loop, guardrails and evaluation.",
    summary: "An agent is a model, a loop and well-designed tools inside guardrails, evaluated against a golden set with cost logged from run one.",
    lab: "Run a LangGraph profiling & quality-triage agent, inspect its trajectory and tokens, evaluate it against a golden set.", topics: ["agent loop", "tools", "context engineering", "golden set", "tokens"] },
  { num: 4, slug: "m4", kit: "module-04", title: "Grounding Agents with RAG and MCP", short: "RAG + MCP", day: 2, stage: "Agent foundations (knowledge & tools)", color: "from-emerald-500 to-teal-500",
    objective: "Ground an agent in enterprise knowledge with RAG and give it controlled access to data platforms through MCP.",
    summary: "Agents answer from retrieved, cited knowledge and reach data through governed MCP tools.",
    lab: "Chunk, index and query policies & data dictionaries; check groundedness; call a real MCP server; connect your coding agent to it.", topics: ["RAG", "chunking", "BM25", "citations", "MCP", "tool poisoning"] },
  { num: 5, slug: "m5", kit: "module-05", title: "Discover, Define and Specify", short: "Specify", day: 3, stage: "Discover, define, specify", color: "from-amber-500 to-yellow-500",
    objective: "Turn a request into a reviewed requirement, canvas, specification and data contract, starting from real-world data.",
    summary: "A request becomes a checkable requirement, canvas and contract; the AI draft is reviewed by a person.",
    lab: "Profile a dataset, let AI draft canvas + spec + contract, then review every item and record decisions.", topics: ["canvas", "SLA", "KPI", "spec", "data contract", "review"] },
  { num: 6, slug: "m6", kit: "module-06", title: "Data Architecture & Modeling: Batch vs Streaming", short: "Batch vs Stream", day: 3, stage: "Design", color: "from-cyan-500 to-blue-500",
    objective: "Compare batch, streaming and hybrid for a use case, record the choice in an ADR and design a model that follows conventions.",
    summary: "The design is a recorded decision with alternatives; the pattern follows the use case, not the tool.",
    lab: "Score use cases on the decision matrix, review a flawed AI design with the checklist, generate an ADR.", topics: ["batch", "streaming", "hybrid", "ADR", "medallion", "data vault"] },
  { num: 7, slug: "m7", kit: "module-07", title: "Building Data Pipelines: Batch & Streaming", short: "Pipelines", day: 4, stage: "Build", color: "from-blue-500 to-indigo-600",
    objective: "Plan first, then build batch and streaming ingestion, transformation and orchestration with agents; keep it documented and traceable.",
    summary: "Pipelines come from an approved plan, re-run safely, serve both paths and leave logs and lineage.",
    lab: "Run an idempotent batch pipeline, replay PaySim as a stream with windows & late data, reconcile both.", topics: ["idempotency", "micro-batch", "windows", "late data", "lineage", "backfill"] },
  { num: 8, slug: "m8", kit: "module-08", title: "Multi-Agent Orchestration & Human-in-the-Loop", short: "Multi-Agent + HITL", day: 5, stage: "Build & review (orchestration)", color: "from-fuchsia-500 to-pink-500",
    objective: "Choose when to use more than one agent, orchestrate agents for Banking & Healthcare workflows, and place human approval where it matters.",
    summary: "Multiple agents only where they earn their cost; one role each; risky decisions pass a human gate with an audit trail.",
    lab: "Run fraud triage and claims harmonization graphs with a real LangGraph interrupt, review queue and audit trail.", topics: ["orchestrator", "hand-off", "interrupt", "review queue", "audit"] },
  { num: 9, slug: "m9", kit: "module-09", title: "Test, Validate, Operate and Evolve", short: "Test & Operate", day: 6, stage: "Test, validate, operate, evolve", color: "from-lime-500 to-green-600",
    objective: "Design a data test pyramid, review agent changes against gates, operate with observability and runbooks, and evolve legacy pipelines safely.",
    summary: "AI-written code is trusted only after checks and review; legacy is covered by tests before change.",
    lab: "Seed defects and see which tests catch them; write characterization tests for a legacy job; read observability signals.", topics: ["test pyramid", "CI gate", "characterization tests", "drift", "runbook"] },
  { num: 10, slug: "m10", kit: "module-10", title: "Data Governance, MDM and Tokenomics", short: "MDM + Tokenomics", day: 6, stage: "Govern & scale", color: "from-orange-500 to-red-500",
    objective: "Apply governance and MDM to an agentic pipeline, and measure and control its token cost.",
    summary: "Governance and master data are checked in the lifecycle; token cost is measured per record and controlled by design.",
    lab: "Match duplicate patients/customers with steward review, build golden records, then model and cut cost per record.", topics: ["golden record", "survivorship", "entity resolution", "cost per record", "model routing"] },
  { num: 11, slug: "m11", kit: "module-11", title: "Visualizing and Delivering Data Products", short: "Visualize & Deliver", day: 7, stage: "Deliver", color: "from-indigo-500 to-purple-600",
    objective: "Build and verify visualizations of a data product's outputs and operations, and publish them with SLAs and KPIs.",
    summary: "Agents draft visualizations, people check them against the source.",
    lab: "Reconcile every KPI tile to its source query, find the wrong figure, and generate a verified chart with AI.", topics: ["dashboard", "reconciliation", "SLA", "KPI", "masking"] },
];

export const DAYS = [
  { day: 1, title: "Set Up, Guardrails & Capstone Briefing", items: ["Module 1", "Module 2", "Capstone briefing"] },
  { day: 2, title: "Data Agents, RAG and MCP", items: ["Module 3", "Module 4"] },
  { day: 3, title: "Discover, Specify and Design", items: ["Module 5", "Module 6", "Capstone design workshop"] },
  { day: 4, title: "Build Data Pipelines: Batch & Streaming", items: ["Capstone checkpoint 1", "Module 7"] },
  { day: 5, title: "Multi-Agent, HITL & Build Sprint 1", items: ["Module 8", "Capstone build sprint 1"] },
  { day: 6, title: "Test, Operate and Govern", items: ["Module 9", "Module 10"] },
  { day: 7, title: "Visualize, Deploy and Operate", items: ["Module 11", "Build sprint 2 + deploy", "Incident + change request"] },
  { day: 8, title: "Finalization & Capstone Reviews", items: ["Demo prep", "Reviews", "Wrap-up"] },
];

export const PIPELINE = [
  { stage: "Ingest", agent: "Ingestion agent (batch + stream)", modules: [7], color: "bg-sky-500" },
  { stage: "Validate", agent: "Data-quality agent vs contracts", modules: [5, 9], color: "bg-amber-500" },
  { stage: "Transform", agent: "Transform agent (SQL, PySpark)", modules: [7], color: "bg-blue-600" },
  { stage: "Enrich", agent: "RAG agent: policy, code, schema", modules: [4], color: "bg-emerald-500" },
  { stage: "Score", agent: "Multi-agent triage & investigation", modules: [8], color: "bg-fuchsia-500" },
  { stage: "Review", agent: "Human approval gate & queue", modules: [8], color: "bg-pink-500" },
  { stage: "Publish", agent: "Dashboards & data product", modules: [11], color: "bg-indigo-500" },
  { stage: "Monitor", agent: "Quality, lineage, MDM, tokens, cost", modules: [9, 10], color: "bg-orange-500" },
];

export const KIT_PAGES = [
  { slug: "00-start-here", title: "Start here: how to use this kit" },
  { slug: "01-pre-course-checklist", title: "Pre-course checklist & client confirmations" },
  { slug: "02-run-sheet", title: "8-day run sheet (minute by minute)" },
  { slug: "03-environment-setup", title: "Environment, datasets & the lab app" },
  ...MODULES.map((m) => ({ slug: m.kit, title: `Module ${m.num}: ${m.title}` })),
  { slug: "capstone", title: "Capstone: briefs, coaching, incidents, reviews" },
  { slug: "tough-questions", title: "Tough questions from senior engineers" },
  { slug: "troubleshooting", title: "Troubleshooting the room" },
  { slug: "client-demo", title: "Client demo: 30-minute healthcare showcase" },
];
