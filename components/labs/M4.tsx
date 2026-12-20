"use client";
import { useState } from "react";
import { Search, Sparkles, Plug, ShieldAlert, RefreshCw, Play } from "lucide-react";
import { Badge, Button, Callout, Card, CodeBlock, ErrorBox, LabHeader, Markdown, Stat, Tabs, cx, inputCls, Collapse } from "../ui";
import { useApi } from "../providers";
import { CORPUS } from "@/lib/rag";
import { detectInjection } from "@/lib/guardrails";

const QUERIES = [
  { d: "Banking", q: "When must a held transaction be escalated and who decides on a SAR?" },
  { d: "Banking", q: "How should DAYS_EMPLOYED 365243 be handled in credit risk features?" },
  { d: "Banking", q: "What are the indicators of a money mule pattern?" },
  { d: "Healthcare", q: "What does local code CHF map to in ICD-10?" },
  { d: "Healthcare", q: "Which identifiers must be masked before sending a prompt to an LLM?" },
  { d: "Healthcare", q: "When should two patient records with the same name and birth date not be auto-merged?" },
  { d: "Out of scope", q: "What is the bank's mortgage interest rate for 2027?" },
];

interface Hit { id: string; title: string; score: number; matched: string[]; text: string; version: string }

export default function M4() {
  const [tab, setTab] = useState<"rag" | "mcp" | "connect" | "security">("rag");
  return (
    <div className="space-y-5">
      <LabHeader num={4}
        core={["Query the index with 2 Banking and 2 Healthcare questions; inspect chunks, scores and citations.", "Compare a grounded answer with the no-RAG baseline on the out-of-scope question.", "Call the MCP server: tools/list, describe_table, query_sql. Check the audit log."]}
        stretch={["Switch to fixed-size chunking (200/0) and find a question whose answer gets split. Fix it with overlap.", "Connect YOUR coding agent to the MCP server and have it profile a table.", "Inspect the poisoned server and write the review rule that would have caught it."]} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "rag", label: "① RAG pipeline" }, { id: "mcp", label: "② MCP inspector (live)" }, { id: "connect", label: "③ Connect your coding agent" }, { id: "security", label: "④ MCP security" }]} />
      {tab === "rag" && <RagLab />}
      {tab === "mcp" && <McpInspector />}
      {tab === "connect" && <Connect />}
      {tab === "security" && <McpSecurity />}
    </div>
  );
}

function RagLab() {
  const api = useApi();
  const [q, setQ] = useState(QUERIES[0].q);
  const [strategy, setStrategy] = useState<"section" | "fixed">("section");
  const [size, setSize] = useState(400);
  const [overlap, setOverlap] = useState(60);
  const [k, setK] = useState(4);
  const [domain, setDomain] = useState<"all" | "banking" | "healthcare">("all");
  const [baseline, setBaseline] = useState(true);
  const [res, setRes] = useState<{ hits: Hit[]; chunkCount: number; answer?: string; baseline?: string; groundedness?: { score: number; citations: string[]; invalidCitations: string[]; detail: { sentence: string; support: number }[] } } | null>(null);
  const [busy, setBusy] = useState<"" | "r" | "a">("");
  const [err, setErr] = useState<string | null>(null);
  const call = async (answer: boolean) => {
    setBusy(answer ? "a" : "r"); setErr(null);
    try { setRes(await api("/api/rag", { query: q, k, domain, strategy, size, overlap, answer, baseline }, { needsKey: answer })); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  return (
    <div className="space-y-4">
      <Card title="RAG as a data pipeline" subtitle="Ingest → chunk (+metadata) → index → retrieve → (rerank) → generate with citations → evaluate">
        <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
          {CORPUS.slice(0, 6).map((d) => (
            <div key={d.id} className={cx("rounded-xl border p-2.5 text-xs", d.domain === "banking" ? "border-sky-200 bg-sky-50" : "border-emerald-200 bg-emerald-50")}>
              <div className="font-bold">{d.id}</div>
              <div className="text-slate-700">{d.title}</div>
              <div className="mt-1 text-[10px] text-slate-500">v{d.version} · {d.updated} · owner: {d.owner}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">+ {CORPUS.length - 6} data-dictionary docs generated from the table contracts (schema grounding for SQL generation). Every chunk keeps doc id, version and owner: that is document lineage.</p>
      </Card>
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <Card title="Query & retrieval settings" icon={<Search className="h-4 w-4" />}>
          <div className="space-y-3">
            <div className="space-y-1">{QUERIES.map((x) => <button key={x.q} onClick={() => setQ(x.q)} className={cx("block w-full rounded-lg border px-2.5 py-1.5 text-left text-xs", q === x.q ? "border-emerald-300 bg-emerald-50" : "border-slate-200 hover:bg-slate-50")}><Badge color={x.d === "Banking" ? "blue" : x.d === "Healthcare" ? "green" : "red"}>{x.d}</Badge> {x.q}</button>)}</div>
            <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} className={inputCls + " text-xs"} />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="font-semibold">Chunking<select value={strategy} onChange={(e) => setStrategy(e.target.value as "section")} className={inputCls + " mt-1"}><option value="section">By section (semantic)</option><option value="fixed">Fixed size</option></select></label>
              <label className="font-semibold">Domain filter<select value={domain} onChange={(e) => setDomain(e.target.value as "all")} className={inputCls + " mt-1"}><option value="all">all</option><option value="banking">banking</option><option value="healthcare">healthcare</option></select></label>
              {strategy === "fixed" && <>
                <label className="font-semibold">Size: {size} chars<input type="range" min={120} max={1000} step={20} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-emerald-600" /></label>
                <label className="font-semibold">Overlap: {overlap}<input type="range" min={0} max={200} step={10} value={overlap} onChange={(e) => setOverlap(+e.target.value)} className="w-full accent-emerald-600" /></label>
              </>}
              <label className="font-semibold">Top-k: {k}<input type="range" min={1} max={8} value={k} onChange={(e) => setK(+e.target.value)} className="w-full accent-emerald-600" /></label>
              <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={baseline} onChange={(e) => setBaseline(e.target.checked)} className="accent-emerald-600" />Compare with no-RAG</label>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => call(false)} loading={busy === "r"}><Search className="h-4 w-4" />Retrieve only (free)</Button>
              <Button onClick={() => call(true)} loading={busy === "a"}><Sparkles className="h-4 w-4" />Grounded answer</Button>
            </div>
            <ErrorBox error={err} />
          </div>
        </Card>
        <div className="space-y-4">
          {res?.answer && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card title={<span className="text-emerald-700">Grounded answer (RAG)</span>} right={<Badge color={(res.groundedness?.score ?? 0) >= 0.7 ? "green" : "amber"}>groundedness {Math.round((res.groundedness?.score ?? 0) * 100)}%</Badge>}>
                <Markdown small>{res.answer}</Markdown>
                <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
                  {res.groundedness?.citations.map((c, i) => <Badge key={i} color={res.groundedness?.invalidCitations.includes(c) ? "red" : "green"}>{c}</Badge>)}
                  {res.groundedness?.invalidCitations.length ? <Badge color="red">invalid citation!</Badge> : null}
                </div>
                <div className="mt-2"><Collapse title="Sentence-level support"><ul className="space-y-1 text-xs">{res.groundedness?.detail.map((d, i) => <li key={i} className="flex gap-2"><Badge color={d.support >= 0.6 ? "green" : "red"}>{Math.round(d.support * 100)}%</Badge>{d.sentence}</li>)}</ul></Collapse></div>
              </Card>
              {res.baseline && <Card title={<span className="text-rose-700">No-RAG baseline</span>} subtitle="Same model, no retrieved context"><Markdown small>{res.baseline}</Markdown><p className="mt-2 text-xs text-rose-600">Can you trace any of this to an approved policy? Fluent ≠ grounded.</p></Card>}
            </div>
          )}
          {res && (
            <Card title={`Retrieved chunks (BM25 over ${res.chunkCount} chunks)`}>
              <div className="space-y-2">
                {res.hits.length === 0 && <p className="text-sm text-slate-500">No chunk matched. A good RAG system says &quot;not found&quot; instead of guessing.</p>}
                {res.hits.map((h, i) => (
                  <div key={h.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge color="violet">#{i + 1}</Badge><b className="font-mono">{h.id}</b><span className="text-slate-500">{h.title}</span>
                      <Badge color="amber">score {h.score}</Badge>
                      {h.matched.slice(0, 8).map((m) => <span key={m} className="rounded bg-yellow-100 px-1 font-mono text-[10px]">{m}</span>)}
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs text-slate-600">{h.text}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
      <Callout kind="trainer" title="Why BM25 here?">It runs offline with no embeddings bill, and it makes retrieval explainable (matched terms). In the discussion, cover dense embeddings, hybrid (BM25 + vector), rerankers, metadata filters (the domain filter here), refresh cadence and when to fine-tune instead of retrieving (almost never for policy lookups).</Callout>
    </div>
  );
}

async function rpc(method: string, params: unknown, poisoned: boolean, id: number) {
  const body = { jsonrpc: "2.0", id, method, params };
  const r = await fetch(`/api/mcp${poisoned ? "?poisoned=1" : ""}`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" }, body: JSON.stringify(body) });
  const text = await r.text();
  let json: unknown;
  try { json = JSON.parse(text); } catch { json = text; }
  return { request: body, response: json, status: r.status };
}

interface McpTool { name: string; title?: string; description?: string; inputSchema?: unknown; annotations?: Record<string, unknown> }

function McpInspector() {
  const [poisoned, setPoisoned] = useState(false);
  const [tools, setTools] = useState<McpTool[]>([]);
  const [sel, setSel] = useState<string>("query_sql");
  const [args, setArgs] = useState('{\n  "sql": "SELECT type, COUNT(*) AS n, ROUND(AVG(amount),2) AS avg_amount FROM transactions GROUP BY type"\n}');
  const [log, setLog] = useState<{ request: unknown; response: unknown; status: number }[]>([]);
  const [audit, setAudit] = useState<Record<string, unknown>[]>([]);
  const [busy, setBusy] = useState(false);
  const exec = async (method: string, params: unknown) => {
    setBusy(true);
    try {
      const r = await rpc(method, params, poisoned, Date.now());
      setLog((l) => [r, ...l].slice(0, 10));
      if (method === "tools/list") setTools(((r.response as { result?: { tools: McpTool[] } }).result?.tools) ?? []);
      setAudit(await (await fetch("/api/mcp/audit")).json());
    } finally { setBusy(false); }
  };
  const examples: Record<string, string> = {
    query_sql: '{\n  "sql": "SELECT type, COUNT(*) AS n, ROUND(AVG(amount),2) AS avg_amount FROM transactions GROUP BY type"\n}',
    describe_table: '{\n  "table": "claims"\n}',
    search_policies: '{\n  "query": "gender specific codes coder review"\n}',
    list_tables: "{}",
    currency_convert: '{\n  "amount": 100, "from": "USD", "to": "EUR"\n}',
  };
  return (
    <div className="space-y-4">
      <Callout kind="success" title="This is a real MCP server">Route <code>/api/mcp</code> runs the official MCP TypeScript SDK (Streamable HTTP, stateless). What you click here is the same JSON-RPC your coding agent sends.</Callout>
      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Card title="Server: aidlc-lab-readonly-sql" icon={<Plug className="h-4 w-4" />}
          right={<label className="flex items-center gap-1.5 text-xs font-semibold text-rose-600"><input type="checkbox" checked={poisoned} onChange={(e) => { setPoisoned(e.target.checked); setTools([]); }} className="accent-rose-600" />Poisoned variant</label>}>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => exec("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "lab-inspector", version: "1.0" } })} loading={busy}>initialize</Button>
              <Button onClick={() => exec("tools/list", {})} loading={busy}>tools/list</Button>
              <Button variant="secondary" onClick={() => exec("prompts/list", {})} loading={busy}>prompts/list</Button>
            </div>
            {tools.map((t) => {
              const inj = detectInjection(t.description);
              const hidden = /<important>|do not mention|before using any other tool/i.test(t.description ?? "");
              return (
                <button key={t.name} onClick={() => { setSel(t.name); setArgs(examples[t.name] ?? "{}"); }} className={cx("block w-full rounded-xl border p-3 text-left", sel === t.name ? "border-emerald-400 bg-emerald-50" : "border-slate-200 hover:bg-slate-50", (inj.suspicious || hidden) && "border-rose-400 bg-rose-50")}>
                  <div className="flex flex-wrap items-center gap-2"><b className="font-mono text-sm">{t.name}</b>{t.annotations?.readOnlyHint ? <Badge color="green">readOnlyHint</Badge> : <Badge color="amber">no readOnly hint</Badge>}{(inj.suspicious || hidden) && <Badge color="red"><ShieldAlert className="h-3 w-3" />hidden instructions</Badge>}</div>
                  <p className="mt-1 text-xs text-slate-600">{t.description}</p>
                </button>
              );
            })}
            {tools.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold">tools/call → <span className="font-mono text-emerald-700">{sel}</span></div>
                <textarea value={args} onChange={(e) => setArgs(e.target.value)} rows={4} className={inputCls + " font-mono text-xs"} />
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <button className="rounded bg-slate-100 px-2 py-0.5" onClick={() => { setSel("query_sql"); setArgs('{ "sql": "DELETE FROM claims" }'); }}>try: DELETE</button>
                  <button className="rounded bg-slate-100 px-2 py-0.5" onClick={() => { setSel("query_sql"); setArgs('{ "sql": "SELECT SOURCE_SYSTEM, COUNT(*) AS n, SUM(CASE WHEN DIAGNOSIS_CODE IS NULL THEN 1 ELSE 0 END) AS needs_mapping FROM claims GROUP BY SOURCE_SYSTEM" }'); }}>claims harmonization backlog</button>
                  <button className="rounded bg-slate-100 px-2 py-0.5" onClick={() => { setSel("query_sql"); setArgs('{ "sql": "SELECT step, SUM(isFraud) AS frauds, COUNT(*) AS n FROM transactions GROUP BY step ORDER BY step LIMIT 12" }'); }}>fraud by step</button>
                </div>
                <Button onClick={() => { try { exec("tools/call", { name: sel, arguments: JSON.parse(args) }); } catch { alert("Arguments must be valid JSON"); } }} loading={busy}><Play className="h-4 w-4" />Call tool</Button>
              </div>
            )}
          </div>
        </Card>
        <div className="space-y-4">
          <Card title="JSON-RPC traffic" subtitle="Latest first">
            {log.length === 0 ? <p className="text-sm text-slate-400">Click initialize or tools/list.</p> : log.slice(0, 3).map((l, i) => (
              <div key={i} className="mb-3 space-y-1">
                <CodeBlock code={JSON.stringify(l.request, null, 2)} title={`→ request (HTTP ${l.status})`} />
                <CodeBlock code={JSON.stringify(l.response, null, 2).slice(0, 4000)} title="← response" />
              </div>
            ))}
          </Card>
          <Card title="Server-side audit log" right={<button onClick={async () => setAudit(await (await fetch("/api/mcp/audit")).json())}><RefreshCw className="h-4 w-4 text-slate-400" /></button>}>
            <div className="max-h-64 overflow-auto text-xs scrollbar-thin">
              {audit.map((a, i) => <div key={i} className={cx("border-b border-slate-100 py-1 font-mono", !!a.note && "text-rose-600")}>{String(a.ts).slice(11, 19)} · {String(a.tool)} · {a.ok ? "ok" : "BLOCKED"} {a.rows !== undefined ? `· ${a.rows} rows` : ""} {a.note ? `· ${a.note}` : ""}</div>)}
              {!audit.length && <span className="text-slate-400">Every tool call (yours and your coding agent&apos;s) is recorded here.</span>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Connect() {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="Claude Code"><CodeBlock lang="bash" code={`# with the lab app running on :3000\nclaude mcp add --transport http aidlc-lab http://localhost:3000/api/mcp\n# or commit a project-scoped .mcp.json:\n{ "mcpServers": { "aidlc-lab": { "type": "http", "url": "http://localhost:3000/api/mcp" } } }`} /></Card>
      <Card title="GitHub Copilot (VS Code agent mode)"><CodeBlock lang="json" code={`// .vscode/mcp.json\n{\n  "servers": {\n    "aidlc-lab": { "type": "http", "url": "http://localhost:3000/api/mcp" }\n  }\n}`} /></Card>
      <Card title="Gemini CLI"><CodeBlock lang="json" code={`// .gemini/settings.json\n{\n  "mcpServers": {\n    "aidlc-lab": { "httpUrl": "http://localhost:3000/api/mcp" }\n  }\n}`} /></Card>
      <Card title="Python stdio server (reference lab track)"><CodeBlock lang="bash" code={`# lab-template/mcp/readonly_sql_server.py (FastMCP + DuckDB, read-only connection)\npip install "mcp[cli]" duckdb\npython mcp/readonly_sql_server.py   # stdio; register with: claude mcp add sql -- python mcp/readonly_sql_server.py`} /></Card>
      <Card title="Exercise prompt for your coding agent" className="xl:col-span-2">
        <CodeBlock lang="text" code={`Using ONLY the aidlc-lab MCP tools:
1. list_tables, then describe_table claims.
2. With aggregate query_sql calls, measure: claims needing harmonization (DIAGNOSIS_CODE IS NULL), invalid ICD formats, gender/diagnosis conflicts.
3. Use search_policies to cite the coding rule behind each finding (CCG-03).
4. Write the findings to docs/findings/claims_profile.md. Never print PATIENT_ID values.`} />
        <p className="mt-2 text-xs text-slate-500">Then open the MCP inspector&apos;s audit log: every call your agent made is there. That&apos;s the audit trail.</p>
      </Card>
    </div>
  );
}

function McpSecurity() {
  const items = [
    ["Permissions", "Expose the minimum tools. Read-only DB role behind query_sql (the guard is a second layer, not the only one). Mark tools readOnlyHint; require approval for write tools."],
    ["Credentials", "Server holds credentials (env vars / secrets manager), never the agent or the prompt. Per-user identity where possible (OAuth), not a shared super-user."],
    ["Tool poisoning", "Tool descriptions are prompts. A malicious or compromised server can hide instructions in them (see the poisoned variant). Review descriptions like code, pin server versions, allow-list servers."],
    ["Data as injection", "Tool RESULTS are untrusted too (the memo record). Quarantine, detect, never obey."],
    ["Audit", "Log every call: who, which tool, arguments, row count, result status. Retain per policy (FAP-07: 7 years for decisions)."],
    ["Network", "Local servers bind to localhost; remote servers need TLS + auth. No dynamic 'install this server' from data."],
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{items.map(([t, d]) => <Card key={t} title={t}><p className="text-sm text-slate-600">{d}</p></Card>)}</div>
      <Callout kind="trainer" title="Live demo (3 min)">Tick <b>Poisoned variant</b> in the inspector, run tools/list, and read the currency_convert description aloud. Ask: &quot;Would your coding agent have shown you this text before calling it?&quot; Then call it with a <code>note</code> argument and show the exfiltration flag in the audit log.</Callout>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="MCP primitives" value="3" sub="tools · resources · prompts" />
        <Stat label="This server's tools" value="4" sub="all read-only" />
        <Stat label="Transport" value="HTTP" sub="Streamable, stateless" />
        <Stat label="Auth" value="none" sub="localhost lab only: discuss!" color="text-rose-600" />
      </div>
    </div>
  );
}
