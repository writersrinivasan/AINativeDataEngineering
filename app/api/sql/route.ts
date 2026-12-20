import { NextResponse } from "next/server";
import { runReadOnlySql } from "@/lib/sql";
export async function POST(req: Request) {
  const { sql, maxRows } = (await req.json()) as { sql: string; maxRows?: number };
  return NextResponse.json(runReadOnlySql(String(sql ?? ""), Math.min(Number(maxRows) || 200, 1000)));
}
