"""PreToolUse hook: block write/DDL SQL before an agent tool call runs.

The agent runtime sends the pending tool call as JSON on stdin. Exit code 2 blocks the call and the
message on stderr is shown to the agent. Exit code 0 lets it through.
This is a deterministic guardrail: it does not depend on the model obeying instructions (Module 2).
Defence in depth: the database role should be read-only as well. This hook is the second layer.
"""
import json
import re
import sys

# Statement shapes, not bare words, so "git commit -m 'update docs'" is not blocked.
WRITE_SQL = re.compile(
    r"\b(DROP\s+(TABLE|VIEW|SCHEMA|DATABASE)|DELETE\s+FROM|TRUNCATE(\s+TABLE)?\s+\w+|UPDATE\s+[\w.\"]+\s+SET"
    r"|INSERT\s+(INTO|OVERWRITE)|ALTER\s+(TABLE|VIEW|SCHEMA)|MERGE\s+INTO|GRANT\s+\w+|CREATE\s+(OR\s+REPLACE\s+)?(TABLE|VIEW|SCHEMA))\b",
    re.IGNORECASE,
)


def check(call: dict) -> str:
    """Return a reason to block, or '' to allow."""
    text = json.dumps(call.get("tool_input", {}))
    match = WRITE_SQL.search(text)
    if match:
        return f"Blocked by guard_sql: '{match.group(0)}' looks like write/DDL SQL. This project is read-only (AGENTS.md, Safety rules)."
    return ""


if __name__ == "__main__":
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        sys.exit(0)  # not a tool call we understand: let the runtime decide
    reason = check(payload)
    if reason:
        print(reason, file=sys.stderr)
        sys.exit(2)
    sys.exit(0)
