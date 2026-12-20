"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Bot, Send, Sparkles, Trash2, X, Wrench } from "lucide-react";
import { useApi, useApp } from "./providers";
import { Markdown, cx } from "./ui";

interface Msg { role: "user" | "assistant"; content: string; tools?: string[] }

const SUGGEST: Record<string, string[]> = {
  trainer: ["How should I open Module 3 in the first 10 minutes?", "What are the likely tough questions in Module 8 and how do I answer?", "Give me a 5-minute recovery plan if Groq rate-limits the room", "Which incident should I inject for brief B1?"],
  participant: ["Give me a hint for the Module 2 red-team without the answer", "How many fraud transactions are in the sandbox?", "What does policy FAP-07 say about escalation?", "Explain idempotency with the PaySim pipeline"],
};

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const api = useApi();
  const { role } = useApp();
  const path = usePathname();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [msgs, busy]);

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const r = await api<{ answer: string; tools: string[] }>("/api/assistant", { messages: next.map(({ role, content }) => ({ role, content })), role, page: path });
      setMsgs([...next, { role: "assistant", content: r.answer, tools: r.tools }]);
    } catch (e) {
      setMsgs([...next, { role: "assistant", content: `⚠️ ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-orange-500 px-4 py-3 text-sm font-bold text-white shadow-xl shadow-fuchsia-300/40 hover:scale-105 transition">
          <Sparkles className="h-4 w-4" /> AI Assistant
        </button>
      )}
      {open && (
        <div className="fixed bottom-4 right-4 z-40 flex h-[min(640px,85vh)] w-[min(440px,94vw)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-orange-500 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <div className="leading-tight">
                <div className="text-sm font-bold">Course Copilot</div>
                <div className="text-[10px] opacity-90">LangGraph agent · Groq · mode: {role}</div>
              </div>
            </div>
            <div className="flex gap-1">
              <button title="Clear" onClick={() => setMsgs([])} className="rounded-lg p-1.5 hover:bg-white/20"><Trash2 className="h-4 w-4" /></button>
              <button title="Close" onClick={() => setOpen(false)} className="rounded-lg p-1.5 hover:bg-white/20"><X className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 scrollbar-thin bg-slate-50/60">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500">I can search the trainer kit, the Banking/Healthcare policies and query the sandbox data. Try:</p>
                {SUGGEST[role].map((s) => (
                  <button key={s} onClick={() => send(s)} className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-700 hover:border-indigo-300 hover:bg-indigo-50">{s}</button>
                ))}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={cx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={cx("max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm", m.role === "user" ? "bg-indigo-600 text-white" : "bg-white border border-slate-200")}>
                  {m.role === "user" ? m.content : <Markdown small>{m.content}</Markdown>}
                  {m.tools && m.tools.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">{m.tools.map((t) => <span key={t} className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700"><Wrench className="h-2.5 w-2.5" />{t}</span>)}</div>
                  )}
                </div>
              </div>
            ))}
            {busy && <div className="text-xs text-slate-500 animate-pulse">Thinking · calling tools…</div>}
            <div ref={end} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-slate-200 p-3">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about any module, policy or the data…" className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
            <button type="submit" disabled={busy} className="rounded-xl bg-indigo-600 px-3 text-white disabled:opacity-50"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      )}
    </>
  );
}
