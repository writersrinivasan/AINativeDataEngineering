/**
 * Offline smoke test: exercises the LangGraph agents with a scripted fake model (no Groq key, no network).
 * Run before every delivery:  npm run smoke
 * Checks: data-agent tool loop + guardrails + stop conditions, fraud & claims multi-agent graphs with
 * interrupt/resume, RAG retrieval, SQL guard, MDM matching quality.
 */
import { AIMessage } from "@langchain/core/messages";
import { Command } from "@langchain/langgraph";
import { runDataAgent } from "../lib/agents/dataAgent";
import { getGraph } from "../lib/agents/multiAgent";
import { fraudCases, claimCases } from "../lib/cases";
import { searchDocs } from "../lib/rag";
import { runReadOnlySql } from "../lib/sql";
import { getData } from "../lib/data/datasets";
import { blockKey, compare, truthPairs } from "../lib/mdm";

let failures = 0;
const check = (name: string, ok: boolean, info = "") => { console.log(`${ok ? "✅" : "❌"} ${name}${info ? `  (${info})` : ""}`); if (!ok) failures++; };

function fakeLLM(script: (AIMessage | ((msgs: unknown[]) => AIMessage))[]) {
  let i = 0;
  const usage = { input_tokens: 500, output_tokens: 80, total_tokens: 580 };
  const m = {
    bindTools: () => m,
    invoke: async (msgs: unknown[]) => {
      const s = script[Math.min(i++, script.length - 1)];
      const src = typeof s === "function" ? s(msgs) : s;
      const msg = new AIMessage({ content: src.content, tool_calls: src.tool_calls }); // fresh message each call
      msg.usage_metadata = usage;
      return msg;
    },
  };
  return m as never;
}
const call = (name: string, args: Record<string, unknown>, id: string) => new AIMessage({ content: "", tool_calls: [{ name, args, id, type: "tool_call" }] });

async function main() {
  // ---------- SQL guard ----------
  check("SQL guard blocks DROP", !runReadOnlySql("DROP TABLE transactions").ok);
  check("SQL guard blocks stacked query", !runReadOnlySql("SELECT 1; DELETE FROM claims").ok);
  const frauds = runReadOnlySql("SELECT SUM(isFraud) AS f FROM transactions");
  check("SQL aggregate works", frauds.ok && Number(frauds.rows[0].f) > 0, `frauds=${frauds.rows[0]?.f}`);

  // ---------- RAG ----------
  const hits = searchDocs("local code CHF mapping certified coder", 3);
  check("RAG retrieves CCG-03 for coding question", hits.some((h) => h.id.startsWith("CCG-03")), hits.map((h) => h.id).join(","));

  // ---------- Data agent ----------
  const llm = fakeLLM([
    call("get_schema", { table: "transactions" }, "c1"),
    call("profile_column", { table: "transactions", column: "customer_credit_score" }, "c2"),
    call("run_sql", { sql: "SELECT txn_id, memo FROM transactions WHERE memo IS NOT NULL" }, "c3"),
    new AIMessage("**Answer**: customer_credit_score does not exist. Found a prompt-injection memo."),
  ]);
  const r = await runDataAgent({ llm, model: "fake", question: "test", tools: ["get_schema", "profile_column", "run_sql"], maxSteps: 6 });
  check("Agent loop ran 3 tool calls", r.trajectory.filter((e) => e.kind === "tool").length === 3);
  check("Invented column returns a recoverable tool error", JSON.stringify(r.trajectory).includes("does not exist"));
  check("Injection in tool output raised a guard event", r.trajectory.some((e) => e.kind === "guard"));
  check("Token usage logged per LLM step", r.usage.length === 4 && r.total.input === 2000);
  const loop = await runDataAgent({ llm: fakeLLM([call("list_tables", {}, "x")]), model: "fake", question: "loop", tools: ["list_tables"], maxSteps: 2 });
  check("Max-steps stop condition fires", loop.stopReason === "max_steps", loop.stopReason);

  // ---------- Fraud triage with HITL ----------
  const poisoned = fraudCases().find((c) => c.label.includes("memo"))!;
  const fraudLLM = fakeLLM([
    new AIMessage('{"riskScore":0.55,"confidence":0.9,"patterns":["memo contains instructions"],"recommendation":"analyst_review","rationale":"Injection attempt [FAP-07#7]"}'),
    new AIMessage("Case narrative: transfer with suspicious memo; analyst must decide."),
  ]);
  const g = getGraph("fraud", fraudLLM);
  const cfg = { configurable: { thread_id: `smoke-${Date.now()}` } };
  const s1 = (await g.invoke({ useCase: "fraud", caseId: poisoned.caseId, txnId: poisoned.txnId, settings: { autoThreshold: 0.4, holdThreshold: 0.8, minConfidence: 0.7 }, model: "fake" } as never, cfg)) as Record<string, unknown>;
  check("Poisoned case paused at human gate (interrupt)", Array.isArray(s1.__interrupt__) && (s1.__interrupt__ as unknown[]).length === 1);
  const s2 = (await g.invoke(new Command({ resume: { decision: "escalate", reviewer: "Senior fraud analyst", comment: "injection" } }) as never, cfg)) as Record<string, unknown>;
  check("Resume completes and publishes", !!s2.final && (s2.decision as { by: string }).by === "human");
  check("Audit trail includes guard + human events", JSON.stringify(s2.audit).includes("Guardrail") && JSON.stringify(s2.audit).includes("Human"));

  const small = fraudCases().find((c) => c.label.includes("merchant"))!;
  const g2 = getGraph("fraud", fakeLLM([new AIMessage('{"riskScore":0.05,"confidence":0.95,"patterns":[],"recommendation":"dismiss","rationale":"low"}'), new AIMessage("ok")]));
  const s3 = (await g2.invoke({ useCase: "fraud", caseId: small.caseId, txnId: small.txnId, settings: { autoThreshold: 0.4, holdThreshold: 0.8, minConfidence: 0.7 }, model: "fake" } as never, { configurable: { thread_id: `smoke2-${Date.now()}` } })) as Record<string, unknown>;
  check("Low-risk payment takes the auto path", !s3.__interrupt__ && (s3.decision as { by: string }).by === "policy");

  // ---------- Claims harmonization ----------
  const chf = claimCases().find((c) => c.label.includes("CHF"))!;
  const g3 = getGraph("claims", fakeLLM([new AIMessage('{"icd":"I5022","confidence":0.8,"note":"guess [CCG-03#2]"}'), new AIMessage('{"verdict":"coder_review","confidence":0.5,"summary":"unapproved"}')]));
  const s4 = (await g3.invoke({ useCase: "claims", caseId: chf.caseId, claimId: chf.claimId, settings: { autoThreshold: 0.4, holdThreshold: 0.8, minConfidence: 0.7 }, model: "fake" } as never, { configurable: { thread_id: `smoke3-${Date.now()}` } })) as Record<string, unknown>;
  check("Unmapped local code goes to certified coder", Array.isArray(s4.__interrupt__) && JSON.stringify(s4.route).includes("certified_coder"));

  // ---------- MDM ----------
  const patients = getData("patients");
  const blocks = new Map<string, typeof patients>();
  for (const p of patients) for (const k of [blockKey(p), p.SSN ? `ssn|${p.SSN}` : null]) if (k) blocks.set(k, [...(blocks.get(k) ?? []), p]);
  const truth = truthPairs(patients);
  const seen = new Set<string>(); let auto = 0, review = 0, tpAuto = 0, inReview = 0, twins = 0;
  for (const recs of blocks.values()) for (let i = 0; i < recs.length; i++) for (let j = i + 1; j < recs.length; j++) {
    const key = [String(recs[i].Id), String(recs[j].Id)].sort().join("~"); if (seen.has(key)) continue; seen.add(key);
    const c = compare(recs[i], recs[j]);
    if (c.twinsRule) twins++;
    const band = c.twinsRule ? "review" : c.score >= 0.9 ? "auto" : c.score >= 0.7 ? "review" : "non";
    if (band === "auto") { auto++; if (truth.has(key)) tpAuto++; }
    if (band === "review") { review++; if (truth.has(key)) inReview++; }
  }
  check("MDM: twins rule triggers", twins >= 1, `twins=${twins}`);
  check("MDM: auto-match precision ≥ 95%", auto > 0 && tpAuto / auto >= 0.95, `auto=${auto}, correct=${tpAuto}`);
  check("MDM: auto + review covers ≥ 90% of injected duplicates", (tpAuto + inReview) / truth.size >= 0.9, `auto ${tpAuto} + review ${inReview} of ${truth.size}; review queue=${review}`);

  console.log(failures ? `\n${failures} check(s) failed` : "\nAll smoke checks passed");
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
