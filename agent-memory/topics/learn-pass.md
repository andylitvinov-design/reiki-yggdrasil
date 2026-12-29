# learn-pass memory routing

Local adapter for the canonical Brain specs `agent-skills/learn-pass.md`,
`agent-skills/save.md` and `agent-skills/save-runtime.md`; do not fork their scoring
or promotion rules. Read this topic when evaluating a durable learning signal.

- Review only the relevant result, verified checks and applied memory. Classify as
  no lesson, candidate, metric update, promote, revise or archive under the canonical rules.
- Use `/save` for an explicit user-directed durable rule; score/route it by the canonical
  save spec and upsert instead of appending duplicates. A one-time edit is not a default save.
- Use `/learn-pass` for agent-detected lessons: weak evidence stays in `candidates.md`;
  track verified application evidence in `metrics.md`. Promote or replace only when
  the canonical evidence and owner authorization requirements are met.
- Active lessons need scope, `Apply when`, `Check`, and `Failure if ignored`;
  use `/memory-review` to merge duplicates and prune stale rules.
- Keep no raw chats, credentials, private client records, or unnecessary personal data
  in project memory. A score or learning signal is not write permission.
- Report the actual applied rule and evidence, possible new lessons and saved/candidate
  outcome (or no lesson). Do not claim a save or successful learning cycle without
  a verified artifact or later application evidence.
