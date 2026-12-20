# Start here: how to use this trainer kit

> **Course:** AI-Native for Data Engineers · 32 hours · 8 half-days × 4 hours · 11 modules + capstone
> **Audience:** data, analytics and platform engineers (3–15 years, most 7–9) on PySpark, Databricks, Snowflake, dbt, AWS Redshift/Glue and Informatica. They have done Gen AI foundations and have used a coding agent.
> **Domains:** Banking (fraud detection, credit risk) and Healthcare (patient master, claims, clinical alerts).

## What is in the kit

| Page | Use it when |
|---|---|
| **Pre-course checklist** | 4 weeks out. Client confirmations, dataset staging, keys and spend limits, dry run. |
| **8-day run sheet** | Every morning. The minute-by-minute plan for the day on one page. |
| **Environment, datasets & the lab app** | Setting up your laptop, the lab app, the MCP server and the PySpark reference track. |
| **Module playbooks (1–11)** | The night before each module. Timing, talking points, demo script, exercise and answer key, pitfalls, questions, stack-mapping notes. |
| **Capstone** | Day 1 briefing through Day 8 reviews, including incident injection and change requests. |
| **Tough questions** | Before Day 1. Senior engineers will test you; these are the answers. |
| **Troubleshooting the room** | When something breaks: Groq rate limits, proxies, Java and PySpark, MCP connections. |

Every module playbook follows the same structure, so you always know where to look:

1. **At a glance**: objective, outcome, lab and artefacts
2. **Timing plan**: minute by minute
3. **Before the session**: what to prepare
4. **Opening hook**: the first 5 minutes, word for word if you want it
5. **Teach**: the key ideas, with "say this" lines and whiteboard sketches
6. **Live demo script**: exact clicks in the lab app
7. **Hands-on exercise**: core and stretch tasks, success criteria, answer key
8. **Facilitation by experience level**
9. **Common pitfalls and fixes**
10. **Check for understanding**: questions with model answers
11. **Stack mapping note**: AWS, Snowflake, Databricks, dbt and Informatica
12. **Bridge** to the next module

## The one idea that holds the course together

Every stage of the AI development lifecycle (AIDLC) runs the same loop. Put it on the wall on Day 1 and point at it every day.

```
 Human intent  →  AI draft  →  Automated checks  →  Human review  →  Decision recorded
   (spec)        (agent)      (tests, guards,       (accountable      (ADR, PR,
                               contracts, evals)     person)           audit trail)
```

- **Discover / specify** (M5): intent = request, AI draft = spec and contract, checks = spec lint, review = item-by-item decisions, record = decision log.
- **Design** (M6): AI draft = proposed design, checks = design checklist, record = ADR.
- **Build** (M3, M4, M7, M8): AI draft = plan, then code; checks = tests, guards, golden sets; record = PR and run log.
- **Operate** (M9–M11): AI draft = incident note or chart; checks = observability and reconciliation; record = incident note or change request.

> **Say this on Day 1:** "By Friday you won't be faster because the AI writes code. You'll be faster because you've built a loop where AI output is cheap to check. Every lab this week practises one part of that loop."

## Your role in the room

You are a **coach and a skeptic**, not a demo presenter. Three habits matter most:

1. **Demo, then hand over fast.** Keep live demos to 10–15 minutes. Participants learn by breaking things in the lab, not by watching you.
2. **Ask "how do you know?"** whenever anyone shows AI output. That question *is* the course.
3. **Use the senior people.** With 3 to 15 years of experience in the room, your 12-year Informatica veteran knows things about legacy jobs that you don't. Give them the stretch tasks and ask them to explain to the room.

## Mixed experience: how to run it

- **Pairing:** pair a 3–6-year engineer with a 9+ year engineer from a *different stack* (for example Snowflake with PySpark). Mixed stacks force them to talk about concepts, not tools.
- **Core and stretch:** every lab has a core task (everyone finishes it) and a stretch task. Fast finishers move to stretch; never let them sit idle or drift off.
- **Expert seats:** on Day 1, ask who runs Kafka, Databricks, dbt or Informatica in production. Name them as "stack experts" for the stack-mapping minute in each module.

## Daily rhythm (applies to every half-day)

| Time | Ritual |
|---|---|
| 0:00–0:10 | **Recap and connect**: one question from yesterday, then today's place in the agentic pipeline (home page diagram) |
| Each module | Hook → teach (≤ 25 min of talk at a time) → demo → lab → debrief |
| ~2:00 | **10-minute break**. Protect it; agents and people both need it. |
| Last 5 min | **Exit ticket**: "one thing I'll use Monday" plus "one thing I don't trust yet", on sticky notes or in chat |

## How to use the lab app as a trainer

- **Trainer mode** (top bar): the AI Assistant coaches *you* with timings, talking points and likely questions. Switch to **participant** mode before you project the app or when participants use it: the Assistant then gives hints first, and the pink trainer notes and answer keys are hidden. The mode is per browser, so participants' laptops default to trainer mode until they switch. Ask them to click **participant** at the start of Day 1.
- **Token meter** (top bar): every LLM call is logged from Module 3 on. In Module 10 you open the ledger and the room builds a cost-per-record estimate from **its own** usage.
- **Works offline-ish:** most labs run deterministically without an API key (see the troubleshooting page for the list). If the LLM provider fails, the course does not stop.
- **Answer keys:** `npm run answer-key` prints every expected number (fraud counts, duplicates, null rates and so on). The datasets are seeded, so the numbers never change.

## Artefact trail: what each team has by the end of each day

| Day | Artefacts in the team repo |
|---|---|
| 1 | `AGENTS.md` + pointer files, `conventions/`, `docs/definition_of_done.md`, guard hook, red-team notes |
| 2 | Data agent + golden set results, RAG index, MCP config, token log |
| 3 | Canvas, spec, data contract, ADR(s), data model sketch |
| 4 | Approved build plan, batch and streaming pipeline, run log and lineage |
| 5 | Multi-agent workflow + human gate + audit trail (capstone sprint 1) |
| 6 | Test pyramid + CI gate, characterization tests, MDM rules, cost-per-record estimate, governance checklist |
| 7 | Dashboard reconciled to source, deployed product, incident note, change request record |
| 8 | Demo, peer review, scores |

## Legend used in the playbooks

- 🎤 **Say this**: a suggested line, to use as-is or adapt
- 🖥️ **Demo**: you drive the lab app on the projector
- 🧪 **Lab**: participants work
- ⚠️ **Pitfall**: a common failure and how to recover
- ❓ **Check**: a question for the room, with a model answer
- 🔁 **Stack mapping**: how the same step looks on the participants' platforms
