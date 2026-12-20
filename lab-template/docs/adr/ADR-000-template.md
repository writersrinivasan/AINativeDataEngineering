# ADR-000: <title>

Status: Proposed | Accepted | Superseded by ADR-xxx
Date: YYYY-MM-DD · Deciders: <names> · Brief: B1 | B2 | H1 | H2

## Context
What problem, which SLA/KPI, which constraints (latency, volume, regulation, cost)?

## Decision drivers
- e.g. alert latency ≤ 5 min; regulatory numbers must be reproducible; team skills

## Options considered
| Option | Pros | Cons | Cost |
|---|---|---|---|
| Batch | | | |
| Streaming | | | |
| Hybrid | | | |

## Decision
We choose … because …

## Consequences
Positive, negative, and what would make us revisit this decision.

## Review checklist result
- [ ] Idempotency and replay addressed
- [ ] Late data / watermark addressed
- [ ] PII/PHI handling per layer
- [ ] Where the LLM sits (never on the hot path of a latency SLA)
- [ ] Human gates for risky decisions
- [ ] Reviewed by: <name>, <date>
