"use client";
import { useMemo, useState } from "react";
import { Bug, CheckCircle2, XCircle, GitPullRequest, Camera, Activity } from "lucide-react";
import { Badge, Button, Callout, Card, CodeBlock, DataTable, LabHeader, Stat, Tabs, cx } from "../ui";
import { useApp } from "../providers";
import { getData, LOCAL_CODE_MAP, type Row } from "@/lib/data/datasets";
import { fnv1a } from "@/lib/guardrails";

// ------------------------- pipeline under test -------------------------
type Defect = "none" | "D1" | "D2" | "D3" | "D4" | "D5";
const DEFECTS: Record<Defect, { title: string; diff: string }> = {
  none: { title: "No defect (main branch)", diff: "" },
  D1: { title: "Off-by-one hourly window", diff: "- const hour = r.step;\n+ const hour = r.step - 1;   // 'align to zero-based hours'" },
  D2: { title: "Nulls coalesced to 0", diff: "- if (r.oldbalanceOrg === null) continue; // reject\n+ const old = r.oldbalanceOrg ?? 0;          // 'avoid NaN'" },
  D3: { title: "Dedup step removed", diff: "- rows = dedupBy(rows, 'txn_id');\n+ // dedup is slow, removed for performance" },
  D4: { title: "Amount unit bug (thousands)", diff: "- amount: r.amount,\n+ amount: r.amount / 1000,   // 'report in k'" },
  D5: { title: "Typo in type filter", diff: "- const risky = ['TRANSFER', 'CASH_OUT'];\n+ const risky = ['TRANSFER', 'CASH-OUT'];" },
};

interface Feat { txn_id: string; hour: number; type: string; amount: number; balance_error: number; emptied_account: boolean; risky_type: boolean; isFraud: number }
function pipeline(input: Row[], defect: Defect): { out: Feat[]; rejected: number } {
  let rows = input.filter((r) => (r.amount as number) >= 0);
  let rejected = input.length - rows.length;
  if (defect !== "D3") { const s = new Set<string>(); rows = rows.filter((r) => (s.has(String(r.txn_id)) ? false : (s.add(String(r.txn_id)), true))); }
  const risky = defect === "D5" ? ["TRANSFER", "CASH-OUT"] : ["TRANSFER", "CASH_OUT"];
  const out: Feat[] = [];
  for (const r of rows) {
    if (r.oldbalanceOrg === null && defect !== "D2") { rejected++; continue; }
    const old = (r.oldbalanceOrg as number | null) ?? 0;
    out.push({
      txn_id: String(r.txn_id), hour: defect === "D1" ? (r.step as number) - 1 : (r.step as number), type: String(r.type),
      amount: defect === "D4" ? (r.amount as number) / 1000 : (r.amount as number),
      balance_error: Math.round((old - (r.amount as number) - (r.newbalanceOrig as number)) * 100) / 100,
      emptied_account: r.newbalanceOrig === 0 && old > 0, risky_type: risky.includes(String(r.type)), isFraud: r.isFraud as number,
    });
  }
  return { out, rejected };
}
const aggHash = (f: Feat[]) => {
  const m = new Map<number, [number, number]>();
  for (const x of f) { const a = m.get(x.hour) ?? [0, 0]; a[0]++; a[1] += x.amount; m.set(x.hour, a); }
  return fnv1a(JSON.stringify([...m.entries()].sort((a, b) => a[0] - b[0]).map(([h, [n, s]]) => [h, n, Math.round(s)])));
};

interface TestResult { layer: string; name: string; pass: boolean; msg: string }
function runTests(defect: Defect, snapshot: string): TestResult[] {
  const fixture: Row[] = [
    { txn_id: "U1", step: 5, type: "TRANSFER", amount: 1000, oldbalanceOrg: 1000, newbalanceOrig: 0, isFraud: 1 },
    { txn_id: "U2", step: 5, type: "PAYMENT", amount: 50, oldbalanceOrg: 500, newbalanceOrig: 450, isFraud: 0 },
    { txn_id: "U3", step: 6, type: "TRANSFER", amount: 10, oldbalanceOrg: null, newbalanceOrig: 0, isFraud: 0 },
  ];
  const u = pipeline(fixture, defect).out;
  const full = pipeline(getData("paysim"), defect);
  const input = getData("paysim");
  const t: TestResult[] = [];
  const add = (layer: string, name: string, pass: boolean, msg: string) => t.push({ layer, name, pass, msg });
  // unit
  add("Unit", "balance_error is 0 for a fully-emptied transfer", u.find((x) => x.txn_id === "U1")?.balance_error === 0, `got ${u.find((x) => x.txn_id === "U1")?.balance_error}`);
  add("Unit", "emptied_account true for U1, false for U2", !!u.find((x) => x.txn_id === "U1")?.emptied_account && !u.find((x) => x.txn_id === "U2")?.emptied_account, "flags on fixture");
  add("Unit", "row with null balance is rejected", !u.some((x) => x.txn_id === "U3"), u.some((x) => x.txn_id === "U3") ? "U3 was processed with a coalesced balance" : "rejected ✓");
  add("Unit", "hour equals step", u.every((x) => x.hour === fixture.find((f) => f.txn_id === x.txn_id)!.step), "event-time bucketing");
  // contract
  const ids = full.out.map((x) => x.txn_id);
  add("Contract", "txn_id unique", new Set(ids).size === ids.length, `${ids.length - new Set(ids).size} duplicates`);
  add("Contract", "hour within 1..744", full.out.every((x) => x.hour >= 1 && x.hour <= 744), `${full.out.filter((x) => x.hour < 1).length} rows with hour < 1`);
  add("Contract", "amount ≥ 0", full.out.every((x) => x.amount >= 0), "non-negative");
  // data quality
  add("Data quality", "row-count reconciliation: input = output + rejected + duplicates", input.length === full.out.length + full.rejected + 20, `${input.length} vs ${full.out.length} + ${full.rejected} + 20`);
  const maxAmt = Math.max(...full.out.map((x) => x.amount));
  add("Data quality", "amount distribution sane (max > 100,000)", maxAmt > 100000, `max amount = ${Math.round(maxAmt)}`);
  const riskyFrauds = full.out.filter((x) => x.isFraud === 1);
  add("Data quality", "all frauds are on risky types (PaySim invariant)", riskyFrauds.every((x) => x.risky_type), `${riskyFrauds.filter((x) => !x.risky_type).length} frauds on non-risky types`);
  // golden / snapshot
  add("Golden snapshot", "hourly aggregates match approved snapshot", aggHash(full.out) === snapshot, `hash ${aggHash(full.out)} vs ${snapshot}`);
  return t;
}

// ------------------------- legacy job -------------------------
const LEGACY_CODE = `# legacy/claims_nightly.py  (2014, author unknown, no tests)
def run(claims):
    out = []
    for c in claims:
        if c["STATUS"] == "DENIED":
            continue                                   # silently drops denied claims
        code = c["DIAGNOSIS_CODE"] or MAP.get(c["LOCAL_CODE"], "R69")   # unknown -> R69 'illness, unspecified'
        amt = c["AMOUNT"]
        if amt > 1000:
            amt = int(amt)                             # truncates cents above 1000 (!)
        out.append({"id": c["CLAIM_ID"], "dx": code, "amt": amt, "payer": c["PAYER"].upper()[:4]})
    return out`;
const REFACTOR_CODE = `# pipelines/claims_harmonize.py  (AI-generated modernization)
def run(claims: pd.DataFrame) -> pd.DataFrame:
    df = claims.copy()
    df["dx"] = df["DIAGNOSIS_CODE"].fillna(df["LOCAL_CODE"].map(MAP))   # unknown -> NaN
    df["amt"] = df["AMOUNT"].round(2)
    df["payer"] = df["PAYER"].str.upper()
    return df.rename(columns={"CLAIM_ID": "id"})[["id", "dx", "amt", "payer", "STATUS"]]`;

function legacy(claims: Row[]) {
  const out: Record<string, unknown>[] = [];
  for (const c of claims) {
    if (c.STATUS === "DENIED") continue;
    const code = (c.DIAGNOSIS_CODE as string | null) || LOCAL_CODE_MAP[String(c.LOCAL_CODE)] || "R69";
    let amt = c.AMOUNT as number;
    if (amt > 1000) amt = Math.trunc(amt);
    out.push({ id: c.CLAIM_ID, dx: code, amt, payer: String(c.PAYER).toUpperCase().slice(0, 4) });
  }
  return out;
}
function refactor(claims: Row[]) {
  return claims.map((c) => ({ id: c.CLAIM_ID, dx: (c.DIAGNOSIS_CODE as string | null) || LOCAL_CODE_MAP[String(c.LOCAL_CODE)] || null, amt: Math.round((c.AMOUNT as number) * 100) / 100, payer: String(c.PAYER).toUpperCase() }));
}

export default function M9() {
  const [tab, setTab] = useState<"pyramid" | "legacy" | "observe">("pyramid");
  return (
    <div className="space-y-5">
      <LabHeader num={9}
        core={["Seed each defect D1 to D5 and record which test layer catches it, and which layers miss it.", "Record a characterization snapshot of the legacy job, then run the AI refactor against it and classify every difference.", "Read the observability panel and pick the runbook step for the drift signal."]}
        stretch={["Write ONE new test that would catch the defect that only the snapshot catches.", "Ask your coding agent to generate tests for lab-template/legacy/claims_nightly.py and check whether they are characterization tests or wishful tests.", "Add a CI gate (lab-template/.github/workflows/ci.yml) that blocks the merge on contract failures."]} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "pyramid", label: "① Seed a defect · test pyramid · CI gate" }, { id: "legacy", label: "② Legacy job: characterization tests" }, { id: "observe", label: "③ Observability & runbook" }]} />
      {tab === "pyramid" && <Pyramid />}
      {tab === "legacy" && <Legacy />}
      {tab === "observe" && <Observe />}
    </div>
  );
}

function Pyramid() {
  const snapshot = useMemo(() => aggHash(pipeline(getData("paysim"), "none").out), []);
  const [defect, setDefect] = useState<Defect>("none");
  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const results = useMemo(() => runTests(defect, snapshot), [defect, snapshot]);
  const failed = results.filter((r) => !r.pass);
  const layers = ["Unit", "Contract", "Data quality", "Golden snapshot"];
  const record = () => setMatrix({ ...matrix, [defect]: Object.fromEntries(layers.map((l) => [l, results.some((r) => r.layer === l && !r.pass)])) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(DEFECTS) as Defect[]).map((d) => (
          <button key={d} onClick={() => setDefect(d)} className={cx("rounded-xl border px-3 py-2 text-left text-xs", defect === d ? "border-lime-500 bg-lime-50" : "border-slate-200 bg-white")}>
            <div className="font-bold">{d === "none" ? "main" : d}</div><div className="text-slate-500">{DEFECTS[d].title}</div>
          </button>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Card title={<span className="flex items-center gap-2"><GitPullRequest className="h-4 w-4" />PR #42 (agent-authored): &quot;Speed up feature pipeline&quot;</span>}
          right={failed.length ? <Badge color="red">CI gate: BLOCKED</Badge> : <Badge color="green">CI gate: mergeable</Badge>}>
          {defect !== "none" ? <CodeBlock code={DEFECTS[defect].diff} title="diff" /> : <p className="text-sm text-slate-500">Clean main branch: every check should pass.</p>}
          <div className="mt-3 space-y-1.5">
            {layers.map((l) => {
              const lr = results.filter((r) => r.layer === l);
              const ok = lr.every((r) => r.pass);
              return <div key={l} className={cx("flex items-center justify-between rounded-lg px-3 py-1.5 text-sm", ok ? "bg-emerald-50" : "bg-rose-50")}><span className="flex items-center gap-2">{ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-rose-600" />}{l} tests</span><span className="text-xs text-slate-500">{lr.filter((r) => r.pass).length}/{lr.length}</span></div>;
            })}
          </div>
          <Callout kind="info" title="Human review still required">Even with green CI, the reviewer checks intent: does &quot;speed up&quot; justify removing dedup? CI checks what you thought to test; review checks the rest.</Callout>
        </Card>
        <Card title="Test results">
          <div className="space-y-1">
            {results.map((r, i) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                {r.pass ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />}
                <div><Badge color={r.layer === "Unit" ? "blue" : r.layer === "Contract" ? "violet" : r.layer === "Data quality" ? "amber" : "pink"}>{r.layer}</Badge> <b>{r.name}</b> <span className="text-slate-500">· {r.msg}</span></div>
              </div>
            ))}
          </div>
          <Button className="mt-3" variant="secondary" onClick={record}><Bug className="h-4 w-4" />Record in detection matrix</Button>
        </Card>
      </div>
      <Card title="Detection matrix: which layer caught which defect?">
        <table className="min-w-full text-xs">
          <thead><tr className="bg-slate-50"><th className="px-3 py-2 text-left">Defect</th>{layers.map((l) => <th key={l} className="px-3 py-2">{l}</th>)}</tr></thead>
          <tbody>{(Object.keys(DEFECTS) as Defect[]).filter((d) => d !== "none").map((d) => <tr key={d} className="border-t border-slate-100"><td className="px-3 py-2 font-semibold">{d} · {DEFECTS[d].title}</td>{layers.map((l) => <td key={l} className="px-3 py-2 text-center">{matrix[d] ? (matrix[d][l] ? "🟥 caught" : "⬜ missed") : "·"}</td>)}</tr>)}</tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">Lesson: no single layer catches everything. Unit tests check logic on tiny fixtures; contract and data-quality tests check real data invariants; snapshots catch &quot;something changed&quot; but not <i>why</i>.</p>
      </Card>
    </div>
  );
}

function Legacy() {
  const sample = useMemo(() => getData("claims").slice(0, 300).concat(getData("claims").slice(50, 55)), []);
  const [snap, setSnap] = useState<Record<string, unknown>[] | null>(null);
  const [cls, setCls] = useState<Record<string, "intended" | "regression">>({});
  const diffs = useMemo(() => {
    if (!snap) return [];
    const now = refactor(sample);
    const byId = new Map(now.map((r) => [String(r.id), r]));
    const out: { kind: string; example: string; count: number }[] = [];
    const missing = snap.filter((r) => !byId.has(String(r.id)));
    const extra = now.filter((r) => !snap.some((s) => s.id === r.id));
    const dx = snap.filter((r) => byId.get(String(r.id)) && byId.get(String(r.id))!.dx !== r.dx);
    const amt = snap.filter((r) => byId.get(String(r.id)) && byId.get(String(r.id))!.amt !== r.amt);
    const payer = snap.filter((r) => byId.get(String(r.id)) && byId.get(String(r.id))!.payer !== r.payer);
    if (extra.length) out.push({ kind: "DENIED claims now included (legacy dropped them)", example: String(extra[0].id), count: extra.length });
    if (missing.length) out.push({ kind: "Rows missing vs legacy", example: String(missing[0].id), count: missing.length });
    if (dx.length) out.push({ kind: "Unknown local code: legacy 'R69' → refactor null", example: `${dx[0].id}: ${dx[0].dx} → ${byId.get(String(dx[0].id))!.dx}`, count: dx.length });
    if (amt.length) out.push({ kind: "Amount > 1000: legacy truncated cents → refactor keeps cents", example: `${amt[0].id}: ${amt[0].amt} → ${byId.get(String(amt[0].id))!.amt}`, count: amt.length });
    if (payer.length) out.push({ kind: "Payer: legacy truncated to 4 chars → refactor full name", example: `${payer[0].payer} → ${byId.get(String(payer[0].id))!.payer}`, count: payer.length });
    return out;
  }, [snap, sample]);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Legacy job (supplied by the trainer)"><CodeBlock code={LEGACY_CODE} lang="python" /></Card>
        <Card title="AI-generated refactor (looks cleaner…)"><CodeBlock code={REFACTOR_CODE} lang="python" /></Card>
      </div>
      <Card title="Characterization testing: pin CURRENT behaviour before changing anything" icon={<Camera className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { setSnap(legacy(sample)); setCls({}); }}><Camera className="h-4 w-4" />1 · Record legacy snapshot ({sample.length} claims)</Button>
          <Badge color={snap ? "green" : "slate"}>{snap ? `snapshot: ${snap.length} output rows · hash ${fnv1a(JSON.stringify(snap))}` : "no snapshot yet"}</Badge>
        </div>
        {snap && (
          <div className="mt-4 space-y-2">
            <div className="text-sm font-semibold">2 · Run the refactor against the snapshot → {diffs.length} behaviour differences. Classify each one:</div>
            {diffs.map((d) => (
              <div key={d.kind} className="grid items-center gap-2 rounded-xl border border-slate-200 p-3 md:grid-cols-[1fr_auto]">
                <div><b className="text-sm">{d.kind}</b> <Badge color="amber">{d.count} rows</Badge><div className="font-mono text-[11px] text-slate-500">e.g. {d.example}</div></div>
                <div className="flex gap-1">
                  <button onClick={() => setCls({ ...cls, [d.kind]: "intended" })} className={cx("rounded-lg px-2 py-1 text-xs font-semibold", cls[d.kind] === "intended" ? "bg-emerald-600 text-white" : "bg-slate-100")}>Intended fix (needs CR + sign-off)</button>
                  <button onClick={() => setCls({ ...cls, [d.kind]: "regression" })} className={cx("rounded-lg px-2 py-1 text-xs font-semibold", cls[d.kind] === "regression" ? "bg-rose-600 text-white" : "bg-slate-100")}>Regression (fix refactor)</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Callout kind="trainer" title="The point">The &quot;bugs&quot; in legacy (dropping DENIED, R69 for unknown codes, truncated cents) may be <i>relied on</i> downstream: finance reconciliations, payer files. Characterization tests make every behaviour change visible, so it becomes a <b>decision</b> (a change request with business sign-off) instead of an accident. Then migrate incrementally, one behaviour at a time.</Callout>
    </div>
  );
}

function Observe() {
  const { ledger } = useApp();
  const tx = useMemo(() => getData("paysim"), []);
  const perStep = useMemo(() => Array.from({ length: 48 }, (_, i) => tx.filter((r) => r.step === i + 1).length), [tx]);
  const mean = perStep.reduce((a, b) => a + b, 0) / perStep.length;
  const sd = Math.sqrt(perStep.reduce((a, b) => a + (b - mean) ** 2, 0) / perStep.length);
  const anomalies = perStep.map((v, i) => ({ step: i + 1, v, z: (v - mean) / sd })).filter((x) => Math.abs(x.z) > 2);
  const psi = useMemo(() => {
    const amt = (lo: number, hi: number) => tx.filter((r) => (r.step as number) >= lo && (r.step as number) <= hi && (r.amount as number) >= 0).map((r) => Math.log10((r.amount as number) + 1));
    const a = amt(1, 24), b = amt(25, 48);
    const edges = [0, 2, 3, 3.5, 4, 4.5, 5, 5.5, 10];
    const dist = (x: number[]) => edges.slice(0, -1).map((e, i) => Math.max(x.filter((v) => v >= e && v < edges[i + 1]).length / x.length, 1e-4));
    const pa = dist(a), pb = dist(b);
    return pa.reduce((s, p, i) => s + (pb[i] - p) * Math.log(pb[i] / p), 0);
  }, [tx]);
  const tokens = ledger.reduce((a, e) => a + e.input + e.output, 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Freshness" value="step 48" sub="SLA: ≤ 10 min after hour close" color="text-emerald-600" />
        <Stat label="Volume anomalies" value={anomalies.length} sub="|z| > 2 per hour" color={anomalies.length ? "text-amber-600" : "text-emerald-600"} />
        <Stat label="Amount drift (PSI)" value={psi.toFixed(3)} sub={psi < 0.1 ? "stable" : psi < 0.25 ? "investigate" : "significant"} color={psi < 0.1 ? "text-emerald-600" : "text-amber-600"} />
        <Stat label="Contract rejects" value={tx.filter((r) => (r.amount as number) < 0 || r.oldbalanceOrg === null).length} sub="→ quarantine" />
        <Stat label="Agent latency p95" value="—" sub="see M3/M8 trajectories" />
        <Stat label="Agent tokens (session)" value={tokens.toLocaleString()} sub="from the token ledger" color="text-amber-600" />
      </div>
      <Card title="Volume per hour" icon={<Activity className="h-4 w-4" />}>
        <div className="flex h-28 items-end gap-0.5">{perStep.map((v, i) => <div key={i} title={`step ${i + 1}: ${v}`} className={cx("flex-1 rounded-t", anomalies.some((a) => a.step === i + 1) ? "bg-amber-500" : "bg-lime-500")} style={{ height: `${(v / Math.max(...perStep)) * 100}%` }} />)}</div>
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Runbook: fraud pipeline (excerpt)">
          <CodeBlock lang="markdown" code={`## Signal: volume drop > 50% for 2 consecutive hours
1. Check source freshness (last step landed?)  → if late: page ingestion on-call
2. Check contract rejects spike                 → if yes: quarantine table, open DQ incident
3. Check scoring service latency (p99 < 300ms)  → if breached: fail open to rules-only scoring
4. Communicate: #fraud-ops channel, ETA, impact on alert SLA
## Signal: PSI(amount) > 0.25
1. Confirm with a 7-day window (not one bad hour)
2. Notify model owner (CRF-02 / FAP-07); do NOT auto-retrain
3. Raise a change request; record the decision in the ADR log
## Signal: agent tokens per alert > 2x baseline
1. Inspect trajectories for loops or retries (Module 3)
2. Apply budget cap; route to the smaller model (Module 10)`} />
        </Card>
        <Card title="Anomalous hours"><DataTable rows={anomalies.map((a) => ({ step: a.step, txns: a.v, z: a.z.toFixed(2) }))} /></Card>
      </div>
    </div>
  );
}
