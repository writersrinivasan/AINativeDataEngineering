@AGENTS.md

# Claude Code specifics
- Use the subagents in .claude/agents/ for data-quality review (e.g. dq-reviewer).
- Hooks in .claude/settings.json block destructive SQL (hooks/guard_sql.py).
