"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Sparkles, Lock, Unlock, GitBranch } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Callout, Card, CodeBlock, DataTable, ErrorBox, LabHeader, Markdown, Stat, Tabs, cx, inputCls } from "../ui";
import { useApi } from "../providers";
import { getData, rng, type Row } from "@/lib/data/datasets";
import { fnv1a, tokenize } from "@/lib/guardrails";

interface RunLog { run: number; mode: string; started: string; input: number; rejected: Record<string, number>; deduped: number; output: number; targetRows: number; hash: string; steps: string; ms: number }

function batchTransform(raw: Row[], dedup: boolean, stepRange: [number, number]) {
  const t0 = performance.now();
  const inRange = raw.filter((r) => (r.step as number) >= stepRange[0] && (r.step as number) <= stepRange[1]);
  const rejected: Record<string, number> = { "amount < 0": 0, "oldbalanceOrg is null": 0 };
  const valid: Row[] = [];
  for (const r of inRange) {
    if ((r.amount as number) < 0) rejected["amount < 0"]++;
    else if (r.oldbalanceOrg === null) rejected["oldbalanceOrg is null"]++;
    else valid.push(r);
  }
  const seen = new Set<string>();
  const unique = dedup ? valid.filter((r) => (seen.has(String(r.txn_id)) ? false : (seen.add(String(r.txn_id)), true))) : valid;
  const curated = unique.map((r) => ({
    txn_id: r.txn_id, step: r.step, type: r.type, amount: r.amount,
    origin_tok: tokenize(String(r.nameOrig)), dest_is_merchant: String(r.nameDest).startsWith("M"),
    balance_error: Math.round(((r.oldbalanceOrg as number) - (r.amount as number) - (r.newbalanceOrig as number)) * 100) / 100,
    emptied_account: r.newbalanceOrig === 0 && (r.oldbalanceOrg as number) > 0,
    high_value_policy: (r.amount as number) > 150000 ? "FAP-07 escalate" : "",
    isFraud: r.isFraud,
  }));
  return { curated, rejected, deduped: valid.length - unique.length, ms: Math.round(performance.now() - t0) };
}

const hourly = (rows: Row[]) => {
  const m = new Map<number, { step: number; txns: number; frauds: number; amount: number }>();
  for (const r of rows) {
    const s = r.step as number;
    const a = m.get(s) ?? { step: s, txns: 0, frauds: 0, amount: 0 };
    a.txns++; a.frauds += r.isFraud as number; a.amount += r.amount as number;
    m.set(s, a);
  }
  return [...m.values()].sort((a, b) => a.step - b.step).map((x) => ({ ...x, amount: Math.round(x.amount) }));
};

export default function M7() {
  const [tab, setTab] = useState<"plan" | "batch" | "stream" | "reconcile">("plan");
  const [approved, setApproved] = useState(false);
  const [streamAgg, setStreamAgg] = useState<Map<number, { txns: number; frauds: number; amount: number }>>(new Map());
  return (
    <div className="space-y-5">
      <LabHeader num={7}
        core={["Generate a build plan and approve it (the run buttons unlock only after approval).", "Run the batch pipeline twice in APPEND mode, then twice in OVERWRITE mode, and explain the row counts and hashes.", "Replay the stream with late data and compare the late-dropped counts across watermarks."]}
        stretch={["Reconcile batch vs streaming per hour and explain every difference.", "Backfill steps 10 to 12 only and prove the other partitions did not change (hash).", "Ask your coding agent to implement the same pipeline in PySpark in lab-template/ from the approved plan."]} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "plan", label: "① Plan first" }, { id: "batch", label: "② Batch pipeline" }, { id: "stream", label: "③ Streaming replay" }, { id: "reconcile", label: "④ Reconcile" }]} />
      {!approved && tab !== "plan" && <Callout kind="warn" title="No approved plan yet">Plan-then-build: go to ① and approve a plan. You can explore, but the team rule is &quot;no build without an approved plan&quot;.</Callout>}
      {tab === "plan" && <PlanTab approved={approved} setApproved={setApproved} />}
      {tab === "batch" && <BatchTab approved={approved} />}
      {tab === "stream" && <StreamTab approved={approved} onAgg={setStreamAgg} />}
      {tab === "reconcile" && <Reconcile streamAgg={streamAgg} />}
    </div>
  );
}

function PlanTab({ approved, setApproved }: { approved: boolean; setApproved: (b: boolean) => void }) {
  const api = useApi();
  const [goal, setGoal] = useState("Build the bank_txn pipeline over PaySim: ingest raw CSV, validate against contracts/bank_transactions.contract.yaml, dedup on txn_id, compute balance_error and emptied_account features, tokenize account ids, publish hourly aggregates; then add a streaming path that replays by step with a 1-step watermark.");
  const [stack, setStack] = useState("PySpark local + Parquet (reference lab track)");
  const [plan, setPlan] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const gen = async () => {
    setBusy(true); setErr(null); setApproved(false);
    try { setPlan((await api<{ result: string }>("/api/generate", { task: "plan", input: { goal, stack, contract: "contracts/bank_transactions.contract.yaml", conventions: "conventions/layers.yaml" } })).result); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
      <Card title="Ask the coding agent for a PLAN, not code">
        <div className="space-y-2">
          <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={7} className={inputCls + " text-xs"} />
          <select value={stack} onChange={(e) => setStack(e.target.value)} className={inputCls + " text-xs"}>
            {["PySpark local + Parquet (reference lab track)", "Databricks (Delta, Workflows)", "AWS Glue + Redshift", "Snowflake (Snowpipe, Tasks, Dynamic Tables)", "dbt on Snowflake", "Informatica IDMC"].map((s) => <option key={s}>{s}</option>)}
          </select>
          <Button onClick={gen} loading={busy}><Sparkles className="h-4 w-4" />Generate plan</Button>
          <ErrorBox error={err} />
          <CodeBlock title="Same prompt for your coding agent" code={`Read AGENTS.md, contracts/ and conventions/.\nDO NOT write code yet. Produce a numbered plan for:\n${goal}\nStack: ${stack}\nFor each step: file to create, the test that proves it, and how re-runs stay idempotent.\nStop and wait for my approval.`} />
        </div>
      </Card>
      <Card title="Plan review" right={plan && <Button variant={approved ? "success" : "secondary"} onClick={() => setApproved(!approved)}>{approved ? <><Unlock className="h-4 w-4" />Approved</> : <><Lock className="h-4 w-4" />Approve plan</>}</Button>}>
        {plan ? <Markdown>{plan}</Markdown> : <p className="text-sm text-slate-400">Review checklist: are the steps small? Is there a test per step? Is idempotency addressed? Are PII and logs handled? Is anything outside the sandbox?</p>}
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-semibold text-indigo-600">Or paste / edit the plan your own coding agent produced</summary>
          <textarea value={plan} onChange={(e) => { setPlan(e.target.value); setApproved(false); }} rows={10} className={inputCls + " mt-2 font-mono text-xs"} placeholder="Paste the numbered plan from Claude Code / Copilot / Gemini here…" />
        </details>
      </Card>
    </div>
  );
}

function BatchTab({ approved }: { approved: boolean }) {
  const raw = useMemo(() => getData("paysim"), []);
  const [mode, setMode] = useState<"overwrite" | "append">("append");
  const [dedup, setDedup] = useState(true);
  const [range, setRange] = useState<[number, number]>([1, 48]);
  const [target, setTarget] = useState<Row[]>([]);
  const [logs, setLogs] = useState<RunLog[]>([]);
  const run = () => {
    const { curated, rejected, deduped, ms } = batchTransform(raw, dedup, range);
    let next: Row[];
    if (mode === "append") next = [...target, ...curated];
    else next = [...target.filter((r) => (r.step as number) < range[0] || (r.step as number) > range[1]), ...curated]; // overwrite the partitions in range
    next.sort((a, b) => (a.step as number) - (b.step as number) || String(a.txn_id).localeCompare(String(b.txn_id)));
    setTarget(next);
    setLogs((l) => [{ run: l.length + 1, mode, started: new Date().toLocaleTimeString(), input: raw.filter((r) => (r.step as number) >= range[0] && (r.step as number) <= range[1]).length, rejected, deduped, output: curated.length, targetRows: next.length, hash: fnv1a(JSON.stringify(next.map((r) => r.txn_id))), steps: `${range[0]}–${range[1]}`, ms }, ...l]);
  };
  const dupInTarget = target.length - new Set(target.map((r) => r.txn_id)).size;
  return (
    <div className="space-y-4">
      <Card title="Pipeline: raw → validate → dedup → transform → enrich → curated (partitioned by step)" icon={<GitBranch className="h-4 w-4" />}>
        <div className="flex flex-wrap items-end gap-4">
          <div><div className="text-xs font-semibold mb-1">Write mode</div><Tabs value={mode} onChange={setMode} tabs={[{ id: "append", label: "Append (naive)" }, { id: "overwrite", label: "Overwrite partitions (idempotent)" }]} /></div>
          <label className="flex items-center gap-1.5 text-xs font-semibold"><input type="checkbox" checked={dedup} onChange={(e) => setDedup(e.target.checked)} className="accent-blue-600" />Dedup on txn_id</label>
          <label className="text-xs font-semibold">Steps (backfill range)
            <div className="flex gap-1 mt-1"><input type="number" min={1} max={48} value={range[0]} onChange={(e) => setRange([+e.target.value, range[1]])} className={inputCls + " w-20"} /><input type="number" min={1} max={48} value={range[1]} onChange={(e) => setRange([range[0], +e.target.value])} className={inputCls + " w-20"} /></div>
          </label>
          <Button onClick={run} disabled={!approved}><Play className="h-4 w-4" />Run pipeline</Button>
          <Button variant="ghost" onClick={() => { setTarget([]); setLogs([]); }}><RotateCcw className="h-4 w-4" />Reset target</Button>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Target rows" value={target.length.toLocaleString()} />
        <Stat label="Duplicate txn_id in target" value={dupInTarget} color={dupInTarget ? "text-rose-600" : "text-emerald-600"} />
        <Stat label="Runs" value={logs.length} />
        <Stat label="Target hash" value={<span className="font-mono text-base">{logs[0]?.hash ?? "—"}</span>} sub={logs[1] ? (logs[0].hash === logs[1].hash ? "same as previous run ✓" : "changed vs previous run") : undefined} />
      </div>
      <Card title="Run log & lineage (what a reviewer or auditor reads)">
        <DataTable rows={logs.map((l) => ({ run: l.run, mode: l.mode, steps: l.steps, started: l.started, input_rows: l.input, rejected: Object.entries(l.rejected).map(([k, v]) => `${k}: ${v}`).join("; "), deduped: l.deduped, written: l.output, target_rows: l.targetRows, output_hash: l.hash, ms: l.ms }))} />
        <p className="mt-2 text-xs text-slate-500">Lineage: raw/paysim.csv → clean (contract: amount ≥ 0, oldbalanceOrg not null, unique txn_id) → curated/bank_txn (tokenized origin, FAP-07 enrichment). Rejected rows go to quarantine, and are never silently dropped.</p>
      </Card>
      {target.length > 0 && <Card title="Curated output (first rows)"><DataTable rows={target.slice(0, 25)} /></Card>}
    </div>
  );
}

interface Ev { row: Row; arrival: number }

function StreamTab({ approved, onAgg }: { approved: boolean; onAgg: (m: Map<number, { txns: number; frauds: number; amount: number }>) => void }) {
  const raw = useMemo(() => getData("paysim").filter((r) => (r.amount as number) >= 0), []);
  const [latePct, setLatePct] = useState(10);
  const [allowed, setAllowed] = useState(1);
  const [microBatch, setMicroBatch] = useState(1);
  const [tick, setTick] = useState(0); // processing-time step
  const [playing, setPlaying] = useState(false);
  const stateRef = useRef({ agg: new Map<number, { txns: number; frauds: number; amount: number }>(), lateAccepted: 0, lateDropped: 0, processed: 0, alerts: [] as Row[], seen: new Set<string>() });
  const [, force] = useState(0);

  const events: Ev[] = useMemo(() => {
    const r = rng(7);
    return raw.map((row) => ({ row, arrival: (row.step as number) + (r.chance(latePct / 100) ? r.int(1, 3) : 0) }));
  }, [raw, latePct]);

  const reset = () => { stateRef.current = { agg: new Map(), lateAccepted: 0, lateDropped: 0, processed: 0, alerts: [], seen: new Set() }; setTick(0); setPlaying(false); onAgg(new Map()); force((x) => x + 1); };
  useEffect(reset, [latePct, allowed]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = () => {
    const s = stateRef.current;
    const from = tick + 1;
    const to = Math.min(tick + microBatch, 51);
    for (let t = from; t <= to; t++) {
      const maxEventTimeSoFar = t; // event-time progress ~ processing time in this replay
      const watermark = maxEventTimeSoFar - allowed;
      for (const e of events.filter((x) => x.arrival === t)) {
        const step = e.row.step as number;
        const id = String(e.row.txn_id);
        if (s.seen.has(id)) continue; // idempotent consumer: dedup on txn_id
        s.seen.add(id);
        s.processed++;
        if (step < watermark) { s.lateDropped++; continue; }
        if (step < t) s.lateAccepted++;
        const a = s.agg.get(step) ?? { txns: 0, frauds: 0, amount: 0 };
        a.txns++; a.frauds += e.row.isFraud as number; a.amount += e.row.amount as number;
        s.agg.set(step, a);
        if ((e.row.type === "TRANSFER" || e.row.type === "CASH_OUT") && e.row.newbalanceOrig === 0 && (e.row.amount as number) > 100000) s.alerts.unshift(e.row);
      }
    }
    setTick(to);
    onAgg(new Map(s.agg));
    if (to >= 51) setPlaying(false);
  };
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(advance, 350);
    return () => clearTimeout(id);
  });

  const s = stateRef.current;
  const chart = Array.from({ length: 48 }, (_, i) => i + 1).map((step) => {
    const truth = raw.filter((r) => r.step === step);
    const st = s.agg.get(step);
    return { step, batch_txns: truth.length, stream_txns: step <= tick ? st?.txns ?? 0 : null };
  });
  return (
    <div className="space-y-4">
      <Card title="Replay PaySim as a stream (1 step = 1 hour, tumbling 1-hour windows)">
        <div className="flex flex-wrap items-end gap-5">
          <label className="text-xs font-semibold w-48">Late events: {latePct}%<input type="range" min={0} max={40} value={latePct} onChange={(e) => setLatePct(+e.target.value)} className="w-full accent-indigo-600" /></label>
          <label className="text-xs font-semibold w-48">Allowed lateness (watermark): {allowed} step(s)<input type="range" min={0} max={3} value={allowed} onChange={(e) => setAllowed(+e.target.value)} className="w-full accent-indigo-600" /></label>
          <label className="text-xs font-semibold w-40">Micro-batch: {microBatch} step(s)<input type="range" min={1} max={6} value={microBatch} onChange={(e) => setMicroBatch(+e.target.value)} className="w-full accent-indigo-600" /></label>
          <Button onClick={() => setPlaying(!playing)} disabled={!approved || tick >= 51}>{playing ? <><Pause className="h-4 w-4" />Pause</> : <><Play className="h-4 w-4" />Play</>}</Button>
          <Button variant="secondary" onClick={advance} disabled={!approved || tick >= 51}>Step</Button>
          <Button variant="ghost" onClick={reset}><RotateCcw className="h-4 w-4" />Reset</Button>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Processing time" value={`step ${tick}`} sub={`watermark = ${Math.max(0, tick - allowed)}`} />
        <Stat label="Events processed" value={s.processed.toLocaleString()} />
        <Stat label="Late, accepted" value={s.lateAccepted} color="text-amber-600" />
        <Stat label="Late, dropped" value={s.lateDropped} color={s.lateDropped ? "text-rose-600" : "text-slate-900"} sub="→ needs a late-data path" />
        <Stat label="Alerts fired" value={s.alerts.length} sub="emptied acct & > 100k" color="text-fuchsia-600" />
      </div>
      <Card title="Transactions per hour: streaming result vs batch truth">
        <div className="h-72">
          <ResponsiveContainer>
            <LineChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2ff" />
              <XAxis dataKey="step" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="batch_txns" stroke="#94a3b8" strokeDasharray="5 4" dot={false} name="batch (truth)" />
              <Line type="monotone" dataKey="stream_txns" stroke="#6366f1" strokeWidth={2.5} dot={false} name="streaming" connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
      {s.alerts.length > 0 && <Card title="Alert stream → off the hot path, into the Module 8 triage queue"><DataTable rows={s.alerts.slice(0, 8).map((r) => ({ txn_id: r.txn_id, step: r.step, type: r.type, amount: r.amount, origin: tokenize(String(r.nameOrig)), isFraud_label: r.isFraud }))} /></Card>}
    </div>
  );
}

function Reconcile({ streamAgg }: { streamAgg: Map<number, { txns: number; frauds: number; amount: number }> }) {
  const truth = useMemo(() => {
    const { curated } = batchTransform(getData("paysim"), true, [1, 48]);
    return hourly(curated as Row[]);
  }, []);
  const rows = truth.map((b) => {
    const s = streamAgg.get(b.step);
    return { step: b.step, batch_txns: b.txns, stream_txns: s?.txns ?? 0, diff: (s?.txns ?? 0) - b.txns, batch_frauds: b.frauds, stream_frauds: s?.frauds ?? 0 };
  });
  const mismatched = rows.filter((r) => r.diff !== 0);
  return (
    <div className="space-y-4">
      {streamAgg.size === 0 && <Callout kind="info">Run the streaming replay first (tab ③), then come back.</Callout>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Hours compared" value={rows.length} />
        <Stat label="Hours that match" value={rows.length - mismatched.length} color="text-emerald-600" />
        <Stat label="Hours that differ" value={mismatched.length} color={mismatched.length ? "text-rose-600" : "text-emerald-600"} />
        <Stat label="Total diff" value={rows.reduce((a, r) => a + r.diff, 0)} />
      </div>
      <Card title="Batch (validated, deduped) vs streaming, per hour"><DataTable rows={rows} max={48} highlight={(r) => ((r.diff as number) !== 0 ? "bg-rose-50" : undefined)} /></Card>
      <Callout kind="trainer" title="Explain every difference">Expected causes: (1) late events beyond the watermark were dropped; (2) the stream path skips the null-balance contract rule while batch rejects those rows (a contract mismatch between paths); (3) the replay hasn&apos;t reached the hour yet. Ask: which path is the system of record for regulatory reporting? (Batch.) Which drives the alert SLA? (Streaming.) That is the hybrid ADR from Module 6.</Callout>
      <Badge color="violet">Stretch: make the stream path apply the same contract as batch, and watch the diffs shrink.</Badge>
    </div>
  );
}
