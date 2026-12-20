# Module 11: Visualizing and Delivering Data Products

> **Day 7 · ≈70 min · AIDLC stage: Deliver** · Lab: `/lab/m11`

## At a glance

| | |
|---|---|
| **Objective** | Build and verify visualizations of a data product's outputs and operations, and publish them with the product's SLAs and KPIs. |
| **Outcome** | Participants reconcile KPI tiles to source queries, find and fix the AI-made errors, generate and verify a chart with AI, then build their capstone dashboard. |
| **Lab tabs** | 🏦 Fraud & risk monitoring · 🏥 Clinical operations · ✨ Generate a chart with AI |

## Timing plan

| Min | Activity |
|---|---|
| 0–5 | Hook: "The number in the board pack" |
| 5–25 | Views per audience · generating dashboards · verifying AI charts · operational dashboards · publishing |
| 25–35 | 🖥️ Demo: reconcile → mismatch → fix |
| 35–65 | 🧪 Lab → straight into the capstone dashboard |
| 65–70 | 💬 Debrief |

## Opening hook (5 min)

> 🎤 "The board pack says fraud rate is 5.6%. Your Fraud Ops lead says 1.6%. Both came from 'the dashboard'. Which is right, and who's accountable?"

Then open the Banking tab: the *Fraud rate (by count)* tile shows **5.56%**.

## Teach (20 min)

### Choose the view for the audience

| Audience | Needs | Example |
|---|---|---|
| Fraud analyst | Queue, evidence, SLA timers | Alerts by age, review backlog |
| Risk/model owner | Drift, performance, stability | PSI per feature, back-test precision/recall |
| Clinical ops | Alerts, acknowledgement times | Lactate alerts by unit, time to review |
| Executive | Outcomes vs KPIs, trend | $ prevented, readmission rate vs target |

### Generating dashboards with a coding agent

Agents are good at boilerplate (layout, chart code, SQL drafts) on any charting library or BI tool. They are bad at **definitions**: denominators, filters, units, grain.

### Verifying AI-made charts: reconcile every figure

For each figure: (1) the **definition** in words, (2) the **source query**, (3) an independent re-run, (4) a match within tolerance. Store the query next to the tile.

### Operational dashboards

Pipeline health (freshness, rejects), data quality, alert volume, **human-review backlog**, **token cost**, all against their SLAs (the coloured SLA strip).

### Publishing

Access control by role; **aggregates only** where PHI is involved; masking for drill-downs; refresh schedule and an "as of" timestamp; owner and definition links on every tile.

## 🖥️ Live demo script (10 min)

1. Banking tab → **Reconcile** *Transactions* → ✗ MISMATCH (4,020 vs 4,000). 🎤 "Duplicates from producer retries: the AI's code counted rows."
2. **Apply fix** → reconcile again → ✓.
3. Reconcile *Fraud rate* → ✗ (5.56% vs 1.57%). Read the note "AI code: fraud amount / total amount". 🎤 "The label says *by count*; the code computes *by amount*. Plausible, wrong, and in the board pack."
4. ✨ tab → "Fraud count and total fraud amount by transaction type" → show the SQL → **Verify**.

## 🧪 Hands-on exercise (30 min)

**Core:**
1. Reconcile at least three tiles on **each** dashboard.
2. For every mismatch: explain the bug in one sentence, apply the fix, re-reconcile.
3. Generate one chart with AI; review the SQL like code; verify it.

**Stretch:**
1. Add an operational tile (review backlog or token cost) with an SLA threshold and colour rule to your capstone dashboard.
2. Write an access matrix: which role sees which view, and what's masked.
3. Rebuild one view in your own BI tool and reconcile it to the same SQL.

**Answer key:**
- Banking: **Transactions** counts the 20 duplicate rows (4,020 vs 4,000 distinct). **Fraud rate** is computed by amount (5.56%) instead of by count (1.57%).
- Healthcare: **Readmission rate** divides by distinct patients (36.56%) instead of admissions (11.33%). **AKI signals** counts distinct patients instead of admissions (unit-of-analysis bug).
- All other tiles reconcile.

## Facilitation by experience level

- **3–6 yrs:** practise writing the definition in words *before* looking at the SQL.
- **7–15 yrs:** a semantic layer and metric definitions as code (dbt metrics/semantic layer, Snowflake semantic views, Databricks metric views, LookML), so dashboards can't redefine "fraud rate".

## Common pitfalls & fixes

- ⚠️ *AI-generated SQL fails on alasql.* It's a lightweight engine; regenerate, or fix the SQL by hand (a good review exercise).
- ⚠️ *"The chart looks right."* Looks are not evidence. Reconcile.

## ❓ Check for understanding

1. *Three ways an AI-made KPI goes wrong silently?* Wrong denominator/grain, wrong filter (duplicates, quarantined rows), wrong unit or threshold.
2. *What should sit next to every tile?* Definition, source query, owner, refresh time.
3. *How do you publish clinical KPIs safely?* Aggregates only, role-based access, masking on drill-down, minimum necessary.

## 🔁 Stack mapping note

QuickSight (AWS) · Snowsight dashboards / Streamlit in Snowflake · Databricks AI/BI dashboards · Power BI / Tableau · dbt semantic layer for shared metrics · Informatica CDGC for the glossary definitions behind each tile.

## Bridge to the capstone

🎤 "Build sprint 2: finish the pipeline, tests and CI gate, this dashboard and the governance checklist, then deploy. After the break, something will break. That's the point."

> **Summary:** agents draft the visualizations, people check them against the source, and they show the product's SLAs and KPIs as well as its results.
