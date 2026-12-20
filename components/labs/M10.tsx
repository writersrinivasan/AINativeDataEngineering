"use client";
import { useEffect, useMemo, useState } from "react";
import { Sparkles, Users, Crown, Coins, ClipboardList, Download, Trash2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Callout, Card, DataTable, ErrorBox, LabHeader, Stat, Tabs, cx, download, fmtUSD, inputCls } from "../ui";
import { useApi, useApp } from "../providers";
import { getData, type Row } from "@/lib/data/datasets";
import { blockKey, compare, truthPairs, type PairFeatures } from "@/lib/mdm";
import { MODEL_PRICES } from "@/lib/pricing";

interface Pair { key: string; a: Row; b: Row; score: number; features: PairFeatures; twinsRule: boolean; band: "auto" | "review" | "non" }

export default function M10() {
  const [tab, setTab] = useState<"er" | "golden" | "tokens" | "gov">("er");
  const [decisions, setDecisions] = useState<Record<string, "match" | "no_match">>({});
  useEffect(() => { if (typeof window !== "undefined" && window.location.hash === "#tokenomics") setTab("tokens"); }, []);
  const patients = useMemo(() => getData("patients"), []);
  const pairs = useMemo<Pair[]>(() => {
    const blocks = new Map<string, Row[]>();
    for (const p of patients) {
      for (const k of [blockKey(p), p.SSN ? `ssn|${p.SSN}` : null]) { if (!k) continue; blocks.set(k, [...(blocks.get(k) ?? []), p]); }
    }
    const seen = new Set<string>();
    const out: Pair[] = [];
    for (const recs of blocks.values()) {
      for (let i = 0; i < recs.length; i++) for (let j = i + 1; j < recs.length; j++) {
        const key = [String(recs[i].Id), String(recs[j].Id)].sort().join("~");
        if (seen.has(key)) continue;
        seen.add(key);
        const c = compare(recs[i], recs[j]);
        const band = c.twinsRule ? "review" : c.score >= 0.9 ? "auto" : c.score >= 0.7 ? "review" : "non";
        out.push({ key, a: recs[i], b: recs[j], ...c, band });
      }
    }
    return out.sort((x, y) => y.score - x.score);
  }, [patients]);
  return (
    <div className="space-y-5">
      <LabHeader num={10}
        core={["Run matching on the patient master: inspect the blocking savings and the 3 decision bands.", "Work the steward review queue; use the AI adjudicator on at least 2 pairs (features only, no PHI).", "Use YOUR session token ledger to estimate cost per record, then cut it with one lever."]}
        stretch={["Find the twins pair and explain why it must never auto-merge.", "Change the survivorship rules and check the golden-record lineage.", "Complete the governance checklist for your capstone and export it."]} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "er", label: "① Entity resolution" }, { id: "golden", label: "② Golden records" }, { id: "tokens", label: "③ Tokenomics" }, { id: "gov", label: "④ Governance checklist" }]} />
      {tab === "er" && <EntityResolution pairs={pairs} patients={patients} decisions={decisions} setDecisions={setDecisions} />}
      {tab === "golden" && <Golden pairs={pairs} patients={patients} decisions={decisions} />}
      {tab === "tokens" && <div id="tokenomics"><Tokenomics /></div>}
      {tab === "gov" && <Governance />}
    </div>
  );
}

function EntityResolution({ pairs, patients, decisions, setDecisions }: { pairs: Pair[]; patients: Row[]; decisions: Record<string, "match" | "no_match">; setDecisions: (d: Record<string, "match" | "no_match">) => void }) {
  const api = useApi();
  const [ai, setAi] = useState<Record<string, { recommendation: string; confidence: number; reasons: string[] }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const truth = useMemo(() => truthPairs(patients), [patients]);
  const n = patients.length;
  const review = pairs.filter((p) => p.band === "review");
  const auto = pairs.filter((p) => p.band === "auto");
  const predicted = new Set([...auto.map((p) => p.key), ...Object.entries(decisions).filter(([, v]) => v === "match").map(([k]) => k)]);
  const tp = [...predicted].filter((k) => truth.has(k)).length;
  const precision = predicted.size ? tp / predicted.size : 0;
  const recall = tp / truth.size;
  const ask = async (p: Pair) => {
    setBusy(p.key); setErr(null);
    try { const r = await api<{ result: { recommendation: string; confidence: number; reasons: string[] } }>("/api/generate", { task: "mdm", input: { features: { ...p.features, score: p.score, twinsRuleTriggered: p.twinsRule } } }); setAi({ ...ai, [p.key]: r.result }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Records" value={n} sub="EHR_A · EHR_B · CLAIMS" />
        <Stat label="Pairs compared" value={pairs.length.toLocaleString()} sub={`vs ${((n * (n - 1)) / 2).toLocaleString()} without blocking`} color="text-orange-600" />
        <Stat label="Auto-match ≥ 0.90" value={auto.length} color="text-emerald-600" />
        <Stat label="Steward review" value={review.length} sub={`${Object.keys(decisions).length} decided`} color="text-pink-600" />
        <Stat label="Precision" value={`${Math.round(precision * 100)}%`} sub="vs injected truth" />
        <Stat label="Recall" value={`${Math.round(recall * 100)}%`} sub={`${tp}/${truth.size} duplicates found`} />
      </div>
      <Callout kind="info" title="MPI-04 rules applied">Blocking: same birth year + last-name initial, or same SSN. Weights: last 0.30, first 0.20 (nicknames equal), DOB 0.25 (day/month swap = 0.7), SSN 0.15, contact 0.10. Twins rule: same name + DOB but a different gender or SSN always goes to review. <i>Banking analogue: the same algorithm runs on the KYC customer master.</i></Callout>
      <ErrorBox error={err} />
      <Card title="Steward review queue (uncertain matches)" icon={<Users className="h-4 w-4" />} subtitle="The steward is authorised to see PHI. The AI adjudicator receives comparison FEATURES only (minimum necessary).">
        <div className="space-y-3">
          {review.map((p) => (
            <div key={p.key} className={cx("rounded-2xl border p-3", p.twinsRule ? "border-rose-300 bg-rose-50/40" : "border-slate-200", decisions[p.key] && "opacity-70")}>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge color="amber">score {p.score}</Badge>
                {p.twinsRule && <Badge color="red">TWINS RULE</Badge>}
                <span className="font-mono text-slate-400">{p.key}</span>
                {decisions[p.key] && <Badge color={decisions[p.key] === "match" ? "green" : "slate"}>steward: {decisions[p.key]}</Badge>}
              </div>
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {[p.a, p.b].map((r) => <div key={String(r.Id)} className="rounded-xl bg-slate-50 p-2 font-mono text-[11px]">{String(r.FIRST)} {String(r.LAST)} · {String(r.BIRTHDATE)} · {String(r.GENDER)} · SSN {String(r.SSN ?? "∅")}<br />{String(r.ADDRESS)}, {String(r.ZIP)} · {String(r.PHONE ?? "∅")} · <b>{String(r.SOURCE)}</b></div>)}
              </div>
              <div className="mt-2 flex flex-wrap gap-1 text-[10px]">{Object.entries(p.features).map(([k, v]) => <span key={k} className="rounded bg-orange-50 px-1.5 py-0.5 text-orange-800">{k}: <b>{String(v)}</b></span>)}</div>
              {ai[p.key] && <div className="mt-2 rounded-xl bg-violet-50 p-2 text-xs"><b>AI adjudicator:</b> {ai[p.key].recommendation} (conf {ai[p.key].confidence}) · {ai[p.key].reasons.join(" · ")}</div>}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="secondary" className="!py-1 text-xs" loading={busy === p.key} onClick={() => ask(p)}><Sparkles className="h-3.5 w-3.5" />Ask AI adjudicator</Button>
                <Button variant="success" className="!py-1 text-xs" onClick={() => setDecisions({ ...decisions, [p.key]: "match" })}>Match</Button>
                <Button variant="secondary" className="!py-1 text-xs" onClick={() => setDecisions({ ...decisions, [p.key]: "no_match" })}>Not a match</Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Auto-matched pairs (sampled QA)"><DataTable rows={auto.slice(0, 15).map((p) => ({ pair: p.key, score: p.score, a: `${p.a.FIRST} ${p.a.LAST}`, b: `${p.b.FIRST} ${p.b.LAST}`, dob: p.features.dob, ssn: p.features.ssn, correct: truth.has(p.key) ? "✓" : "✗ FALSE MATCH" }))} highlight={(r) => (String(r.correct).startsWith("✗") ? "bg-rose-50" : undefined)} /></Card>
    </div>
  );
}

function Golden({ pairs, patients, decisions }: { pairs: Pair[]; patients: Row[]; decisions: Record<string, "match" | "no_match"> }) {
  const golden = useMemo(() => {
    const parent = new Map<string, string>(patients.map((p) => [String(p.Id), String(p.Id)]));
    const find = (x: string): string => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!));
    for (const p of pairs) if (p.band === "auto" || decisions[p.key] === "match") parent.set(find(String(p.a.Id)), find(String(p.b.Id)));
    const clusters = new Map<string, Row[]>();
    for (const p of patients) { const r = find(String(p.Id)); clusters.set(r, [...(clusters.get(r) ?? []), p]); }
    return [...clusters.values()].filter((c) => c.length > 1).map((c, i) => {
      const recent = [...c].sort((a, b) => String(b.UPDATED_AT).localeCompare(String(a.UPDATED_AT)))[0];
      const nameSrc = c.find((r) => r.SOURCE === "EHR_A") ?? c[0];
      const ssnSrc = c.find((r) => r.SSN);
      return { golden_id: `GP-${String(i + 1).padStart(4, "0")}`, members: c.map((r) => r.Id).join(", "), FIRST: nameSrc.FIRST, LAST: nameSrc.LAST, BIRTHDATE: nameSrc.BIRTHDATE, SSN: ssnSrc?.SSN ?? null, ADDRESS: recent.ADDRESS, PHONE: recent.PHONE ?? c.find((r) => r.PHONE)?.PHONE ?? null, lineage: `name←${nameSrc.Id}(${nameSrc.SOURCE}) · ssn←${ssnSrc?.Id ?? "none"} · address←${recent.Id}(most recent)` };
    });
  }, [pairs, patients, decisions]);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        {[["SSN", "from any source where present"], ["Address & phone", "most recently updated source"], ["Names & DOB", "EHR_A wins when sources disagree"], ["Lineage", "every surviving value keeps its source"]].map(([t, d]) => <div key={t} className="rounded-2xl bg-orange-50 p-3"><div className="text-sm font-bold text-orange-800"><Crown className="mr-1 inline h-4 w-4" />{t}</div><div className="text-xs text-orange-900/80">{d}</div></div>)}
      </div>
      <Card title={`Golden records (${golden.length} merged clusters)`} subtitle="Includes auto-matches + steward-approved matches from tab ①"><DataTable rows={golden} max={60} /></Card>
    </div>
  );
}

function Tokenomics() {
  const { ledger, clearLedger } = useApp();
  const byFeature = useMemo(() => {
    const m = new Map<string, { feature: string; calls: number; input: number; output: number; cost: number; model: string }>();
    for (const e of ledger) { const a = m.get(e.feature) ?? { feature: e.feature, calls: 0, input: 0, output: 0, cost: 0, model: e.model }; a.calls++; a.input += e.input; a.output += e.output; a.cost += e.cost; m.set(e.feature, a); }
    return [...m.values()].sort((a, b) => b.cost - a.cost);
  }, [ledger]);
  const avgIn = ledger.length ? Math.round(ledger.reduce((a, e) => a + e.input, 0) / ledger.length) : 2500;
  const avgOut = ledger.length ? Math.round(ledger.reduce((a, e) => a + e.output, 0) / ledger.length) : 350;
  const [p, setP] = useState({ records: 200000, pctLLM: 2, calls: 3, inTok: avgIn, outTok: avgOut, model: "llama-3.3-70b-versatile", prefilter: 0, routeSmall: 0, cacheHit: 0, trim: 0 });
  useEffect(() => setP((x) => ({ ...x, inTok: avgIn, outTok: avgOut })), [avgIn, avgOut]);
  const price = (m: string) => MODEL_PRICES[m] ?? { in: 0.59, out: 0.79 };
  const calc = (opt: boolean) => {
    const llmRecords = p.records * (p.pctLLM / 100) * (opt ? 1 - p.prefilter / 100 : 1);
    const inTok = p.inTok * (opt ? 1 - p.trim / 100 : 1);
    const big = price(p.model), small = price("llama-3.1-8b-instant");
    const share = opt ? p.routeSmall / 100 : 0;
    const cacheDisc = opt ? (p.cacheHit / 100) * 0.5 : 0; // cached input tokens ~50% cheaper (check provider)
    const perCallIn = (inTok * (1 - cacheDisc)) / 1e6;
    const perCall = (1 - share) * (perCallIn * big.in + (p.outTok / 1e6) * big.out) + share * (perCallIn * small.in + (p.outTok / 1e6) * small.out);
    const day = llmRecords * p.calls * perCall;
    return { day, month: day * 30, perRecord: day / p.records, perLLMRecord: llmRecords ? day / llmRecords : 0 };
  };
  const base = calc(false), opt = calc(true);
  const num = (k: keyof typeof p, label: string, max: number, step = 1) => (
    <label className="block text-xs font-semibold">{label}: <span className="text-orange-700">{String(p[k])}</span>
      <input type="range" min={0} max={max} step={step} value={p[k] as number} onChange={(e) => setP({ ...p, [k]: +e.target.value })} className="w-full accent-orange-600" />
    </label>
  );
  return (
    <div className="space-y-4">
      <Card title="Your session token ledger (logged since Module 3)" icon={<Coins className="h-4 w-4" />} right={<div className="flex gap-2"><Button variant="secondary" onClick={() => download("token_ledger.json", JSON.stringify(ledger, null, 1))}><Download className="h-4 w-4" /></Button><Button variant="ghost" onClick={() => confirm("Clear the ledger?") && clearLedger()}><Trash2 className="h-4 w-4" /></Button></div>}>
        {byFeature.length ? (
          <>
            <DataTable rows={byFeature.map((f) => ({ feature: f.feature, model: f.model, calls: f.calls, input_tok: f.input, output_tok: f.output, "avg tok/call": Math.round((f.input + f.output) / f.calls), cost: fmtUSD(f.cost) }))} />
            <div className="mt-3 h-56"><ResponsiveContainer><BarChart data={byFeature.map((f) => ({ name: f.feature.replace(/^(M\d+|generate:)/, "$1 "), input: f.input, output: f.output }))}><CartesianGrid strokeDasharray="3 3" stroke="#fff7ed" /><XAxis dataKey="name" fontSize={10} interval={0} angle={-15} textAnchor="end" height={50} /><YAxis fontSize={10} /><Tooltip /><Legend /><Bar dataKey="input" stackId="a" fill="#fb923c" /><Bar dataKey="output" stackId="a" fill="#c2410c" /></BarChart></ResponsiveContainer></div>
            <p className="text-xs text-slate-500">Where do tokens go? Usually <b>input</b> dominates: instructions, schemas, tool results and retrieved chunks are re-sent on every loop step. Agent hand-offs and retries multiply it.</p>
          </>
        ) : <p className="text-sm text-slate-500">No LLM calls yet. Run the Module 3 agent or Module 8 triage first, and their tokens land here automatically.</p>}
      </Card>
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <Card title="Cost-per-record model">
          <div className="space-y-2">
            <label className="block text-xs font-semibold">Records per day<input type="number" value={p.records} onChange={(e) => setP({ ...p, records: +e.target.value })} className={inputCls + " mt-1"} /></label>
            {num("pctLLM", "% of records that reach an LLM (alerts / grey zone)", 100, 0.5)}
            {num("calls", "LLM calls per such record (agents × steps)", 12)}
            <label className="block text-xs font-semibold">Avg input tokens / call (from ledger)<input type="number" value={p.inTok} onChange={(e) => setP({ ...p, inTok: +e.target.value })} className={inputCls + " mt-1"} /></label>
            <label className="block text-xs font-semibold">Avg output tokens / call<input type="number" value={p.outTok} onChange={(e) => setP({ ...p, outTok: +e.target.value })} className={inputCls + " mt-1"} /></label>
            <label className="block text-xs font-semibold">Primary model<select value={p.model} onChange={(e) => setP({ ...p, model: e.target.value })} className={inputCls + " mt-1"}>{Object.keys(MODEL_PRICES).map((m) => <option key={m}>{m}</option>)}</select></label>
            <div className="rounded-xl bg-orange-50 p-3 space-y-2">
              <div className="text-xs font-bold text-orange-800">Cost-control levers</div>
              {num("prefilter", "Deterministic pre-filter removes % of LLM records", 90)}
              {num("routeSmall", "% routed to small model (8B)", 100)}
              {num("cacheHit", "Prompt-cache hit rate on input %", 100)}
              {num("trim", "Context trimming: % fewer input tokens", 80)}
            </div>
          </div>
        </Card>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Baseline / record" value={fmtUSD(base.perRecord)} sub={`${fmtUSD(base.perLLMRecord)} per LLM record`} />
            <Stat label="Optimized / record" value={fmtUSD(opt.perRecord)} color="text-emerald-600" sub={`${base.perRecord ? Math.round((1 - opt.perRecord / base.perRecord) * 100) : 0}% saving`} />
            <Stat label="Baseline / month" value={fmtUSD(base.month)} />
            <Stat label="Optimized / month" value={fmtUSD(opt.month)} color="text-emerald-600" />
          </div>
          <Card title="Monthly cost">
            <div className="h-56"><ResponsiveContainer><BarChart data={[{ name: "Baseline", cost: Math.round(base.month * 100) / 100 }, { name: "Optimized", cost: Math.round(opt.month * 100) / 100 }]}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="cost" fill="#f97316" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
          </Card>
          <Callout kind="trainer" title="When NOT to use an LLM">Dedup, contract checks, thresholds, code mappings with an approved table, aggregations: all deterministic, all exact. Reserve LLMs for ambiguity (grey-zone matches, narratives, unstructured text). Prices are indicative; verify on the provider&apos;s pricing page and agree budgets per participant with the client.</Callout>
        </div>
      </div>
    </div>
  );
}

const GOV: Record<string, string[]> = {
  "Ownership": ["Data product owner named on the canvas", "Data steward named for MDM decisions", "Owner for each agent (prompt, tools, model version)"],
  "Classification": ["Every column classified (public/internal/confidential/PII/PHI) in the contract", "Agent prompts and logs classified as data too"],
  "Lineage": ["Source → raw → clean → curated lineage captured per run", "RAG documents carry version + owner (document lineage)", "Golden-record attributes keep source lineage"],
  "Access policy": ["Least-privilege roles for pipelines, agents and MCP servers", "Masking/tokenization enforced in curated + dashboards", "Unmask is restricted and audited"],
  "Retention & audit": ["Retention set per dataset (e.g. decisions 7 years per FAP-07)", "Audit trail for every human gate decision", "MCP tool-call audit log retained"],
  "MDM": ["Match rules and thresholds documented (MPI-04)", "Uncertain matches routed to steward; twins rule enforced", "Survivorship rules documented and tested"],
  "Cost (tokenomics)": ["Cost per record measured from the token log", "Budget + alert per environment", "At least one cost control applied (routing/caching/trimming/pre-filter)"],
  "Regulatory (confirm with SME)": ["Banking: model risk management, AML/SAR record-keeping, privacy & data-residency obligations for your jurisdiction", "Healthcare: privacy rules for PHI (e.g. HIPAA minimum necessary & de-identification in the US), vendor agreements before PHI reaches any LLM endpoint", "Fairness review for credit models (protected attributes excluded from features)"],
};

function Governance() {
  const [state, setState] = useState<Record<string, { done: boolean; note: string }>>({});
  const md = `# Governance, MDM & Cost Checklist\n\n${Object.entries(GOV).map(([c, items]) => `## ${c}\n${items.map((i) => `- [${state[i]?.done ? "x" : " "}] ${i}${state[i]?.note ? ` — ${state[i].note}` : ""}`).join("\n")}`).join("\n\n")}\n\n_Regulatory items are prompts for a subject-matter expert; this course does not give legal advice._\n`;
  const total = Object.values(GOV).flat().length;
  const done = Object.values(state).filter((s) => s.done).length;
  return (
    <div className="space-y-4">
      <Card title="Capstone governance, MDM & cost checklist" icon={<ClipboardList className="h-4 w-4" />} right={<div className="flex items-center gap-2"><Badge color={done === total ? "green" : "amber"}>{done}/{total}</Badge><Button variant="secondary" onClick={() => download("governance_checklist.md", md)}><Download className="h-4 w-4" />Export</Button></div>}>
        <div className="grid gap-4 md:grid-cols-2">
          {Object.entries(GOV).map(([c, items]) => (
            <div key={c} className={cx("rounded-2xl border p-3", c.startsWith("Regulatory") ? "border-rose-200 bg-rose-50/40" : "border-slate-200")}>
              <div className="mb-1 text-xs font-bold uppercase tracking-wide text-orange-700">{c}</div>
              {items.map((i) => (
                <div key={i} className="py-1">
                  <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-orange-600" checked={!!state[i]?.done} onChange={(e) => setState({ ...state, [i]: { done: e.target.checked, note: state[i]?.note ?? "" } })} />{i}</label>
                  <input placeholder="evidence / link…" value={state[i]?.note ?? ""} onChange={(e) => setState({ ...state, [i]: { done: state[i]?.done ?? false, note: e.target.value } })} className="ml-6 mt-0.5 w-[calc(100%-1.5rem)] rounded-lg border border-slate-100 px-2 py-1 text-xs" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
