"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, Home, KeyRound, Menu, Trophy, Database, Coins, GraduationCap, Users, Presentation } from "lucide-react";
import { DAYS, MODULES } from "@/lib/course";
import { useApp } from "./providers";
import { KeyDialog } from "./KeyDialog";
import { Assistant } from "./Assistant";
import { cx, fmtUSD } from "./ui";

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { groqKey, setKeyOpen, ledger, role, setRole, model, hydrated } = useApp();
  const [mobile, setMobile] = useState(false);
  const tokens = ledger.reduce((a, e) => a + e.input + e.output, 0);
  const cost = ledger.reduce((a, e) => a + e.cost, 0);

  const nav = (
    <nav className="flex flex-col gap-0.5 text-sm">
      <NavItem href="/demo" icon={<Presentation className="h-4 w-4 text-fuchsia-500" />} active={path === "/demo"}><span className="bg-gradient-to-r from-rose-500 to-indigo-600 bg-clip-text font-semibold text-transparent">Client demo · 30 min</span></NavItem>
      <NavItem href="/" icon={<Home className="h-4 w-4" />} active={path === "/"}>Course home</NavItem>
      <NavItem href="/trainer" icon={<BookOpen className="h-4 w-4" />} active={path.startsWith("/trainer")}>Trainer kit</NavItem>
      <NavItem href="/datasets" icon={<Database className="h-4 w-4" />} active={path === "/datasets"}>Datasets</NavItem>
      {DAYS.slice(0, 7).map((d) => {
        const mods = MODULES.filter((m) => m.day === d.day);
        return (
          <div key={d.day} className="mt-3">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Day {d.day}</div>
            {mods.map((m) => (
              <NavItem key={m.slug} href={`/lab/${m.slug}`} active={path === `/lab/${m.slug}`} icon={<span className={cx("grid h-5 w-5 place-items-center rounded-md bg-gradient-to-br text-[10px] font-bold text-white", m.color)}>{m.num}</span>}>
                {m.short}
              </NavItem>
            ))}
            {d.day === 1 && <NavItem href="/capstone" active={path === "/capstone"} icon={<Trophy className="h-4 w-4 text-amber-500" />}>Capstone</NavItem>}
          </div>
        );
      })}
      <div className="mt-3 px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Day 8</div>
      <NavItem href="/capstone#review" active={false} icon={<GraduationCap className="h-4 w-4 text-emerald-500" />}>Reviews & demo</NavItem>
    </nav>
  );

  return (
    <div className="min-h-screen bg-mesh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white/90 backdrop-blur lg:flex">
        <Brand />
        <div className="flex-1 overflow-y-auto px-3 pb-6 scrollbar-thin">{nav}</div>
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobile(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-white px-3 pb-6" onClick={() => setMobile(false)}>
            <Brand />
            {nav}
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 glass border-b border-slate-200/70">
          <div className="flex h-14 items-center gap-3 px-4 md:px-6">
            <button className="lg:hidden" onClick={() => setMobile(true)}><Menu className="h-5 w-5" /></button>
            <div className="hidden md:flex items-center gap-1 rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(["trainer", "participant"] as const).map((r) => (
                <button key={r} onClick={() => setRole(r)} className={cx("flex items-center gap-1 rounded-lg px-2.5 py-1 capitalize", role === r ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500")}>
                  {r === "trainer" ? <GraduationCap className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
                  {r}
                </button>
              ))}
            </div>
            <div className="flex-1" />
            <Link href="/lab/m10#tokenomics" title="Session token ledger (Module 3 → Module 10)" className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
              <Coins className="h-3.5 w-3.5" />
              {tokens.toLocaleString()} tok · {fmtUSD(cost)}
            </Link>
            <button onClick={() => setKeyOpen(true)} className={cx("flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold", hydrated && groqKey ? "bg-emerald-100 text-emerald-800" : "bg-gradient-to-r from-rose-500 to-orange-500 text-white animate-pulse")}>
              <KeyRound className="h-3.5 w-3.5" />
              {hydrated && groqKey ? <span className="hidden sm:inline">Groq · {model.split("/").pop()}</span> : "Add Groq key"}
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 md:px-6">{children}</main>
      </div>
      <KeyDialog />
      <Assistant />
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-4 py-4">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 via-fuchsia-500 to-orange-400 text-white font-black shadow-md">AI</div>
      <div className="leading-tight">
        <div className="text-sm font-extrabold text-slate-900">AI-Native Data Eng</div>
        <div className="text-[10px] font-semibold text-slate-500">AIDLC Lab · Banking & Healthcare</div>
      </div>
    </Link>
  );
}

function NavItem({ href, icon, children, active }: { href: string; icon: React.ReactNode; children: React.ReactNode; active: boolean }) {
  return (
    <Link href={href} className={cx("flex items-center gap-2.5 rounded-xl px-3 py-1.5 font-medium transition", active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")}>
      {icon}
      <span className="truncate">{children}</span>
    </Link>
  );
}

