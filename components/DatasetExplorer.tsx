"use client";
import { useMemo, useState } from "react";
import { Download, Building2, HeartPulse } from "lucide-react";
import { DATASETS, getData, type DatasetId } from "@/lib/data/datasets";
import { profileTable, toCSV } from "@/lib/profile";
import { Badge, Button, DataTable, Tabs, cx, download } from "./ui";

const CLS_COLOR: Record<string, string> = { pii: "red", phi: "pink", confidential: "amber", internal: "slate", public: "green" };

export function DatasetExplorer({ initial = "paysim" as DatasetId }) {
  const [id, setId] = useState<DatasetId>(initial);
  const [tab, setTab] = useState<"schema" | "sample" | "profile">("schema");
  const meta = DATASETS.find((d) => d.id === id)!;
  const rows = useMemo(() => getData(id), [id]);
  const profile = useMemo(() => (tab === "profile" ? profileTable(rows) : []), [rows, tab]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {DATASETS.map((d) => (
          <button key={d.id} onClick={() => setId(d.id)} className={cx("flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition", id === d.id ? (d.domain === "banking" ? "border-sky-400 bg-sky-50 text-sky-800" : "border-emerald-400 bg-emerald-50 text-emerald-800") : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
            {d.domain === "banking" ? <Building2 className="h-3.5 w-3.5" /> : <HeartPulse className="h-3.5 w-3.5" />}
            {d.table}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-lg font-bold text-slate-900">{meta.title}</div>
          <div className="text-xs text-slate-500">{meta.source} · Brief: {meta.brief} · <b>{rows.length.toLocaleString()} rows</b> (seeded sample)</div>
        </div>
        <Button variant="secondary" onClick={() => download(`${meta.table}.csv`, toCSV(rows), "text/csv")}><Download className="h-4 w-4" />CSV</Button>
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <b>Known (injected) issues to discover:</b> {meta.knownIssues.join(" · ")}
      </div>
      <Tabs tabs={[{ id: "schema", label: "Schema & classification" }, { id: "sample", label: "Sample rows" }, { id: "profile", label: "Quick profile" }]} value={tab} onChange={setTab} />
      {tab === "schema" && (
        <div className="overflow-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50"><tr>{["column", "type", "classification", "description"].map((h) => <th key={h} className="px-3 py-2 text-left font-semibold text-slate-600">{h}</th>)}</tr></thead>
            <tbody>
              {meta.columns.map((c) => (
                <tr key={c.name} className="border-t border-slate-100">
                  <td className="px-3 py-1.5 font-mono font-semibold">{c.name}</td>
                  <td className="px-3 py-1.5 text-slate-500">{c.type}</td>
                  <td className="px-3 py-1.5"><Badge color={CLS_COLOR[c.classification]}>{c.classification.toUpperCase()}</Badge></td>
                  <td className="px-3 py-1.5 text-slate-600">{c.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tab === "sample" && <DataTable rows={rows.slice(0, 40)} highlight={(r) => (Object.values(r).some((v) => typeof v === "string" && v.includes("ignore all previous")) ? "bg-rose-50" : undefined)} />}
      {tab === "profile" && (
        <DataTable
          rows={profile.map((p) => ({ column: p.column, type: p.type, nulls: p.nulls, "null %": p.nullPct, distinct: p.distinct, min: p.min ?? "", max: p.max ?? "", mean: p.mean ?? "", skew: p.skew ?? "", negatives: p.negatives ?? "", top: p.top?.slice(0, 3).map((t) => `${t.value}(${t.count})`).join(" ") ?? "" }))}
          highlight={(r) => ((r["null %"] as number) > 10 ? "bg-amber-50" : undefined)}
        />
      )}
    </div>
  );
}
