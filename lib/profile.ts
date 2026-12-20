import type { Row } from "./data/datasets";

export interface ColumnProfile {
  column: string;
  type: "number" | "string" | "mixed" | "empty";
  rows: number;
  nulls: number;
  nullPct: number;
  distinct: number;
  min?: number;
  max?: number;
  mean?: number;
  p50?: number;
  skew?: number;
  top?: { value: string; count: number }[];
  negatives?: number;
}

export function profileColumn(rows: Row[], column: string): ColumnProfile {
  const vals = rows.map((r) => r[column]);
  const nonNull = vals.filter((v) => v !== null && v !== undefined && v !== "");
  const nums = nonNull.filter((v): v is number => typeof v === "number");
  const type = nonNull.length === 0 ? "empty" : nums.length === nonNull.length ? "number" : nums.length === 0 ? "string" : "mixed";
  const counts = new Map<string, number>();
  for (const v of nonNull) counts.set(String(v), (counts.get(String(v)) ?? 0) + 1);
  const p: ColumnProfile = {
    column,
    type,
    rows: rows.length,
    nulls: rows.length - nonNull.length,
    nullPct: round((100 * (rows.length - nonNull.length)) / Math.max(rows.length, 1)),
    distinct: counts.size,
  };
  if (type === "number") {
    const sorted = [...nums].sort((a, b) => a - b);
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const sd = Math.sqrt(nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length) || 1;
    p.min = sorted[0];
    p.max = sorted[sorted.length - 1];
    p.mean = round(mean);
    p.p50 = sorted[Math.floor(sorted.length / 2)];
    p.skew = round(nums.reduce((a, b) => a + ((b - mean) / sd) ** 3, 0) / nums.length);
    p.negatives = nums.filter((n) => n < 0).length;
  }
  if (counts.size <= 50 || type === "string") {
    p.top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([value, count]) => ({ value, count }));
  }
  return p;
}

export function profileTable(rows: Row[]) {
  const cols = rows.length ? Object.keys(rows[0]) : [];
  return cols.map((c) => profileColumn(rows, c));
}

export function duplicateKeys(rows: Row[], key: string) {
  const seen = new Map<string, number>();
  for (const r of rows) seen.set(String(r[key]), (seen.get(String(r[key])) ?? 0) + 1);
  const dups = [...seen.entries()].filter(([, n]) => n > 1);
  return { duplicateKeys: dups.length, extraRows: dups.reduce((a, [, n]) => a + n - 1, 0), examples: dups.slice(0, 5).map(([k]) => k) };
}

export function round(n: number, d = 2) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

export function toCSV(rows: Row[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
