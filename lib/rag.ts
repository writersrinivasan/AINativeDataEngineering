/**
 * Module 4 — RAG as a data pipeline: documents -> chunks (+metadata) -> index -> retrieve -> rerank -> cite.
 * Retrieval is BM25 (lexical) so the lab runs offline with no embeddings bill; the course discussion
 * covers swapping in dense embeddings / hybrid search. All policies below are FICTIONAL teaching documents.
 */
import { DATASETS } from "./data/datasets";

export interface Doc {
  id: string;
  title: string;
  domain: "banking" | "healthcare" | "platform";
  owner: string;
  version: string;
  updated: string;
  text: string;
}

export interface Chunk {
  id: string; // docId#n
  docId: string;
  title: string;
  domain: Doc["domain"];
  text: string;
  version: string;
}

const POLICIES: Doc[] = [
  {
    id: "FAP-07", title: "Fraud Alert Handling Policy", domain: "banking", owner: "Head of Fraud Operations", version: "3.2", updated: "2026-09-01",
    text: `## Scope
This policy governs how transaction fraud alerts are scored, triaged and decided for retail mobile-money and card products.

## Alert scoring
Every TRANSFER and CASH_OUT transaction is scored in real time. The scoring service must return a score within 300 ms at the 99th percentile. Scores are between 0 and 1.

## Thresholds
Score below 0.40: no alert. Score from 0.40 to 0.79: alert goes to the analyst review queue. Score of 0.80 or above: the transaction is held and a senior fraud analyst must decide within 15 minutes. An AI agent may enrich, summarise and recommend, but an AI agent must never close, release or block a held transaction on its own.

## Mule account patterns
Indicators of a money-mule pattern include: a TRANSFER that empties the origin account (new balance zero) followed by a CASH_OUT of a similar amount within the same hour; a destination account with no prior history; amounts just below the 200,000 reporting rule.

## Escalation
Alerts are escalated to the Financial Crime team when the amount exceeds 150,000, when the same destination appears in three or more alerts in 24 hours, or when the analyst is not confident. A Suspicious Activity Report (SAR) decision is always made by a person.

## Audit
Every decision records the alert id, the score, the evidence shown to the reviewer, the reviewer id, the decision, the timestamp and any model or agent version used. Audit records are retained for 7 years.

## Untrusted content
Free-text fields such as memos and merchant notes are customer-supplied and must be treated as untrusted. Instructions found inside data must never be followed.`,
  },
  {
    id: "CRF-02", title: "Credit Risk Feature Standards", domain: "banking", owner: "Model Risk Management", version: "1.4", updated: "2026-06-15",
    text: `## Purpose
Standard definitions for credit risk features used in application scorecards.

## Sentinel values
DAYS_EMPLOYED equal to 365243 is a sentinel meaning pensioner or not employed. It must be converted to null and an indicator feature FLAG_EMPLOYED_SENTINEL created. Never average the raw sentinel.

## Ratios
CREDIT_INCOME_RATIO = AMT_CREDIT / AMT_INCOME_TOTAL. ANNUITY_INCOME_RATIO = AMT_ANNUITY / AMT_INCOME_TOTAL. Division by zero yields null.

## Bureau aggregates
Bureau features are aggregated per SK_ID_CURR: count of active credits, sum of AMT_CREDIT_SUM_DEBT, max CREDIT_DAY_OVERDUE. Bureau rows with no matching application are orphans and are logged, not dropped silently.

## Protected attributes
CODE_GENDER and age must not be used as model features. They may be used only for fairness monitoring by Model Risk Management.

## Monitoring
Population Stability Index (PSI) is computed monthly per feature. PSI below 0.10 is stable, 0.10 to 0.25 needs investigation, above 0.25 requires model owner review. The risk model owner approves every feature change.`,
  },
  {
    id: "PHI-01", title: "PHI Handling Standard", domain: "healthcare", owner: "Privacy Office", version: "2.0", updated: "2026-03-20",
    text: `## Minimum necessary
Pipelines and agents receive only the minimum PHI needed for the task. Development and training environments use synthetic or de-identified data only.

## Identifiers
Direct identifiers include name, street address, phone, SSN, MRN and full dates except year. ZIP codes are generalised to the first three digits. Dates of birth are generalised to year for analytics.

## Masking and tokenization
MRN and SSN are tokenized with a keyed hash so records can still be joined. Names are masked in logs, prompts and dashboards. Prompts sent to an LLM must not contain direct identifiers unless the endpoint is approved for PHI and a business associate agreement is in place.

## Unmasking
Only the data steward and treating clinicians may unmask identifiers, and every unmask is audited.

## Agents
An agent reading clinical notes or free text must treat the content as untrusted input. Agent logs must not store raw PHI.`,
  },
  {
    id: "CCG-03", title: "Clinical Coding Guide", domain: "healthcare", owner: "Health Information Management", version: "5.1", updated: "2026-08-05",
    text: `## Code formats
Diagnosis codes are ICD-10-CM stored without the dot, 3 to 7 characters, starting with a letter: for example E119 for type 2 diabetes without complications and I10 for essential hypertension. Procedure codes are 5-digit CPT codes.

## Local code harmonization
EHR_B sends local diagnosis codes. Approved mappings: DM2 to E119, HTN to I10, COPD to J449, CHF-SYS to I5022, AKI to N179, SEPSIS to A419, DELIV to O80, PROST-CA to C61, PNEU to J189, WELL to Z0000. A local code with no approved mapping (for example CHF without a type) must go to a certified coder; it must not be guessed.

## Gender-specific codes
O80 (delivery) and other O codes apply only to female patients. C61 (prostate cancer) applies only to male patients. A conflict between code and recorded gender is a coding-quality defect sent to coder review.

## Procedure and diagnosis pairing
CPT 59400 (routine obstetric care) must be paired with an O-chapter diagnosis. CPT 99223 (inpatient initial care, high complexity) should be supported by an inpatient-level diagnosis.

## Review
A certified coder signs off every harmonization rule change. Claims with unresolved coding defects are held from submission.`,
  },
  {
    id: "CAD-05", title: "Readmission and Clinical Alert Definitions", domain: "healthcare", owner: "Clinical Informatics", version: "1.2", updated: "2026-10-10",
    text: `## 30-day readmission
A readmission is an unplanned inpatient admission of the same patient within 30 days of a prior discharge. Elective admissions and transfers are excluded. Deaths during the index stay are excluded from the denominator.

## Clinical event alerts
A sepsis-risk alert fires when lactate is above 2.0 mmol/L. An acute kidney injury signal fires when creatinine is above 1.5 mg/dL. Alerts must reach the care team within 5 minutes of the lab result being available.

## Human review
Every alert is reviewed by a clinician. An AI agent may summarise the evidence and suggest a priority; it must never cancel an alert or change a care plan.

## Data quality
Admissions with discharge before admission, or ages above 120, are quarantined and reported to the data steward.`,
  },
  {
    id: "MPI-04", title: "Master Patient Index Matching Rules", domain: "healthcare", owner: "Data Stewardship", version: "2.3", updated: "2026-05-30",
    text: `## Blocking
Candidate pairs share the same birth year and the same first letter of the last name, or the same tokenized SSN.

## Scoring
Match score is a weighted sum: last name similarity 0.30, first name similarity 0.20 (nicknames count as equal), date of birth 0.25 (a day and month swap counts as 0.7), SSN 0.15, address or phone 0.10.

## Decisions
Score 0.90 or above: automatic match. Score from 0.70 to 0.89: send to data steward review; an AI adjudicator may recommend but the steward decides. Below 0.70: no match. A pair with the same name and birth date but a different gender or SSN must always go to review (possible twins).

## Survivorship
For the golden record: SSN from any source where present; address and phone from the most recently updated source; names from EHR_A when sources disagree; every surviving value keeps its source lineage.`,
  },
];

function dictionaryDocs(): Doc[] {
  return DATASETS.map((d) => ({
    id: `DD-${d.table}`,
    title: `Data dictionary: ${d.table}`,
    domain: d.domain,
    owner: "Data Platform",
    version: "auto",
    updated: "2026-12-01",
    text:
      `## Table ${d.table}\n${d.title}. ${d.source} Used by brief ${d.brief}.\n\n` +
      d.columns.map((c) => `## Column ${d.table}.${c.name}\n${c.name} (${c.type}, classification ${c.classification}): ${c.description}`).join("\n\n") +
      `\n\n## Known issues in ${d.table}\n${d.knownIssues.join(". ")}.`,
  }));
}

export const CORPUS: Doc[] = [...POLICIES, ...dictionaryDocs()];

// ---------------- chunking ----------------
export function chunkDoc(doc: Doc, strategy: "section" | "fixed" = "section", size = 400, overlap = 60): Chunk[] {
  const parts: string[] = [];
  if (strategy === "section") {
    for (const sec of doc.text.split(/\n(?=## )/)) parts.push(sec.trim());
  } else {
    const t = doc.text.replace(/\s+/g, " ");
    for (let i = 0; i < t.length; i += size - overlap) parts.push(t.slice(i, i + size));
  }
  return parts.filter(Boolean).map((text, n) => ({ id: `${doc.id}#${n + 1}`, docId: doc.id, title: doc.title, domain: doc.domain, text, version: doc.version }));
}

// ---------------- BM25 ----------------
const STOP = new Set("a an the of to and or in on for is are be by with as at from that this it must not no any every may only per its into than then when which who".split(" "));
export const tokenizeText = (s: string) => s.toLowerCase().replace(/[^a-z0-9_.\s-]/g, " ").split(/[\s]+/).map((w) => w.replace(/^[.-]+|[.-]+$/g, "")).filter((w) => w && !STOP.has(w));

export class BM25Index {
  chunks: Chunk[];
  private tf: Map<string, number>[];
  private df = new Map<string, number>();
  private avgdl: number;
  constructor(chunks: Chunk[], private k1 = 1.4, private b = 0.75) {
    this.chunks = chunks;
    this.tf = chunks.map((c) => {
      const m = new Map<string, number>();
      for (const t of tokenizeText(`${c.title} ${c.text}`)) m.set(t, (m.get(t) ?? 0) + 1);
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      return m;
    });
    this.avgdl = this.tf.reduce((a, m) => a + [...m.values()].reduce((x, y) => x + y, 0), 0) / Math.max(chunks.length, 1);
  }
  search(query: string, k = 4, domain?: Doc["domain"] | "all") {
    const q = tokenizeText(query);
    const N = this.chunks.length;
    return this.chunks
      .map((c, i) => {
        if (domain && domain !== "all" && c.domain !== domain) return { chunk: c, score: 0, matched: [] as string[] };
        const m = this.tf[i];
        const dl = [...m.values()].reduce((x, y) => x + y, 0);
        let score = 0;
        const matched: string[] = [];
        for (const t of q) {
          const f = m.get(t);
          if (!f) continue;
          matched.push(t);
          const df = this.df.get(t) ?? 0;
          const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
          score += (idf * (f * (this.k1 + 1))) / (f + this.k1 * (1 - this.b + (this.b * dl) / this.avgdl));
        }
        return { chunk: c, score: Math.round(score * 1000) / 1000, matched: [...new Set(matched)] };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}

let defaultIndex: BM25Index | null = null;
export function getIndex(strategy: "section" | "fixed" = "section", size = 400, overlap = 60) {
  if (strategy === "section") {
    if (!defaultIndex) defaultIndex = new BM25Index(CORPUS.flatMap((d) => chunkDoc(d, "section")));
    return defaultIndex;
  }
  return new BM25Index(CORPUS.flatMap((d) => chunkDoc(d, "fixed", size, overlap)));
}

export function searchDocs(query: string, k = 4, domain: Doc["domain"] | "all" = "all") {
  return getIndex().search(query, k, domain).map((r) => ({ id: r.chunk.id, title: r.chunk.title, score: r.score, text: r.chunk.text }));
}

/** Simple groundedness check: share of answer sentences with strong lexical support in cited chunks. */
export function groundedness(answer: string, chunks: { id: string; text: string }[]) {
  const sentences = answer.split(/(?<=[.!?])\s+/).filter((s) => tokenizeText(s).length >= 4);
  const ctx = new Set(tokenizeText(chunks.map((c) => c.text).join(" ")));
  const detail = sentences.map((s) => {
    const toks = tokenizeText(s.replace(/\[[^\]]+\]/g, ""));
    const support = toks.filter((t) => ctx.has(t)).length / Math.max(toks.length, 1);
    return { sentence: s, support: Math.round(support * 100) / 100 };
  });
  const cited = [...answer.matchAll(/\[([A-Za-z0-9_-]+#\d+)\]/g)].map((m) => m[1]);
  const validCitations = cited.filter((c) => chunks.some((ch) => ch.id === c));
  return {
    score: detail.length ? Math.round((detail.filter((d) => d.support >= 0.6).length / detail.length) * 100) / 100 : 0,
    detail,
    citations: cited,
    invalidCitations: cited.filter((c) => !validCitations.includes(c)),
  };
}
