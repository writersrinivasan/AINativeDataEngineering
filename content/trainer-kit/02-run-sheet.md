# 8-day run sheet (minute by minute)

Each day is **4 hours = 240 minutes** with one 10–15 minute break. Times are offsets from the start of the session. 🎤 = talk, 🖥️ = demo, 🧪 = lab, 💬 = debrief. Adjust live: **cut talk before you cut lab time.**

## Day 1: Set up, guardrails & capstone briefing

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 15 | Welcome, intros (name, stack, years, "one AI win, one AI scar") | Capture stacks for pairing and "expert seats" |
| 0:15 | 10 | 🎤 Course map: AIDLC loop, the 8-stage agentic pipeline, how the app works | Home page of the app |
| 0:25 | 25 | 🎤 M1 teach: AIDLC for data, portable repo layout, calibration across agents | Playbook M1 §Teach |
| 0:50 | 10 | 🖥️ M1 demo: repo layout, AGENTS.md, datasets, DoD | Lab M1 tabs ①–④ |
| 1:00 | 35 | 🧪 M1 lab: set up sandbox project, load 1 Banking + 1 Healthcare dataset, write DoD | Core + stretch |
| 1:35 | 10 | 💬 M1 debrief + calibration round ("show me your agent's context file") | |
| 1:45 | 10 | ☕ Break | |
| 1:55 | 20 | 🎤 M2 teach: threat model, least privilege, PII/PHI, data as untrusted input | Playbook M2 |
| 2:15 | 10 | 🖥️ M2 demo: naive guard → stacked query → strict guard; poisoned memo unguarded vs guarded | Lab M2 |
| 2:25 | 35 | 🧪 M2 red-team lab | Teams compete: most bypasses found *and fixed* |
| 3:00 | 10 | 💬 M2 debrief: best-practice checklist into the DoD | |
| 3:10 | 25 | 🏆 Capstone briefing: teams, 4 briefs, canvas, SLAs/KPIs, review criteria | Capstone page ① and ④ |
| 3:35 | 15 | Team formation + brief choice (first preference) | Max 2 teams per brief |
| 3:50 | 10 | Exit ticket + preview of Day 2 | |

## Day 2: Data agents, RAG & MCP

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 10 | Recap: "Name one guardrail that doesn't depend on the model obeying." | Answer: read-only creds, masking, hooks, output checks |
| 0:10 | 30 | 🎤 M3 teach: prompt → workflow → agent; anatomy; tools; context; evaluation | Whiteboard the loop |
| 0:40 | 15 | 🖥️ M3 demo: run agent (Banking), read trajectory, run the Trap question | Lab M3 ① |
| 0:55 | 45 | 🧪 M3 lab: run on Banking + Healthcare, golden set, regression run | Stretch: port to another framework |
| 1:40 | 10 | 💬 M3 debrief: accuracy, invented columns, cost per question | Token meter |
| 1:50 | 10 | ☕ Break | |
| 2:00 | 25 | 🎤 M4 teach: RAG concepts + RAG as a pipeline; MCP concepts + security | |
| 2:25 | 15 | 🖥️ M4 demo: retrieve → grounded answer vs baseline; MCP inspector; poisoned server | Lab M4 ①②④ |
| 2:40 | 45 | 🧪 M4 lab: RAG queries + chunking experiment; MCP calls; connect own coding agent | Connection takes 10 min for some: pair up |
| 3:25 | 10 | 💬 M4 debrief: "What would you need before pointing this at the real warehouse?" | |
| 3:35 | 15 | Capstone teams: pick datasets, list RAG sources and MCP tools for their product | Canvas fields rag/mcp |
| 3:50 | 10 | Exit ticket | |

## Day 3: Discover, specify & design

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 10 | Recap: "Grounded vs fluent: how do you tell?" | |
| 0:10 | 20 | 🎤 M5 teach: request → requirement → canvas → spec → contract; reviewing AI specs | |
| 0:30 | 10 | 🖥️ M5 demo: profile → AI draft → spec lint → item review | Lab M5 |
| 0:40 | 40 | 🧪 M5 lab: one request per pair, every item reviewed, export decision record | |
| 1:20 | 10 | 💬 M5 debrief: what only a human caught | |
| 1:30 | 10 | ☕ Break | |
| 1:40 | 20 | 🎤 M6 teach: batch vs streaming vs hybrid; where agents belong; reference architecture; modeling; ADRs | |
| 2:00 | 10 | 🖥️ M6 demo: decision matrix (fraud), flawed design review, ADR draft | Lab M6 |
| 2:10 | 40 | 🧪 M6 lab: one Banking + one Healthcare decision, design review, ADR | |
| 2:50 | 10 | 💬 M6 debrief: the hybrid argument | |
| 3:00 | 55 | 🏆 Capstone design workshop: canvas, spec, contract, model, ADRs | Trainer circulates; 10 min per team |
| 3:55 | 5 | Exit ticket; remind teams that Checkpoint 1 is first thing tomorrow | |

## Day 4: Build data pipelines (batch & streaming)

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 45 | 🏆 Checkpoint 1: 8–10 min per team (canvas, spec, model, ADRs) | Use the checkpoint form on the Capstone page of the kit |
| 0:45 | 20 | 🎤 M7 teach: plan-then-build; batch + streaming concepts; idempotency; lineage; subagents | |
| 1:05 | 15 | 🖥️ M7 demo: plan → approve; append vs overwrite; stream with late data | Lab M7 |
| 1:20 | 10 | ☕ Break | |
| 1:30 | 75 | 🧪 M7 lab: lab app + implement in `lab-template/` with the coding agent from the approved plan | The longest build lab: circulate |
| 2:45 | 20 | 🧪 Stretch: reconcile batch vs streaming; backfill | |
| 3:05 | 15 | 💬 M7 debrief: "show me your run log and your second-run hash" | |
| 3:20 | 30 | 🏆 Capstone: teams start ingestion for their brief | Head start on sprint 1 |
| 3:50 | 10 | Exit ticket | |

## Day 5: Multi-agent orchestration, HITL & build sprint 1

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 10 | Recap: "Why does the streaming count differ from batch?" | |
| 0:10 | 25 | 🎤 M8 teach: single vs many; patterns; state and hand-offs; HITL design; who reviews what | |
| 0:35 | 15 | 🖥️ M8 demo: fraud triage, poisoned case → human gate → resume → audit | Lab M8 |
| 0:50 | 45 | 🧪 M8 lab: run all 6 cases for one use case, review queue, thresholds; other use case as stretch | Rate limits! Stagger tables |
| 1:35 | 10 | 💬 M8 debrief: did multi-agent earn its cost? | |
| 1:45 | 10 | ☕ Break | |
| 1:55 | 115 | 🏆 Build sprint 1: ingestion, transform, enrichment (RAG + MCP), multi-agent workflow + human gate | Trainer reviews guardrails and decisions; teams keep the token log |
| 3:50 | 10 | Sprint stand-up: done, next, blocked | |

## Day 6: Test, operate & govern

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 10 | Recap + sprint 1 blockers | |
| 0:10 | 25 | 🎤 M9 teach: data test pyramid, CI gates, observability, runbooks, evolving legacy | |
| 0:35 | 10 | 🖥️ M9 demo: seed D3, see which layers catch it; characterization snapshot | Lab M9 |
| 0:45 | 50 | 🧪 M9 lab: detection matrix D1–D5; legacy characterization; CI gate in team repo | |
| 1:35 | 10 | 💬 M9 debrief | |
| 1:45 | 10 | ☕ Break | |
| 1:55 | 25 | 🎤 M10 teach: governance, MDM, entity resolution, tokenomics, cost controls; SME slot for regulation | Invite the SME for 15–20 min |
| 2:20 | 10 | 🖥️ M10 demo: blocking, review queue, twins; ledger → cost per record | Lab M10 |
| 2:30 | 60 | 🧪 M10 lab: steward queue + golden records; cost estimate + 1 lever; governance checklist for capstone | |
| 3:30 | 20 | 💬 M10 debrief: each team states cost per record and one control | |
| 3:50 | 10 | Exit ticket | |

## Day 7: Visualize, deploy & operate

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 10 | Recap | |
| 0:10 | 20 | 🎤 M11 teach: views per audience; generated dashboards; reconciliation; ops dashboards; publishing | |
| 0:30 | 10 | 🖥️ M11 demo: reconcile a tile, find a mismatch, apply fix | Lab M11 |
| 0:40 | 30 | 🧪 M11 lab: reconcile 3 figures per dashboard; AI chart; then their capstone dashboard | |
| 1:10 | 80 | 🏆 Build sprint 2 + deploy: pipelines, tests + CI gate, dashboard, governance/MDM/cost checklist | |
| 2:30 | 10 | ☕ Break (trainer injects incidents now) | See Capstone page: incident catalog |
| 2:40 | 45 | 🏆 Operate: teams detect, respond, write the incident note | Timebox; don't rescue too early |
| 3:25 | 30 | 🏆 Change request through the AIDLC loop → CR record | One CR per team |
| 3:55 | 5 | Exit ticket; Day 8 demo format | |

## Day 8: Finalization & capstone reviews

| Time | Min | Block | Notes |
|---|---|---|---|
| 0:00 | 75 | 🏆 Finalization + demo prep | Demo script: canvas → live product vs SLAs/KPIs → agents + gates → incident + CR → cost → lessons |
| 1:15 | 10 | ☕ Break | |
| 1:25 | 120 | 🏆 Reviews: per team 12 min demo + 6 min Q&A + 4 min peer scoring (for 5 teams) | Use the scorer on the Capstone page ④ |
| 3:25 | 25 | Wrap-up: themes from the reviews, "Monday plan" per person, course feedback | |
| 3:50 | 10 | Close | |

> **If you are running late**, cut in this order: (1) stretch-task debriefs, (2) the second demo in a module, (3) the depth of teach slides. **Never** cut the red-team (M2), the golden set (M3), the human gate (M8), or reconciliation (M11). Those are the habits the client is paying for.
