import { NextResponse } from "next/server";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import { apiError, getLLM, jsonCall, textOf, UsageMeter } from "@/lib/llm";
import { runReadOnlySql } from "@/lib/sql";
import { DATASETS } from "@/lib/data/datasets";
import { quarantine } from "@/lib/guardrails";
import { FAST_MODEL } from "@/lib/pricing";
export const maxDuration = 90;

const SpecSchema = z.object({
  canvas: z.object({
    problem: z.string(),
    users: z.array(z.string()),
    decisions: z.array(z.string()),
    inputs: z.array(z.string()),
    outputs: z.array(z.string()),
    slas: z.array(z.string()),
    kpis: z.array(z.string()),
    risks: z.array(z.string()),
  }),
  acceptanceCriteria: z.array(z.object({ id: z.string(), text: z.string() })),
  contract: z.object({
    dataset: z.string(),
    owner: z.string(),
    freshness: z.string(),
    columns: z.array(z.object({ name: z.string(), type: z.string(), nullable: z.coerce.boolean(), classification: z.string(), rule: z.string() })),
    qualityRules: z.array(z.string()),
  }),
  openQuestions: z.array(z.string()).default([]),
});

const ChartSchema = z.object({ title: z.string(), sql: z.string(), chartType: z.enum(["bar", "line", "pie"]).catch("bar"), x: z.string(), y: z.string(), caveat: z.string().optional() });
const MdmSchema = z.object({ recommendation: z.enum(["match", "no_match", "unsure"]).catch("unsure"), confidence: z.coerce.number(), reasons: z.array(z.string()) });

const schemaHint = DATASETS.map((d) => `${d.table}(${d.columns.map((c) => c.name).join(", ")})`).join("\n");

export async function POST(req: Request) {
  try {
    const { task, input } = (await req.json()) as { task: string; input: Record<string, unknown> };
    const routed = task === "mdm" ? FAST_MODEL : undefined; // model routing: cheap model for narrow, high-volume judgments
    const { llm, model } = getLLM(req, { maxTokens: task === "spec" ? 2500 : 1500, model: input.forceModel ? String(input.forceModel) : routed });
    const meter = new UsageMeter(`generate:${task}`, model);

    if (task === "spec") {
      const result = await jsonCall(llm, meter,
        `You are a senior data product analyst in a regulated ${input.domain === "healthcare" ? "hospital" : "bank"}. Draft a data product canvas, testable acceptance criteria and a data contract from the request and the profile.
Return JSON with keys: canvas {problem, users[], decisions[], inputs[], outputs[], slas[], kpis[], risks[]}, acceptanceCriteria [{id:"AC-1", text}], contract {dataset, owner, freshness, columns[{name,type,nullable,classification,rule}], qualityRules[]}, openQuestions[].
Use only columns that exist in the profile. Make SLAs and KPIs numeric. Keep it concise (max 6 items per list, max 8 contract columns).`,
        `Request: ${input.request}\n\n${quarantine("profile", input.profile)}`, SpecSchema, "M5 spec draft", 1);
      return NextResponse.json({ result, usage: meter.entries, model });
    }

    if (task === "adr" || task === "plan" || task === "incident") {
      const systems: Record<string, string> = {
        adr: "Write an Architecture Decision Record in markdown with sections: Title (ADR-00X), Status (Proposed), Context, Decision drivers, Considered options (batch, streaming, hybrid — with pros/cons), Decision, Consequences (positive, negative, risks), Where agents run (build-time vs off the hot path), Platform mapping (Spark/Databricks, AWS Glue+Redshift, Snowflake), Review checklist results. Be specific to the use case and the scores. Max 450 words.",
        plan: "You are a staff data engineer writing a PLAN for a coding agent to execute (plan-then-build). Markdown with: Goal, Inputs & contracts, Steps (numbered, each small and reviewable, with the file to create and the check that proves it works), Idempotency & re-run strategy, Tests to write first, Lineage/logging, Risks & guardrails (no writes outside sandbox, no PII in logs), Definition of done. Max 400 words. Do not write the code.",
        incident: "You are an SRE coach. Given an incident symptom in a data product, write a short incident note in markdown: Summary, Impact (records, SLA), Detection (which signal), Timeline, Root-cause hypotheses ranked with the query/check to confirm each, Mitigation, Follow-up actions (tests, contract rules, runbook updates). Max 350 words.",
      };
      const res = await llm.invoke([new SystemMessage(systems[task]), new HumanMessage(quarantine("input", input))]);
      meter.add(res, undefined, 1);
      return NextResponse.json({ result: textOf(res), usage: meter.entries, model });
    }

    if (task === "chart") {
      const spec = await jsonCall(llm, meter,
        `You generate a chart spec for a dashboard over an in-memory SQL engine (alasql: standard SELECT, GROUP BY, ORDER BY, LIMIT, CASE WHEN; column names are case-sensitive as given).
Tables:\n${schemaHint}\nReturn JSON {"title","sql","chartType":"bar"|"line"|"pie","x":"<column alias for x>","y":"<numeric column alias>","caveat":"one sentence"}. Aggregate; max 30 rows; never select PII/PHI identifier columns.`,
        String(input.question), ChartSchema, "M11 chart generation", 1);
      const run = runReadOnlySql(spec.sql, 60);
      return NextResponse.json({ result: { ...spec, run }, usage: meter.entries, model });
    }

    if (task === "mdm") {
      const result = await jsonCall(llm, meter,
        `You assist a data steward with patient/customer matching. You receive ONLY comparison features (no raw identifiers — minimum necessary, PHI-01). Recommend match / no_match / unsure with confidence 0..1 and short reasons citing MPI-04 rules (e.g. twins rule: same name+DOB but different gender or SSN must not auto-match). The steward decides.
Return JSON {"recommendation","confidence","reasons":[...]}`,
        quarantine("pair_features", input.features), MdmSchema, "M10 MDM adjudication", 1);
      return NextResponse.json({ result, usage: meter.entries, model });
    }

    return NextResponse.json({ error: `Unknown task ${task}` }, { status: 400 });
  } catch (e) {
    return apiError(e);
  }
}

