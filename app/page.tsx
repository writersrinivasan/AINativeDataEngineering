import Link from "next/link";
import { ArrowRight, BookOpen, Building2, HeartPulse, ShieldCheck, Sparkles, Trophy, Workflow, Coins, Users } from "lucide-react";
import { DAYS, MODULES, PIPELINE } from "@/lib/course";

export default function Home() {
  return (
    <div className="space-y-10">
      {/* HERO */}
      <section className="relative overflow-hidden rounded-[2rem] bg-slate-950 p-8 text-white shadow-2xl md:p-12">
        <div className="absolute -left-20 -top-24 h-80 w-80 rounded-full bg-indigo-600/50 blur-3xl" />
        <div className="absolute -right-10 top-10 h-72 w-72 rounded-full bg-fuchsia-600/40 blur-3xl" />
        <div className="absolute bottom-[-120px] left-1/3 h-72 w-72 rounded-full bg-emerald-500/30 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" /> 32 hours · 8 half-days · 11 modules + capstone · tool-agnostic
          </div>
          <h1 className="mt-4 max-w-4xl text-4xl font-black tracking-tight md:text-6xl">
            AI-Native for{" "}
            <span className="bg-gradient-to-r from-sky-300 via-fuchsia-300 to-amber-300 bg-clip-text text-transparent">Data Engineers</span>
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-slate-300">
            Run the full AI development lifecycle on real Banking and Healthcare data. Build data agents with LangGraph, ground them with RAG, connect them through MCP, orchestrate multi-agent workflows with human approval gates, and keep everything safe, governed and affordable.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/lab/m1" className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-900 hover:bg-slate-100">Start the labs <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/trainer" className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-orange-400 px-5 py-3 text-sm font-bold text-white"><BookOpen className="h-4 w-4" /> Open the trainer kit</Link>
            <Link href="/capstone" className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-5 py-3 text-sm font-bold ring-1 ring-white/20 hover:bg-white/20"><Trophy className="h-4 w-4 text-amber-300" /> Capstone briefs</Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              [<Building2 key="b" className="h-5 w-5 text-sky-300" />, "Banking", "PaySim fraud · Home Credit risk"],
              [<HeartPulse key="h" className="h-5 w-5 text-emerald-300" />, "Healthcare", "Synthea MPI · MIMIC-IV alerts"],
              [<ShieldCheck key="s" className="h-5 w-5 text-rose-300" />, "Agent-safe", "Least privilege · PII/PHI · HITL"],
              [<Coins key="c" className="h-5 w-5 text-amber-300" />, "Cost-visible", "Token ledger from Module 3"],
            ].map(([icon, t, s]) => (
              <div key={String(t)} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                {icon}
                <div className="mt-2 font-bold">{t}</div>
                <div className="text-xs text-slate-400">{s}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AIDLC LOOP */}
      <section className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-600"><Workflow className="h-4 w-4" /> The loop at every AIDLC stage</div>
          <p className="mt-1 text-sm text-slate-500">This is how every exercise, and the capstone review, is run.</p>
          <div className="mt-4 grid grid-cols-5 gap-2 text-center text-xs font-semibold">
            {[
              ["Human intent", "bg-sky-100 text-sky-800"],
              ["AI draft", "bg-violet-100 text-violet-800"],
              ["Automated checks", "bg-amber-100 text-amber-800"],
              ["Human review", "bg-pink-100 text-pink-800"],
              ["Decision recorded", "bg-emerald-100 text-emerald-800"],
            ].map(([t, c], i) => (
              <div key={t} className="relative">
                <div className={`rounded-xl px-2 py-3 ${c}`}>{t}</div>
                {i < 4 && <ArrowRight className="absolute -right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300" />}
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
            {["Discover", "Specify", "Design", "Build", "Test", "Operate", "Evolve"].map((s, i) => (
              <span key={s} className="rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-3 py-1 text-white" style={{ opacity: 0.55 + i * 0.065 }}>{s}</span>
            ))}
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-fuchsia-600"><Users className="h-4 w-4" /> Who uses this app, and how</div>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><b className="text-slate-900">Trainer:</b> run each live demo from the lab page, then open the <Link className="text-indigo-600 underline" href="/trainer">trainer kit</Link> for the minute-by-minute plan. Switch the top bar to <i>trainer</i> mode so the AI Assistant coaches you.</li>
            <li><b className="text-slate-900">Participants:</b> add their own Groq key (BYOK), follow the core task and then the stretch task. In <i>participant</i> mode the assistant gives hints first.</li>
            <li><b className="text-slate-900">Reference lab track:</b> the same exercises run in the PySpark / SQL project template in <code className="rounded bg-slate-100 px-1">lab-template/</code>, which has a starter MCP server, a legacy job and a CI gate.</li>
          </ul>
        </div>
      </section>

      {/* PIPELINE */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900">One agentic pipeline, built stage by stage</h2>
        <p className="text-sm text-slate-500">Module 3 gives the agent anatomy, Module 4 adds knowledge and tools, Module 6 designs the batch and streaming paths, and the Module 2 guardrails apply to every stage.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
          {PIPELINE.map((p, i) => (
            <div key={p.stage} className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className={`absolute inset-x-0 top-0 h-1.5 ${p.color}`} />
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-slate-900">{p.stage}</span>
                <span className="text-[10px] font-bold text-slate-300">{i + 1}</span>
              </div>
              <div className="mt-1 text-[11px] leading-snug text-slate-500">{p.agent}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                {p.modules.map((m) => (
                  <Link key={m} href={`/lab/m${m}`} className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white ${p.color}`}>M{m}</Link>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 px-4 py-2 text-center text-xs font-bold text-white">Guardrails (Module 2) wrap every stage: least privilege · masking · untrusted data · human accountability</div>
      </section>

      {/* DAYS */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900">8 half-days</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {DAYS.map((d) => (
            <div key={d.day} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-500 text-sm font-black text-white">D{d.day}</div>
                <div className="text-sm font-bold leading-tight text-slate-900">{d.title}</div>
              </div>
              <ul className="mt-2 space-y-0.5 text-xs text-slate-600">{d.items.map((x) => <li key={x}>• {x}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      {/* MODULES */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900">Hands-on labs</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {MODULES.map((m) => (
            <Link key={m.slug} href={`/lab/${m.slug}`} className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
              <div className={`bg-gradient-to-br ${m.color} p-5 text-white`}>
                <div className="flex items-center justify-between text-xs font-bold opacity-90">
                  <span>Module {m.num}</span>
                  <span>Day {m.day}</span>
                </div>
                <div className="mt-1 text-lg font-extrabold leading-tight">{m.title}</div>
              </div>
              <div className="p-5">
                <p className="text-sm text-slate-600">{m.lab}</p>
                <div className="mt-3 flex flex-wrap gap-1">{m.topics.map((t) => <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{t}</span>)}</div>
                <div className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-indigo-600 group-hover:gap-2 transition-all">Open lab <ArrowRight className="h-4 w-4" /></div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
