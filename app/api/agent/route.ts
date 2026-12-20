import { NextResponse } from "next/server";
import { apiError, getLLM } from "@/lib/llm";
import { runDataAgent, type ToolName } from "@/lib/agents/dataAgent";
export const maxDuration = 120;
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { question: string; instructions?: string; tools?: ToolName[]; maxSteps?: number; tokenBudget?: number; feature?: string };
    const { llm, model } = getLLM(req, { maxTokens: 1200 });
    const out = await runDataAgent({ llm, model, question: body.question, instructions: body.instructions, tools: body.tools ?? ["list_tables", "get_schema", "profile_column", "quality_check", "run_sql"], maxSteps: Math.min(body.maxSteps ?? 6, 12), tokenBudget: body.tokenBudget, feature: body.feature });
    return NextResponse.json({ ...out, model });
  } catch (e) {
    return apiError(e);
  }
}
