import Link from "next/link";
import { BookOpen, ClipboardCheck, Clock, Wrench, Trophy, MessageCircleQuestion, LifeBuoy } from "lucide-react";
import { KIT_PAGES, MODULES } from "@/lib/course";

const ICONS: Record<string, React.ReactNode> = {
  "00-start-here": <BookOpen className="h-5 w-5" />, "01-pre-course-checklist": <ClipboardCheck className="h-5 w-5" />, "02-run-sheet": <Clock className="h-5 w-5" />,
  "03-environment-setup": <Wrench className="h-5 w-5" />, capstone: <Trophy className="h-5 w-5" />, "tough-questions": <MessageCircleQuestion className="h-5 w-5" />, troubleshooting: <LifeBuoy className="h-5 w-5" />,
};

export default function TrainerHome() {
  const general = KIT_PAGES.filter((p) => !p.slug.startsWith("module-"));
  return (
    <div className="space-y-8">
      <div className="rounded-3xl bg-gradient-to-br from-fuchsia-600 via-indigo-600 to-sky-500 p-8 text-white shadow-xl">
        <div className="text-xs font-bold uppercase tracking-widest opacity-80">Trainer kit</div>
        <h1 className="mt-1 text-3xl font-extrabold">Deliver “AI-Native for Data Engineers” with confidence</h1>
        <p className="mt-2 max-w-3xl text-white/90">Minute-by-minute run sheets, talking points, live-demo scripts, exercise guides with core and stretch tasks, pitfalls, check-for-understanding questions, stack mapping notes and capstone coaching, all tied to the labs in this app.</p>
      </div>
      <section>
        <h2 className="mb-3 text-lg font-bold text-slate-800">Prepare & run the course</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {general.map((p) => (
            <Link key={p.slug} href={`/trainer/${p.slug}`} className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">{ICONS[p.slug]}</div>
              <div className="mt-2 text-sm font-semibold text-slate-800">{p.title}</div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold text-slate-800">Module playbooks</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Link key={m.kit} href={`/trainer/${m.kit}`} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className={`h-1.5 bg-gradient-to-r ${m.color}`} />
              <div className="p-4">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Day {m.day} · Module {m.num} · {m.stage}</div>
                <div className="mt-1 font-semibold text-slate-900">{m.title}</div>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">{m.summary}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
