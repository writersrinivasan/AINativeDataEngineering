"use client";
import { useMemo, useState } from "react";
import { Sparkles, Download, CheckCircle2, XCircle, PencilLine, ScanSearch } from "lucide-react";
import { Badge, Button, Callout, Card, DataTable, ErrorBox, LabHeader, Stat, cx, download, inputCls } from "../ui";
import { useApi } from "../providers";
import { datasetMeta, getData, type DatasetId } from "@/lib/data/datasets";
import { duplicateKeys, profileTable } from "@/lib/profile";

const REQUESTS: { id: string; domain: "banking" | "healthcare"; ds: DatasetId; label: string; key: string; target?: string; text: string }[] = [
  { id: "R1", domain: "banking", ds: "paysim", label: "Fraud alert latency", key: "txn_id", target: "isFraud", text: "Fraud Ops: 'We need alerts on risky transfers and cash-outs within 1 minute, with fewer false positives than the current >200k rule. Analysts must see why a transaction was flagged.'" },
  { id: "R2", domain: "banking", ds: "home_credit", label: "Risk model features", key: "SK_ID_CURR", target: "TARGET", text: "Model Risk: 'Build a monthly application feature table for the scorecard, including bureau aggregates. We must pass model validation and fairness review.'" },
  { id: "R3", domain: "healthcare", ds: "patients", label: "Patient record linkage", key: "Id", text: "HIM: 'We need one trusted patient record across EHR_A, EHR_B and claims for Patient 360. Stewards must approve uncertain merges.'" },
  { id: "R4", domain: "healthcare", ds: "admissions", label: "Readmission & alerts", key: "hadm_id", target: "readmit_30d", text: "Clinical Informatics: 'We want 30-day readmission risk features and near-real-time lactate/creatinine alerts reviewed by clinicians.'" },
];

interface Spec {
  canvas: Record<string, string[] | string>;
  acceptanceCriteria: { id: string; text: string }[];
  contract: { dataset: string; owner: string; freshness: string; columns: { name: string; type: string; nullable: boolean; classification: string; rule: string }[]; qualityRules: string[] };
  openQuestions: string[];
}
type Decision = { status: "accept" | "change" | "reject"; note: string };

export default function M5() {
  const api = useApi();
  const [req, setReq] = useState(REQUESTS[0]);
  const [text, setText] = useState(REQUESTS[0].text);
  const [spec, setSpec] = useState<Spec | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dec, setDec] = useState<Record<string, Decision>>({});
  const meta = datasetMeta(req.ds);

  const profile = useMemo(() => {
    const rows = getData(req.ds);
    const p = profileTable(rows);
    const dups = duplicateKeys(rows, req.key);
    const tgt = req.target ? rows.filter((r) => r[req.target!] === 1).length / rows.length : null;
    return {
      table: meta.table, rows: rows.length, key: req.key, duplicateKeys: dups.duplicateKeys, duplicateRows: dups.extraRows,
      classBalance: tgt === null ? null : { label: req.target, positiveRate: Math.round(tgt * 10000) / 100 },
      identifiers: meta.columns.filter((c) => c.classification === "pii" || c.classification === "phi").map((c) => c.name),
      columns: p.map((c) => ({ column: c.column, type: c.type, nullPct: c.nullPct, distinct: c.distinct, min: c.min, max: c.max, skew: c.skew, negatives: c.negatives })),
    };
  }, [req, meta]);

  const draft = async () => {
    setBusy(true); setErr(null); setSpec(null); setDec({});
    try { setSpec((await api<{ result: Spec }>("/api/generate", { task: "spec", input: { request: text, domain: req.domain, profile } })).result); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const lint = useMemo(() => {
    if (!spec) return [];
    const validCols = new Set(meta.columns.map((c) => c.name));
    const out: { ok: boolean; check: string; detail: string }[] = [];
    const invented = spec.contract.columns.filter((c) => !validCols.has(c.name));
    out.push({ ok: invented.length === 0, check: "Contract columns exist in the dataset", detail: invented.length ? `Invented/derived: ${invented.map((c) => c.name).join(", ")} → mark as derived or remove` : "all columns exist" });
    const misClass = spec.contract.columns.filter((c) => { const m = meta.columns.find((x) => x.name === c.name); return m && (m.classification === "pii" || m.classification === "phi") && !/pii|phi/i.test(c.classification); });
    out.push({ ok: misClass.length === 0, check: "PII/PHI classification matches the catalog", detail: misClass.length ? `Under-classified: ${misClass.map((c) => c.name).join(", ")}` : "consistent" });
    const vague = spec.acceptanceCriteria.filter((a) => !/\d/.test(a.text));
    out.push({ ok: vague.length === 0, check: "Acceptance criteria are measurable (contain a number)", detail: vague.length ? `Vague: ${vague.map((a) => a.id).join(", ")}` : "all measurable" });
    const slas = (spec.canvas.slas as string[]) ?? [];
    out.push({ ok: slas.length > 0 && slas.every((s) => /\d/.test(s)), check: "SLAs are numeric", detail: slas.join(" | ") || "none" });
    out.push({ ok: !!spec.contract.owner && !/tbd|unknown/i.test(spec.contract.owner), check: "Contract has a named owner", detail: spec.contract.owner || "missing" });
    out.push({ ok: spec.contract.qualityRules.length >= 3, check: "≥ 3 quality rules", detail: `${spec.contract.qualityRules.length} rules` });
    return out;
  }, [spec, meta]);

  const items = spec ? [
    ...spec.acceptanceCriteria.map((a) => ({ key: a.id, group: "Acceptance criteria", text: a.text })),
    ...spec.contract.columns.map((c) => ({ key: `col:${c.name}`, group: "Contract columns", text: `${c.name} (${c.type}, ${c.nullable ? "nullable" : "not null"}, ${c.classification}) — ${c.rule}` })),
    ...spec.contract.qualityRules.map((q, i) => ({ key: `q${i}`, group: "Quality rules", text: q })),
  ] : [];
  const reviewed = items.filter((i) => dec[i.key]).length;

  const exportMd = () => {
    if (!spec) return;
    const c = spec.canvas;
    const list = (x: unknown) => (Array.isArray(x) ? x.map((v) => `- ${v}`).join("\n") : String(x));
    const md = `# ${req.label}: Data Product Canvas, Spec & Contract\n\n> Request: ${text}\n\n## Canvas\n**Problem:** ${c.problem}\n\n### Users\n${list(c.users)}\n### Decisions supported\n${list(c.decisions)}\n### Inputs\n${list(c.inputs)}\n### Outputs\n${list(c.outputs)}\n### SLAs\n${list(c.slas)}\n### KPIs\n${list(c.kpis)}\n### Risks\n${list(c.risks)}\n\n## Acceptance criteria\n${spec.acceptanceCriteria.map((a) => `- **${a.id}** ${a.text} — _review: ${dec[a.id]?.status ?? "pending"}${dec[a.id]?.note ? ` (${dec[a.id].note})` : ""}_`).join("\n")}\n\n## Data contract\n\`\`\`yaml\ndataset: ${spec.contract.dataset}\nowner: ${spec.contract.owner}\nfreshness: ${spec.contract.freshness}\ncolumns:\n${spec.contract.columns.map((col) => `  - { name: ${col.name}, type: ${col.type}, nullable: ${col.nullable}, classification: ${col.classification}, rule: "${col.rule}" }`).join("\n")}\nquality:\n${spec.contract.qualityRules.map((q) => `  - "${q}"`).join("\n")}\n\`\`\`\n\n## Automated spec lint\n${lint.map((l) => `- ${l.ok ? "✅" : "❌"} ${l.check}: ${l.detail}`).join("\n")}\n\n## Review decisions\n| Item | Group | Decision | Note |\n|---|---|---|---|\n${items.map((i) => `| ${i.key} | ${i.group} | ${dec[i.key]?.status ?? "pending"} | ${dec[i.key]?.note ?? ""} |`).join("\n")}\n\n## Open questions\n${list(spec.openQuestions)}\n\n_AI-drafted, human-reviewed. Reviewer: ________  Date: _________\n`;
    download(`spec_${req.id}.md`, md);
  };

  return (
    <div className="space-y-5">
      <LabHeader num={5}
        core={["Pick a request and read the deterministic profile: nulls, skew, class imbalance, duplicates, identifiers.", "Let the AI draft the canvas, spec and contract. Read the automated lint results.", "Review EVERY item (accept, change or reject with a note) and export the decision record."]}
        stretch={["Find one acceptance criterion that sounds right but is untestable, and rewrite it.", "Add a contract rule that would have caught one of the injected defects.", "Write your own request for your real stack and repeat."]} />

      <div className="grid gap-3 md:grid-cols-4">
        {REQUESTS.map((r) => (
          <button key={r.id} onClick={() => { setReq(r); setText(r.text); setSpec(null); }} className={cx("rounded-2xl border p-3 text-left transition", req.id === r.id ? (r.domain === "banking" ? "border-sky-400 bg-sky-50" : "border-emerald-400 bg-emerald-50") : "border-slate-200 bg-white hover:bg-slate-50")}>
            <Badge color={r.domain === "banking" ? "blue" : "green"}>{r.domain}</Badge>
            <div className="mt-1 font-semibold text-sm">{r.label}</div>
            <div className="text-[11px] text-slate-500">dataset: {datasetMeta(r.ds).table}</div>
          </button>
        ))}
      </div>

      <Card title="Step 1 · Request → profile" icon={<ScanSearch className="h-4 w-4" />}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={inputCls + " text-sm"} />
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Rows" value={profile.rows.toLocaleString()} />
          <Stat label={`Duplicate ${profile.key}`} value={profile.duplicateKeys} color={profile.duplicateKeys ? "text-rose-600" : "text-emerald-600"} />
          <Stat label="Class balance" value={profile.classBalance ? `${profile.classBalance.positiveRate}%` : "n/a"} sub={profile.classBalance?.label ?? "no label"} color="text-amber-600" />
          <Stat label="Identifiers (PII/PHI)" value={profile.identifiers.length} sub={profile.identifiers.slice(0, 4).join(", ")} />
          <Stat label="Cols with nulls" value={profile.columns.filter((c) => c.nullPct > 0).length} />
        </div>
        <div className="mt-3"><DataTable rows={profile.columns.map((c) => ({ ...c, min: c.min ?? "", max: c.max ?? "", skew: c.skew ?? "", negatives: c.negatives ?? "" }))} highlight={(r) => ((r.nullPct as number) > 5 || (r.negatives as number) > 0 || Math.abs((r.skew as number) || 0) > 3 ? "bg-amber-50" : undefined)} /></div>
        <div className="mt-3"><Button onClick={draft} loading={busy}><Sparkles className="h-4 w-4" />Step 2 · AI drafts canvas + spec + contract</Button></div>
        <div className="mt-2"><ErrorBox error={err} /></div>
      </Card>

      {spec && (
        <>
          <Card title="Data product canvas (AI draft)">
            <p className="mb-3 text-sm"><b>Problem:</b> {String(spec.canvas.problem)}</p>
            <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-4">
              {(["users", "decisions", "inputs", "outputs", "slas", "kpis", "risks"] as const).map((k) => (
                <div key={k} className={cx("rounded-xl p-3", k === "slas" || k === "kpis" ? "bg-amber-50" : k === "risks" ? "bg-rose-50" : "bg-slate-50")}>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{k}</div>
                  <ul className="mt-1 list-disc pl-4 text-xs text-slate-700">{(spec.canvas[k] as string[]).map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              ))}
              <div className="rounded-xl bg-violet-50 p-3"><div className="text-[11px] font-bold uppercase text-violet-600">Open questions</div><ul className="mt-1 list-disc pl-4 text-xs">{spec.openQuestions.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
            </div>
          </Card>

          <Card title="Automated checks on the AI draft (spec lint)">
            <div className="grid gap-2 md:grid-cols-2">
              {lint.map((l) => <div key={l.check} className={cx("flex gap-2 rounded-xl p-2.5 text-sm", l.ok ? "bg-emerald-50" : "bg-rose-50")}>{l.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" /> : <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />}<div><b>{l.check}</b><div className="text-xs text-slate-600">{l.detail}</div></div></div>)}
            </div>
          </Card>

          <Card title="Step 3 · Human review: every item gets a decision" right={<Badge color={reviewed === items.length ? "green" : "amber"}>{reviewed}/{items.length} reviewed</Badge>}>
            <div className="space-y-2">
              {items.map((it) => (
                <div key={it.key} className={cx("grid gap-2 rounded-xl border p-2.5 md:grid-cols-[120px_1fr_auto_220px] md:items-center", dec[it.key]?.status === "reject" ? "border-rose-200 bg-rose-50/40" : dec[it.key]?.status === "accept" ? "border-emerald-200 bg-emerald-50/40" : dec[it.key]?.status === "change" ? "border-amber-200 bg-amber-50/40" : "border-slate-200")}>
                  <div className="text-[11px] font-bold text-slate-500">{it.group}<div className="font-mono text-slate-700">{it.key}</div></div>
                  <div className="text-sm">{it.text}</div>
                  <div className="flex gap-1">
                    {(["accept", "change", "reject"] as const).map((s) => (
                      <button key={s} onClick={() => setDec({ ...dec, [it.key]: { status: s, note: dec[it.key]?.note ?? "" } })} className={cx("rounded-lg p-1.5", dec[it.key]?.status === s ? (s === "accept" ? "bg-emerald-600 text-white" : s === "change" ? "bg-amber-500 text-white" : "bg-rose-600 text-white") : "bg-slate-100 text-slate-500")} title={s}>
                        {s === "accept" ? <CheckCircle2 className="h-4 w-4" /> : s === "change" ? <PencilLine className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                      </button>
                    ))}
                  </div>
                  <input placeholder="reason / change…" value={dec[it.key]?.note ?? ""} onChange={(e) => setDec({ ...dec, [it.key]: { status: dec[it.key]?.status ?? "change", note: e.target.value } })} className={inputCls + " text-xs py-1.5"} />
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Button onClick={exportMd} disabled={reviewed < items.length}><Download className="h-4 w-4" />Export reviewed spec + decision record</Button>
              {reviewed < items.length && <span className="text-xs text-slate-500">Export unlocks when every item has a decision. No silent acceptance of AI drafts.</span>}
            </div>
          </Card>
          <Callout kind="trainer" title="Debrief">Which lint failures did the AI make (invented columns, under-classified PHI, vague criteria)? Which problems did only a <b>human</b> catch, such as business meaning, the wrong owner, or an SLA that is unrealistic for the hot path?</Callout>
        </>
      )}
    </div>
  );
}
