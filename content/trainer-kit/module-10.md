# Module 10: Data Governance, MDM and Tokenomics

> **Day 6 · ≈115 min · AIDLC stage: Govern and scale** · Lab: `/lab/m10`

## At a glance

| | |
|---|---|
| **Objective** | Apply governance and master data management to an agentic pipeline, and measure and control its token cost. |
| **Outcome** | Steward decisions on uncertain patient matches; golden records with lineage; a cost-per-record estimate from the room's own token ledger, cut with at least one lever; a started governance checklist for the capstone. |
| **Lab tabs** | ① Entity resolution · ② Golden records · ③ Tokenomics · ④ Governance checklist |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "Same person, three records, two bills" |
| 5–30 | Governance · regulatory (SME slot) · MDM · AI-assisted entity resolution · tokenomics · cost controls · team standards |
| 30–40 | 🖥️ Demo: blocking savings → twins → adjudicator → ledger → cost per record |
| 40–100 | 🧪 Lab |
| 100–115 | 💬 Each team states its cost per record and one control |

## Before the session

- Invite the **regulatory SME** (Banking and/or Healthcare) for 15–20 minutes. Brief them on the checklist's "Regulatory" items. Regulatory content is **to be confirmed with an SME**, as the course plan says; you're not giving legal advice.
- Check the room's token ledger has data from Day 2 and Day 5 (it lives in each participant's browser; yours is the demo).

## Opening hook (5 min)

Show a review pair in tab ①: *William Smith* (EHR_A) vs *Bill Smith* (EHR_B), same DOB, no SSN on one. 🎤 "Are they the same patient? If you merge wrongly, one patient's allergies appear in another's chart. If you don't merge, one patient gets two bills."

## Teach (25 min)

### Data governance for pipelines and agents

Ownership · classification · lineage · access policy · retention · audit, applied to **agents too**: an agent has an owner, a version (prompt + tools + model), access rights and an audit log.

### Regulatory considerations (SME slot)

Use the checklist prompts (tab ④). Typical areas: Banking (model risk management, AML/SAR record-keeping, privacy and data residency); Healthcare (privacy of PHI, e.g. HIPAA minimum necessary and de-identification in the US; vendor agreements before PHI reaches any LLM endpoint). **Let the SME own this segment.**

### MDM: golden records, matching, survivorship

- **Customer master** (Banking: KYC records across products) and **patient master index** (Healthcare).
- Matching: **blocking** (to avoid n² comparisons) → **pairwise scoring** → **thresholds** (auto / review / no match).
- **Survivorship**: per-attribute rules (most recent, most trusted source, most complete) + lineage per value.

### AI-assisted entity resolution

- Deterministic scoring does most of the work (cheap, explainable).
- The LLM adjudicates **only the grey zone**, and receives **features, not PHI** (minimum necessary).
- The **steward decides**; the AI recommends. The twins rule forces review.

### Tokenomics: where tokens go

Context (instructions, schemas) · tool results re-sent every loop step · retrieval chunks · retries · agent hand-offs. Units: **cost per record, per run, per decision**.

### Cost controls

| Lever | Typical effect |
|---|---|
| **Don't use an LLM** (deterministic pre-filter) | Biggest: removes 80–99% of calls |
| Model routing (small model for narrow tasks) | 5–10× cheaper per call (the MDM adjudicator uses the 8B model) |
| Caching (prompt/prefix cache, result cache) | Cuts repeated input cost |
| Batching | Fewer calls; shared instructions |
| Context trimming | Fewer input tokens per step |
| Budgets (per run / per day) | Caps the blast radius of loops |

### Team standards & rollout

Shared `AGENTS.md` templates, skills/prompts library, MCP server catalogue, golden-set ownership, cost budgets per environment. Roll out to a pilot team → measure → standardize.

## 🖥️ Live demo script (10 min)

1. Tab ① stats: pairs compared vs the n² comparison → 🎤 "Blocking turns ~97,000 comparisons into a few hundred."
2. Find the **TWINS RULE** pair → explain why it must never auto-merge.
3. On a review pair: **Ask AI adjudicator** → read the reasons → the steward clicks Match. Precision and recall update against the injected truth.
4. Tab ② → golden records with lineage (`name←…(EHR_A) · ssn←… · address←…(most recent)`).
5. Tab ③ → the ledger by feature → set *% to LLM* = 2, *calls* = 3 → baseline → move the pre-filter to 50% and routing to 70% → savings.

## 🧪 Hands-on exercise (60 min)

**Core:**
1. Work the steward queue (≈14 pairs). Use the AI adjudicator on at least 2 pairs; disagree with it at least once if warranted, and write down why.
2. Check precision and recall after your decisions. Which mistakes are worse in Healthcare, false merges or missed merges?
3. Tokenomics: use **your** ledger's averages to estimate cost per record for your capstone (records per day, % to LLM, calls per record). Cut it by ≥ 50% with one or more levers, and justify each lever.

**Stretch:**
1. Change survivorship (e.g. "names from the most recent source"). What breaks?
2. Apply the same matching design to a Banking customer master: what blocking keys would you use?
3. Complete the governance checklist (tab ④) for your capstone and export it.

**Answer key:** ~40 injected duplicates: ~27 auto-match (precision should be 100%), ~13 in the review band (day/month swap + missing SSN; moved address + new phone + missing SSN), plus 1 twins false friend (P-D9001) that must be **No match**. Recall reaches 100% only if stewards accept the 13 grey-zone pairs.

## Facilitation by experience level

- **3–6 yrs:** focus on why the grey zone exists and on the steward's role.
- **7–15 yrs:** production MDM: incremental matching, unmerge, golden-record versioning, survivorship governance, matching at 50M records.

## Common pitfalls & fixes

- ⚠️ *Empty ledger.* The participant used a different browser, or cleared it. Use the default numbers, or yours on the projector.
- ⚠️ *"Just send the records to the LLM, it's better at names."* Minimum necessary (PHI-01): features only. Ask: is that endpoint approved for PHI?

## ❓ Check for understanding

1. *Why block before matching?* Comparing every pair is n²; blocking keeps it near-linear and focused on plausible pairs.
2. *Why does the AI adjudicator get features, not names?* Minimum necessary: PHI stays out of prompts, and it's cheaper too.
3. *The single biggest cost lever?* Not calling the LLM at all for cases deterministic logic can decide.

## 🔁 Stack mapping note

MDM: Informatica MDM / Reltio / Tamr / open-source Splink or Zingg (on Spark) / Databricks or Snowflake native matching notebooks. Governance: Unity Catalog, Snowflake Horizon, AWS Lake Formation + DataZone, Informatica CDGC, dbt `meta` + exposures. Cost: provider usage dashboards + your own token ledger (as in this course) feeding a cost table per pipeline.

## Bridge to Module 11

🎤 "Our product is correct, governed and affordable. Tomorrow: make it visible, and make sure every number on the screen can be traced to its source."

> **Summary:** governance and master data are checked as part of the lifecycle, and token cost is measured per record and controlled by design.
