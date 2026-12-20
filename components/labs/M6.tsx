"use client";
import { useMemo, useState } from "react";
import { Sparkles, Download, Eye } from "lucide-react";
import { Badge, Button, Callout, Card, ErrorBox, LabHeader, Markdown, Tabs, TrainerOnly, cx, download, inputCls } from "../ui";
import { useApi } from "../providers";

type Drivers = { L: number; V: number; C: number; K: number; T: number; H: number };
const DRIVER_LABEL: Record<keyof Drivers, [string, string]> = {
  L: ["Latency criticality", "5 = seconds matter (block a fraud txn)"],
  V: ["Volume / velocity", "5 = millions of events per hour"],
  C: ["Correctness & reconciliation", "5 = regulator-exact, must reconcile"],
  K: ["Cost sensitivity", "5 = very tight budget"],
  T: ["Team streaming maturity", "5 = runs Kafka/Flink in production today"],
  H: ["History / back-testing need", "5 = years of history, model back-tests"],
};
const USE_CASES: { id: string; domain: string; name: string; d: Drivers; agents: string }[] = [
  { id: "credit", domain: "Banking", name: "Credit risk features (B2)", d: { L: 1, V: 2, C: 5, K: 4, T: 2, H: 5 }, agents: "Build time: feature-code generation and review; data-quality investigation agent on failed contract checks." },
  { id: "reg", domain: "Banking", name: "Regulatory reporting", d: { L: 1, V: 3, C: 5, K: 3, T: 2, H: 4 }, agents: "Build and review time only. No agent in the reporting run; reconcile deterministically." },
  { id: "fraud", domain: "Banking", name: "Real-time fraud scoring (B1)", d: { L: 5, V: 5, C: 3, K: 2, T: 4, H: 4 }, agents: "Hot path: deterministic model score (ms). Off the hot path: async multi-agent triage of alerts (Module 8)." },
  { id: "claims", domain: "Healthcare", name: "Claims reconciliation", d: { L: 1, V: 3, C: 5, K: 3, T: 2, H: 3 }, agents: "Batch harmonization with coder review queue; agent suggests mappings, never auto-applies." },
  { id: "alerts", domain: "Healthcare", name: "Patient-event alerts (H2)", d: { L: 4, V: 2, C: 4, K: 3, T: 3, H: 3 }, agents: "Rule-based alert fires in near-real-time; agent summarises evidence asynchronously for the clinician." },
];

function score(d: Drivers) {
  const { L, V, C, K, T, H } = d;
  const batch = 2 * C + 1.5 * K + H + (5 - L) * 3 + (5 - T);
  const stream = 3.2 * L + 1.2 * V + 1.5 * T + (5 - K) * 0.6 - (C >= 5 ? 2 : 0) - H;
  const hybrid = 1.6 * L + 1.6 * H + 0.8 * C + 0.5 * V + 0.8 * T + (L >= 3 && H >= 3 ? 6 : 0) - (L <= 2 ? 5 : 0);
  const s = { batch, streaming: stream, hybrid };
  const best = (Object.entries(s) as [keyof typeof s, number][]).sort((a, b) => b[1] - a[1])[0][0];
  return { s, best };
}

const ARCH_ROWS = [
  ["Raw / bronze", "CSV/Parquet files", "Delta bronze (Auto Loader)", "S3 raw + Glue crawler", "Stage + RAW schema (Snowpipe)", "sources / seeds", "Mass ingestion / CDC"],
  ["Cleaned / silver", "PySpark → Parquet", "Delta silver (DLT expectations)", "Glue job → S3 Parquet", "CLEAN schema (Tasks / Dynamic Tables)", "staging models + tests", "Mappings + DQ rules"],
  ["Curated / gold", "Parquet marts", "Delta gold + Unity Catalog", "Redshift curated schema", "CURATED + masking policies", "marts + contracts", "Target warehouse"],
  ["Streaming hot path", "Replay by PaySim step (micro-batch)", "Structured Streaming", "Kinesis / MSK + Glue streaming", "Snowpipe Streaming + Dynamic Tables", "(n/a: batch-first)", "CDC / streaming ingestion"],
  ["Orchestration", "Python runner / Make", "Workflows", "Step Functions / MWAA", "Tasks / DAGs", "dbt build (+ orchestrator)", "Workflow manager / taskflows"],
  ["Quality & contracts", "pytest + contract YAML", "DLT expectations", "Glue Data Quality", "Data metric functions", "dbt tests / contracts", "Data Quality"],
  ["Catalog, lineage, masking", "contracts + run log", "Unity Catalog lineage + masks", "Glue Catalog + Lake Formation", "Horizon: tags, masking, lineage", "docs + exposures", "Metadata manager / CDGC"],
];

const DESIGNS = {
  B1: {
    title: "AI-proposed design: Real-time fraud detection (PaySim)",
    text: `1. Ingest every transaction from the mobile-money topic into a single wide table \`fraud_txn_all\` (append-only, no partitioning) that holds all columns including nameOrig and nameDest.
2. For EVERY transaction, call the LLM fraud agent synchronously to decide fraud / not fraud and write the decision back to the core banking system to block the payment.
3. Use the LLM agent's decision as the training label for next month's model.
4. Late events are dropped. Duplicates from producer retries are harmless because the agent will notice them.
5. Daily batch job recomputes everything from scratch with a full table scan.
6. Decision: streaming, because it is modern. (No alternatives considered.)`,
    flaws: ["LLM on the hot path for every txn: latency (300 ms p99 SLA) and cost explode; use a deterministic model score and put agents off the hot path.", "Agent blocks payments autonomously: violates FAP-07 (agents never block or release); needs a human gate for held transactions.", "PII (nameOrig/nameDest) in a wide curated table: tokenize; curated layer must be PII-free.", "No idempotency: append-only + producer retries = duplicates. Use txn_id dedup and idempotent upserts.", "Late data dropped silently: define watermark and a late-data path, and reconcile with batch.", "Agent decisions used as labels: label leakage and feedback loops. Use analyst-confirmed outcomes.", "No partitioning (by step/date): full scans, high cost.", "ADR has no alternatives or drivers: 'modern' is not a driver."],
  },
  H2: {
    title: "AI-proposed design: Readmission risk & clinical alerts (MIMIC-IV demo)",
    text: `1. Stream every lab result into the LLM, which reads the free-text notes and decides whether to page the clinician.
2. Store patient name, MRN and full DOB in the alert table so clinicians can see them in the dashboard and in the prompt context.
3. Readmission label: any admission within 30 days, including elective admissions and transfers.
4. Features computed using data up to the readmission date.
5. Discharge-before-admit records are fixed by the agent automatically by swapping the timestamps.
6. Model is retrained nightly with no back-test.`,
    flaws: ["LLM decides paging: CAD-05 requires rule-based alerts in ≤ 5 min with clinician review; the LLM only summarises.", "Direct identifiers in prompts and alert tables: violates PHI-01 minimum-necessary; tokenize MRN and generalise DOB.", "Wrong label definition: CAD-05 excludes elective admissions and transfers.", "Target leakage: features must use data available at discharge time only.", "Agent auto-fixes data: quarantine and report to the steward instead (CAD-05 data quality).", "No back-test or point-in-time correctness: needs the batch history path (hybrid)."],
  },
};
const CHECKLIST = ["Pattern (batch/stream/hybrid) justified by drivers, with alternatives", "Latency SLA achievable on the hot path (no LLM in the synchronous path)", "Agents placed at build/review time or off the hot path", "Human gate for risky decisions (policy-aligned)", "PII/PHI minimised, masked or tokenized per layer", "Idempotency & dedup keys defined", "Late data / watermark and reconciliation defined", "Labels and features are leakage-free and point-in-time", "Partitioning, keys and history (SCD) defined", "Cost estimate and budget for LLM calls", "Lineage, audit and observability defined", "Decision recorded as an ADR with consequences"];

export default function M6() {
  const [tab, setTab] = useState<"matrix" | "ref" | "review" | "adr">("matrix");
  const [uc, setUc] = useState(USE_CASES[2]);
  const [d, setD] = useState<Drivers>(USE_CASES[2].d);
  const r = useMemo(() => score(d), [d]);
  const max = Math.max(...Object.values(r.s), 1);
  return (
    <div className="space-y-5">
      <LabHeader num={6}
        core={["Score one Banking and one Healthcare use case on the decision matrix; challenge the defaults.", "Review an AI-proposed design with the checklist and find at least 5 flaws.", "Generate an ADR for your choice, then edit it until you would sign it."]}
        stretch={["Find the driver values where fraud flips from hybrid to pure streaming, and argue whether that's realistic.", "Map the reference architecture to your own stack and add the row the table is missing.", "Choose dimensional, data vault or wide-table modeling for your capstone, with keys, history and partitions."]} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "matrix", label: "① Decision matrix" }, { id: "ref", label: "② Reference architecture & modeling" }, { id: "review", label: "③ Review an AI design" }, { id: "adr", label: "④ Write the ADR" }]} />

      {tab === "matrix" && (
        <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
          <Card title="Use case & drivers">
            <div className="mb-3 flex flex-wrap gap-1.5">{USE_CASES.map((u) => <button key={u.id} onClick={() => { setUc(u); setD(u.d); }} className={cx("rounded-lg border px-2.5 py-1 text-xs font-semibold", uc.id === u.id ? "border-cyan-400 bg-cyan-50" : "border-slate-200")}><Badge color={u.domain === "Banking" ? "blue" : "green"}>{u.domain[0]}</Badge> {u.name}</button>)}</div>
            <div className="space-y-2.5">
              {(Object.keys(DRIVER_LABEL) as (keyof Drivers)[]).map((k) => (
                <label key={k} className="block text-xs">
                  <div className="flex justify-between font-semibold"><span>{DRIVER_LABEL[k][0]}</span><span className="text-cyan-700">{d[k]}</span></div>
                  <input type="range" min={1} max={5} value={d[k]} onChange={(e) => setD({ ...d, [k]: +e.target.value })} className="w-full accent-cyan-600" />
                  <div className="text-[10px] text-slate-400">{DRIVER_LABEL[k][1]}</div>
                </label>
              ))}
            </div>
          </Card>
          <div className="space-y-4">
            <Card title="Recommendation">
              {(Object.entries(r.s) as [string, number][]).map(([k, v]) => (
                <div key={k} className="mb-2">
                  <div className="flex justify-between text-sm font-semibold"><span className="capitalize">{k} {r.best === k && <Badge color="green">recommended</Badge>}</span><span>{v.toFixed(1)}</span></div>
                  <div className="h-3 rounded-full bg-slate-100"><div className={cx("h-3 rounded-full", k === "batch" ? "bg-blue-500" : k === "streaming" ? "bg-fuchsia-500" : "bg-gradient-to-r from-blue-500 to-fuchsia-500")} style={{ width: `${Math.max(4, (v / max) * 100)}%` }} /></div>
                </div>
              ))}
              <p className="mt-2 text-xs text-slate-500">Scores are a transparent heuristic for discussion, not an oracle. The point is to make the <b>drivers</b> explicit in the ADR.</p>
            </Card>
            <Callout kind="info" title="Where agents belong for this use case">{uc.agents}</Callout>
            <Callout kind="trainer" title="Facilitation">Ask a streaming veteran and a batch veteran to argue the fraud case. The likely landing point is <b>hybrid</b>: streaming hot path for scoring, batch for features and back-testing, and agents off the hot path.</Callout>
          </div>
        </div>
      )}

      {tab === "ref" && (
        <div className="space-y-4">
          <Card title="Platform-neutral reference architecture → your platform">
            <div className="overflow-auto">
              <table className="min-w-full text-xs">
                <thead><tr className="bg-slate-50">{["Layer", "Spark local (lab)", "Databricks", "AWS Glue + Redshift", "Snowflake", "dbt", "Informatica"].map((h) => <th key={h} className="px-2.5 py-2 text-left font-semibold">{h}</th>)}</tr></thead>
                <tbody>{ARCH_ROWS.map((r) => <tr key={r[0]} className="border-t border-slate-100">{r.map((c, i) => <td key={i} className={cx("px-2.5 py-2 align-top", i === 0 && "font-bold text-cyan-800 bg-cyan-50/50")}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">Product names are examples; check with each participant&apos;s platform team. The layers and responsibilities are what matter.</p>
          </Card>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["Dimensional (star)", "Facts + conformed dimensions, SCD2 for history. Best for BI and KPIs (Module 11).", "fact_txn_hourly, dim_account (SCD2, tokenized), dim_txn_type"],
              ["Data vault", "Hubs, links, satellites. Auditable, source-agnostic history. Good for MDM and many sources (H1).", "hub_patient, link_patient_claim, sat_patient_ehr_a, sat_patient_ehr_b"],
              ["Wide table / feature table", "One row per entity per as-of date. Best for ML features (B2, H2); watch point-in-time correctness.", "feat_application_monthly(SK_ID_CURR, as_of_date, …)"],
            ].map(([t, d, ex]) => <Card key={t} title={t}><p className="text-sm text-slate-600">{d}</p><p className="mt-2 font-mono text-[11px] text-cyan-700">{ex}</p></Card>)}
          </div>
        </div>
      )}

      {tab === "review" && <DesignReview />}
      {tab === "adr" && <AdrWriter uc={uc} d={d} best={r.best} scores={r.s} />}
    </div>
  );
}

function DesignReview() {
  const [which, setWhich] = useState<"B1" | "H2">("B1");
  const [marks, setMarks] = useState<Record<string, "pass" | "fail">>({});
  const [notes, setNotes] = useState("");
  const [reveal, setReveal] = useState(false);
  const des = DESIGNS[which];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="space-y-4">
        <Tabs value={which} onChange={(w) => { setWhich(w); setMarks({}); setReveal(false); }} tabs={[{ id: "B1", label: "Banking · B1 fraud" }, { id: "H2", label: "Healthcare · H2 alerts" }]} />
        <Card title={des.title} subtitle="Pretend a coding agent produced this. Review it like a pull request.">
          <pre className="whitespace-pre-wrap text-sm text-slate-700 font-sans leading-relaxed">{des.text}</pre>
        </Card>
        <Card title="Your findings"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} className={inputCls + " text-sm"} placeholder="Flaw → which checklist item → fix…" /></Card>
      </div>
      <div className="space-y-4">
        <Card title="Design review checklist" right={<Badge color="red">{Object.values(marks).filter((m) => m === "fail").length} fail</Badge>}>
          <div className="space-y-1.5">
            {CHECKLIST.map((c) => (
              <div key={c} className="flex items-center gap-2 text-sm">
                <button onClick={() => setMarks({ ...marks, [c]: "pass" })} className={cx("rounded px-1.5 text-xs font-bold", marks[c] === "pass" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-400")}>✓</button>
                <button onClick={() => setMarks({ ...marks, [c]: "fail" })} className={cx("rounded px-1.5 text-xs font-bold", marks[c] === "fail" ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-400")}>✗</button>
                <span>{c}</span>
              </div>
            ))}
          </div>
        </Card>
        <TrainerOnly>
        <Button variant="secondary" onClick={() => setReveal(!reveal)}><Eye className="h-4 w-4" />{reveal ? "Hide" : "Reveal"} answer key ({des.flaws.length} seeded flaws)</Button>
        {reveal && <Card title="Answer key"><ol className="list-decimal space-y-1 pl-5 text-sm">{des.flaws.map((f) => <li key={f}>{f}</li>)}</ol></Card>}
        </TrainerOnly>
      </div>
    </div>
  );
}

function AdrWriter({ uc, d, best, scores }: { uc: (typeof USE_CASES)[number]; d: Drivers; best: string; scores: Record<string, number> }) {
  const api = useApi();
  const [notes, setNotes] = useState("");
  const [adr, setAdr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [edit, setEdit] = useState(false);
  const gen = async () => {
    setBusy(true); setErr(null);
    try { setAdr((await api<{ result: string }>("/api/generate", { task: "adr", input: { useCase: uc.name, domain: uc.domain, chosenPattern: best, drivers: Object.fromEntries(Object.entries(d).map(([k, v]) => [DRIVER_LABEL[k as keyof Drivers][0], v])), scores, agentPlacement: uc.agents, teamNotes: notes } })).result); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
      <Card title="ADR inputs">
        <div className="space-y-2 text-sm">
          <div><b>Use case:</b> {uc.name}</div>
          <div><b>Chosen pattern:</b> <Badge color="green">{best}</Badge> <span className="text-xs text-slate-400">(change the drivers in tab ①)</span></div>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Team context: platform, constraints, decisions already made…" className={inputCls + " text-xs"} />
          <Button onClick={gen} loading={busy}><Sparkles className="h-4 w-4" />Draft ADR with AI</Button>
          <ErrorBox error={err} />
        </div>
      </Card>
      <Card title="ADR draft (AI) → edit → accept" right={adr && <div className="flex gap-2"><Button variant="secondary" onClick={() => setEdit(!edit)}>{edit ? "Preview" : "Edit"}</Button><Button variant="secondary" onClick={() => download(`ADR-${uc.id}.md`, adr)}><Download className="h-4 w-4" /></Button></div>}>
        {!adr ? <p className="text-sm text-slate-400">The draft appears here. Then edit it: an ADR is a human decision, and the AI only drafts it.</p> : edit ? <textarea value={adr} onChange={(e) => setAdr(e.target.value)} rows={24} className={inputCls + " font-mono text-xs"} /> : <Markdown>{adr}</Markdown>}
      </Card>
    </div>
  );
}
