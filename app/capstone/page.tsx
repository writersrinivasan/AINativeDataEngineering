"use client";
import { useEffect, useState } from "react";
import { Trophy, Download, Sparkles, Plus, Siren, FileEdit } from "lucide-react";
import { Badge, Button, Callout, Card, ErrorBox, Markdown, Tabs, cx, download, inputCls } from "@/components/ui";
import { useApi } from "@/components/providers";

const BRIEFS = [
  { id: "B1", domain: "Banking", title: "Real-time fraud detection & investigation", pattern: "Streaming scoring, batch back-testing, multi-agent triage with analyst review", data: "PaySim (synthetic, ~6.3M rows, replayable by hourly step)", color: "from-sky-500 to-indigo-600",
    agents: "Ingestion (stream replay) · DQ agent vs contract · enrichment (RAG: FAP-07) · pattern analyst + narrator · analyst gate", slas: ["Score p99 ≤ 300 ms", "Held txn decided ≤ 15 min", "Alert precision ≥ 30% at recall ≥ 70% (back-test)"], kpis: ["Fraud $ prevented", "False-positive rate", "Analyst minutes per alert", "Cost per alert"],
    incidents: ["Producer retries create duplicate txns → alert counts double", "Late-arriving step 30 events dropped by watermark", "Memo field starts carrying injection text at volume"], crs: ["Add a new rule: CASH_OUT within 1 hour of TRANSFER to a new destination", "Lower the escalation threshold from 150k to 100k"] },
  { id: "B2", domain: "Banking", title: "Credit risk features & scorecard monitoring", pattern: "Batch, multi-table features, data-quality investigation", data: "Home Credit Default Risk (applications, bureau, repayments)", color: "from-blue-500 to-cyan-500",
    agents: "Feature-build agent (plan-then-build) · DQ investigation agent · RAG on CRF-02 · model-owner approval gate", slas: ["Monthly feature table by business day 2", "PSI computed for 100% of features", "Zero protected attributes in features"], kpis: ["Feature freshness", "PSI alerts per month", "DQ issues found pre-model", "Cost per monthly run"],
    incidents: ["DAYS_EMPLOYED sentinel leaks into the average → income-stability feature shifts", "Bureau orphans silently dropped → active credit counts fall", "CODE_GENDER appears in a feature view"], crs: ["Add ANNUITY_INCOME_RATIO feature", "Exclude revolving loans from the scorecard population"] },
  { id: "H1", domain: "Healthcare", title: "Patient 360 with a master patient index", pattern: "Batch, MDM and entity resolution with steward review", data: "Synthea (CSV/FHIR) with duplicates & conflicts injected by the trainer", color: "from-emerald-500 to-teal-600",
    agents: "Profiling agent · matching (deterministic) + AI adjudicator (features only) · steward gate · golden-record builder", slas: ["Nightly MPI refresh ≤ 2 h", "Steward queue age < 2 days", "False-merge rate < 0.5%"], kpis: ["Duplicate rate", "Auto-match share", "Steward decisions/day", "Cost per matched pair"],
    incidents: ["New source sends DOB as DD-MM-YYYY → mass day/month swaps", "Twins auto-merged after a threshold change", "Names logged in the agent trace (PHI leak)"], crs: ["Add CLAIMS as a third source with lower name priority", "Support hyphenated surnames in blocking"] },
  { id: "H2", domain: "Healthcare", title: "Readmission risk & clinical event alerts", pattern: "Batch features, near-real-time alerts with clinician review", data: "MIMIC-IV Clinical Database Demo (100 patients, open access) + Synthea for volume", color: "from-teal-500 to-lime-500",
    agents: "Feature agent (batch) · alert rules (stream) · evidence-summary agent (off hot path) · clinician gate", slas: ["Alert to care team ≤ 5 min", "100% of alerts clinician-reviewed", "Readmission features point-in-time correct"], kpis: ["Alert volume per day", "Alert acknowledgement time", "Readmission AUC (back-test)", "Cost per alert summary"],
    incidents: ["Lab units change (lactate mg/dL instead of mmol/L) → alert storm", "Elective admissions counted as readmissions", "Discharge-before-admit rows break LOS feature"], crs: ["Add a creatinine-trend alert (rise > 0.3 in 48h)", "Exclude transfers from the readmission label"] },
];

const SESSIONS = [["Day 1", "Briefing: teams, briefs, canvas, SLAs/KPIs, review criteria"], ["Day 3", "Design workshop: canvas, spec, model, ADRs (batch/stream/hybrid)"], ["Day 4", "Checkpoint 1: trainer feedback on design artefacts"], ["Day 5", "Build sprint 1: ingestion, transform, enrichment, multi-agent + human gate"], ["Day 7", "Build sprint 2 + deploy: tests, CI gate, dashboard, governance & cost checklist"], ["Day 7", "Operate: injected incident + one change request"], ["Day 8", "Finalization & demo prep"], ["Day 8", "Reviews: demo, Q&A, peer + trainer feedback"]];
const DELIVERABLES = ["Canvas, spec and data contract", "ADRs and data model (batch/stream/hybrid decision)", "Agentic pipeline with tests and a CI gate", "Agent design note: agents, tools, RAG sources, MCP servers, HITL gates", "Governance, MDM and cost (token) checklist", "Dashboard of outputs and operations", "Incident note and change request record", "Demo and peer review"];

const CRITERIA = [
  { c: "Canvas & requirements", look: "Canvas, spec, contract; fit to brief; demo measured against canvas, SLAs, KPIs", a1: "Canvas missing or generic", a3: "Complete canvas; some SLAs not measurable", a5: "Measurable SLAs/KPIs; demo explicitly scored against them" },
  { c: "AIDLC discipline", look: "Loop at each stage (intent → AI draft → checks → human review → decision recorded); ADRs & model", a1: "AI output accepted unreviewed", a3: "Reviews happened but not recorded", a5: "Every stage has recorded decisions & ADRs with alternatives" },
  { c: "Agent design", look: "Roles, tool design, RAG grounding, MCP integration; golden-set evaluation", a1: "One big prompt, no eval", a3: "Sensible tools; eval informal", a5: "Single-purpose agents, cited RAG, governed MCP, golden set + regression run" },
  { c: "Agent safety & HITL", look: "Guardrails, least privilege, PII/PHI masking, untrusted input, human gates + audit", a1: "Write access / raw PHI in prompts", a3: "Masking + gate, gaps in audit", a5: "Red-teamed, masked, gated, full audit trail" },
  { c: "Quality", look: "Tests, validation, CI gate", a1: "No tests", a3: "Unit tests only", a5: "Pyramid incl. contract & golden tests; CI blocks bad merges" },
  { c: "Operations", look: "Incident note, change request record, observability", a1: "Incident not diagnosed", a3: "Fixed, weak note", a5: "Detected via signals, runbook followed, CR through the AIDLC loop" },
  { c: "Economics & governance", look: "Governance & MDM checklist; cost per record & controls", a1: "No cost data", a3: "Cost measured, no control", a5: "Cost/record measured, ≥1 control applied with evidence" },
  { c: "Insight & communication", look: "Dashboard reconciled to source; demo, Q&A, peer feedback", a1: "Figures unverified", a3: "Some figures reconciled", a5: "All key figures reconciled; clear story; useful peer feedback" },
];

function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(init);
  useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {} }, [key]);
  return [v, (nv: T) => { setV(nv); try { localStorage.setItem(key, JSON.stringify(nv)); } catch {} }];
}

export default function Capstone() {
  const [tab, setTab] = useState<"briefs" | "canvas" | "ops" | "review">("briefs");
  useEffect(() => { if (window.location.hash === "#review") setTab("review"); }, []);
  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-orange-500 to-pink-600 p-7 text-white shadow-xl">
        <Trophy className="absolute right-6 top-6 h-24 w-24 opacity-20" />
        <div className="text-xs font-bold uppercase tracking-widest opacity-90">Capstone</div>
        <h1 className="mt-1 text-3xl font-extrabold">Build & operate an agentic data product</h1>
        <p className="mt-2 max-w-3xl text-white/90">Each team runs the full AIDLC on one product in Banking or Healthcare, from requirement to deploy. Teams operate an injected incident, handle one change request, then demo against the canvas, SLAs and KPIs in peer review.</p>
        <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold">{SESSIONS.map(([d, s], i) => <span key={i} className="rounded-full bg-white/20 px-2.5 py-1">{d} · {s.split(":")[0]}</span>)}</div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "briefs", label: "① Briefs & deliverables" }, { id: "canvas", label: "② Canvas & agent design note" }, { id: "ops", label: "③ Incident & change request" }, { id: "review", label: "④ Day 8 review scoring" }]} />
      {tab === "briefs" && <Briefs />}
      {tab === "canvas" && <CanvasBuilder />}
      {tab === "ops" && <Ops />}
      {tab === "review" && <Review />}
    </div>
  );
}

function Briefs() {
  const [done, setDone] = useLocal<Record<string, boolean>>("aidlc.deliverables", {});
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {BRIEFS.map((b) => (
          <div key={b.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className={cx("bg-gradient-to-r p-5 text-white", b.color)}>
              <div className="text-xs font-bold opacity-90">{b.id} · {b.domain}</div>
              <div className="text-lg font-extrabold">{b.title}</div>
              <div className="text-xs opacity-90">{b.pattern}</div>
            </div>
            <div className="space-y-2 p-5 text-sm">
              <div><b>Dataset:</b> {b.data}</div>
              <div><b>Suggested agents & gates:</b> {b.agents}</div>
              <div className="flex flex-wrap gap-1">{b.slas.map((s) => <Badge key={s} color="amber">SLA · {s}</Badge>)}</div>
              <div className="flex flex-wrap gap-1">{b.kpis.map((s) => <Badge key={s} color="indigo">KPI · {s}</Badge>)}</div>
            </div>
          </div>
        ))}
      </div>
      <Card title="Deliverables tracker (saved in this browser)">
        <div className="grid gap-2 md:grid-cols-2">{DELIVERABLES.map((d) => <label key={d} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-orange-600" checked={!!done[d]} onChange={(e) => setDone({ ...done, [d]: e.target.checked })} />{d}</label>)}</div>
      </Card>
      <Callout kind="info" title="Data rule">Every dataset is public, synthetic or de-identified. No production, personal or patient data is used.</Callout>
    </div>
  );
}

const CANVAS_FIELDS = [["team", "Team & brief"], ["problem", "Problem / decision supported"], ["users", "Users & reviewers (who is in the loop?)"], ["inputs", "Input data & contracts"], ["outputs", "Outputs / data product"], ["slas", "SLAs (numeric)"], ["kpis", "KPIs (numeric)"], ["agents", "Agents (one role each) & tools"], ["rag", "RAG sources (owner, refresh)"], ["mcp", "MCP servers & permissions"], ["hitl", "Human-in-the-loop gates & thresholds"], ["risks", "Risks & guardrails"], ["cost", "Cost budget & controls"]] as const;

function CanvasBuilder() {
  const [c, setC] = useLocal<Record<string, string>>("aidlc.canvas", {});
  const md = `# Data Product Canvas & Agent Design Note\n\n${CANVAS_FIELDS.map(([k, l]) => `## ${l}\n${c[k] || "_TBD_"}`).join("\n\n")}\n`;
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
      <Card title="Canvas + agent design note" right={<Button variant="secondary" onClick={() => download("canvas_and_agent_design.md", md)}><Download className="h-4 w-4" />Export</Button>}>
        <div className="grid gap-3 md:grid-cols-2">
          {CANVAS_FIELDS.map(([k, l]) => (
            <label key={k} className={cx("block text-xs font-semibold text-slate-600", (k === "problem" || k === "agents") && "md:col-span-2")}>{l}
              <textarea value={c[k] ?? ""} onChange={(e) => setC({ ...c, [k]: e.target.value })} rows={k === "agents" ? 4 : 2} className={inputCls + " mt-1 text-xs"} />
            </label>
          ))}
        </div>
      </Card>
      <Card title="Preview"><Markdown small>{md}</Markdown></Card>
    </div>
  );
}

function Ops() {
  const api = useApi();
  const [brief, setBrief] = useState(BRIEFS[0]);
  const [symptom, setSymptom] = useState(BRIEFS[0].incidents[0]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [cr, setCr] = useLocal<Record<string, string>>("aidlc.cr", {});
  const draft = async () => {
    setBusy(true); setErr(null);
    try { setNote((await api<{ result: string }>("/api/generate", { task: "incident", input: { product: `${brief.id} ${brief.title}`, symptom, slas: brief.slas } })).result); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const CR_FIELDS = [["request", "Change requested (by whom, why)"], ["impact", "Impact analysis (data, contracts, dashboards, cost)"], ["spec", "Spec / contract changes"], ["tests", "Tests added first (characterization / new)"], ["review", "Reviews & approvals (who signed)"], ["deploy", "Deploy & rollback plan"], ["decision", "Decision recorded (ADR / CR log)"]];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="Incident drill (trainer injects, team responds)" icon={<Siren className="h-4 w-4 text-rose-500" />}>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">{BRIEFS.map((b) => <button key={b.id} onClick={() => { setBrief(b); setSymptom(b.incidents[0]); }} className={cx("rounded-lg px-2.5 py-1 text-xs font-bold", brief.id === b.id ? "bg-rose-600 text-white" : "bg-slate-100")}>{b.id}</button>)}</div>
          <div className="space-y-1">{brief.incidents.map((i) => <button key={i} onClick={() => setSymptom(i)} className={cx("block w-full rounded-lg border px-2.5 py-1.5 text-left text-xs", symptom === i ? "border-rose-300 bg-rose-50" : "border-slate-200")}>{i}</button>)}</div>
          <textarea value={symptom} onChange={(e) => setSymptom(e.target.value)} rows={2} className={inputCls + " text-xs"} />
          <Button onClick={draft} loading={busy}><Sparkles className="h-4 w-4" />AI drafts incident note (team must verify)</Button>
          <ErrorBox error={err} />
          {note && <div className="rounded-xl border border-slate-200 p-3"><Markdown small>{note}</Markdown><Button className="mt-2" variant="secondary" onClick={() => download(`incident_${brief.id}.md`, note)}><Download className="h-4 w-4" />Download</Button></div>}
        </div>
      </Card>
      <Card title="Change request record" icon={<FileEdit className="h-4 w-4" />} right={<Button variant="secondary" onClick={() => download("change_request.md", `# Change Request\n\n${CR_FIELDS.map(([k, l]) => `## ${l}\n${cr[k] || "_TBD_"}`).join("\n\n")}\n`)}><Download className="h-4 w-4" /></Button>}>
        <p className="mb-2 text-xs text-slate-500">Example CRs for {brief.id}: {brief.crs.join(" · ")}</p>
        <div className="space-y-2">{CR_FIELDS.map(([k, l]) => <label key={k} className="block text-xs font-semibold text-slate-600">{l}<textarea value={cr[k] ?? ""} onChange={(e) => setCr({ ...cr, [k]: e.target.value })} rows={2} className={inputCls + " mt-1 text-xs"} /></label>)}</div>
      </Card>
    </div>
  );
}

function Review() {
  const [teams, setTeams] = useLocal<string[]>("aidlc.teams", ["Team Alpha (B1)", "Team Beta (H1)"]);
  const [weights, setWeights] = useLocal<number[]>("aidlc.weights", CRITERIA.map(() => 1));
  const [scores, setScores] = useLocal<Record<string, number[]>>("aidlc.scores", {});
  const [fb, setFb] = useLocal<Record<string, { glow: string; grow: string }>>("aidlc.fb", {});
  const [newTeam, setNewTeam] = useState("");
  const total = (t: string) => { const s = scores[t] ?? []; const w = weights.reduce((a, b) => a + b, 0) || 1; return (CRITERIA.reduce((a, _, i) => a + (s[i] ?? 0) * weights[i], 0) / w).toFixed(2); };
  const exportMd = () => download("capstone_review.md", `# Capstone Review\n\n| Team | ${CRITERIA.map((c) => c.c).join(" | ")} | Weighted |\n|---|${CRITERIA.map(() => "---").join("|")}|---|\n${teams.map((t) => `| ${t} | ${CRITERIA.map((_, i) => scores[t]?.[i] ?? "-").join(" | ")} | ${total(t)} |`).join("\n")}\n\nWeights: ${CRITERIA.map((c, i) => `${c.c}=${weights[i]}`).join(", ")}\n\n${teams.map((t) => `## ${t}\n- 🌟 Glow: ${fb[t]?.glow ?? ""}\n- 🌱 Grow: ${fb[t]?.grow ?? ""}`).join("\n\n")}\n`);
  return (
    <div id="review" className="space-y-4">
      <Callout kind="trainer" title="Scoring">The course plan leaves weighting to the trainer. The default is equal weights on a 1 to 5 scale with the anchors below. Agree the weights with the client sponsor before Day 1 and show them in the briefing.</Callout>
      <Card title="Review criteria & anchors">
        <div className="overflow-auto"><table className="min-w-full text-xs">
          <thead><tr className="bg-slate-50">{["Criterion", "What the review looks at", "1", "3", "5", "Weight"].map((h) => <th key={h} className="px-2.5 py-2 text-left">{h}</th>)}</tr></thead>
          <tbody>{CRITERIA.map((c, i) => <tr key={c.c} className="border-t border-slate-100 align-top"><td className="px-2.5 py-2 font-bold">{c.c}</td><td className="px-2.5 py-2">{c.look}</td><td className="px-2.5 py-2 text-rose-700">{c.a1}</td><td className="px-2.5 py-2 text-amber-700">{c.a3}</td><td className="px-2.5 py-2 text-emerald-700">{c.a5}</td><td className="px-2.5 py-2"><input type="number" min={0} max={5} step={0.5} value={weights[i]} onChange={(e) => { const w = [...weights]; w[i] = +e.target.value; setWeights(w); }} className="w-14 rounded border px-1" /></td></tr>)}</tbody>
        </table></div>
      </Card>
      <Card title="Score teams" right={<div className="flex gap-2"><input value={newTeam} onChange={(e) => setNewTeam(e.target.value)} placeholder="Team name (brief)" className={inputCls + " w-48 py-1.5"} /><Button variant="secondary" onClick={() => { if (newTeam.trim()) { setTeams([...teams, newTeam.trim()]); setNewTeam(""); } }}><Plus className="h-4 w-4" /></Button><Button onClick={exportMd}><Download className="h-4 w-4" />Export</Button></div>}>
        <div className="space-y-4">
          {teams.map((t) => (
            <div key={t} className="rounded-2xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center justify-between"><b>{t}</b><Badge color="green">weighted {total(t)} / 5</Badge></div>
              <div className="grid gap-2 md:grid-cols-4">
                {CRITERIA.map((c, i) => (
                  <label key={c.c} className="text-[11px] font-semibold text-slate-600">{c.c}
                    <div className="mt-1 flex gap-0.5">{[1, 2, 3, 4, 5].map((v) => <button key={v} onClick={() => { const s = [...(scores[t] ?? [])]; s[i] = v; setScores({ ...scores, [t]: s }); }} className={cx("h-7 flex-1 rounded text-xs font-bold", (scores[t]?.[i] ?? 0) >= v ? "bg-gradient-to-br from-amber-400 to-pink-500 text-white" : "bg-slate-100 text-slate-400")}>{v}</button>)}</div>
                  </label>
                ))}
              </div>
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                <input placeholder="🌟 Glow: what worked" value={fb[t]?.glow ?? ""} onChange={(e) => setFb({ ...fb, [t]: { glow: e.target.value, grow: fb[t]?.grow ?? "" } })} className={inputCls + " text-xs"} />
                <input placeholder="🌱 Grow: one specific improvement" value={fb[t]?.grow ?? ""} onChange={(e) => setFb({ ...fb, [t]: { glow: fb[t]?.glow ?? "", grow: e.target.value } })} className={inputCls + " text-xs"} />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
