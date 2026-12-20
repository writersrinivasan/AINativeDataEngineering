/** Indicative Groq on-demand prices, USD per 1M tokens. Verify at groq.com/pricing before quoting to a client. Editable in the Tokenomics lab. */
export const MODEL_PRICES: Record<string, { in: number; out: number; note?: string }> = {
  "llama-3.3-70b-versatile": { in: 0.59, out: 0.79 },
  "llama-3.1-8b-instant": { in: 0.05, out: 0.08 },
  "openai/gpt-oss-120b": { in: 0.15, out: 0.75 },
  "openai/gpt-oss-20b": { in: 0.1, out: 0.5 },
  "qwen/qwen3-32b": { in: 0.29, out: 0.59 },
  "moonshotai/kimi-k2-instruct-0905": { in: 1.0, out: 3.0 },
};
export const DEFAULT_MODEL = "llama-3.3-70b-versatile";
export const FAST_MODEL = "llama-3.1-8b-instant";

export function priceFor(model: string) {
  return MODEL_PRICES[model] ?? { in: 0.59, out: 0.79, note: "unknown model: using 70B price" };
}
export function costUSD(model: string, inputTokens: number, outputTokens: number) {
  const p = priceFor(model);
  return (inputTokens * p.in + outputTokens * p.out) / 1_000_000;
}

export interface UsageEntry {
  ts: number;
  feature: string; // e.g. "M3 profiler agent"
  model: string;
  input: number;
  output: number;
  cost: number;
  records?: number; // records processed by the call, for cost-per-record
}
