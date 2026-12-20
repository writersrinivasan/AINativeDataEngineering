"use client";
/**
 * Client showcase: a 30-minute, presenter-led demo of RAG + MCP + multi-agent orchestration
 * on one Healthcare story (claims coding quality). Everything runs live against the app's APIs:
 *   /api/sql (no key) · /api/mcp (no key) · /api/rag (retrieval: no key, answer: key) · /api/multiagent (key)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot, BookOpenCheck, CheckCircle2, Clock, Database, Download, Eye, EyeOff, FileSearch, GitBranch, HeartPulse, Pause, Play,
  Plug, RotateCcw, ShieldCheck, Sparkles, UserCheck, Workflow,
} from "lucide-react";
import { Badge, Button, Callout, Card, CodeBlock, Collapse, DataTable, ErrorBox, Markdown, Stat, cx, inputCls } from "../ui";
import { useApi, useApp } from "../providers";
import { claimCases } from "@/lib/cases";

// ------------------------------------------------------------------ agenda
interface Segment { id: string; start: number; end: number; title: string; color: string }
const AGENDA: Segment[] = [
  { id: "open", start: 0, end: 2, title: "Opening & promise", color: "from-fuchsia-500 to-pink-500" },
  { id: "problem", start: 2, end: 6, title: "The healthcare problem", color: "from-rose-500 to-orange-500" },
  { id: "architecture", start: 6, end: 9, title: "Architecture in one picture", color: "from-amber-500 to-yellow-500" },
  { id: "mcp", start: 9, end: 13, title: "Concept 1 · MCP live", color: "from-emerald-500 to-teal-500" },
  { id: "rag", start: 13, end: 18, title: "Concept 2 · RAG live", color: "from-sky-500 to-cyan-500" },
  { id: "orchestration", start: 18, end: 24, title: "Concept 3 · Multi-agent + human gate", color: "from-indigo-500 to-violet-500" },
  { id: "deliver", start: 24, end: 26, title: "Governance, cost & how I'd teach it", color: "from-violet-500 to-purple-600" },
  { id: "qa", start: 26, end: 30, title: "Q&A and close", color: "from-slate-600 to-slate-800" },
];

// ------------------------------------------------------------------ presenter notes (shown only when notes are on)
const NOTES: Record<string, { say: string[]; do?: string[]; ifAsked?: [string, string][] }> = {
  open: {
    say: [
      "\"Thank you for the time. In the next 30 minutes I'll show you one healthcare problem solved end to end with three ideas your engineers keep hearing about: RAG, MCP and multi-agent orchestration.\"",
      "\"Everything you'll see is live, runs on synthetic data, and every AI step has a human or a policy check behind it.\"",
      "\"I'll keep 4 minutes at the end for your questions, but please interrupt me anytime.\"",
    ],
    do: ["Show the agenda strip. Start the timer.", "Hide presenter notes before you share your screen (press N)."],
  },
  problem: {
    say: [
      "\"A hospital network receives claims from two EHR systems. EHR_A sends ICD-10 codes. EHR_B sends its own local codes.\"",
      "Point at the live tiles: \"In this dataset, 428 of 1,200 claims come from EHR_B, and 427 of them arrive with no ICD-10 code at all.\"",
      "\"Today that means a coder queue, delayed billing and denials. The tempting shortcut is 'let the AI code it'. In healthcare that's how you end up with a compliance finding.\"",
      "\"So the real question is: how do we let AI do the heavy lifting while a certified coder stays accountable?\"",
    ],
    ifAsked: [["Is this real patient data?", "No. It is synthetic, shaped like real claims (ICD-10, CPT, local codes). Policy in this course: public, synthetic or de-identified data only."]],
  },
  architecture: {
    say: [
      "Walk the picture left to right: \"Data never goes to the model directly. Agents reach it through an MCP server, a governed doorway. Rules come from the coding guide through RAG, with citations. Three agents each do one job. A deterministic policy router decides whether a human must look. The certified coder decides. Everything is audited.\"",
      "\"Three colours, three concepts. Let me show each one live.\"",
    ],
  },
  mcp: {
    say: [
      "\"MCP, the Model Context Protocol, is a standard plug between AI agents and your systems: think USB-C for tools. You build the server once; Claude Code, Copilot, Cursor or your own agent can use it.\"",
      "Click 1: \"The agent first asks: what can I do? These are the tools, with descriptions and a read-only hint.\"",
      "Click 2: \"Now it calls one. Same JSON-RPC message every client sends.\"",
      "Click 3: \"Now the agent, or someone injecting text into a claim, tries to delete data. Blocked by the server, not by asking the model nicely.\"",
      "Click 4: \"And every call is in the audit log. That's what your security team will ask for first.\"",
    ],
    ifAsked: [
      ["How is this different from an API?", "MCP is a standard description + calling convention for tools that AI clients understand natively: discovery (tools/list), typed inputs, annotations. Underneath it still calls your APIs or database."],
      ["What about tool poisoning?", "A malicious server can hide instructions in tool descriptions. Controls: only approved servers, pin versions, review descriptions like code, least privilege. Module 4 of the course demos exactly this attack."],
    ],
  },
  rag: {
    say: [
      "\"The model doesn't know this hospital's coding guide. Retrieval-Augmented Generation means: find the relevant policy text first, then make the model answer only from it, with citations.\"",
      "Click Retrieve: \"This part has no AI in it: it's search. Look: the top chunk is section 2 of the Clinical Coding Guide, and you can see which words matched.\"",
      "Click Answer: \"Now the model answers using only those chunks, with citations like [CCG-03#2] that a reviewer can check.\"",
      "Click Compare: \"Same model, no retrieval. Fluent, confident, and you can't trace it to any approved policy. Fluent is not the same as grounded.\"",
    ],
    ifAsked: [
      ["Why not fine-tune instead?", "Policies change; retrieval updates the moment the document does, and every answer cites its source. Fine-tuning bakes rules into weights you can't audit."],
      ["Keyword search? Not vectors?", "BM25 here for transparency. Production usually uses hybrid (keyword + vector) with a reranker. Exact codes like 'O80' are where keyword search shines."],
    ],
  },
  orchestration: {
    say: [
      "\"Now the full workflow. Three agents, each with one job: the Harmonization agent maps codes, the Coding-quality agent applies the guide's rules, the Reviewer agent gives an independent verdict.\"",
      "Run CLAIM-002 (CHF): \"No approved mapping exists. The agent is allowed to suggest a code, grounded in the guide, but policy caps its confidence and marks it NOT approved.\"",
      "When it pauses: \"This is the important moment. The workflow has stopped. Its state is saved. It is waiting for a certified coder, for minutes or days.\"",
      "Make the decision with a comment: \"I'm the coder now. My decision, my name, my reason, all recorded.\"",
      "Then run CLAIM-001: \"An approved mapping, no rule issues, a confident reviewer: auto-accepted, still audited, and sampled for QA.\"",
      "\"Notice the router is plain code, not a model. Whether a human sees a case is a policy decision. It must be explainable and testable.\"",
    ],
    ifAsked: [
      ["Why three agents and not one?", "Different permissions and an independent check. The reviewer doesn't share the mapper's reasoning, so it catches its blind spots. I only split agents when it earns its cost."],
      ["Which framework?", "LangGraph here because the state, interrupt and checkpoint are explicit. The pattern maps to Bedrock Agents, Databricks, Snowflake Cortex or the Claude/OpenAI agent SDKs."],
      ["What if the model is down?", "The run stops with an error and nothing is published, so a failure can never become an auto-accept. In production I'd add retries and route failed cases to the coder queue automatically."],
    ],
  },
  deliver: {
    say: [
      "Governance: \"PHI is tokenized before any prompt (minimum necessary). Data in claims is treated as untrusted input. Every decision has an audit record.\"",
      "Cost: \"426 of the 427 local codes are mapped by the approved table, no AI at all. The model is used where judgement is needed. That's the biggest cost lever in agentic systems.\"",
      "Training: \"This exact demo is Module 4 and Module 8 of the 8-day programme. Your engineers don't watch it: they build it, break it, red-team it and measure it, on Banking and Healthcare data, in their own stack.\"",
      "\"Each module follows the same rhythm: a hook, 20 minutes of concept, a live demo, a hands-on lab with an answer key, then a debrief. Seniors get the production angle; juniors get the fundamentals.\"",
    ],
  },
  qa: {
    say: [
      "\"Let me pause there. What would be most useful to go deeper on?\"",
      "Close: \"To summarise: RAG keeps answers grounded in your policies, MCP gives agents a governed doorway to your data, and orchestration with a human gate keeps a named person accountable. That's how I'd help your teams build AI-native data products safely.\"",
      "Thank them; offer the PDF and a follow-up.",
    ],
    ifAsked: [
      ["How do you measure success of the training?", "Capstone with a rubric: every team deploys, operates an injected incident and handles a change request. Plus pre/post skill checks and the client's own pilot metrics."],
      ["Can it run on our stack?", "Yes. The concepts are tool-agnostic; every module has a mapping note for Databricks, AWS, Snowflake, dbt and Informatica."],
      ["Security approval for LLM use?", "Training uses synthetic data and BYOK keys that never touch a server. For production: approved endpoints, data processing agreements, and models inside your cloud boundary where required."],
    ],
  },
};

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function useStoredBool(key: string, init: boolean): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(init);
  useEffect(() => { try { const s = localStorage.getItem(key); if (s !== null) setV(s === "1"); } catch {} }, [key]);
  return [v, (nv: boolean) => { setV(nv); try { localStorage.setItem(key, nv ? "1" : "0"); } catch {} }];
}

// ------------------------------------------------------------------ page
export function ClientDemo() {
  const [notes, setNotes] = useStoredBool("aidlc.demo.notes", true);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const base = useRef<{ at: number; offset: number }>({ at: 0, offset: 0 });

  useEffect(() => {
    if (!running) return;
    base.current.at = Date.now();
    const t = setInterval(() => setElapsed(base.current.offset + (Date.now() - base.current.at) / 1000), 500);
    return () => { clearInterval(t); base.current.offset += (Date.now() - base.current.at) / 1000; };
  }, [running]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "n" || e.key === "N") setNotes(!notes);
      if (e.key === "t" || e.key === "T") setRunning((r) => !r);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notes, setNotes]);

  const minute = elapsed / 60;
  const current = AGENDA.find((s) => minute >= s.start && minute < s.end) ?? (minute >= 30 ? AGENDA[AGENDA.length - 1] : AGENDA[0]);
  const reset = () => { setRunning(false); base.current = { at: 0, offset: 0 }; setElapsed(0); };
  const go = (id: string) => document.getElementById(`seg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-500 via-fuchsia-600 to-indigo-700 p-7 text-white shadow-xl">
        <HeartPulse className="absolute -right-4 -top-4 h-40 w-40 opacity-10" />
        <div className="text-xs font-bold uppercase tracking-widest opacity-90">Client showcase · 30 minutes · Healthcare</div>
        <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">From claim to clean code, with a human in charge</h1>
        <p className="mt-2 max-w-3xl text-white/90">One healthcare workflow, three AI-native concepts, all live: <b>MCP</b> gives agents a governed doorway to data, <b>RAG</b> grounds every answer in the coding guide, and <b>multi-agent orchestration</b> routes risky cases to a certified coder with a full audit trail.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Pill color="bg-emerald-400/30">🔌 MCP</Pill><Pill color="bg-sky-400/30">📚 RAG</Pill><Pill color="bg-violet-400/30">🤖 Multi-agent + HITL</Pill><Pill color="bg-white/20">Synthetic data only</Pill>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <a href="/demo/healthcare-agentic-ai-demo.pdf" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-fuchsia-700 shadow hover:bg-fuchsia-50"><Download className="h-4 w-4" />Presentation (PDF)</a>
          <a href="/trainer/client-demo" className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/40 hover:bg-white/25"><BookOpenCheck className="h-4 w-4" />Delivery guide</a>
        </div>
      </div>

      {/* Timer + agenda (sticky) */}
      <div className="sticky top-14 z-10 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-500" />
            <span className={cx("font-mono text-xl font-bold tabular-nums", minute > current.end ? "text-rose-600" : "text-slate-900")}>{fmt(elapsed)}</span>
            <span className="text-xs text-slate-500">/ 30:00</span>
          </div>
          <Button variant={running ? "secondary" : "primary"} onClick={() => setRunning(!running)}>{running ? <><Pause className="h-4 w-4" />Pause</> : <><Play className="h-4 w-4" />{elapsed ? "Resume" : "Start"} timer</>}</Button>
          <Button variant="ghost" onClick={reset}><RotateCcw className="h-4 w-4" />Reset</Button>
          <div className="text-sm"><span className="text-slate-500">Now:</span> <b>{current.title}</b> <span className="text-xs text-slate-500">({fmt(Math.max(0, current.end * 60 - elapsed))} left in segment)</span></div>
          <div className="ml-auto">
            <Button variant={notes ? "secondary" : "ghost"} onClick={() => setNotes(!notes)} title="Keyboard: N">{notes ? <><EyeOff className="h-4 w-4" />Hide notes</> : <><Eye className="h-4 w-4" />Show notes</>}</Button>
          </div>
        </div>
        <div className="mt-2 flex gap-1">
          {AGENDA.map((s) => {
            const done = minute >= s.end;
            const active = s.id === current.id && elapsed > 0;
            return (
              <button key={s.id} onClick={() => go(s.id)} style={{ flexGrow: s.end - s.start }} title={`${s.start}–${s.end} min · ${s.title}`}
                className={cx("group relative h-9 basis-0 overflow-hidden rounded-lg text-left text-[10px] font-semibold text-white transition", done ? "opacity-50" : "", active ? "ring-2 ring-offset-1 ring-slate-900" : "")}>
                <span className={cx("absolute inset-0 bg-gradient-to-r", s.color)} />
                <span className="relative block truncate px-1.5 pt-0.5">{s.start}′ {s.title}</span>
              </button>
            );
          })}
        </div>
        {notes && <p className="mt-2 text-[11px] text-fuchsia-700">Presenter notes are ON. Press <b>N</b> to hide them before sharing your screen; <b>T</b> starts or pauses the timer.</p>}
      </div>

      {notes && <PreFlight />}

      <Section seg={AGENDA[0]} notes={notes} icon={<Sparkles className="h-5 w-5" />}>
        <div className="grid gap-3 md:grid-cols-3">
          <Promise icon={<Plug className="h-5 w-5" />} color="from-emerald-500 to-teal-500" title="MCP" text="A governed, audited doorway from any AI agent to your data and tools." />
          <Promise icon={<FileSearch className="h-5 w-5" />} color="from-sky-500 to-cyan-500" title="RAG" text="Answers grounded in your own policies, with citations a reviewer can check." />
          <Promise icon={<Workflow className="h-5 w-5" />} color="from-indigo-500 to-violet-500" title="Orchestration + HITL" text="Specialist agents, a deterministic policy router, and a certified coder who decides." />
        </div>
      </Section>

      <Section seg={AGENDA[1]} notes={notes} icon={<HeartPulse className="h-5 w-5" />}><Problem /></Section>
      <Section seg={AGENDA[2]} notes={notes} icon={<GitBranch className="h-5 w-5" />}><Architecture /></Section>
      <Section seg={AGENDA[3]} notes={notes} icon={<Plug className="h-5 w-5" />}><McpLive /></Section>
      <Section seg={AGENDA[4]} notes={notes} icon={<FileSearch className="h-5 w-5" />}><RagLive /></Section>
      <Section seg={AGENDA[5]} notes={notes} icon={<Workflow className="h-5 w-5" />}><Orchestration /></Section>
      <Section seg={AGENDA[6]} notes={notes} icon={<ShieldCheck className="h-5 w-5" />}><Deliver /></Section>
      <Section seg={AGENDA[7]} notes={notes} icon={<UserCheck className="h-5 w-5" />}>
        <div className="rounded-2xl bg-gradient-to-br from-slate-800 to-indigo-900 p-6 text-white">
          <div className="text-xs font-bold uppercase tracking-widest text-white/70">In one sentence</div>
          <p className="mt-2 text-xl font-semibold leading-snug">RAG keeps answers grounded in your policies, MCP gives agents a governed doorway to your data, and orchestration with a human gate keeps a named person accountable.</p>
          <p className="mt-4 text-sm text-white/80">Questions welcome.</p>
        </div>
      </Section>
    </div>
  );
}

function Pill({ children, color }: { children: React.ReactNode; color: string }) {
  return <span className={cx("rounded-full px-3 py-1 text-xs font-semibold", color)}>{children}</span>;
}

function Promise({ icon, color, title, text }: { icon: React.ReactNode; color: string; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className={cx("mb-2 inline-grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br text-white", color)}>{icon}</div>
      <div className="font-bold">{title}</div>
      <p className="text-sm text-slate-600">{text}</p>
    </div>
  );
}

function Section({ seg, notes, icon, children }: { seg: Segment; notes: boolean; icon: React.ReactNode; children: React.ReactNode }) {
  const n = NOTES[seg.id];
  return (
    <section id={`seg-${seg.id}`} className="scroll-mt-40 space-y-3">
      <div className="flex items-center gap-3">
        <div className={cx("grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br text-white shadow", seg.color)}>{icon}</div>
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{seg.start}–{seg.end} min</div>
          <h2 className="text-xl font-extrabold text-slate-900">{seg.title}</h2>
        </div>
      </div>
      {children}
      {notes && n && (
        <div className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50/70 p-4 text-sm text-fuchsia-950">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-fuchsia-600">Presenter notes · say</div>
          <ul className="list-disc space-y-1 pl-5">{n.say.map((s, i) => <li key={i}>{s}</li>)}</ul>
          {n.do && <><div className="mt-3 mb-1 text-[11px] font-bold uppercase tracking-wider text-fuchsia-600">Do</div><ul className="list-disc space-y-1 pl-5">{n.do.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
          {n.ifAsked && <><div className="mt-3 mb-1 text-[11px] font-bold uppercase tracking-wider text-fuchsia-600">If they ask</div>
            <dl className="space-y-1.5">{n.ifAsked.map(([q, a]) => <div key={q}><dt className="font-semibold">“{q}”</dt><dd className="text-fuchsia-900/90">{a}</dd></div>)}</dl></>}
        </div>
      )}
    </section>
  );
}

function PreFlight() {
  const items = [
    "Groq key added (🔑 top right) and model loaded; click through every step once (MCP, RAG, CLAIM-002) to warm up the server and the model",
    "Browser zoom 125%, notifications off, other tabs closed",
    "PDF open in a second window as a fallback",
    "Presenter notes on your own screen only: press N before you share",
    "Know your fallback lines: MCP and retrieval work with no key and no internet to Groq",
    "A glass of water; the timer started when you say your first sentence",
  ];
  const [done, setDone] = useState<Record<number, boolean>>({});
  return (
    <Collapse title={<span className="font-semibold text-fuchsia-700">Pre-flight checklist (10 minutes before)</span>}>
      <ul className="space-y-1.5 text-sm">
        {items.map((t, i) => (
          <li key={i}><label className="flex cursor-pointer items-start gap-2"><input type="checkbox" checked={!!done[i]} onChange={(e) => setDone({ ...done, [i]: e.target.checked })} className="mt-1 accent-fuchsia-600" /><span className={done[i] ? "text-slate-400 line-through" : ""}>{t}</span></label></li>
        ))}
      </ul>
    </Collapse>
  );
}

// ------------------------------------------------------------------ segment: problem
function Problem() {
  const api = useApi();
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<{ ok: boolean; rows: Record<string, unknown>[]; error?: string }>("/api/sql", { sql: "SELECT SOURCE_SYSTEM, COUNT(*) AS claims, SUM(CASE WHEN DIAGNOSIS_CODE IS NULL THEN 1 ELSE 0 END) AS missing_icd10 FROM claims GROUP BY SOURCE_SYSTEM" }, { needsKey: false })
      .then((r) => (r.ok ? setRows(r.rows) : setErr(r.error ?? "query failed"))).catch((e) => setErr(String(e.message ?? e)));
  }, [api]);
  const total = rows?.reduce((a, r) => a + Number(r.claims), 0);
  const b = rows?.find((r) => r.SOURCE_SYSTEM === "EHR_B");
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Card title="Two EHRs, one claims pipeline" subtitle="Live from the demo dataset (synthetic)">
        <ErrorBox error={err} />
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Claims" value={total?.toLocaleString() ?? "…"} />
          <Stat label="From EHR_B (local codes)" value={b ? Number(b.claims).toLocaleString() : "…"} color="text-amber-600" />
          <Stat label="Arrive with no ICD-10" value={b ? Number(b.missing_icd10).toLocaleString() : "…"} color="text-rose-600" sub="→ coder queue today" />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <Badge color="blue">EHR_A · ICD-10 (E119, I10…)</Badge><span className="text-slate-400">+</span><Badge color="amber">EHR_B · local codes (DM2, HTN, CHF…)</Badge><span className="text-slate-400">→</span><Badge color="violet">Claims pipeline</Badge><span className="text-slate-400">→</span><Badge color="red">Billing / payer</Badge>
        </div>
      </Card>
      <Card title="What can go wrong" subtitle="Why 'let the AI code it' is not the answer">
        <ul className="space-y-2 text-sm">
          <li className="flex gap-2"><span>💸</span><span><b>Denials and rework</b> from wrong or missing codes</span></li>
          <li className="flex gap-2"><span>⚖️</span><span><b>Compliance risk</b> if an AI-guessed code is billed without a certified coder</span></li>
          <li className="flex gap-2"><span>🔒</span><span><b>PHI exposure</b> if patient data is pasted into prompts</span></li>
          <li className="flex gap-2"><span>🕳️</span><span><b>No audit trail</b>: nobody can say who decided, on what evidence</span></li>
        </ul>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ segment: architecture
function Architecture() {
  const box = "rounded-xl border-2 bg-white px-3 py-2 text-center text-xs font-semibold shadow-sm";
  const arrow = <div className="hidden text-slate-300 lg:block">➜</div>;
  return (
    <Card>
      <div className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
        <div className={cx(box, "border-slate-300")}>🏥 Claims<br /><span className="font-normal text-slate-500">EHR_A · EHR_B</span></div>
        {arrow}
        <div className={cx(box, "border-emerald-400 bg-emerald-50")}>🔌 MCP server<br /><span className="font-normal text-emerald-700">read-only tools · audit</span></div>
        {arrow}
        <div className="flex-1 rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/50 p-2">
          <div className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-violet-600">LangGraph orchestration · shared state</div>
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className={cx(box, "flex-1 border-violet-300")}>🧭 Harmonization agent<br /><span className="font-normal text-slate-500">local → ICD-10</span></div>
            <div className={cx(box, "flex-1 border-violet-300")}>🩺 Coding-quality agent<br /><span className="font-normal text-slate-500">guide rules</span></div>
            <div className={cx(box, "flex-1 border-violet-300")}>🔍 Reviewer agent<br /><span className="font-normal text-slate-500">independent verdict</span></div>
            <div className={cx(box, "flex-1 border-amber-400 bg-amber-50")}>⚖️ Policy router<br /><span className="font-normal text-amber-700">code, not a model</span></div>
          </div>
          <div className="mt-2 flex justify-center"><div className={cx(box, "border-sky-400 bg-sky-50")}>📚 RAG over the Clinical Coding Guide (CCG-03) and PHI policy (PHI-01) · cited</div></div>
        </div>
        {arrow}
        <div className="flex flex-col gap-2">
          <div className={cx(box, "border-rose-400 bg-rose-50")}>🧑‍⚕️ Certified coder<br /><span className="font-normal text-rose-700">human gate</span></div>
          <div className={cx(box, "border-slate-300")}>✅ Publish + audit</div>
        </div>
      </div>
      <div className="mt-4 grid gap-2 text-xs md:grid-cols-3">
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-900"><b>MCP</b>: how agents reach data and tools, safely</div>
        <div className="rounded-lg bg-sky-50 p-2 text-sky-900"><b>RAG</b>: how agents know your rules, with citations</div>
        <div className="rounded-lg bg-violet-50 p-2 text-violet-900"><b>Orchestration</b>: who does what, and when a human decides</div>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------ segment: MCP
async function rpc(method: string, params: unknown, id: number) {
  const body = { jsonrpc: "2.0", id, method, params };
  const r = await fetch("/api/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" }, body: JSON.stringify(body) });
  const text = await r.text();
  let json: Record<string, unknown>;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { request: body, response: json };
}

const MCP_SQL = "SELECT SOURCE_SYSTEM, COUNT(*) AS claims, SUM(CASE WHEN DIAGNOSIS_CODE IS NULL THEN 1 ELSE 0 END) AS missing_icd10 FROM claims GROUP BY SOURCE_SYSTEM";

function McpLive() {
  const [step, setStep] = useState(0);
  const [log, setLog] = useState<{ label: string; request: unknown; response: Record<string, unknown> }[]>([]);
  const [tools, setTools] = useState<{ name: string; description?: string; annotations?: Record<string, unknown> }[]>([]);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [audit, setAudit] = useState<Record<string, unknown>[]>([]);
  const [sql, setSql] = useState(MCP_SQL);
  const [busy, setBusy] = useState(false);
  const id = useRef(1);

  const call = async (label: string, method: string, params: unknown) => {
    setBusy(true);
    try {
      const r = await rpc(method, params, id.current++);
      setLog((l) => [{ label, ...r }, ...l]);
      return r.response;
    } finally { setBusy(false); }
  };
  const textOfResult = (res: Record<string, unknown>) => {
    const r = res.result as { content?: { text?: string }[]; isError?: boolean } | undefined;
    return { ok: !r?.isError, text: r?.content?.map((c) => c.text ?? "").join("\n") ?? JSON.stringify(res.error ?? res) };
  };

  const steps = [
    { n: 1, label: "Discover tools", method: "tools/list", run: async () => { const r = await call("tools/list", "tools/list", {}); setTools(((r.result as { tools?: typeof tools })?.tools) ?? []); setStep(1); } },
    { n: 2, label: "Call a tool", method: "tools/call · query_sql", run: async () => { const r = await call("tools/call query_sql", "tools/call", { name: "query_sql", arguments: { sql } }); setResult(textOfResult(r)); setStep(2); } },
    { n: 3, label: "Try a write", method: "tools/call · DELETE", run: async () => { const r = await call("tools/call query_sql (DELETE)", "tools/call", { name: "query_sql", arguments: { sql: "DELETE FROM claims WHERE STATUS = 'DENIED'" } }); setResult(textOfResult(r)); setStep(3); } },
    { n: 4, label: "Show audit log", method: "GET /api/mcp/audit", run: async () => { setBusy(true); try { setAudit(await (await fetch("/api/mcp/audit")).json()); setStep(4); } finally { setBusy(false); } } },
  ];

  let parsed: Record<string, unknown>[] | null = null;
  if (result?.ok) { try { const j = JSON.parse(result.text); parsed = j.rows ?? null; } catch {} }

  return (
    <div className="space-y-3">
      <HowItWorks color="emerald" steps={["Agent (any MCP client) connects", "tools/list: discover tools + schemas", "tools/call: typed request", "Server enforces policy (read-only, 1 statement, row cap)", "Result + audit record"]} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Card title="Drive the MCP server" subtitle="The same JSON-RPC every client sends: Claude Code, Copilot, Cursor, your own agent" icon={<Plug className="h-4 w-4" />}>
          <div className="space-y-2">
            {steps.map((s) => (
              <button key={s.n} disabled={busy} onClick={s.run} className={cx("flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition", step >= s.n ? "border-emerald-300 bg-emerald-50" : "border-slate-200 hover:bg-slate-50")}>
                <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold", step >= s.n ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-600")}>{step >= s.n ? "✓" : s.n}</span>
                <span className="flex-1"><b>{s.label}</b><span className="block font-mono text-[11px] text-slate-500">{s.method}</span></span>
              </button>
            ))}
          </div>
          <div className="mt-3"><label className="text-xs font-semibold text-slate-500">SQL for step 2 (editable)</label><textarea value={sql} onChange={(e) => setSql(e.target.value)} rows={3} className={cx(inputCls, "font-mono text-xs")} /></div>
          <Collapse title={<span className="text-sm">Connect your own agent to this server</span>}>
            <CodeBlock lang="json" code={`// .mcp.json (Claude Code) · .vscode/mcp.json uses "servers"\n{\n  "mcpServers": {\n    "claims-lab": { "type": "http", "url": "http://localhost:3000/api/mcp" }\n  }\n}`} />
          </Collapse>
        </Card>
        <div className="space-y-3">
          {step >= 1 && tools.length > 0 && (
            <Card title={`${tools.length} tools discovered`}>
              <div className="grid gap-2 sm:grid-cols-2">{tools.map((t) => (
                <div key={t.name} className="rounded-lg border border-slate-200 p-2 text-xs"><div className="flex items-center gap-1.5"><span className="font-mono font-bold">{t.name}</span>{t.annotations?.readOnlyHint ? <Badge color="green">read-only</Badge> : null}</div><div className="text-slate-500">{t.description}</div></div>
              ))}</div>
            </Card>
          )}
          {result && (
            <Card title={result.ok ? "Tool result" : "Blocked by the server"} className={result.ok ? "" : "border-rose-300"}>
              {result.ok ? (parsed ? <DataTable rows={parsed} /> : <pre className="max-h-48 overflow-auto text-xs">{result.text}</pre>)
                : <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><b>⛔ {result.text}</b><p className="mt-1 text-xs text-rose-700">Policy lives in the server, not in a prompt. No model was asked for permission.</p></div>}
            </Card>
          )}
          {step >= 4 && (
            <Card title="Audit log" subtitle="Who called what, when, with what outcome">
              <DataTable rows={audit.slice(0, 6).map((a) => ({ time: String(a.ts).slice(11, 19), tool: a.tool, ok: a.ok ? "✓" : "✗ blocked", rows: a.rows ?? "", note: a.note ?? "" }))} />
            </Card>
          )}
          {log[0] && <Collapse title={<span className="text-sm">Raw JSON-RPC (last call: {log[0].label})</span>}><CodeBlock lang="json" code={JSON.stringify({ request: log[0].request, response: log[0].response }, null, 2).slice(0, 4000)} /></Collapse>}
        </div>
      </div>
    </div>
  );
}

function HowItWorks({ steps, color }: { steps: string[]; color: "emerald" | "sky" | "violet" }) {
  const c = { emerald: "bg-emerald-500", sky: "bg-sky-500", violet: "bg-violet-500" }[color];
  const bg = { emerald: "bg-emerald-50 border-emerald-200", sky: "bg-sky-50 border-sky-200", violet: "bg-violet-50 border-violet-200" }[color];
  return (
    <div className={cx("rounded-2xl border p-3", bg)}>
      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">How it works</div>
      <ol className="grid gap-2 md:grid-flow-col md:auto-cols-fr">
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-2 text-xs"><span className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white", c)}>{i + 1}</span><span className="font-medium text-slate-800">{s}</span></li>
        ))}
      </ol>
    </div>
  );
}

// ------------------------------------------------------------------ segment: RAG
const RAG_PRESETS = [
  "EHR_B sent the local code CHF. Can the AI assign an ICD-10 code?",
  "A claim has delivery code O80 for a male patient. What should happen?",
  "Can we send patient names and dates of birth to the LLM?",
];
interface Hit { id: string; title: string; score: number; matched: string[]; text: string; version?: string }

function RagLive() {
  const api = useApi();
  const { groqKey } = useApp();
  const [q, setQ] = useState(RAG_PRESETS[0]);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [answer, setAnswer] = useState<{ answer: string; groundedness?: { score?: number; cited?: string[]; uncited?: number } & Record<string, unknown>; baseline?: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const retrieve = async () => {
    setBusy("r"); setErr(null); setAnswer(null);
    try { setHits((await api<{ hits: Hit[] }>("/api/rag", { query: q, k: 3, domain: "healthcare" }, { needsKey: false })).hits); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const generate = async (baseline: boolean) => {
    setBusy(baseline ? "b" : "a"); setErr(null);
    try {
      const r = await api<{ hits: Hit[]; answer: string; groundedness: Record<string, unknown>; baseline?: string }>("/api/rag", { query: q, k: 3, domain: "healthcare", answer: true, baseline });
      setHits(r.hits); setAnswer({ answer: r.answer, groundedness: r.groundedness as never, baseline: r.baseline });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const g = answer?.groundedness as Record<string, unknown> | undefined;

  return (
    <div className="space-y-3">
      <HowItWorks color="sky" steps={["Ingest the coding guide + PHI policy", "Chunk by section, keep id + version", "Index (BM25 keyword search)", "Retrieve top chunks for the question", "Generate only from them, cite [DOC#n]", "Check groundedness"]} />
      <Card title="Ask the coding guide" icon={<FileSearch className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-2">{RAG_PRESETS.map((p) => <button key={p} onClick={() => { setQ(p); setHits(null); setAnswer(null); }} className={cx("rounded-full border px-3 py-1 text-xs", q === p ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 text-slate-600 hover:bg-slate-50")}>{p}</button>)}</div>
        <input value={q} onChange={(e) => setQ(e.target.value)} className={cx(inputCls, "mt-2")} />
        <div className="mt-2 flex flex-wrap gap-2">
          <Button onClick={retrieve} loading={busy === "r"}>1 · Retrieve (no AI)</Button>
          <Button onClick={() => generate(false)} loading={busy === "a"} variant="success">2 · Grounded answer</Button>
          <Button onClick={() => generate(true)} loading={busy === "b"} variant="secondary">3 · Compare with no RAG</Button>
          {!groqKey && <span className="self-center text-xs text-slate-500">Steps 2–3 need the Groq key; step 1 always works.</span>}
        </div>
        <ErrorBox error={err} />
      </Card>
      {hits && (
        <div className="grid gap-3 md:grid-cols-3">
          {hits.map((h, i) => (
            <div key={h.id} className={cx("rounded-2xl border bg-white p-3 text-xs shadow-sm", i === 0 ? "border-sky-400 ring-2 ring-sky-100" : "border-slate-200")}>
              <div className="flex items-center justify-between"><span className="font-mono font-bold text-sky-700">[{h.id}]</span><Badge color="blue">score {h.score.toFixed(1)}</Badge></div>
              <div className="mt-0.5 font-semibold">{h.title}{h.version ? <span className="font-normal text-slate-400"> · v{h.version}</span> : null}</div>
              <p className="mt-1 line-clamp-6 text-slate-600">{h.text}</p>
              <div className="mt-2 flex flex-wrap gap-1">{h.matched.slice(0, 8).map((m) => <span key={m} className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">{m}</span>)}</div>
            </div>
          ))}
        </div>
      )}
      {answer && (
        <div className={cx("grid gap-3", answer.baseline ? "md:grid-cols-2" : "")}>
          <Card title={<span className="text-emerald-700">Grounded answer (RAG)</span>} subtitle={g ? `Groundedness: ${Math.round(Number(g.score ?? 0) * 100)}% of sentences supported by the retrieved text · ${((g.citations as string[]) ?? []).length} citation(s), ${((g.invalidCitations as string[]) ?? []).length} invalid` : undefined}>
            <Markdown small>{answer.answer}</Markdown>
          </Card>
          {answer.baseline && <Card title={<span className="text-rose-700">Same model, no retrieval</span>} subtitle="Can you trace any sentence to an approved policy?"><Markdown small>{answer.baseline}</Markdown></Card>}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ segment: orchestration
const CASES = [
  { caseId: "CLAIM-002", id: "", label: "Unmapped local code 'CHF'", hint: "No approved mapping → must reach a certified coder", star: true },
  { caseId: "CLAIM-001", id: "", label: "EHR_B code with an approved mapping", hint: "Likely auto-accept, still audited" },
  { caseId: "CLAIM-003", id: "", label: "Delivery code on a male patient", hint: "Gender conflict → coder review" },
];
const GRAPH = [
  { key: "Harmonization agent", label: "Harmonization agent", sub: "approved table → RAG + LLM suggestion", emoji: "🧭" },
  { key: "Coding-quality agent", label: "Coding-quality agent", sub: "deterministic guide rules", emoji: "🩺" },
  { key: "Reviewer agent", label: "Reviewer agent", sub: "LLM, independent verdict", emoji: "🔍" },
  { key: "Policy router", label: "Policy router", sub: "code, not a model", emoji: "⚖️" },
  { key: "Human", label: "Certified coder", sub: "interrupt() · waits", emoji: "🧑‍⚕️" },
  { key: "Publisher", label: "Publish + audit", sub: "record retained", emoji: "✅" },
];
interface Audit { ts: string; actor: string; kind: string; action: string; detail?: unknown; tokens?: number }
interface Run { threadId: string; caseId: string; state: Record<string, unknown>; pending: { reasons?: string[]; queue?: string; options?: string[] } | null; ms?: number }

function Orchestration() {
  const api = useApi();
  const { groqKey, addUsage } = useApp();
  const [cases, setCases] = useState(CASES);
  const [sel, setSel] = useState("CLAIM-002");
  const [run, setRun] = useState<Run | null>(null);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [comment, setComment] = useState("No approved mapping for CHF. Coded I509 pending documentation query to the physician.");

  // same deterministic case selection the M8 lab uses
  useEffect(() => {
    const ids = Object.fromEntries(claimCases().map((c) => [c.caseId, c.claimId]));
    setCases((cs) => cs.map((c) => ({ ...c, id: ids[c.caseId] ?? "" })));
  }, []);

  const audit = useMemo(() => ((run?.state.audit as Audit[]) ?? []), [run]);
  useEffect(() => { // replay the real trace step by step so the room can follow it
    if (!audit.length) { setShown(0); return; }
    setShown((s) => Math.min(s, audit.length));
    const t = setInterval(() => setShown((s) => (s >= audit.length ? s : s + 1)), 450);
    return () => clearInterval(t);
  }, [audit]);

  const visible = audit.slice(0, shown);
  const reached = (key: string) => visible.some((a) => a.actor.startsWith(key) || (key === "Publisher" && a.actor === "Publisher") || (key === "Human" && a.kind === "human"));
  const autoPath = visible.some((a) => a.actor === "Policy" && a.kind === "policy");
  const waiting = !!run?.pending && shown >= audit.length;

  const start = async () => {
    const c = cases.find((x) => x.caseId === sel)!;
    setBusy("start"); setErr(null); setRun(null); setShown(0);
    try {
      const r = await api<{ threadId: string; state: Record<string, unknown>; pendingHuman: Run["pending"]; ms: number }>("/api/multiagent", { action: "start", useCase: "claims", caseId: c.caseId, id: c.id });
      addUsage(r.state.usage as never);
      setRun({ threadId: r.threadId, caseId: c.caseId, state: r.state, pending: r.pendingHuman, ms: r.ms });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const decide = async (decision: string) => {
    if (!run) return;
    setBusy(decision); setErr(null);
    try {
      const prevUsage = ((run.state.usage as unknown[]) ?? []).length;
      const r = await api<{ state: Record<string, unknown>; pendingHuman: Run["pending"] }>("/api/multiagent", { action: "resume", useCase: "claims", threadId: run.threadId, resume: { decision, reviewer: "Certified coder (demo)", comment } });
      addUsage(((r.state.usage as unknown[]) ?? []).slice(prevUsage) as never);
      setShown(audit.length);
      setRun({ ...run, state: r.state, pending: r.pendingHuman });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };

  const mapping = run?.state.mapping as { icd: string | null; method: string; confidence: number; note: string } | undefined;
  const issues = (run?.state.issues as { rule: string; severity: string; detail: string }[]) ?? [];
  const review = run?.state.review as { verdict: string; confidence: number; summary: string } | undefined;
  const route = run?.state.route as { path: string; reasons: string[] } | undefined;
  const usage = (run?.state.usage as { input: number; output: number; cost: number }[]) ?? [];
  const tokens = usage.reduce((a, u) => a + u.input + u.output, 0);
  const cost = usage.reduce((a, u) => a + u.cost, 0);
  const showDetail = shown >= audit.length;

  return (
    <div className="space-y-3">
      <HowItWorks color="violet" steps={["Typed shared state (claim, mapping, issues, verdict)", "Each agent reads state, does one job, writes back", "Policy router (plain code) picks auto or human", "interrupt(): graph pauses, state checkpointed", "Coder resumes with Command({resume})", "Every step appended to the audit trail"]} />
      <Card title="Run the claims workflow" icon={<Workflow className="h-4 w-4" />} right={run?.ms ? <Badge color="violet">{(run.ms / 1000).toFixed(1)} s · {tokens.toLocaleString()} tokens · ${cost.toFixed(4)}</Badge> : null}>
        <div className="flex flex-wrap gap-2">
          {cases.map((c) => (
            <button key={c.caseId} onClick={() => { setSel(c.caseId); setRun(null); }} className={cx("rounded-xl border px-3 py-2 text-left text-xs", sel === c.caseId ? "border-violet-400 bg-violet-50" : "border-slate-200 hover:bg-slate-50")}>
              <div className="font-bold">{c.caseId}{c.star ? " ⭐" : ""} <span className="font-mono font-normal text-slate-400">{c.id}</span></div>
              <div>{c.label}</div><div className="text-slate-500">{c.hint}</div>
            </button>
          ))}
          <Button onClick={start} loading={busy === "start"} className="self-center"><Bot className="h-4 w-4" />Run agents</Button>
        </div>
        {!groqKey && <Callout kind="warn" title="Needs the Groq key">The workflow calls the model (mapper suggestion + reviewer). Without a key, walk the diagram below: the path for CLAIM-002 is fixed by policy. No approved mapping means the AI suggestion is capped at confidence 0.6, the coding rules raise <b>Unmapped</b> and <b>Unapproved mapping</b> (High), and the router must send it to a certified coder.</Callout>}
        <ErrorBox error={err} />

        {/* graph */}
        <div className="mt-4 grid gap-2 md:grid-cols-6">
          {GRAPH.map((n) => {
            const on = reached(n.key);
            const isGate = n.key === "Human";
            const skipped = isGate && autoPath;
            return (
              <div key={n.key} className={cx("relative rounded-xl border-2 p-2 text-center text-xs transition-all duration-500",
                skipped ? "border-dashed border-slate-200 text-slate-300" : on ? "border-violet-500 bg-violet-50 shadow-md" : "border-slate-200 bg-white text-slate-500",
                isGate && waiting ? "animate-pulse border-rose-500 bg-rose-50 text-rose-800" : "")}>
                <div className="text-lg">{n.emoji}</div>
                <div className="font-bold">{n.label}</div>
                <div className="text-[10px] opacity-80">{skipped ? "skipped: auto path" : isGate && waiting ? "WAITING FOR A HUMAN" : n.sub}</div>
              </div>
            );
          })}
        </div>
      </Card>

      {run && (
        <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr]">
          <Card title="Audit trail (live replay of the real run)" icon={<CheckCircle2 className="h-4 w-4" />}>
            <ol className="space-y-1.5">
              {visible.map((a, i) => (
                <li key={i} className="flex gap-2 text-xs">
                  <span className="w-16 shrink-0 font-mono text-slate-400">{a.ts.slice(11, 19)}</span>
                  <Badge color={a.kind === "human" ? "red" : a.kind === "policy" ? "amber" : a.kind === "guard" ? "red" : a.kind === "system" ? "slate" : "violet"}>{a.actor}</Badge>
                  <span className="text-slate-700">{a.action}</span>
                </li>
              ))}
            </ol>
          </Card>
          <div className="space-y-3">
            {showDetail && mapping && (
              <Card title="Evidence the coder sees">
                <div className="space-y-2 text-xs">
                  <div><b>Mapping:</b> {mapping.icd ?? "none"} <Badge color={mapping.method.startsWith("LLM") ? "amber" : "green"}>{mapping.method}</Badge> <span className="text-slate-500">confidence {mapping.confidence}</span><div className="text-slate-600">{mapping.note}</div></div>
                  {issues.length > 0 && <div><b>Rule findings:</b><ul className="list-disc pl-5">{issues.map((x, i) => <li key={i}><Badge color={x.severity === "High" ? "red" : "amber"}>{x.severity}</Badge> {x.rule}: {x.detail}</li>)}</ul></div>}
                  {review && <div><b>Reviewer agent:</b> {review.verdict} (conf {review.confidence}) <div className="text-slate-600">{review.summary}</div></div>}
                  {route && <div><b>Router:</b> {route.path === "human" ? "certified coder" : "auto-accept"} <ul className="list-disc pl-5 text-slate-600">{route.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>}
                </div>
              </Card>
            )}
            {waiting && (
              <Card title={<span className="text-rose-700">🧑‍⚕️ Certified coder decision</span>} className="border-rose-300" subtitle="The graph is paused and checkpointed. Nothing is billed until a person decides.">
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} className={cx(inputCls, "text-xs")} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="success" onClick={() => decide("approve")} loading={busy === "approve"}>Approve with my code</Button>
                  <Button variant="danger" onClick={() => decide("reject")} loading={busy === "reject"}>Reject</Button>
                  <Button variant="secondary" onClick={() => decide("escalate")} loading={busy === "escalate"}>Query the physician</Button>
                </div>
              </Card>
            )}
            {showDetail && !run.pending && (run.state.final as Record<string, unknown> | undefined) && (
              <Callout kind="success" title="Published with a complete audit trail">Decision: <b>{String((run.state.decision as { decision?: string })?.decision)}</b> by <b>{String((run.state.decision as { by?: string })?.by)}</b>. Every agent step, the policy reasons and the human decision are on the record.</Callout>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ segment: governance, cost, delivery
function Deliver() {
  const { ledger } = useApp();
  const demoCost = ledger.filter((e) => e.feature.startsWith("M8 claims") || e.feature.startsWith("M8 code") || e.feature.startsWith("M4 ")).reduce((a, e) => a + e.cost, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Governance built in" icon={<ShieldCheck className="h-4 w-4" />}>
        <ul className="space-y-1.5 text-sm">
          <li>🔒 PHI tokenized before any prompt (minimum necessary, PHI-01)</li>
          <li>🧱 Read-only tools; policy enforced in the MCP server</li>
          <li>🧪 Data treated as untrusted input (injection guard)</li>
          <li>⚖️ Deterministic router: explainable, testable</li>
          <li>🧑‍⚕️ Named human decision on every risky case</li>
          <li>📜 Audit trail per case: who, what, evidence, when</li>
        </ul>
      </Card>
      <Card title="Cost by design" icon={<Database className="h-4 w-4" />}>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Local codes mapped by rules" value="426 / 427" color="text-emerald-600" sub="no LLM call" />
          <Stat label="Need AI judgement" value="1" color="text-amber-600" sub="CHF → suggestion + coder" />
        </div>
        <p className="mt-3 text-sm text-slate-600">Deterministic first, model where judgement is needed. That is the biggest lever on token cost.</p>
        {demoCost > 0 && <p className="mt-2 text-xs text-slate-500">Model spend in this browser so far: <b>${demoCost.toFixed(4)}</b> (token meter, top bar).</p>}
      </Card>
      <Card title="How I'd teach this" icon={<BookOpenCheck className="h-4 w-4" />}>
        <ul className="space-y-1.5 text-sm">
          <li><b>Module 4</b>: RAG + MCP (build, connect, attack, secure)</li>
          <li><b>Module 8</b>: multi-agent orchestration + human gates</li>
          <li>Every module: <b>hook → concept → live demo → hands-on lab → debrief</b></li>
          <li>Banking + Healthcare labs on synthetic data, mapped to Databricks, AWS, Snowflake, dbt, Informatica</li>
          <li>Capstone: teams build, deploy, operate an injected incident, then demo</li>
        </ul>
        <a href="/" className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline">See the 8-day programme →</a>
      </Card>
    </div>
  );
}
