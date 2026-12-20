import "server-only";
import { ChatGroq } from "@langchain/groq";
import { AIMessage, HumanMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { costUSD, DEFAULT_MODEL, type UsageEntry } from "./pricing";

/**
 * BYOK: the browser sends the participant's own Groq key in `x-groq-key` on every request.
 * The key is used for that request only and is never stored or logged by the server.
 * GROQ_API_KEY in .env.local is an optional fallback for trainer-run demos.
 */
export class MissingKeyError extends Error {}

export function getLLM(req: Request, opts: { model?: string; temperature?: number; maxTokens?: number } = {}) {
  const apiKey = req.headers.get("x-groq-key") || process.env.GROQ_API_KEY;
  if (!apiKey) throw new MissingKeyError("No Groq API key. Click 'Groq key' in the top bar and paste your key (BYOK).");
  const model = opts.model || req.headers.get("x-groq-model") || DEFAULT_MODEL;
  const llm = new ChatGroq({ apiKey, model, temperature: opts.temperature ?? 0.1, maxTokens: opts.maxTokens ?? 1500, maxRetries: 1 });
  return { llm, model };
}

export class UsageMeter {
  entries: UsageEntry[] = [];
  constructor(private feature: string, private model: string) {}
  add(msg: BaseMessage | undefined, feature?: string, records?: number) {
    const u = (msg as AIMessage | undefined)?.usage_metadata;
    if (!u) return { input: 0, output: 0 };
    const e: UsageEntry = { ts: Date.now(), feature: feature ?? this.feature, model: this.model, input: u.input_tokens, output: u.output_tokens, cost: costUSD(this.model, u.input_tokens, u.output_tokens), records };
    this.entries.push(e);
    return { input: e.input, output: e.output, cost: e.cost };
  }
  get total() {
    return this.entries.reduce((a, e) => ({ input: a.input + e.input, output: a.output + e.output, cost: a.cost + e.cost }), { input: 0, output: 0, cost: 0 });
  }
}

export function extractJSON(text: string): unknown {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(?:json)?/g, "");
  const start = cleaned.search(/[[{]/);
  const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
  if (start < 0 || end < start) throw new Error("Model did not return JSON");
  return JSON.parse(cleaned.slice(start, end + 1));
}

/** Ask for JSON, validate with zod, retry once with the validation error (a tiny "self-repair" loop). */
export async function jsonCall<T extends z.ZodTypeAny>(llm: ChatGroq, meter: UsageMeter, system: string, user: string, schema: T, feature?: string, records?: number): Promise<z.infer<T>> {
  const messages: BaseMessage[] = [new SystemMessage(system + "\n\nRespond with ONLY a single valid JSON value. No prose, no markdown fences."), new HumanMessage(user)];
  let lastErr = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await llm.invoke(messages);
    meter.add(res, feature, records);
    const text = typeof res.content === "string" ? res.content : JSON.stringify(res.content);
    try {
      return schema.parse(extractJSON(text));
    } catch (e) {
      lastErr = (e as Error).message.slice(0, 600);
      messages.push(new AIMessage(text), new HumanMessage(`Your JSON was invalid: ${lastErr}\nReturn corrected JSON only.`));
    }
  }
  throw new Error(`Structured output failed after retry: ${lastErr}`);
}

export const textOf = (m: BaseMessage) => (typeof m.content === "string" ? m.content : m.content.map((c) => ("text" in c ? c.text : "")).join("")).replace(/<think>[\s\S]*?<\/think>/g, "").trim();

export function apiError(e: unknown) {
  const msg = (e as Error)?.message ?? String(e);
  if (e instanceof MissingKeyError) return NextResponse.json({ error: msg, code: "NO_KEY" }, { status: 401 });
  if (/401|invalid api key|invalid_api_key/i.test(msg)) return NextResponse.json({ error: "Groq rejected the API key (401). Check the key in the top bar.", code: "BAD_KEY" }, { status: 401 });
  if (/429|rate limit/i.test(msg)) return NextResponse.json({ error: "Groq rate limit hit (429). Wait ~30s, or switch to a smaller model (e.g. llama-3.1-8b-instant). Teaching point: budgets and backoff!", code: "RATE_LIMIT" }, { status: 429 });
  if (/tool_use_failed|failed to call a function/i.test(msg)) return NextResponse.json({ error: "The model produced a malformed tool call (tool_use_failed). Re-run or pick a stronger tool-calling model. Teaching point: this is a real agent failure mode.", code: "TOOL_FAIL" }, { status: 502 });
  if (/model.*(not found|decommissioned|does not exist)/i.test(msg)) return NextResponse.json({ error: `Model not available on Groq: ${msg.slice(0, 200)}. Use 'Fetch models' in the key dialog.`, code: "BAD_MODEL" }, { status: 400 });
  console.error("[api]", msg);
  return NextResponse.json({ error: msg.slice(0, 500) }, { status: 500 });
}
