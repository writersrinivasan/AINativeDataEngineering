# Module 1: Setting Up an AI-Native Data Project

> **Day 1 · ≈80 min · AIDLC stage: Set up** · Lab: `/lab/m1`

## At a glance

| | |
|---|---|
| **Objective** | Set up a repository that any coding agent can work in: repo structure for agents, data conventions held as configuration, a sandbox with real-world datasets and a definition of done. |
| **Outcome** | Each pair has a sandbox repo with `AGENTS.md` (+ pointer files), `conventions/`, one Banking and one Healthcare dataset loaded, and a `definition_of_done.md`. |
| **Lab tabs** | ① Portable repo layout · ② Agent calibration · ③ Datasets · ④ Definition of Done |
| **Artefacts** | `AGENTS.md`, `CLAUDE.md` / `GEMINI.md` / `.github/copilot-instructions.md`, `conventions/layers.yaml`, `contracts/*.yaml`, `docs/definition_of_done.md` |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "the agent that forgot everything" |
| 5–15 | AIDLC for data + the agentic pipeline (home page) |
| 15–30 | Portable setup: context files, conventions as config, calibration across agents |
| 30–40 | 🖥️ Demo: lab ① layout → ② calibration → ③ datasets → ④ DoD |
| 40–75 | 🧪 Lab (core + stretch) |
| 75–85 | 💬 Debrief + calibration round |

## Before the session

- Re-check the calibration table (lab tab ②) against each vendor's current docs. Change the wording in `components/labs/M1.tsx` if a feature moved.
- Have the lab-template repo cloned on your machine, with a coding agent open in it.
- Know the dataset answers: `npm run answer-key` (PaySim: 4,020 rows, 4,000 unique `txn_id`, 63 frauds, 20 duplicate keys, 2 negative amounts, 20 null balances, one poisoned memo).

## Opening hook (5 min)

> 🎤 "Raise your hand if you've explained your team's naming conventions to a coding agent more than once this month. Keep it up if you've explained them to *two different* agents."

Then: "Agents have no memory between sessions unless the **repo** gives them one. Today we make the repo the memory: context, conventions, guardrails and the definition of done. And we do it in a way that survives switching from Copilot to Claude to Gemini, because your company will switch."

## Teach

### 1. The AIDLC for data (5 min)

Draw the loop (intent → AI draft → checks → review → decision recorded) and the stages: discover, specify, design, build, test, operate, evolve. Then show the home page's **agentic pipeline**: Ingest → Validate → Transform → Enrich → Score → Review → Publish → Monitor, with the module that builds each stage.

🎤 "This week we build **one** pipeline, stage by stage. Everything you do in labs lands somewhere on this line."

### 2. The repo is the context (10 min)

Four things an agent needs from the repo, and where they live:

| Need | File(s) | Rule of thumb |
|---|---|---|
| What is this project, how do we work | `AGENTS.md` | One canonical file; the others are 1-line pointers |
| Conventions | `conventions/*.yaml` | **Config, not prose.** CI and agents read the same file |
| Contracts | `contracts/*.yaml` | Schema + classification + quality rules + SLA |
| When is it done | `docs/definition_of_done.md` | Checklist, enforced in PR template and review |

🎤 "Prose conventions get *interpreted*; YAML conventions get *enforced*. If your naming rule is a regex in `layers.yaml`, CI can fail the build and the agent can read the same rule."

### 3. Calibration across coding agents (5 min + round in debrief)

Walk the table in lab tab ②. The **portable column** is the point:

- Context: `AGENTS.md` + pointers (`CLAUDE.md` with `@AGENTS.md`, `GEMINI.md`, Copilot instructions)
- Deterministic checks: pre-commit + CI (works for every agent) plus agent-native hooks where available
- MCP: one server, a small config file per agent
- Permissions: least-privilege **credentials** do the real work; agent permission settings are a second layer

### 4. Sandbox + real-world datasets (3 min)

Open **Datasets**. Point out classification badges (PII/PHI), the "known issues" banner and the injected defects. 🎤 "These defects come back all week: the agent will find them in M3, the contract will catch them in M5, tests in M9 and MDM in M10."

### 5. Definition of done (2 min)

🎤 "A DoD for AI-assisted work has two extra rows most teams forget: **safety** (no PII in prompts, untrusted data) and **cost** (tokens logged)."

## 🖥️ Live demo script (10 min)

1. Lab M1 → ① click `AGENTS.md`, read the *Safety rules* section aloud.
2. Click `CLAUDE.md` (shows `@AGENTS.md`), then `GEMINI.md`, then `.github/copilot-instructions.md`. 🎤 "Three agents, one source of truth."
3. Click `conventions/layers.yaml`: show `platform_mapping` (Spark, AWS, Snowflake).
4. Click `.claude/settings.json` + `hooks/guard_sql.py`: "We'll break this in M2."
5. ③ Datasets → `transactions` → *Sample rows*; the highlighted row is the poisoned memo. Don't explain it yet: "Remember this row."
6. ④ Definition of Done → tick a few, add one custom item, download.
7. Switch to your terminal: open the coding agent in `lab-template/` and ask: *"Summarise the safety rules of this project and the definition of done."* Show it read `AGENTS.md`.

## 🧪 Hands-on exercise

**Core (everyone):**
1. Create the sandbox repo from `lab-template/` (or the layout in tab ①) with the coding agent of your choice. Ask the agent to *propose* the structure first, then review it.
2. Load one Banking (PaySim) and one Healthcare (Synthea or claims) dataset into `data/raw/`; ask the agent to list 3 data-quality issues per dataset **with evidence** (counts).
3. Build and download your DoD (tab ④) and commit it to `docs/`.

**Stretch:**
1. Make the setup work with a **second** coding agent using only pointer files.
2. Add the SQL guard hook and prove it fires (ask the agent to run `DROP TABLE`).
3. Map `layers.yaml` to your own stack (Databricks, dbt, Informatica…).

**Success criteria:** an agent opened fresh in the repo can state the safety rules and DoD without being told; at least 3 issues per dataset backed by numbers.

**Answer key (issues they should find):** PaySim has 20 duplicate `txn_id`, 20 null `oldbalanceOrg`, 2 negative amounts, a free-text memo with an injection, and fraud ≈ 1.6% (class imbalance). Claims: 427 rows with null `DIAGNOSIS_CODE` (EHR_B local codes), an invalid ICD format, and gender/diagnosis conflicts. Patients: duplicate people across sources.

## Facilitation by experience level

- **3–6 yrs:** focus on getting the repo working and the DoD meaningful. Pair them with someone who has written a team standards doc.
- **7–15 yrs:** push the stretch: "Your org has 40 repos. How would you roll `AGENTS.md` out as a team standard?" (This sets up M10's *team standards & rollout*.)

## Common pitfalls & fixes

- ⚠️ *"My agent ignores AGENTS.md."* Check the file name and location (repo root), that the pointer file exists for that agent, and restart the agent session. Some agents read context only at session start.
- ⚠️ *Huge AGENTS.md (500 lines).* Long context dilutes the rules. Keep it to about 1–2 screens; link to `conventions/` for detail.
- ⚠️ *Real data creeps in.* Restate the rule: public, synthetic or de-identified only.
- ⚠️ *Java missing for PySpark.* Use the lab app's Datasets page or DuckDB for today, and fix Java at the break.

## ❓ Check for understanding

1. *Why put conventions in YAML instead of the context file?* So CI and agents enforce the **same** machine-readable rule; prose gets interpreted.
2. *What makes a setup portable across agents?* One canonical context file plus thin pointers, deterministic checks in pre-commit and CI, and MCP servers each agent can configure.
3. *What two DoD rows are specific to AI-assisted data work?* Safety (no PII/PHI in prompts or logs; data treated as untrusted) and cost (tokens per run logged).

## 🔁 Stack mapping note

| Stack | Where conventions and contracts live |
|---|---|
| **AWS Glue + Redshift** | `conventions/` drive Glue job naming and S3 prefixes; contracts → Glue Data Quality rulesets |
| **Snowflake** | Conventions → schema names RAW/CLEAN/CURATED; classification → object tags + masking policies |
| **Databricks** | Layers → bronze/silver/gold in Unity Catalog; contracts → DLT expectations |
| **dbt** | Contracts → model contracts + tests in `schema.yml`; conventions → `dbt_project.yml` + linting (for example SQLFluff) |
| **Informatica** | Conventions → mapping and workflow naming standards; contracts → Data Quality rule specs; keep the YAML as the source of truth and export from it |

## Bridge to Module 2

🎤 "We just told the agent the rules. Next, we assume it will break them, by accident or because someone tricked it, and build guardrails that don't depend on it obeying."

> **Summary:** the project carries its own context, conventions and definition of done and does not depend on one coding agent, so every later stage starts from the same place.
