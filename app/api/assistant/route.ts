import { NextResponse } from "next/server";
import { apiError, getLLM } from "@/lib/llm";
import { runAssistant } from "@/lib/agents/assistant";
export const maxDuration = 90;
export async function POST(req: Request) {
  try {
    const { messages, role, page } = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[]; role?: string; page?: string };
    const { llm, model } = getLLM(req, { maxTokens: 1200, temperature: 0.3 });
    const out = await runAssistant(llm, model, messages, role ?? "trainer", page ?? "/");
    return NextResponse.json({ ...out, model });
  } catch (e) {
    return apiError(e);
  }
}
