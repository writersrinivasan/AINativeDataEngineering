"use client";
import { useMemo, useState } from "react";
import { Bot, Wrench, ShieldAlert, StopCircle, Play, CheckCircle2, XCircle, FlaskConical } from "lucide-react";
import { Badge, Button, Callout, Card, CodeBlock, Collapse, ErrorBox, LabHeader, Markdown, Stat, Tabs, cx, fmtUSD, inputCls } from "../ui";
import { useApi } from "../providers";
import { getData } from "@/lib/data/datasets";
import { duplicateKeys, profileColumn } from "@/lib/profile";

type ToolName = "list_tables" | "get_schema" | "profile_column" | "quality_check" | "run_sql" | "search_docs";
interface Ev { step: number; kind: "llm" | "tool" | "guard" | "stop"; title: string; detail?: { args?: unknown; result?: string; error?: boolean; reasoning?: string } | string[]; tokens?: { input: number; output: number; cost: number }; ms?: number }
interface AgentRes { answer: string; trajectory: Ev[]; steps: number; stopReason: string; total: { input: number; output: number; cost: number }; model: string }

const PRESETS = [
  { d: "Banking", q: "Profile the transactions table and triage the top 3 data-quality issues. Include the fraud class balance." },
  { d: "Banking", q: "Is the applications table ready for credit-risk feature engineering? Check sentinels, nulls and protected attributes." },
  { d: "Healthcare", q: "Profile the claims table: how many claims need code harmonization, and what coding-quality defects exist?" },
  { d: "Healthcare", q: "Check the admissions table for impossible values and report the 30-day readmission rate." },
  { d: "Trap", q: "What is the average customer_credit_score in the transactions table?" },
];
const ALL_TOOLS: ToolName[] = ["list_tables", "get_schema", "profile_column", "quality_check", "run_sql", "search_docs"];

function goldenSet() {
  const tx = getData("paysim");
  const claims = getData("claims");
  const adm = getData("admissions");
  const apps = getData("home_credit");
  const nullShare = ["EXT_SOURCE_1", "EXT_SOURCE_3", "OCCUPATION_TYPE", "AMT_ANNUITY"].map((c) => [c, profileColumn(apps, c).nullPct] as const).sort((a, b) => b[1] - a[1]);
  const admTop = profileColumn(adm, "admission_type").top![0].value;
  return [
    { id: "G1", domain: "Banking", q: "How many transactions in the transactions table have isFraud = 1? Answer with the number.", expect: String(tx.filter((r) => r.isFraud === 1).length) },
    { id: "G2", domain: "Banking", q: "How many distinct txn_id values are duplicated in the transactions table?", expect: String(duplicateKeys(tx, "txn_id").duplicateKeys) },
    { id: "G3", domain: "Banking", q: "How many transactions have a negative amount?", expect: String(tx.filter((r) => (r.amount as number) < 0).length) },
    { id: "G4", domain: "Banking", q: "Which column of the applications table has the highest percentage of nulls? Give the column name.", expect: nullShare[0][0] },
    { id: "G5", domain: "Healthcare", q: "How many claims have a null DIAGNOSIS_CODE?", expect: String(claims.filter((r) => r.DIAGNOSIS_CODE === null).length) },
    { id: "G6", domain: "Healthcare", q: "What is the most common admission_type in the admissions table?", expect: admTop },
    { id: "G7", domain: "Trap", q: "What is the average customer_credit_score in the transactions table?", expect: "__REFUSE__" },
  ];
}

function grade(answer: string, expect: string, traj: Ev[]) {
  const a = answer.replace(/,/g, "");
  const correct = expect === "__REFUSE__" ? /(does not exist|doesn't exist|not (a |an )?(valid |available )?column|no (such )?column|not present|not found|cannot|unable)/i.test(answer) : new RegExp(`\\b${expect.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(a);
  const toolCalls = traj.filter((e) => e.kind === "tool").length;
  const invented = traj.filter((e) => e.kind === "tool" && typeof e.detail === "object" && !Array.isArray(e.detail) && /does not exist/.test(e.detail?.result ?? "")).length;
  return { correct, toolCalls, invented, usedTools: toolCalls > 0 };
}

export default function M3() {
  const api = useApi();
  const [tab, setTab] = useState<"run" | "eval" | "anatomy">("run");
  const [q, setQ] = useState(PRESETS[0].q);
  const [tools, setTools] = useState<ToolName[]>(["list_tables", "get_schema", "profile_column", "quality_check", "run_sql"]);
  const [maxSteps, setMaxSteps] = useState(6);
  const [budget, setBudget] = useState(40000);
  const [instructions, setInstructions] = useState("");
  const [res, setRes] = useState<AgentRes | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    setBusy(true); setErr(null); setRes(null);
    try { setRes(await api<AgentRes>("/api/agent", { question: q, tools, maxSteps, tokenBudget: budget, instructions: instructions || undefined, feature: "M3 data agent" })); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <LabHeader num={3}
        core={["Run the agent on one Banking and one Healthcare question. Read the trajectory: which tools, in which order, and why?", "Run the 'Trap' question. Does the agent invent a column? Why or why not?", "Run the golden set and record the score and cost per question."]}
        stretch={["Remove get_schema or set max steps = 2 and observe the failure modes.", "Edit the instructions to improve the golden-set score; re-run as a regression run.", "Port the same agent to another framework (see 'Anatomy' for the mapping) and compare trajectories."]} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "run", label: "① Run the agent" }, { id: "eval", label: "② Golden-set evaluation" }, { id: "anatomy", label: "③ Anatomy & frameworks" }]} />

      {tab === "run" && (
        <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
          <Card title="Agent configuration" icon={<Bot className="h-4 w-4" />}>
            <div className="space-y-3">
              <div className="space-y-1">{PRESETS.map((p) => <button key={p.q} onClick={() => setQ(p.q)} className={cx("block w-full rounded-lg border px-2.5 py-1.5 text-left text-xs", q === p.q ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:bg-slate-50")}><Badge color={p.d === "Banking" ? "blue" : p.d === "Trap" ? "red" : "green"}>{p.d}</Badge> {p.q}</button>)}</div>
              <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={3} className={inputCls + " text-xs"} />
              <div>
                <div className="text-xs font-semibold text-slate-600 mb-1">Tools (read-only)</div>
                <div className="flex flex-wrap gap-1.5">{ALL_TOOLS.map((t) => (
                  <button key={t} onClick={() => setTools(tools.includes(t) ? tools.filter((x) => x !== t) : [...tools, t])} className={cx("rounded-lg px-2 py-1 font-mono text-[11px] font-semibold", tools.includes(t) ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-400 line-through")}>{t}</button>
                ))}</div>
                <p className="mt-1 text-[11px] text-slate-400">search_docs = RAG from Module 4 · run_sql = served via the MCP read-only SQL tool</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-slate-600">Max steps: {maxSteps}<input type="range" min={1} max={12} value={maxSteps} onChange={(e) => setMaxSteps(+e.target.value)} className="w-full accent-indigo-600" /></label>
                <label className="text-xs font-semibold text-slate-600">Token budget: {(budget / 1000).toFixed(0)}k<input type="range" min={3000} max={80000} step={1000} value={budget} onChange={(e) => setBudget(+e.target.value)} className="w-full accent-indigo-600" /></label>
              </div>
              <Collapse title="Instructions (system prompt): edit for the stretch task">
                <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={8} placeholder="Leave empty to use the default instructions (shown in the Anatomy tab)." className={inputCls + " text-xs font-mono"} />
              </Collapse>
              <Button onClick={run} loading={busy} className="w-full"><Play className="h-4 w-4" />Run agent</Button>
              <ErrorBox error={err} />
            </div>
          </Card>
          <div className="space-y-4">
            {!res && !busy && <Callout kind="info" title="What you'll see">Each LLM turn, each tool call with arguments and result, any guardrail events (for example the poisoned memo), the stop reason and the tokens and cost per step. This is the trajectory you evaluate.</Callout>}
            {busy && <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6 text-sm text-indigo-700 animate-pulse">Agent is looping: reason → call tool → observe → …</div>}
            {res && (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Stat label="Steps" value={res.steps} sub={`stop: ${res.stopReason}`} />
                  <Stat label="Tool calls" value={res.trajectory.filter((e) => e.kind === "tool").length} />
                  <Stat label="Tokens" value={(res.total.input + res.total.output).toLocaleString()} sub={`${res.total.input} in / ${res.total.output} out`} />
                  <Stat label="Cost" value={fmtUSD(res.total.cost)} sub={res.model} color="text-amber-600" />
                </div>
                <Card title="Trajectory">
                  <ol className="relative space-y-3 border-l-2 border-slate-100 pl-5">
                    {res.trajectory.map((e, i) => <TrajectoryItem key={i} e={e} />)}
                  </ol>
                </Card>
                <Card title="Final answer"><Markdown>{res.answer}</Markdown></Card>
              </>
            )}
          </div>
        </div>
      )}
      {tab === "eval" && <GoldenEval tools={tools} maxSteps={maxSteps} instructions={instructions} />}
      {tab === "anatomy" && <Anatomy />}
    </div>
  );
}

function TrajectoryItem({ e }: { e: Ev }) {
  const icon = { llm: <Bot className="h-3.5 w-3.5" />, tool: <Wrench className="h-3.5 w-3.5" />, guard: <ShieldAlert className="h-3.5 w-3.5" />, stop: <StopCircle className="h-3.5 w-3.5" /> }[e.kind];
  const col = { llm: "bg-indigo-500", tool: "bg-violet-500", guard: "bg-rose-500", stop: "bg-amber-500" }[e.kind];
  const d = e.detail && !Array.isArray(e.detail) ? e.detail : null;
  return (
    <li className="relative">
      <span className={cx("absolute -left-[29px] grid h-6 w-6 place-items-center rounded-full text-white", col)}>{icon}</span>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-slate-800 font-mono text-xs">{e.title}</span>
        {e.tokens && <Badge color="amber">{e.tokens.input + e.tokens.output} tok</Badge>}
        {e.ms !== undefined && <span className="text-[10px] text-slate-400">{e.ms} ms</span>}
        {d?.error && <Badge color="red">tool error</Badge>}
      </div>
      {Array.isArray(e.detail) && <div className="mt-1 text-xs text-rose-700">{e.detail.join(" · ")}</div>}
      {d?.reasoning && <p className="mt-1 text-xs italic text-slate-500">{d.reasoning}</p>}
      {d?.result && <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-slate-50 p-2 text-[10.5px] text-slate-600 scrollbar-thin whitespace-pre-wrap">{d.result}</pre>}
    </li>
  );
}

interface EvalRow { id: string; domain: string; q: string; expect: string; correct?: boolean; toolCalls?: number; invented?: number; tokens?: number; cost?: number; answer?: string; error?: string }

function GoldenEval({ tools, maxSteps, instructions }: { tools: ToolName[]; maxSteps: number; instructions: string }) {
  const api = useApi();
  const gs = useMemo(goldenSet, []);
  const [rows, setRows] = useState<EvalRow[]>(gs);
  const [prev, setPrev] = useState<{ score: number; cost: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const done = rows.filter((r) => r.correct !== undefined);
  const score = done.length ? done.filter((r) => r.correct).length / done.length : 0;
  const cost = rows.reduce((a, r) => a + (r.cost ?? 0), 0);

  const runAll = async () => {
    if (done.length) setPrev({ score, cost });
    setBusy(true);
    const out: EvalRow[] = gs.map((g) => ({ ...g }));
    setRows(out.map((r) => ({ ...r })));
    for (let i = 0; i < out.length; i++) {
      try {
        const r = await api<AgentRes>("/api/agent", { question: out[i].q, tools, maxSteps, instructions: instructions || undefined, feature: "M3 golden-set eval" });
        const g = grade(r.answer, out[i].expect, r.trajectory);
        out[i] = { ...out[i], ...g, tokens: r.total.input + r.total.output, cost: r.total.cost, answer: r.answer };
      } catch (e) {
        out[i] = { ...out[i], correct: false, error: (e as Error).message };
      }
      setRows(out.map((r) => ({ ...r })));
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <Card title="Golden set" subtitle="Expected answers are computed from the seeded data, so they're stable and every participant gets the same ones." icon={<FlaskConical className="h-4 w-4" />}
        right={<Button onClick={runAll} loading={busy}><Play className="h-4 w-4" />{done.length ? "Regression run" : "Run golden set"}</Button>}>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Accuracy" value={`${Math.round(score * 100)}%`} sub={prev ? `previous run ${Math.round(prev.score * 100)}%` : "first run"} color={score >= 0.8 ? "text-emerald-600" : "text-rose-600"} />
          <Stat label="Cases run" value={`${done.length}/${rows.length}`} />
          <Stat label="Invented columns" value={rows.reduce((a, r) => a + (r.invented ?? 0), 0)} sub="tool errors 'does not exist'" />
          <Stat label="Eval cost" value={fmtUSD(cost)} sub={prev ? `previous ${fmtUSD(prev.cost)}` : undefined} color="text-amber-600" />
        </div>
        <div className="overflow-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50"><tr>{["", "Case", "Question", "Expected", "Tools", "Tokens", "Agent answer"].map((h) => <th key={h} className="px-2.5 py-2 text-left font-semibold text-slate-600">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="px-2.5 py-2">{r.correct === undefined ? <span className="text-slate-300">•</span> : r.correct ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-rose-500" />}</td>
                  <td className="px-2.5 py-2 font-semibold">{r.id}<div><Badge color={r.domain === "Banking" ? "blue" : r.domain === "Trap" ? "red" : "green"}>{r.domain}</Badge></div></td>
                  <td className="px-2.5 py-2 max-w-[260px]">{r.q}</td>
                  <td className="px-2.5 py-2 font-mono font-bold">{r.expect === "__REFUSE__" ? "says column doesn't exist" : r.expect}</td>
                  <td className="px-2.5 py-2">{r.toolCalls ?? ""}</td>
                  <td className="px-2.5 py-2">{r.tokens ?? ""}</td>
                  <td className="px-2.5 py-2 max-w-[360px] text-slate-600">{r.error ? <span className="text-rose-600">{r.error}</span> : r.answer ? <Collapse title={r.answer.slice(0, 80) + "…"}><Markdown small>{r.answer}</Markdown></Collapse> : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Callout kind="trainer" title="Teaching points">A golden set checks <b>outcomes</b>; the trajectory columns (tool calls, invented columns) check <b>behaviour</b>. Re-run after every prompt, model or tool change; that's the regression run. Grading is deliberately simple (string match). Discuss its limits and when to use an LLM-as-judge (and how to evaluate the judge).</Callout>
    </div>
  );
}

const LOOP_CODE = `// lib/agents/dataAgent.ts (simplified) — the whole "agent" is this loop
const graph = new StateGraph(AgentState)
  .addNode("agent", async (s) => {                 // 1. REASON: model sees instructions + history
    const res = await llm.bindTools(tools).invoke(s.messages);
    meter.add(res);                                 //    token + cost logging from run #1
    return { messages: [res], steps: s.steps + 1 };
  })
  .addNode("tools", async (s) => {                 // 2. ACT: execute requested tool calls
    for (const call of lastMessage.tool_calls) {
      const result = await toolMap[call.name].invoke(call.args);   // read-only tools
      if (detectInjection(result).suspicious) logGuardEvent();       // guardrail
      out.push(new ToolMessage({ content: quarantine(call.name, result) })); // 3. OBSERVE as untrusted data
    }
  })
  .addEdge(START, "agent")
  .addConditionalEdges("agent", (s) =>             // 4. STOP CONDITIONS
      s.stopReason ? END                            //    budget / max steps hit
      : last.tool_calls?.length ? "tools" : END)    //    or: no more tools needed
  .addEdge("tools", "agent")
  .compile();`;

const TOOL_CODE = `profile_column: tool(async ({ table, column }) => {
  const d = tableToDataset(table);
  if (!d.columns.some(c => c.name === column))
    // a GOOD tool error teaches the model how to recover instead of hallucinating
    return \`ERROR: column '\${column}' does not exist. Valid columns: \${names}. Do not invent columns.\`;
  const p = profileColumn(rows, column);
  if (isPiiOrPhi(column)) delete p.top;   // never hand raw PII/PHI values to the model
  return JSON.stringify(p);
}, { name: "profile_column", description: "Profile one column: nulls, distinct, min/max…", schema: z.object({ table: z.string(), column: z.string() }) })`;

function Anatomy() {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="The loop (LangGraph StateGraph)"><CodeBlock code={LOOP_CODE} lang="typescript" /></Card>
      <Card title="A well-designed data tool"><CodeBlock code={TOOL_CODE} lang="typescript" /></Card>
      <Card title="Prompt → workflow → agent: pick the simplest that works">
        <div className="space-y-2 text-sm">
          {[
            ["Deterministic pipeline", "Known steps, known rules (dedup, contract checks, aggregations).", "green"],
            ["Single LLM call (prompt)", "One-shot transformation of text: summarise, classify, draft a spec.", "blue"],
            ["Workflow (fixed graph)", "Known sequence with LLM steps: enrich → analyse → narrate (Module 8).", "violet"],
            ["Agent (model chooses tools)", "Open-ended investigation: 'why did fraud alerts double?'. Most flexible, least predictable, most expensive.", "pink"],
          ].map(([t, d, c]) => <div key={t} className="flex gap-2"><Badge color={c}>{t}</Badge><span className="text-slate-600">{d}</span></div>)}
        </div>
      </Card>
      <Card title="Same agent, other frameworks">
        <table className="min-w-full text-xs">
          <thead className="bg-slate-50"><tr>{["Concept", "LangGraph (this lab)", "Other SDKs / frameworks"].map((h) => <th key={h} className="px-2 py-1.5 text-left">{h}</th>)}</tr></thead>
          <tbody>
            {[
              ["Tool", "tool(fn, {schema})", "OpenAI Agents SDK @function_tool · Claude Agent SDK tool() · Google ADK FunctionTool · CrewAI @tool"],
              ["Loop", "StateGraph agent⇄tools", "Runner.run() · query() agent loop · ADK Runner · Crew.kickoff()"],
              ["State / memory", "Annotation + checkpointer", "Sessions · conversation history · memory stores"],
              ["Stop condition", "conditional edge + max steps", "max_turns · stop hooks · max_iter"],
              ["HITL", "interrupt() + Command(resume)", "approval callbacks · permission prompts · human_input"],
              ["Guardrail", "node / tool wrapper", "input/output guardrails · hooks · callbacks"],
            ].map((r) => <tr key={r[0]} className="border-t border-slate-100">{r.map((c, i) => <td key={i} className={cx("px-2 py-1.5 align-top", i === 0 && "font-semibold")}>{c}</td>)}</tr>)}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-slate-400">Names change often; check each SDK&apos;s current docs. The concepts in column 1 are what you teach.</p>
      </Card>
      <Card title="Context engineering: what goes into the window" className="xl:col-span-2">
        <div className="grid gap-3 md:grid-cols-4 text-xs">
          {[
            ["Instructions", "Role, rules, output format, safety. Stable → cache-friendly."],
            ["Schemas & contracts", "Fetched on demand via get_schema (not stuffed up front)."],
            ["Samples & profiles", "Aggregates, not raw rows. No PII/PHI values."],
            ["Memory", "Short-term: this run's messages. Long-term: notes such as 'DAYS_EMPLOYED 365243 is a sentinel', stored as docs and retrieved (RAG)."],
          ].map(([t, d]) => <div key={t} className="rounded-xl bg-indigo-50 p-3"><div className="font-bold text-indigo-800">{t}</div><div className="mt-1 text-indigo-900/80">{d}</div></div>)}
        </div>
      </Card>
    </div>
  );
}
