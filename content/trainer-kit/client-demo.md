# Client Demo: 30-Minute Healthcare Showcase (RAG · MCP · Multi-Agent)

> **For you, the presenter.** App: `/demo` · Slides: `/demo/healthcare-agentic-ai-demo.pdf` · Format: interview-style session where the client judges **delivery, communication and technology**.

## What they are really evaluating

| They watch for | What convinces them | In this demo |
|---|---|---|
| **Technology** | You understand how it works underneath, not just the buzzwords | Live JSON-RPC, retrieval scores, the LangGraph interrupt, real audit records |
| **Domain judgement** | You know what is risky in healthcare | PHI tokenized, certified coder decides, no AI-guessed codes billed |
| **Communication** | Plain words, one story, no jargon dumps | One claim, three concepts, one sentence each |
| **Delivery** | You can teach it to *their* engineers | The demo *is* Module 4 + Module 8; you show how labs work |
| **Composure** | You stay calm when something breaks | Every step has a no-key / no-network fallback |

## The story in one breath

> "A hospital network gets claims from two EHRs. One sends ICD-10 codes, the other its own local codes, so 427 of 1,200 claims arrive with no diagnosis code. AI can help, but in healthcare a guessed code is a compliance problem. So agents reach data through a **governed MCP doorway**, ground every rule in the coding guide with **RAG**, and an **orchestrated** team of agents prepares the case while a **certified coder** decides, with a full audit trail."

Learn this paragraph by heart. Every segment returns to it.

## Before the day

- [ ] Run the app locally (`npm run dev`). Don't rely on a hosted instance for a client demo.
- [ ] Add your Groq key; **Load models**; pick `llama-3.3-70b-versatile` (most reliable with tools).
- [ ] Rehearse the full 30 minutes **twice with the timer**, once out loud to someone non-technical.
- [ ] Run CLAIM-002 and CLAIM-001 once each, so you know the model's current wording.
- [ ] Take screenshots of a good run of each step (fallback if the network fails).
- [ ] Open the PDF in a second window; put the slides you'll show on a separate desktop.
- [ ] Ask the organiser: who attends (technical? business? L&D?), video or in person, can you share your screen, is there a hard stop.
- [ ] Replace nothing in the deck with client logos or names unless they gave you permission.

## 10 minutes before

1. Close other apps, mute notifications, browser zoom 125%.
2. Open `/demo`, tick the **pre-flight checklist**, run CLAIM-002 once (warms up the model).
3. Press **Reset** on the timer.
4. **Press N to hide presenter notes** before you share. Keep this guide on a second screen or printed.

## The 30-minute run sheet

| Min | Segment | Show | Key line |
|---|---|---|---|
| 0–2 | Opening | PDF slide 1–2 or `/demo` hero | "One healthcare problem, three ideas, all live, all safe." |
| 2–6 | The problem | `/demo` problem tiles (live SQL) | "427 of 1,200 claims arrive with no ICD-10 code." |
| 6–9 | Architecture | `/demo` architecture or slide 4 | "Data never goes to the model directly." |
| 9–13 | **MCP** live | 4 buttons: discover → call → blocked write → audit | "Policy lives in the server, not in a prompt." |
| 13–18 | **RAG** live | Retrieve → grounded answer → no-RAG comparison | "Fluent is not the same as grounded." |
| 18–24 | **Orchestration** live | CLAIM-002 → pause → coder decides → CLAIM-001 auto | "Agents prepare; people decide." |
| 24–26 | Governance, cost, teaching | Three cards | "426 of 427 codes need no AI at all." |
| 26–30 | Q&A + close | Closing sentence | "That's how I'd help your teams build this safely." |

If you're running late, **cut the CLAIM-001 run** (just say what it would do) and shorten architecture. Never cut Q&A below 3 minutes; that's where they assess you.

## Segment scripts

### 0–2 · Opening
- Name, one line of credibility relevant to *them* (e.g. "I've trained data engineering teams on agentic AI in regulated industries").
- The promise: "In 30 minutes you'll see RAG, MCP and multi-agent orchestration solving one healthcare problem, live. Interrupt me anytime."
- Start the timer when you say your first sentence (press **T**).

### 2–6 · The problem
- Point at the three live tiles: 1,200 claims, 428 from EHR_B, 427 with no ICD-10.
- Ask the room one question: **"Who in your organisation would be accountable if an AI-assigned code were wrong?"** Pause. Let them answer. This turns a monologue into a conversation and shows you think about risk.
- Land it: "So the question isn't 'can AI code claims'. It's 'how does AI do the heavy lifting while a certified coder stays accountable'."

### 6–9 · Architecture
- Walk left to right: claims → MCP server → three agents with RAG → policy router → certified coder → publish + audit.
- Name the three colours: green MCP, blue RAG, violet orchestration. "Let me show each one."
- Keep it under 3 minutes. Architecture slides lose rooms.

### 9–13 · MCP live
- **Explain first in one sentence:** "MCP is a standard plug between AI agents and your systems, like USB-C for tools. Build the server once; any agent can use it, with your rules."
- Click **1 Discover**: "The agent asks: what can I do?" Point at the *read-only* badges.
- Click **2 Call**: the table appears. "This is exactly what Claude Code or Copilot would send." Open the raw JSON-RPC once, briefly. Engineers in the room will love it; business people need 5 seconds of it, not 30.
- Click **3 Try a write**: ⛔. "Blocked by the server. No model was asked for permission."
- Click **4 Audit**: "First thing your security team will ask for."
- How it works (if they want depth): initialize → `tools/list` → `tools/call` with a typed schema → server-side policy → result + audit. Transport here is Streamable HTTP; local servers use stdio.

### 13–18 · RAG live
- **One sentence:** "The model doesn't know this hospital's coding guide. RAG finds the right policy text first, then makes the model answer only from it, with citations."
- Preset 1 (CHF). **Retrieve**: "No AI yet: this is search. Top hit: section 2 of the Clinical Coding Guide. You can see which words matched."
- **Grounded answer**: point at the `[CCG-03#2]` citation and the groundedness line.
- **Compare with no RAG**: let them read it. "Fluent, confident, and you can't trace it to any approved policy."
- How it works: ingest → chunk by section (keep id + version) → index → retrieve top-k → generate with a "cite or say not found" instruction → check citations and support.

### 18–24 · Orchestration + human gate (the centrepiece)
- **One sentence:** "Three specialist agents share one case file. Plain code decides whether a human must look, and when it does, the workflow genuinely stops and waits."
- Run **CLAIM-002 ⭐**. While it runs (5–10 s), narrate the graph: Harmonization agent, Coding-quality agent, Reviewer agent, Policy router.
- When the coder node pulses red: **slow down. This is the moment.** "The workflow has stopped. Its state is saved. It can wait minutes or days. Nothing is billed until a person decides."
- Read the evidence card: mapping marked *NOT approved*, confidence capped at 0.6, High findings, router reasons.
- Type or keep the comment, click **Approve with my code**. Show the audit: the human decision with your name and reason.
- If time allows: **CLAIM-001** → auto-accept, still audited, sampled for QA. "Approved mapping, no issues, confident reviewer."
- How it works: LangGraph `StateGraph` with typed state; each node returns a state update; `addConditionalEdges` after the router; the gate node calls `interrupt()`; a checkpointer saves state; `Command({ resume })` continues the same thread.

### 24–26 · Governance, cost, how you'd teach it
- Governance in one breath: PHI tokenized before prompts, read-only tools, data treated as untrusted, deterministic router, named human, audit.
- Cost: "426 of the 427 local codes map through the approved table with no model call. Deterministic first, model where judgement is needed."
- Teaching (this is the bridge to *why they should hire you*): "This exact demo is Module 4 and Module 8 of the 8-day programme. Your engineers don't watch it: they build it, break it, red-team it and measure it." Mention the module rhythm (hook → concept → demo → lab → debrief) and the capstone with an injected incident.

### 26–30 · Q&A and close
- "What would be most useful to go deeper on?" Then **stop talking**.
- Close with the one sentence: "RAG keeps answers grounded in your policies, MCP gives agents a governed doorway to your data, and orchestration with a human gate keeps a named person accountable."
- Offer the PDF and a follow-up conversation about their stack.

## Communication techniques that score well

- **Signpost:** "Three things… first… second… finally." Panels remember structure.
- **Explain, then show, then name:** a plain-words sentence, the live click, *then* the technical term.
- **One analogy per concept, max:** USB-C (MCP), open-book exam (RAG), hospital ward team with a consultant who signs off (orchestration + HITL).
- **Pause after the key moment** (the human gate). Silence feels long to you, not to them.
- **Check in every segment:** "Does this match how your teams handle coding today?"
- **Name trade-offs honestly:** "BM25 is simple; in production I'd use hybrid search." Honesty reads as seniority.
- **Never read the slides.** If you show the PDF, talk to the picture.
- **Answer the question asked**, in under 60 seconds, then offer depth: "Want me to show that live?"

## If something breaks

| Problem | What you say and do |
|---|---|
| Groq error / 429 / no network to Groq | "The model is the least interesting part; let me show what the system around it does." MCP and RAG retrieval work without a key. Walk the orchestration diagram with the yellow callout (the CHF path is fixed by policy). Show your screenshot. |
| Slow response | Narrate the graph while it runs; it's 5–10 seconds. |
| Model gives an odd verdict | Great: "This is exactly why the router is code and the coder decides. The model's verdict alone never bills a claim." |
| Server restarted mid-case (resume fails) | "The demo uses an in-memory checkpointer; production uses a database so pauses survive restarts." Re-run the case. |
| Screen share fails | Switch to the PDF; slides 5–9 carry the same story. |

## Question bank

**Technology**
- *How is MCP different from REST?* MCP standardises how AI clients discover and call tools (schemas, annotations, prompts) over JSON-RPC. It usually wraps your existing APIs.
- *How do you stop prompt injection?* Treat data as untrusted (quarantine tags, a detector), least-privilege tools, policy checks outside the model, and human review when it trips. Module 2 has a red-team lab.
- *Hallucinations?* Retrieval with citations, groundedness checks, golden-set evaluations on every change, and humans on risky decisions.
- *Vector DB?* Hybrid search (keyword + vectors) with a reranker in production; keyword alone is strong for exact codes.
- *Which LLM?* Model-agnostic. The demo uses Groq for speed; production often uses a model inside the client's cloud boundary.
- *How do you evaluate agents?* Golden sets with checkable expectations, trajectory review, tokens and latency per decision, tracked over time.

**Healthcare / compliance**
- *PHI?* Minimum necessary: tokenized identifiers, features not names, approved endpoints only, agreements in place before any PHI reaches a model. Final regulatory advice comes from their compliance team.
- *Who is accountable?* Always a named person; the agent has an owner and a version; every decision has an audit record.

**Delivery (they're hiring a trainer, so expect these)**
- *How do you handle mixed experience levels (3–15 years)?* Same core lab for all; stretch goals and production angles for seniors; seniors as red-team leads and reviewers.
- *How do you keep it practical?* ~60% hands-on; every module ends with a lab and answer key; capstone with an incident and a change request.
- *How do you adapt to our stack?* Tool-agnostic concepts plus a mapping note per module (Databricks, AWS, Snowflake, dbt, Informatica).
- *How do you measure outcomes?* Capstone rubric, pre/post checks, and agreed pilot metrics after the course.
- *What if participants can't install tools?* The lab app runs in a browser; the Python track has a no-Java path.

## After the session

- Send within 24 hours: thank-you note, the PDF, a one-paragraph recap of what *they* cared about, and a proposed next step.
- Write down every question you were asked. Add the good ones to this page.
