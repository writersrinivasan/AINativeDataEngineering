import "server-only";
export interface McpAuditEntry { ts: string; tool: string; args: unknown; ok: boolean; rows?: number; note?: string }
const g = globalThis as unknown as { __mcpAudit?: McpAuditEntry[] };
export const mcpAudit = (g.__mcpAudit ??= []);
export function logMcp(e: Omit<McpAuditEntry, "ts">) {
  mcpAudit.unshift({ ts: new Date().toISOString(), ...e });
  if (mcpAudit.length > 200) mcpAudit.length = 200;
}
