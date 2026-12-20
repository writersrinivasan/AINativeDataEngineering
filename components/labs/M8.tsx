"use client";
import { useMemo, useState } from "react";
import { Play, UserCheck, Bot, Shield, Scale, Send, Clock, CheckCircle2, AlertOctagon } from "lucide-react";
import { Badge, Button, Callout, Card, ErrorBox, LabHeader, Markdown, Stat, Tabs, cx, fmtUSD, inputCls, Collapse } from "../ui";
import { useApi } from "../providers";
import { claimCases, fraudCases } from "@/lib/cases";

type UseCase = "fraud" | "claims";
interface Audit { ts: string; actor: string; kind: string; action: string; detail?: unknown; tokens?: number }
interface RunState { threadId: string; caseId: string; useCase: UseCase; status: "pending" | "done"; state: Record<string, unknown>; pending: { queue?: string; reasons: string[] } | null; ms: number }

const NODES: Record<UseCase, { id: string; label: string; actor: string; kind: "tool" | "llm" | "policy" | "human" | "sys" }[]> = {
  fraud: [
    { id: "enrich", label: "Enrichment agent", actor: "Enrichment agent", kind: "tool" },
    { id: "pattern_analyst", label: "Pattern analyst", actor: "Pattern analyst agent", kind: "llm" },
    { id: "narrator", label: "Case narrator", actor: "Narrative agent", kind: "llm" },
    { id: "policy_router", label: "Policy router", actor: "Policy router", kind: "policy" },
    { id: "human_gate", label: "Human gate", actor: "Human", kind: "human" },
    { id: "publish", label: "Publish + audit", actor: "Publisher", kind: "sys" },
  ],
  claims: [
    { id: "mapper", label: "Harmonization agent", actor: "Harmonization agent", kind: "tool" },
    { id: "coding_checker", label: "Coding-quality agent", actor: "Coding-quality agent", kind: "tool" },
    { id: "reviewer", label: "Reviewer agent", actor: "Reviewer agent", kind: "llm" },
    { id: "policy_router", label: "Policy router", actor: "Policy router", kind: "policy" },
    { id: "human_gate", label: "Coder / clinician gate", actor: "Human", kind: "human" },
    { id: "publish", label: "Publish + audit", actor: "Publisher", kind: "sys" },
  ],
};
const KIND_STYLE = { tool: "from-sky-500 to-cyan-500", llm: "from-violet-500 to-fuchsia-500", policy: "from-amber-500 to-orange-500", human: "from-pink-500 to-rose-500", sys: "from-slate-500 to-slate-700" };
const REVIEWERS: Record<UseCase, string[]> = { fraud: ["Fraud analyst", "Senior fraud analyst", "Financial Crime team"], claims: ["Certified coder", "Clinician", "Data steward"] };

export default function M8() {
  const api = useApi();
  const [uc, setUc] = useState<UseCase>("fraud");
  const [settings, setSettings] = useState({ autoThreshold: 0.4, holdThreshold: 0.8, minConfidence: 0.7 });
  const [runs, setRuns] = useState<Record<string, RunState>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const cases = useMemo(() => (uc === "fraud" ? fraudCases().map((c) => ({ caseId: c.caseId, id: c.txnId, label: c.label, hint: c.hint, meta: `${c.type} · ${c.amount.toLocaleString()} · step ${c.step}` })) : claimCases().map((c) => ({ caseId: c.caseId, id: c.claimId, label: c.label, hint: c.hint, meta: c.claimId }))), [uc]);

  const start = async (c: (typeof cases)[number]) => {
    setBusy(c.caseId); setErr(null); setSelected(c.caseId);
    try {
      const r = await api<{ threadId: string; state: Record<string, unknown>; pendingHuman: RunState["pending"]; ms: number }>("/api/multiagent", { action: "start", useCase: uc, caseId: c.caseId, id: c.id, settings });
      setRuns((p) => ({ ...p, [c.caseId]: { threadId: r.threadId, caseId: c.caseId, useCase: uc, status: r.pendingHuman ? "pending" : "done", state: r.state, pending: r.pendingHuman, ms: r.ms } }));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const resume = async (run: RunState, decision: string, reviewer: string, comment: string) => {
    setBusy(run.caseId); setErr(null);
    try {
      const r = await api<{ state: Record<string, unknown>; pendingHuman: RunState["pending"] }>("/api/multiagent", { action: "resume", useCase: run.useCase, threadId: run.threadId, resume: { decision, reviewer, comment } });
      setRuns((p) => ({ ...p, [run.caseId]: { ...run, status: r.pendingHuman ? "pending" : "done", state: r.state, pending: r.pendingHuman } }));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };

  const ucRuns = Object.values(runs).filter((r) => r.useCase === uc);
  const pendingRuns = ucRuns.filter((r) => r.status === "pending");
  const sel = selected ? runs[selected] : undefined;
  const audit = (sel?.state.audit as Audit[]) ?? [];
  const usage = ucRuns.flatMap((r) => (r.state.usage as { input: number; output: number; cost: number; feature: string }[]) ?? []);
  const visited = new Set(audit.map((a) => NODES[uc].find((n) => a.actor.startsWith(n.actor))?.id).filter(Boolean));
  if (sel?.status === "pending") visited.add("human_gate");

  return (
    <div className="space-y-5">
      <LabHeader num={8}
        core={["Run all 6 cases for one use case and watch which go to the human queue and why.", "Act as the reviewer: approve, reject or escalate with a comment, and read the audit trail.", "Find the case that MUST be escalated (poisoned memo / unmapped code) and prove the agents didn't auto-clear it."]}
        stretch={["Move the thresholds to make the queue manageable without breaking policy. What's the trade-off?", "Argue whether the narrator agent earns its tokens (see the cost per agent).", "Run the other use case and compare: which agent roles are deterministic tools vs LLMs?"]} />

      <div className="flex flex-wrap items-center gap-4">
        <Tabs value={uc} onChange={(u) => { setUc(u); setSelected(null); }} tabs={[{ id: "fraud", label: "🏦 Banking · fraud alert triage" }, { id: "claims", label: "🏥 Healthcare · claims harmonization" }]} />
      </div>

      <Card title="The orchestration graph (LangGraph StateGraph + interrupt + checkpointer)">
        <div className="flex flex-wrap items-center gap-2">
          {NODES[uc].map((n, i) => (
            <div key={n.id} className="flex items-center gap-2">
              <div className={cx("rounded-xl bg-gradient-to-br px-3 py-2 text-xs font-bold text-white shadow-sm transition", KIND_STYLE[n.kind], sel && !visited.has(n.id) && "opacity-25", sel?.status === "pending" && n.id === "human_gate" && "ring-4 ring-pink-300 animate-pulse")}>
                {n.label}
                <div className="text-[9px] font-medium opacity-90">{{ tool: "rules + tools", llm: "LLM agent", policy: "deterministic policy", human: "interrupt()", sys: "system" }[n.kind]}</div>
              </div>
              {i < NODES[uc].length - 1 && <span className="text-slate-300">→</span>}
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">Router: risk ≥ hold → senior/escalation; review band → analyst; low confidence or injection → human; otherwise auto with audit. {uc === "claims" && "Unapproved mappings and High-severity coding issues always go to a certified coder (CCG-03)."}</p>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Card title="HITL policy settings" icon={<Scale className="h-4 w-4" />}>
            {uc === "fraud" && <>
              <Slider label="Auto-dismiss below risk" v={settings.autoThreshold} on={(v) => setSettings({ ...settings, autoThreshold: v })} />
              <Slider label="Hold / senior review at risk ≥" v={settings.holdThreshold} on={(v) => setSettings({ ...settings, holdThreshold: v })} />
            </>}
            <Slider label="Min agent confidence for auto path" v={settings.minConfidence} on={(v) => setSettings({ ...settings, minConfidence: v })} />
          </Card>
          <Card title={uc === "fraud" ? "Alert queue" : "Claims queue"}>
            <div className="space-y-2">
              {cases.map((c) => {
                const r = runs[c.caseId];
                return (
                  <div key={c.caseId} className={cx("rounded-xl border p-2.5", selected === c.caseId ? "border-fuchsia-300 bg-fuchsia-50/50" : "border-slate-200")}>
                    <div className="flex items-center justify-between gap-2">
                      <button onClick={() => setSelected(c.caseId)} className="text-left">
                        <div className="text-xs font-bold">{c.caseId} · {c.label}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{c.meta}</div>
                      </button>
                      {r ? <Badge color={r.status === "pending" ? "pink" : "green"}>{r.status === "pending" ? "awaiting human" : String((r.state.decision as { decision?: string })?.decision ?? "done")}</Badge>
                        : <Button variant="secondary" className="!px-2 !py-1 text-xs" loading={busy === c.caseId} onClick={() => start(c)}><Play className="h-3 w-3" />Run</Button>}
                    </div>
                    <div className="mt-1 text-[10px] text-slate-400">hint: {c.hint}</div>
                  </div>
                );
              })}
            </div>
            <ErrorBox error={err} />
          </Card>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Review backlog" value={pendingRuns.length} color="text-pink-600" />
            <Stat label="Tokens / cost" value={usage.reduce((a, u) => a + u.input + u.output, 0).toLocaleString()} sub={fmtUSD(usage.reduce((a, u) => a + u.cost, 0))} />
          </div>
        </div>

        <div className="space-y-4">
          {!sel && <Callout kind="info" title="Pick a case and press Run">The graph runs until the policy router decides. If a human is needed, LangGraph <b>interrupts</b>: the state is checkpointed and the case waits in the review queue until a person resumes it.</Callout>}
          {sel && sel.status === "pending" && sel.pending && <ReviewPanel run={sel} uc={uc} onDecide={resume} busy={busy === sel.caseId} />}
          {sel && <EvidencePanel run={sel} uc={uc} />}
          {sel && (
            <Card title="Audit trail" subtitle={`thread ${sel.threadId}`} icon={<Clock className="h-4 w-4" />}>
              <ol className="relative space-y-2.5 border-l-2 border-slate-100 pl-5">
                {audit.map((a, i) => (
                  <li key={i} className="relative">
                    <span className={cx("absolute -left-[27px] grid h-5 w-5 place-items-center rounded-full text-white", a.kind === "human" ? "bg-pink-500" : a.kind === "policy" ? "bg-amber-500" : a.kind === "guard" ? "bg-rose-600" : a.kind === "system" ? "bg-slate-500" : "bg-violet-500")}>
                      {a.kind === "human" ? <UserCheck className="h-3 w-3" /> : a.kind === "guard" ? <Shield className="h-3 w-3" /> : a.kind === "policy" ? <Scale className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-mono text-slate-400">{a.ts.slice(11, 19)}</span><b>{a.actor}</b>{a.tokens ? <Badge color="amber">{a.tokens} tok</Badge> : null}</div>
                    <div className="text-sm">{a.action}</div>
                    {a.detail !== undefined && a.detail !== null && <Collapse title="detail"><pre className="whitespace-pre-wrap text-[10.5px] text-slate-600">{JSON.stringify(a.detail, null, 1)}</pre></Collapse>}
                  </li>
                ))}
                {sel.status === "pending" && <li className="relative"><span className="absolute -left-[27px] grid h-5 w-5 place-items-center rounded-full bg-pink-500 text-white animate-pulse"><AlertOctagon className="h-3 w-3" /></span><div className="text-sm font-semibold text-pink-700">Paused at human_gate: waiting in queue “{sel.pending?.queue}”</div></li>}
              </ol>
            </Card>
          )}
        </div>
      </div>
      <Callout kind="trainer" title="Earning its cost">Count the LLM agents: fraud has 2 (analyst, narrator) and claims has 1 to 2. Enrichment and the coding rules are deterministic tools, and the router is policy code. Ask the room: which roles really need a model? Would one agent with three tools be enough? Use the token column to decide.</Callout>
    </div>
  );
}

function Slider({ label, v, on }: { label: string; v: number; on: (v: number) => void }) {
  return <label className="mb-2 block text-xs font-semibold">{label}: <span className="text-fuchsia-700">{v.toFixed(2)}</span><input type="range" min={0} max={1} step={0.05} value={v} onChange={(e) => on(+e.target.value)} className="w-full accent-fuchsia-600" /></label>;
}

function ReviewPanel({ run, uc, onDecide, busy }: { run: RunState; uc: UseCase; onDecide: (r: RunState, d: string, reviewer: string, c: string) => void; busy: boolean }) {
  const [reviewer, setReviewer] = useState(REVIEWERS[uc][run.pending?.queue === "financial_crime" ? 2 : run.pending?.queue === "senior_analyst" ? 1 : 0]);
  const [comment, setComment] = useState("");
  return (
    <div className="rounded-2xl border-2 border-pink-300 bg-gradient-to-br from-pink-50 to-rose-50 p-5 shadow-sm">
      <div className="flex items-center gap-2 font-bold text-pink-800"><UserCheck className="h-5 w-5" />Review queue · {run.caseId} · queue: {run.pending?.queue}</div>
      <ul className="mt-2 list-disc pl-5 text-sm text-pink-900">{run.pending?.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      <div className="mt-3 grid gap-2 md:grid-cols-[200px_1fr]">
        <select value={reviewer} onChange={(e) => setReviewer(e.target.value)} className={inputCls}>{REVIEWERS[uc].map((r) => <option key={r}>{r}</option>)}</select>
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Decision rationale (required for audit)…" className={inputCls} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="success" loading={busy} disabled={!comment.trim()} onClick={() => onDecide(run, uc === "fraud" ? "confirm_fraud_hold" : "approve_mapping", reviewer, comment)}><CheckCircle2 className="h-4 w-4" />{uc === "fraud" ? "Confirm fraud: keep hold" : "Approve"}</Button>
        <Button variant="secondary" loading={busy} disabled={!comment.trim()} onClick={() => onDecide(run, uc === "fraud" ? "release_false_positive" : "reject_and_recode", reviewer, comment)}>{uc === "fraud" ? "Release (false positive)" : "Reject & recode"}</Button>
        <Button variant="danger" loading={busy} disabled={!comment.trim()} onClick={() => onDecide(run, "escalate", reviewer, comment)}><Send className="h-4 w-4" />Escalate</Button>
      </div>
    </div>
  );
}

function EvidencePanel({ run, uc }: { run: RunState; uc: UseCase }) {
  const s = run.state;
  if (uc === "fraud") {
    const a = s.analysis as { riskScore: number; confidence: number; patterns: string[]; recommendation: string; rationale: string } | undefined;
    const ev = s.evidence as { txn: Record<string, unknown>; signals: Record<string, unknown>; memoInjection: { suspicious: boolean; hits: string[] } } | undefined;
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Evidence (enrichment agent · tokenized ids)">
          {ev && <>
            <div className="grid grid-cols-2 gap-1 text-xs">{Object.entries(ev.signals).map(([k, v]) => <div key={k} className={cx("rounded-lg px-2 py-1", v === true ? "bg-rose-50 text-rose-800 font-semibold" : "bg-slate-50")}>{k}: <b>{String(v)}</b></div>)}</div>
            {ev.memoInjection.suspicious && <div className="mt-2 rounded-lg bg-rose-100 p-2 text-xs text-rose-800"><b>⚠ Injection in memo:</b> {ev.memoInjection.hits.join(" · ")}</div>}
            <Collapse title="Transaction (masked)"><pre className="text-[10.5px] whitespace-pre-wrap">{JSON.stringify(ev.txn, null, 1)}</pre></Collapse>
          </>}
        </Card>
        <Card title="Pattern analyst + narrative">
          {a && <div className="mb-2 flex flex-wrap gap-2"><Badge color={a.riskScore >= 0.8 ? "red" : a.riskScore >= 0.4 ? "amber" : "green"}>risk {a.riskScore.toFixed(2)}</Badge><Badge color="violet">confidence {a.confidence.toFixed(2)}</Badge><Badge color="slate">{a.recommendation}</Badge></div>}
          {a && <p className="text-xs text-slate-600"><b>Patterns:</b> {a.patterns.join("; ")}<br /><b>Rationale:</b> {a.rationale}</p>}
          {typeof s.narrative === "string" && <div className="mt-2 rounded-xl bg-violet-50 p-3"><Markdown small>{s.narrative}</Markdown></div>}
        </Card>
      </div>
    );
  }
  const m = s.mapping as { icd: string | null; method: string; confidence: number; note: string } | undefined;
  const issues = (s.issues as { rule: string; severity: string; detail: string }[]) ?? [];
  const rv = s.review as { verdict: string; confidence: number; summary: string } | undefined;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Harmonization">{m && <div className="space-y-1 text-sm"><div className="font-mono text-lg font-bold">{m.icd ?? "— unmapped —"}</div><Badge color={m.method.startsWith("LLM") ? "red" : "green"}>{m.method}</Badge><div className="text-xs text-slate-500">confidence {m.confidence}</div><p className="text-xs">{m.note}</p></div>}</Card>
      <Card title="Coding-quality findings">{issues.length ? <ul className="space-y-1 text-xs">{issues.map((i, k) => <li key={k}><Badge color={i.severity === "High" ? "red" : "amber"}>{i.severity}</Badge> <b>{i.rule}</b>: {i.detail}</li>)}</ul> : <p className="text-sm text-emerald-700">No issues ✓</p>}</Card>
      <Card title="Reviewer agent">{rv && <div className="space-y-1 text-sm"><Badge color={rv.verdict === "accept" ? "green" : "amber"}>{rv.verdict}</Badge> <Badge color="violet">conf {rv.confidence}</Badge><p className="text-xs text-slate-600">{rv.summary}</p></div>}</Card>
    </div>
  );
}
