import { NextResponse } from "next/server";
import { Command } from "@langchain/langgraph";
import { apiError, getLLM } from "@/lib/llm";
import { getGraph, type Settings } from "@/lib/agents/multiAgent";
export const maxDuration = 120;

/**
 * start  -> runs until the human gate (interrupt) or the end
 * resume -> Command({ resume: { decision, reviewer, comment } }) continues the SAME thread from its checkpoint
 */
export async function POST(req: Request) {
  try {
    const b = (await req.json()) as { action: "start" | "resume"; useCase: "fraud" | "claims"; id?: string; caseId?: string; threadId?: string; settings?: Settings; resume?: { decision: string; reviewer: string; comment?: string } };
    const { llm, model } = getLLM(req, { maxTokens: 700 });
    const graph = getGraph(b.useCase, llm);
    const threadId = b.threadId ?? `${b.useCase}-${b.caseId}-${Date.now()}`;
    const config = { configurable: { thread_id: threadId } };
    const t0 = Date.now();
    let result: Record<string, unknown>;
    if (b.action === "start") {
      const settings: Settings = b.settings ?? { autoThreshold: 0.4, holdThreshold: 0.8, minConfidence: 0.7 };
      const input = b.useCase === "fraud" ? { useCase: "fraud", caseId: b.caseId, txnId: b.id, settings, model } : { useCase: "claims", caseId: b.caseId, claimId: b.id, settings, model };
      result = (await graph.invoke(input as never, config)) as Record<string, unknown>;
    } else {
      if (!b.threadId) return NextResponse.json({ error: "threadId required" }, { status: 400 });
      result = (await graph.invoke(new Command({ resume: b.resume }) as never, config)) as Record<string, unknown>;
    }
    const snapshot = await graph.getState(config);
    const interrupts = (result.__interrupt__ as { value: unknown }[] | undefined) ?? [];
    return NextResponse.json({ threadId, state: { ...result, __interrupt__: undefined }, pendingHuman: interrupts[0]?.value ?? null, next: snapshot.next, ms: Date.now() - t0, model });
  } catch (e) {
    return apiError(e);
  }
}
