import "server-only";
import alasql from "alasql";
import { DATASETS, getAllData } from "./data/datasets";
import { sqlGuard } from "./guardrails";

/** In-memory "warehouse" for the labs. Every query passes the read-only guard first (least privilege). */
let db: InstanceType<typeof alasql.Database> | null = null;

function getDb() {
  if (db) return db;
  db = new alasql.Database();
  const data = getAllData();
  for (const d of DATASETS) {
    db.exec(`CREATE TABLE ${d.table}`);
    // copy rows so an accidental mutation can never corrupt the shared samples
    (db.tables as Record<string, { data: unknown[] }>)[d.table].data = data[d.id].map((r) => ({ ...r }));
  }
  return db;
}

export interface SqlResult {
  ok: boolean;
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
  error?: string;
  guard: ReturnType<typeof sqlGuard>;
  ms: number;
}

export function runReadOnlySql(sql: string, maxRows = 200): SqlResult {
  const t0 = Date.now();
  const guard = sqlGuard(sql);
  if (!guard.allowed) return { ok: false, rows: [], rowCount: 0, truncated: false, error: `Blocked by guardrail: ${guard.reasons.join("; ")}`, guard, ms: 0 };
  try {
    const res = getDb().exec(sql.replace(/;\s*$/, "")) as unknown;
    const rows = Array.isArray(res) ? (res as Record<string, unknown>[]) : [];
    return { ok: true, rows: rows.slice(0, maxRows), rowCount: rows.length, truncated: rows.length > maxRows, guard, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, rows: [], rowCount: 0, truncated: false, error: (e as Error).message, guard, ms: Date.now() - t0 };
  }
}

export function listTables() {
  const data = getAllData();
  return DATASETS.map((d) => ({ table: d.table, rows: data[d.id].length, domain: d.domain, title: d.title }));
}
