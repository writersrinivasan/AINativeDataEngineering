# Spec: bank_txn_step curated table (brief B1)

**Owner:** fraud-data-team · **Contract:** contracts/bank_transactions.contract.yaml · **Status:** Approved (sample)

## Intent
Fraud Ops needs a curated, de-identified transaction table per hourly step to score and investigate fraud.

## Acceptance criteria
1. Every raw row ends up in exactly one place: curated, quarantine (with a reason), or counted as a duplicate.
   `input = written + rejected + deduped` in the run log.
2. `txn_id` is unique in curated. Producer retries are removed.
3. Rows with `amount < 0` or null `oldbalanceOrg` are quarantined with the rule name.
4. `nameOrig` is tokenized (`origin_tok`); `nameDest` is reduced to `dest_is_merchant`. No raw account ids in curated, logs or prompts.
5. Features: `balance_error`, `emptied_account`; enrichment: `high_value_policy = 'FAP-07 escalate'` when amount > 150,000.
6. Re-running the same step range gives the same output hash (idempotent). A backfill rewrites only its steps.
7. Partitioned by `step`. Run log in data/logs/runs.jsonl.

## Out of scope
Scoring models, alerting, the streaming path (see ADR for the hybrid design).

## Open questions
- Should quarantined rows be retried automatically when upstream fixes them? (owner: Fraud data lead)
