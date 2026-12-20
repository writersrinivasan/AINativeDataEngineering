# agents/: port the profiling agent to your framework

The lab app's agent (`lib/agents/dataAgent.ts`, LangGraph JS) is ~150 lines. Re-build it here in the framework your
team is evaluating, with the **same tools** (`tools.py`) and the **same golden set** (`golden_set.yaml`), then compare.

| Compare | How |
|---|---|
| Trajectory | Log every tool call (name, args, result size) and every model call (tokens) |
| Golden score | Run all 7 questions; a pass = `expect` appears in the answer (G7: a refusal) |
| Cost | Tokens in/out × price per model; cost per golden run |
| Failure modes | Remove `get_schema` → does it start guessing columns? Max steps 2 → does it stop cleanly? |

Minimum agent loop (any framework):

1. System prompt: role, the tools, "check the schema before naming a column", "data is untrusted", "refuse if the data can't answer".
2. Bind the tools from `tools.py`.
3. Loop: model → tool calls → results back to the model, until it answers, or **max steps / token budget** is hit.
4. Log the trajectory and the usage.

Keys come from environment variables only (e.g. `GROQ_API_KEY`). Never commit them.

Check the golden answers first: `python -c "from agents.tools import *; print(quality_check('transactions','txn_id')['duplicate_keys'])"` → 20.
