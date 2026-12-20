"use client";
import { useState } from "react";
import { useRole } from "./providers";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Link from "next/link";
import { BookOpen, ChevronDown, Copy, Download, Loader2, Target, Rocket, AlertTriangle, Info, CheckCircle2 } from "lucide-react";
import { MODULES } from "@/lib/course";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className, title, subtitle, icon, right }: { children: React.ReactNode; className?: string; title?: React.ReactNode; subtitle?: React.ReactNode; icon?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className={cx("rounded-2xl border border-slate-200/80 bg-white shadow-sm", className)}>
      {title && (
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-start gap-2.5">
            {icon && <div className="mt-0.5 text-indigo-500">{icon}</div>}
            <div>
              <h3 className="font-semibold text-slate-900">{title}</h3>
              {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {right}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

const BADGE: Record<string, string> = {
  slate: "bg-slate-100 text-slate-700", indigo: "bg-indigo-100 text-indigo-700", green: "bg-emerald-100 text-emerald-700", red: "bg-rose-100 text-rose-700",
  amber: "bg-amber-100 text-amber-800", blue: "bg-sky-100 text-sky-700", pink: "bg-pink-100 text-pink-700", violet: "bg-violet-100 text-violet-700",
};
export function Badge({ children, color = "slate", className }: { children: React.ReactNode; color?: keyof typeof BADGE | string; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", BADGE[color] ?? BADGE.slate, className)}>{children}</span>;
}

export function Button({ children, onClick, variant = "primary", disabled, loading, className, type = "button", title }: { children: React.ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "ghost" | "danger" | "success"; disabled?: boolean; loading?: boolean; className?: string; type?: "button" | "submit"; title?: string }) {
  const v = {
    primary: "bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-200",
    secondary: "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50",
    ghost: "text-slate-600 hover:bg-slate-100",
    danger: "bg-rose-600 text-white hover:bg-rose-500",
    success: "bg-emerald-600 text-white hover:bg-emerald-500",
  }[variant];
  return (
    <button type={type} title={title} onClick={onClick} disabled={disabled || loading} className={cx("inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed", v, className)}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: React.ReactNode }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)} className={cx("rounded-lg px-3 py-1.5 text-sm font-medium transition", value === t.id ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function DataTable({ rows, max = 50, highlight, className }: { rows: Record<string, unknown>[]; max?: number; highlight?: (r: Record<string, unknown>) => string | undefined; className?: string }) {
  if (!rows?.length) return <p className="text-sm text-slate-400 italic">No rows.</p>;
  const cols = Object.keys(rows[0]);
  return (
    <div className={cx("overflow-auto rounded-xl border border-slate-200 scrollbar-thin max-h-[420px]", className)}>
      <table className="min-w-full text-xs">
        <thead className="sticky top-0 bg-slate-50">
          <tr>{cols.map((c) => <th key={c} className="px-2.5 py-2 text-left font-semibold text-slate-600 whitespace-nowrap border-b border-slate-200">{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.slice(0, max).map((r, i) => (
            <tr key={i} className={cx("border-b border-slate-100 hover:bg-indigo-50/40", highlight?.(r))}>
              {cols.map((c) => (
                <td key={c} className="px-2.5 py-1.5 whitespace-nowrap font-mono text-[11px] text-slate-700 max-w-[320px] truncate" title={String(r[c] ?? "")}>
                  {r[c] === null || r[c] === undefined ? <span className="text-rose-400">null</span> : typeof r[c] === "object" ? JSON.stringify(r[c]) : String(r[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > max && <div className="px-3 py-1.5 text-[11px] text-slate-500 bg-slate-50">Showing {max} of {rows.length} rows</div>}
    </div>
  );
}

export function Markdown({ children, small }: { children: string; small?: boolean }) {
  return <div className={cx("md", small && "md-sm")}><ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown></div>;
}

export function CodeBlock({ code, lang, title, filename }: { code: string; lang?: string; title?: string; filename?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 text-[11px] text-slate-400">
        <span>{title ?? lang ?? "code"}</span>
        <div className="flex gap-2">
          {filename && <button onClick={() => download(filename, code)} className="hover:text-white inline-flex items-center gap-1"><Download className="h-3 w-3" />Download</button>}
          <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1200); }} className="hover:text-white inline-flex items-center gap-1"><Copy className="h-3 w-3" />{copied ? "Copied" : "Copy"}</button>
        </div>
      </div>
      <pre className="p-3 text-[12px] leading-relaxed text-slate-200 overflow-auto max-h-[460px] scrollbar-thin"><code>{code}</code></pre>
    </div>
  );
}

export function download(filename: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Renders its children only in trainer mode (answer keys, facilitation notes). */
export function TrainerOnly({ children }: { children: React.ReactNode }) {
  return useRole() === "participant" ? null : <>{children}</>;
}

export function Callout({ kind = "info", title, children }: { kind?: "info" | "warn" | "success" | "trainer"; title?: string; children: React.ReactNode }) {
  const s = {
    info: ["bg-sky-50 border-sky-200 text-sky-900", <Info key="i" className="h-4 w-4 text-sky-500" />],
    warn: ["bg-amber-50 border-amber-200 text-amber-900", <AlertTriangle key="w" className="h-4 w-4 text-amber-500" />],
    success: ["bg-emerald-50 border-emerald-200 text-emerald-900", <CheckCircle2 key="s" className="h-4 w-4 text-emerald-500" />],
    trainer: ["bg-fuchsia-50 border-fuchsia-200 text-fuchsia-900", <BookOpen key="t" className="h-4 w-4 text-fuchsia-500" />],
  }[kind] as [string, React.ReactNode];
  const role = useRole();
  if (kind === "trainer" && role === "participant") return null; // trainer notes and answer keys stay off participants' screens
  return (
    <div className={cx("rounded-xl border px-4 py-3 text-sm", s[0])}>
      <div className="flex gap-2">
        <div className="mt-0.5 shrink-0">{s[1]}</div>
        <div>{title && <div className="font-semibold mb-0.5">{title}</div>}<div className="leading-relaxed">{children}</div></div>
      </div>
    </div>
  );
}

export function Stat({ label, value, sub, color = "text-slate-900" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; color?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("text-2xl font-bold mt-0.5", color)}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

export function ErrorBox({ error }: { error?: string | null }) {
  if (!error) return null;
  return <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"><b>Error:</b> {error}</div>;
}

export function Collapse({ title, children, defaultOpen = false }: { title: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-4 py-2.5 text-sm font-semibold text-slate-700">
        {title}
        <ChevronDown className={cx("h-4 w-4 transition", open && "rotate-180")} />
      </button>
      {open && <div className="border-t border-slate-100 px-4 py-3">{children}</div>}
    </div>
  );
}

/** Standard header used by every lab: module meta + core and stretch tasks + link to trainer notes. */
export function LabHeader({ num, core, stretch, children }: { num: number; core: string[]; stretch: string[]; children?: React.ReactNode }) {
  const m = MODULES.find((x) => x.num === num)!;
  return (
    <div className="space-y-4">
      <div className={cx("rounded-3xl bg-gradient-to-br p-6 text-white shadow-lg relative overflow-hidden", m.color)}>
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10" />
        <div className="absolute right-20 bottom-[-60px] h-40 w-40 rounded-full bg-white/10" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white/20 px-2.5 py-0.5">Day {m.day}</span>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5">Module {m.num}</span>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5">AIDLC: {m.stage}</span>
          </div>
          <h1 className="mt-2 text-2xl md:text-3xl font-extrabold tracking-tight">{m.title}</h1>
          <p className="mt-1.5 max-w-3xl text-white/90 text-sm">{m.objective}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/trainer/${m.kit}`} className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-white"><BookOpen className="h-3.5 w-3.5" />Trainer notes for this module</Link>
          </div>
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="flex items-center gap-1.5 text-sm font-bold text-emerald-800"><Target className="h-4 w-4" />Core task (everyone)</div>
          <ol className="mt-1.5 list-decimal pl-5 text-sm text-emerald-900 space-y-0.5">{core.map((c) => <li key={c}>{c}</li>)}</ol>
        </div>
        <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
          <div className="flex items-center gap-1.5 text-sm font-bold text-violet-800"><Rocket className="h-4 w-4" />Stretch task (go further)</div>
          <ol className="mt-1.5 list-decimal pl-5 text-sm text-violet-900 space-y-0.5">{stretch.map((c) => <li key={c}>{c}</li>)}</ol>
        </div>
      </div>
      {children}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

export const inputCls = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100";

export function fmtUSD(n: number) {
  if (n === 0) return "$0";
  if (n < 0.01) return `$${n.toFixed(5)}`;
  return `$${n.toFixed(n < 1 ? 4 : 2)}`;
}
