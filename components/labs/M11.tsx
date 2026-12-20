"use client";
import { useMemo, useState } from "react";
import { CheckCircle2, XCircle, Scale, Wrench, Sparkles, Clock } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Callout, Card, CodeBlock, DataTable, ErrorBox, LabHeader, Tabs, cx, fmtUSD, inputCls } from "../ui";
import { useApi, useApp } from "../providers";
import { getData } from "@/lib/data/datasets";

const COLORS = ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#0ea5e9", "#8b5cf6", "#ef4444", "#14b8a6"];

interface Tile { id: string; label: string; ai: number; fixed?: number; fmt: (n: number) => string; sql?: string; col?: string; source?: string; note?: string }

export default function M11() {
  const [tab, setTab] = useState<"bank" | "health" | "ai">("bank");
  return (
    <div className="space-y-5">
      <LabHeader num={11}
        core={["Reconcile at least THREE tiles on each dashboard to their source queries.", "Find the figures that don't match, explain why the AI-made calculation is wrong, and apply the fix.", "Generate one new chart with AI and verify it against its SQL."]}
        stretch={["Add an operational tile (review backlog or token cost) with its SLA threshold and colour rule.", "Decide who may see which view (fraud analyst, executive, clinician) and what must be masked.", "Rebuild one view in your own BI tool and reconcile it to the same SQL."]} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "bank", label: "🏦 Fraud & risk monitoring" }, { id: "health", label: "🏥 Clinical operations" }, { id: "ai", label: "✨ Generate a chart with AI" }]} />
      {tab === "bank" && <BankDash />}
      {tab === "health" && <HealthDash />}
      {tab === "ai" && <AiChart />}
    </div>
  );
}

function TileCard({ t, fixed, onFix }: { t: Tile; fixed: boolean; onFix: () => void }) {
  const api = useApi();
  const [res, setRes] = useState<{ value: number | null; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = fixed && t.fixed !== undefined ? t.fixed : t.ai;
  const reconcile = async () => {
    if (!t.sql) return;
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; rows: Record<string, number>[]; error?: string }>("/api/sql", { sql: t.sql }, { needsKey: false });
      setRes(r.ok ? { value: Number(r.rows[0]?.[t.col ?? "v"]) } : { value: null, error: r.error });
    } finally { setBusy(false); }
  };
  const match = res?.value !== undefined && res.value !== null && Math.abs(res.value - shown) < Math.max(0.005, Math.abs(res.value) * 0.0005);
  return (
    <div className={cx("rounded-2xl border bg-white p-4 shadow-sm", res && (match ? "border-emerald-300" : "border-rose-300"))}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{t.label}</div>
        {res && (match ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-rose-500" />)}
      </div>
      <div className="mt-1 text-2xl font-extrabold text-slate-900">{t.fmt(shown)}</div>
      {t.note && <div className="text-[10px] text-slate-400">{t.note}</div>}
      {res && <div className={cx("mt-1 text-xs font-semibold", match ? "text-emerald-700" : "text-rose-700")}>source query: {res.value === null ? res.error : t.fmt(res.value)} {match ? "✓ reconciled" : "✗ MISMATCH"}</div>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {t.sql ? <Button variant="secondary" className="!px-2 !py-1 text-[11px]" loading={busy} onClick={reconcile}><Scale className="h-3 w-3" />Reconcile</Button> : <Badge color="slate">source: {t.source}</Badge>}
        {res && !match && t.fixed !== undefined && !fixed && <Button variant="danger" className="!px-2 !py-1 text-[11px]" onClick={() => { onFix(); setRes(null); }}><Wrench className="h-3 w-3" />Apply fix</Button>}
      </div>
      {t.sql && <details className="mt-2"><summary className="cursor-pointer text-[10px] text-slate-400">source SQL</summary><pre className="mt-1 whitespace-pre-wrap rounded bg-slate-50 p-1.5 text-[10px]">{t.sql}</pre></details>}
    </div>
  );
}

function BankDash() {
  const { ledger } = useApp();
  const tx = useMemo(() => getData("paysim"), []);
  const [fixed, setFixed] = useState<Record<string, boolean>>({});
  const n = (x: number) => x.toLocaleString();
  const pct = (x: number) => `${x.toFixed(2)}%`;
  const money = (x: number) => x.toLocaleString(undefined, { maximumFractionDigits: 0 });
  const uniq = [...new Map(tx.map((r) => [r.txn_id, r])).values()];
  const tiles: Tile[] = [
    { id: "txns", label: "Transactions", ai: tx.length, fixed: uniq.length, fmt: n, sql: "SELECT COUNT(DISTINCT txn_id) AS v FROM transactions", note: "AI code: rows.length" },
    { id: "rate", label: "Fraud rate (by count)", ai: (100 * tx.filter((r) => r.isFraud === 1).reduce((a, r) => a + (r.amount as number), 0)) / tx.reduce((a, r) => a + Math.max(0, r.amount as number), 0), fixed: (100 * tx.filter((r) => r.isFraud === 1).length) / tx.length, fmt: pct, sql: "SELECT 100.0 * SUM(isFraud) / COUNT(*) AS v FROM transactions", note: "AI code: fraud amount / total amount" },
    { id: "risk", label: "Fraud amount at risk", ai: tx.filter((r) => r.isFraud === 1).reduce((a, r) => a + (r.amount as number), 0), fmt: money, sql: "SELECT SUM(amount) AS v FROM transactions WHERE isFraud = 1" },
    { id: "alerts", label: "Escalations (> 150k, FAP-07)", ai: tx.filter((r) => (r.type === "TRANSFER" || r.type === "CASH_OUT") && (r.amount as number) > 150000).length, fmt: n, sql: "SELECT COUNT(*) AS v FROM transactions WHERE type IN ('TRANSFER','CASH_OUT') AND amount > 150000" },
    { id: "rejects", label: "Contract rejects (quarantine)", ai: tx.filter((r) => (r.amount as number) < 0 || r.oldbalanceOrg === null).length, fmt: n, sql: "SELECT COUNT(*) AS v FROM transactions WHERE amount < 0 OR oldbalanceOrg IS NULL" },
    { id: "cost", label: "Agent token cost (session)", ai: ledger.reduce((a, e) => a + e.cost, 0), fmt: (x) => fmtUSD(x), source: "token ledger" },
  ];
  const byStep = useMemo(() => Array.from({ length: 48 }, (_, i) => ({ step: i + 1, frauds: tx.filter((r) => r.step === i + 1 && r.isFraud === 1).length, txns: tx.filter((r) => r.step === i + 1).length })), [tx]);
  const byType = useMemo(() => ["PAYMENT", "CASH_OUT", "CASH_IN", "TRANSFER", "DEBIT"].map((t) => ({ type: t, legit: tx.filter((r) => r.type === t && r.isFraud === 0).length, fraud: tx.filter((r) => r.type === t && r.isFraud === 1).length })), [tx]);
  return (
    <div className="space-y-4">
      <SlaStrip items={[["Scoring latency p99", "≤ 300 ms", "ok"], ["Held txn decided", "≤ 15 min", "warn"], ["Data freshness", "≤ 10 min", "ok"], ["Review backlog", "< 20 open", "ok"]]} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{tiles.map((t) => <TileCard key={t.id} t={t} fixed={!!fixed[t.id]} onFix={() => setFixed({ ...fixed, [t.id]: true })} />)}</div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Frauds per hour (step)"><div className="h-64"><ResponsiveContainer><LineChart data={byStep}><CartesianGrid strokeDasharray="3 3" stroke="#eef2ff" /><XAxis dataKey="step" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Line dataKey="frauds" stroke="#ec4899" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div></Card>
        <Card title="Transactions by type: fraud only on TRANSFER and CASH_OUT"><div className="h-64"><ResponsiveContainer><BarChart data={byType}><CartesianGrid strokeDasharray="3 3" stroke="#eef2ff" /><XAxis dataKey="type" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Legend /><Bar dataKey="legit" stackId="a" fill="#6366f1" /><Bar dataKey="fraud" stackId="a" fill="#ec4899" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
      </div>
      <Callout kind="trainer" title="Answer key (don't show until they've tried)">Two tiles are wrong. <b>Transactions</b> counts the 20 duplicate rows. <b>Fraud rate</b> is labelled &quot;by count&quot; but the AI computed it by amount. Both look plausible, and that is the lesson: every figure needs a source query and a definition.</Callout>
    </div>
  );
}

function HealthDash() {
  const adm = useMemo(() => getData("admissions"), []);
  const claims = useMemo(() => getData("claims"), []);
  const [fixed, setFixed] = useState<Record<string, boolean>>({});
  const n = (x: number) => x.toLocaleString();
  const pct = (x: number) => `${x.toFixed(2)}%`;
  const subjects = new Set(adm.map((r) => r.subject_id)).size;
  const tiles: Tile[] = [
    { id: "adm", label: "Admissions", ai: adm.length, fmt: n, sql: "SELECT COUNT(*) AS v FROM admissions" },
    { id: "readmit", label: "30-day readmission rate", ai: (100 * adm.filter((r) => r.readmit_30d === 1).length) / subjects, fixed: (100 * adm.filter((r) => r.readmit_30d === 1).length) / adm.length, fmt: pct, sql: "SELECT 100.0 * SUM(readmit_30d) / COUNT(*) AS v FROM admissions", note: "AI code: readmits / distinct patients" },
    { id: "lactate", label: "Sepsis-risk alerts (lactate > 2)", ai: adm.filter((r) => (r.max_lactate as number) > 2).length, fmt: n, sql: "SELECT COUNT(*) AS v FROM admissions WHERE max_lactate > 2" },
    { id: "aki", label: "AKI signals (admissions, creatinine > 1.5)", ai: new Set(adm.filter((r) => (r.max_creatinine as number) > 1.5).map((r) => r.subject_id)).size, fixed: adm.filter((r) => (r.max_creatinine as number) > 1.5).length, fmt: n, sql: "SELECT COUNT(*) AS v FROM admissions WHERE max_creatinine > 1.5", note: "AI code: distinct patients with a signal" },
    { id: "coder", label: "Claims awaiting harmonization", ai: claims.filter((r) => r.DIAGNOSIS_CODE === null).length, fmt: n, sql: "SELECT COUNT(*) AS v FROM claims WHERE DIAGNOSIS_CODE IS NULL" },
    { id: "dq", label: "Quarantined admissions (CAD-05)", ai: adm.filter((r) => (r.age as number) > 120 || String(r.dischtime) < String(r.admittime)).length, fmt: n, sql: "SELECT COUNT(*) AS v FROM admissions WHERE age > 120 OR dischtime < admittime" },
  ];
  const byType = useMemo(() => Object.entries(adm.reduce<Record<string, number>>((a, r) => ({ ...a, [String(r.admission_type)]: (a[String(r.admission_type)] ?? 0) + 1 }), {})).map(([name, value]) => ({ name, value })), [adm]);
  const byAge = useMemo(() => ["18-44", "45-64", "65-79", "80+"].map((b, i) => { const [lo, hi] = [[18, 44], [45, 64], [65, 79], [80, 120]][i]; const g = adm.filter((r) => (r.age as number) >= lo && (r.age as number) <= hi); return { band: b, rate: g.length ? Math.round((1000 * g.filter((r) => r.readmit_30d === 1).length) / g.length) / 10 : 0, n: g.length }; }), [adm]);
  return (
    <div className="space-y-4">
      <SlaStrip items={[["Alert to care team", "≤ 5 min", "ok"], ["Clinician review", "100% of alerts", "ok"], ["Coder queue age", "< 2 days", "warn"], ["PHI on dashboard", "none (aggregates only)", "ok"]]} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{tiles.map((t) => <TileCard key={t.id} t={t} fixed={!!fixed[t.id]} onFix={() => setFixed({ ...fixed, [t.id]: true })} />)}</div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Admissions by type"><div className="h-64"><ResponsiveContainer><PieChart><Pie data={byType} dataKey="value" nameKey="name" outerRadius={90} label>{byType.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div></Card>
        <Card title="Readmission rate by age band (%)"><div className="h-64"><ResponsiveContainer><BarChart data={byAge}><CartesianGrid strokeDasharray="3 3" stroke="#ecfdf5" /><XAxis dataKey="band" /><YAxis /><Tooltip /><Bar dataKey="rate" fill="#10b981" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
      </div>
      <Callout kind="trainer" title="Answer key">The <b>readmission rate</b> divides by distinct patients instead of admissions (wrong denominator). <b>AKI signals</b> counts distinct patients, but the tile (and CAD-05 alerting) is per admission: a unit-of-analysis bug. Note that neither readmission chart shows any patient-level PHI: publish aggregates, with access control and masking.</Callout>
    </div>
  );
}

function SlaStrip({ items }: { items: [string, string, "ok" | "warn"][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(([k, v, s]) => <div key={k} className={cx("flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold", s === "ok" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}><Clock className="h-3.5 w-3.5" />{k}: {v}</div>)}
    </div>
  );
}

const AI_QS = ["Fraud count and total fraud amount by transaction type", "Number of transactions per step for the first 24 steps", "Average length of stay by admission type", "Claims by payer and status", "Readmission rate by discharge location"];

function AiChart() {
  const api = useApi();
  const [q, setQ] = useState(AI_QS[0]);
  const [res, setRes] = useState<{ title: string; sql: string; chartType: "bar" | "line" | "pie"; x: string; y: string; caveat?: string; run: { ok: boolean; rows: Record<string, unknown>[]; error?: string } } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [check, setCheck] = useState<string | null>(null);
  const gen = async () => {
    setBusy(true); setErr(null); setRes(null); setCheck(null);
    try { setRes((await api<{ result: typeof res }>("/api/generate", { task: "chart", input: { question: q } })).result); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const rows = res?.run.rows ?? [];
  const verify = async () => {
    if (!res) return;
    const r = await api<{ ok: boolean; rows: Record<string, unknown>[] }>("/api/sql", { sql: res.sql }, { needsKey: false });
    const sum = (rs: Record<string, unknown>[]) => rs.reduce((a, x) => a + Number(x[res.y] ?? 0), 0);
    setCheck(r.ok ? `Independent re-run: ${r.rows.length} rows, Σ${res.y} = ${sum(r.rows).toLocaleString()} · chart: ${rows.length} rows, Σ = ${sum(rows).toLocaleString()} → ${sum(r.rows) === sum(rows) ? "✓ consistent" : "✗ differs"}. Now check the SQL logic against the business definition yourself.` : "re-run failed");
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
      <Card title="Ask for a chart">
        <div className="space-y-2">
          {AI_QS.map((x) => <button key={x} onClick={() => setQ(x)} className={cx("block w-full rounded-lg border px-2.5 py-1.5 text-left text-xs", q === x ? "border-indigo-300 bg-indigo-50" : "border-slate-200")}>{x}</button>)}
          <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} className={inputCls + " text-xs"} />
          <Button onClick={gen} loading={busy}><Sparkles className="h-4 w-4" />Generate chart</Button>
          <ErrorBox error={err} />
        </div>
      </Card>
      <div className="space-y-4">
        {res && (
          <>
            <Card title={res.title} right={<Button variant="secondary" onClick={verify}><Scale className="h-4 w-4" />Verify</Button>}>
              {!res.run.ok ? <ErrorBox error={`SQL failed: ${res.run.error}. A real-world AI failure: fix the SQL or regenerate.`} /> : (
                <div className="h-72"><ResponsiveContainer>
                  {res.chartType === "line" ? <LineChart data={rows}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey={res.x} fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Line dataKey={res.y} stroke="#6366f1" strokeWidth={2.5} /></LineChart>
                    : res.chartType === "pie" ? <PieChart><Pie data={rows} dataKey={res.y} nameKey={res.x} outerRadius={100} label>{rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend /></PieChart>
                    : <BarChart data={rows}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey={res.x} fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Bar dataKey={res.y} fill="#8b5cf6" radius={[6, 6, 0, 0]} /></BarChart>}
                </ResponsiveContainer></div>
              )}
              {res.caveat && <p className="mt-2 text-xs text-slate-500">AI caveat: {res.caveat}</p>}
              {check && <div className="mt-2 rounded-lg bg-indigo-50 p-2 text-xs">{check}</div>}
            </Card>
            <CodeBlock code={res.sql} lang="sql" title="Generated SQL (review it like code)" />
            <DataTable rows={rows} max={30} />
          </>
        )}
      </div>
    </div>
  );
}
