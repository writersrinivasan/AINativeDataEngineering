# Pre-course checklist & client confirmations

Use this page from **4 weeks before Day 1** until the morning of Day 1. Items marked **[client]** need an answer from the client; send them as one email with owners and dates.

## T-4 weeks: confirm with the client

These are the "to check" items from the course plan, with a fallback for each, so a "no" doesn't derail the course.

| # | Question to the client | Why it matters | Fallback if "no" |
|---|---|---|---|
| 1 | **[client]** Can participants install Python 3.10+, a Java runtime (for PySpark), Docker and Git on their laptops? | Reference lab track (M3, M5, M7, M9–M11) | Use the lab app (browser only) for every lab; demonstrate PySpark from your machine; or provide a cloud dev environment (Codespaces or a VDI image) |
| 2 | **[client]** Which coding agents are licensed, with agent mode and MCP allowed? (Claude Code, GitHub Copilot, Gemini…) | All hands-on modules | Pair participants so each pair has at least one licensed agent; the lab app covers every concept without one |
| 3 | **[client]** Approved LLM provider and endpoint. Is **Groq** approved for synthetic data? Per-participant key or a shared gateway? Spend limit? | M3, M4, M8, M10, capstone | If Groq is not approved, the app's server code (`lib/llm.ts`) is the single place to swap in the client's provider. See *Environment setup* |
| 4 | **[client]** Network: outbound HTTPS to `api.groq.com`, `registry.npmjs.org`, `pypi.org`, `github.com`, `kaggle.com`, `physionet.org`. Proxy? SSL inspection? | Everything | Pre-download datasets and packages to a USB drive or an internal mirror; set `HTTPS_PROXY` / `NODE_EXTRA_CA_CERTS` (see Troubleshooting) |
| 5 | **[client]** Git host + CI runner (GitHub Actions, GitLab CI…) for the CI gate | M9 + capstone | Run the CI gate locally with `make check` / `pytest` and show the YAML |
| 6 | **[client]** Optional AWS (Glue, Redshift) and Snowflake sandboxes with cost limits | M6, M7 stack demos | Use the stack-mapping tables in the playbooks and screenshots; nothing in the core labs depends on them |
| 7 | **[client]** BI tool participants may use (Power BI, Tableau, QuickSight…) | M11 + capstone | Charts in the lab app or a Python charting library |
| 8 | **[client]** Sponsor for the capstone: who attends Day 8 reviews? Do they want scoring weights changed? | Day 8 | Default equal weights (see Capstone page) |
| 9 | **[client]** Regulatory SME (Banking and/or Healthcare) for 20 minutes in Module 10 | M10 regulatory content is "to confirm with an SME" | Use the checklist prompts; say clearly that it's not legal advice |
| 10 | **[client]** Participant list with stack and years of experience | Pairing and teams | Run a 2-minute show of hands on Day 1 |

## T-3 weeks: datasets (stage them yourself, check the terms)

> All exercises use **public, synthetic or de-identified** data only. The lab app ships seeded synthetic samples shaped like these datasets, so every lab works even if a download is blocked.

| Dataset | Brief | How to get it | Terms to check |
|---|---|---|---|
| **PaySim** (synthetic mobile money, ~6.3M rows) | B1 | `kaggle datasets download -d ealaxi/paysim1` (needs a Kaggle API token) | Licence shown on the Kaggle page; check redistribution inside the client |
| **Home Credit Default Risk** | B2 | `kaggle competitions download -c home-credit-default-risk` (you must accept the competition rules on the website first) | **Check that the competition rules allow use in a corporate training.** If unsure, use the lab app's synthetic sample |
| **Synthea** (synthetic patients) | H1, H2 | Download the Synthea jar from the synthetichealth/synthea GitHub releases, then `java -jar synthea-with-dependencies.jar -p 1000 Massachusetts --exporter.csv.export=true` | Open-source licence; output is synthetic |
| **MIMIC-IV Clinical Database Demo** (100 patients) | H2 | From PhysioNet, "MIMIC-IV Clinical Database Demo" (open access, no credentialing for the demo). Use the latest version listed there | Open data licence shown on the PhysioNet page. **Do not** substitute the full MIMIC-IV, which requires credentialing |

After download:

1. Put the files under `lab-template/data/raw/<dataset>/` on a USB drive *and* a shared drive.
2. Inject duplicates and conflicts into Synthea for brief H1: `python lab-template/scripts/inject_duplicates.py` (copies 10% of patients with nickname, typo, DOB swap and missing-SSN variants).
3. Sample PaySim to 200k rows for laptops: `python lab-template/scripts/sample_paysim.py --rows 200000` (keeps all fraud rows, which preserves the imbalance teaching point).

## T-2 weeks: build and rehearse

- [ ] Clone the course repo, then run `npm install`, `npm run smoke` (all checks green) and `npm run dev`.
- [ ] Create a **Groq** account, generate a key, set a **spend limit**, and run every LLM lab once with your key (M2 red-team, M3, M4, M5, M6 ADR, M7 plan, M8, M10 adjudicator, M11 AI chart, capstone incident note).
- [ ] Note the **rate limits** of the client's Groq tier. With 20+ participants on one org key you **will** hit requests-per-minute limits in M3 and M8. Prefer one key per participant (BYOK), or stagger the start of a lab by table.
- [ ] Connect *your* coding agent to the lab MCP server (`http://localhost:3000/api/mcp`) and run the M4 exercise prompt.
- [ ] Prepare the **legacy job sample** (M9): the lab app has one (`claims_nightly`). Better: ask the client for a sanitized real legacy job (SQL, Informatica mapping export or a stored procedure). It lands far better.
- [ ] Prepare **incident scenarios** for each capstone brief (Capstone page lists 3 per brief) and decide how you'll inject them (a data file swap, a config change, a seeded bug).
- [ ] Re-verify the **coding-agent calibration table** (M1) against current vendor docs; agent features change monthly.
- [ ] Dry run Day 1 and Day 2 end to end with a colleague, with a timer.

## T-1 week: logistics

- [ ] Send participants the **pre-work email** (template below).
- [ ] Form capstone teams of 3–5 people, mixed stacks and seniority, with the same domain preference.
- [ ] Print or share: the AIDLC loop poster, the review rubric, the capstone briefs.
- [ ] Check the room: projector resolution (the app is designed for 1440px+), power strips, Wi-Fi capacity, whiteboard.

### Pre-work email template

```
Subject: AI-Native for Data Engineers: setup before Day 1 (≈30 min)

Hi all,

Please complete these steps before Day 1:
1. Install: Node.js 20+, Python 3.10+, Java 17 (for PySpark), Git. Docker is optional.
2. Make sure your coding agent (Claude Code / GitHub Copilot / Gemini) works in agent mode.
3. Create a Groq API key at console.groq.com (or use the key provided by <client>) and set a spend limit.
4. Clone <repo-url>, run `npm install`, then `npm run dev`, and open http://localhost:3000.
   Click "Add Groq key" and use "Test & fetch models" to check the key works.
5. Optional: `cd lab-template && python -m venv .venv && pip install -r requirements.txt`

We will only use public, synthetic or de-identified data. Please do NOT bring production data.
See you on <date>!
```

## Day before

- [ ] `npm run smoke` passes on the delivery laptop; `npm run build && npm start` runs (more stable than dev mode for long sessions).
- [ ] Test `curl https://api.groq.com` from the **training room network**.
- [ ] Datasets on USB as a fallback. A hotspot as a network fallback.
- [ ] Browser zoom set so the sidebar and a lab fit on the projector.

## Morning of each day (10 minutes)

- [ ] App running, logged in, key set, token ledger cleared (Module 10 → Tokenomics → trash icon) **only on Day 2** (so the ledger from Day 2 on is "the room's").
- [ ] Open the day's run sheet, the first module playbook and the lab page in tabs.
- [ ] Write the day's agenda and the AIDLC loop on the whiteboard.
