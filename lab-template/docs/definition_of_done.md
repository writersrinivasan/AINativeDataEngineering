# Definition of Done

A change is not done until every box is ticked. (Rebuild your own version in lab M1 → "Definition of Done" and replace this file.)

## Spec & contract
- [ ] Linked spec with acceptance criteria (docs/specs/)
- [ ] Data contract updated (schema, classification, quality rules, SLA)

## Code
- [ ] Plan approved before build
- [ ] Change is small and reviewable (< 300 lines)
- [ ] Idempotent: re-run gives the same output (hash in the run log)

## Tests
- [ ] Unit + contract tests pass in CI (`make check`)
- [ ] Golden-set / regression run for agents and RAG
- [ ] Seeded-defect check: tests fail when they should

## Data quality & lineage
- [ ] Row counts reconciled source → target (run log)
- [ ] Lineage + run log written
- [ ] No PII/PHI in logs, prompts or dashboards

## Agent safety
- [ ] Agent uses read-only tools by default
- [ ] Data content treated as untrusted input
- [ ] Human approval gate on risky decisions with audit trail

## Cost
- [ ] Tokens + cost per run logged
- [ ] Cost per record within budget

## Review
- [ ] AI output verified by a person
- [ ] A named person is accountable for the merge
