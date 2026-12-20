"use client";
import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, X } from "lucide-react";
import { useApp } from "./providers";
import { Button, inputCls } from "./ui";
import { MODEL_PRICES } from "@/lib/pricing";

export function KeyDialog() {
  const { keyOpen, setKeyOpen, groqKey, setGroqKey, model, setModel } = useApp();
  const [k, setK] = useState(groqKey);
  const [m, setM] = useState(model);
  const [models, setModels] = useState<string[]>(Object.keys(MODEL_PRICES));
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (keyOpen) { setK(groqKey); setM(model); setStatus(""); } }, [keyOpen, groqKey, model]);
  if (!keyOpen) return null;

  const test = async () => {
    setBusy(true);
    setStatus("");
    try {
      const r = await fetch("/api/models", { headers: { "x-groq-key": k.trim() } });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setModels(j.models);
      setStatus(`✅ Key works. ${j.models.length} chat models available.`);
      if (!j.models.includes(m)) setStatus((s) => s + ` ⚠️ '${m}' not in your list — pick another.`);
    } catch (e) {
      setStatus(`❌ ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setKeyOpen(false)}>
      <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between rounded-t-3xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-6 py-4 text-white">
          <div className="flex items-center gap-2 font-bold"><KeyRound className="h-5 w-5" />Bring Your Own Key · Groq</div>
          <button onClick={() => setKeyOpen(false)}><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-4 p-6">
          <div>
            <label className="text-xs font-semibold text-slate-600">Groq API key</label>
            <input type="password" autoComplete="off" value={k} onChange={(e) => setK(e.target.value)} placeholder="gsk_..." className={inputCls + " mt-1 font-mono"} />
            <p className="mt-1 text-[11px] text-slate-500">Get one at console.groq.com → API Keys. Set a spend limit for the course.</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Model (needs tool calling for agents)</label>
            <div className="mt-1 flex gap-2">
              <select value={m} onChange={(e) => setM(e.target.value)} className={inputCls}>
                {[...new Set([m, ...models])].map((x) => <option key={x} value={x}>{x}{MODEL_PRICES[x] ? `  ($${MODEL_PRICES[x].in}/$${MODEL_PRICES[x].out} per 1M)` : ""}</option>)}
              </select>
              <Button variant="secondary" onClick={test} loading={busy} disabled={!k}>Test & fetch models</Button>
            </div>
            {status && <p className="mt-1.5 text-xs">{status}</p>}
          </div>
          <div className="flex gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Your key is stored only in this browser (localStorage) and sent per request in an HTTPS header to this app&apos;s server, which forwards it to Groq and never stores or logs it. On shared machines, click <b>Remove key</b> when you finish. <i>Teaching point for Module 2: is localStorage good enough for production? (No — discuss a secrets manager / gateway.)</i></span>
          </div>
          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => { setGroqKey(""); setK(""); }}>Remove key</Button>
            <Button onClick={() => { setGroqKey(k.trim()); setModel(m); setKeyOpen(false); }} disabled={!k.trim()}>Save</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
