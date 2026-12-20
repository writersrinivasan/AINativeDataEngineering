import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, FlaskConical } from "lucide-react";
import { KIT_PAGES, MODULES } from "@/lib/course";
import { Markdown } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";

export function generateStaticParams() {
  return KIT_PAGES.map((p) => ({ slug: p.slug }));
}

export default async function KitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = KIT_PAGES.findIndex((p) => p.slug === slug);
  if (i < 0) notFound();
  const file = path.join(process.cwd(), "content", "trainer-kit", `${slug}.md`);
  if (!fs.existsSync(file)) notFound();
  const md = fs.readFileSync(file, "utf8");
  const mod = MODULES.find((m) => m.kit === slug);
  const prev = KIT_PAGES[i - 1];
  const next = KIT_PAGES[i + 1];
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_240px]">
      <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-10">
        <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
          <Link href="/trainer" className="text-xs font-semibold text-indigo-600 hover:underline">← Trainer kit</Link>
          <div className="flex-1" />
          {mod && <Link href={`/lab/${mod.slug}`} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-3 py-1.5 text-xs font-bold text-white"><FlaskConical className="h-3.5 w-3.5" />Open the lab</Link>}
          <PrintButton />
        </div>
        <Markdown>{md}</Markdown>
        <div className="mt-10 flex justify-between border-t border-slate-100 pt-4 text-sm print:hidden">
          {prev ? <Link href={`/trainer/${prev.slug}`} className="inline-flex items-center gap-1 text-indigo-600 hover:underline"><ArrowLeft className="h-4 w-4" />{prev.title}</Link> : <span />}
          {next && <Link href={`/trainer/${next.slug}`} className="inline-flex items-center gap-1 text-indigo-600 hover:underline">{next.title}<ArrowRight className="h-4 w-4" /></Link>}
        </div>
      </article>
      <aside className="hidden xl:block print:hidden">
        <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-3 text-xs">
          <div className="px-2 pb-2 font-bold uppercase tracking-wide text-slate-400">Kit pages</div>
          {KIT_PAGES.map((p) => (
            <Link key={p.slug} href={`/trainer/${p.slug}`} className={`block rounded-lg px-2 py-1.5 ${p.slug === slug ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-600 hover:bg-slate-50"}`}>{p.title}</Link>
          ))}
        </div>
      </aside>
    </div>
  );
}
