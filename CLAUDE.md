# CLAUDE.md

## Agent memory router

Before delivery, audit, save, memory, or memory-review work:

1. Read `agent-memory/active.md`.
2. Read `agent-memory/index.md`.
3. Identify task scope.
4. Load only scoped topic/component memory.
5. Do not load archive by default.

For `/save`, use `.claude/commands/save.md` if present.
For `/memory`, use `.claude/commands/memory.md` if present.
For `/memory-review`, use `.claude/commands/memory-review.md` if present.
For `/delivery-big`, use `.claude/commands/delivery-big.md` and
`docs/global-delivery-big-protocol.md` if present.

Do not load the whole instruction tree by default.

## Project boundary

This Claude router is additive. Project-specific rules remain in `AGENTS.md`.

## Agent Output Discipline

Follow the compact reporting format and Final Result Verification Gate in `AGENTS.md` and
the delivery-loop docs. Keep human updates factual and short; keep all original requirements,
edge cases, verification evidence and blockers complete. No additional confirmation is needed
merely to use compact reporting; existing permission and safety requirements still apply.
