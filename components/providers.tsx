"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { UsageEntry } from "@/lib/pricing";
import { DEFAULT_MODEL } from "@/lib/pricing";

type Role = "trainer" | "participant";

interface Ctx {
  groqKey: string;
  setGroqKey: (k: string) => void;
  model: string;
  setModel: (m: string) => void;
  role: Role;
  setRole: (r: Role) => void;
  ledger: UsageEntry[];
  addUsage: (u: UsageEntry[] | undefined) => void;
  clearLedger: () => void;
  keyOpen: boolean;
  setKeyOpen: (b: boolean) => void;
  hydrated: boolean;
}

const C = createContext<Ctx | null>(null);

function useStored<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void, boolean] {
  const [v, setV] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s !== null) setV(JSON.parse(s));
    } catch {}
    setReady(true);
  }, [key]);
  const set = useCallback(
    (nv: T | ((p: T) => T)) =>
      setV((prev) => {
        const val = typeof nv === "function" ? (nv as (p: T) => T)(prev) : nv;
        try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
        return val;
      }),
    [key],
  );
  return [v, set, ready];
}

export function Providers({ children }: { children: React.ReactNode }) {
  // BYOK: the key lives only in this browser's localStorage and is sent per request in a header.
  const [groqKey, setGroqKey, r1] = useStored("aidlc.groqKey", "");
  const [model, setModel] = useStored("aidlc.model", DEFAULT_MODEL);
  const [role, setRole] = useStored<Role>("aidlc.role", "trainer");
  const [ledger, setLedger] = useStored<UsageEntry[]>("aidlc.ledger", []);
  const [keyOpen, setKeyOpen] = useState(false);
  const addUsage = useCallback((u: UsageEntry[] | undefined) => { if (u?.length) setLedger((p) => [...p, ...u].slice(-2000)); }, [setLedger]);
  const value = useMemo<Ctx>(
    () => ({ groqKey, setGroqKey, model, setModel, role, setRole, ledger, addUsage, clearLedger: () => setLedger([]), keyOpen, setKeyOpen, hydrated: r1 }),
    [groqKey, setGroqKey, model, setModel, role, setRole, ledger, addUsage, setLedger, keyOpen, r1],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Safe outside the provider: defaults to "trainer". */
export function useRole(): Role {
  return useContext(C)?.role ?? "trainer";
}

export function useApp() {
  const c = useContext(C);
  if (!c) throw new Error("useApp outside Providers");
  return c;
}

/** POST helper: attaches BYOK headers, records token usage in the ledger, surfaces friendly errors. */
export function useApi() {
  const { groqKey, model, addUsage, setKeyOpen } = useApp();
  return useCallback(
    async <T = Record<string, unknown>,>(path: string, body: unknown, opts: { needsKey?: boolean } = {}): Promise<T> => {
      if (opts.needsKey !== false && !groqKey) {
        setKeyOpen(true);
        throw new Error("Add your Groq API key first (BYOK). It stays in your browser.");
      }
      const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json", "x-groq-key": groqKey, "x-groq-model": model }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      if (!res.ok) {
        if (json.code === "NO_KEY" || json.code === "BAD_KEY") setKeyOpen(true);
        throw new Error(json.error ?? `HTTP ${res.status}`);
      }
      addUsage(json.usage);
      return json as T;
    },
    [groqKey, model, addUsage, setKeyOpen],
  );
}
