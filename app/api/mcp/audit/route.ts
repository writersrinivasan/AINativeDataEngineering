import { NextResponse } from "next/server";
import { mcpAudit } from "@/lib/mcpAudit";
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json(mcpAudit.slice(0, 50));
}
