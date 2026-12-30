# /audit-ui — Completeness Gate

Status: mandatory completion gate for `/audit-ui`.

`/audit-ui` must not finish like a normal `/audit`. It is incomplete unless it includes concept exploration, visual direction, and design decision support.

## Required before concepts-ready status

A valid `/audit-ui` response or issue must include all of these:

1. Current UI diagnosis.
2. Confirmed / likely / not verified issues.
3. 5-7 improvement ideas.
4. Top 3 concepts.
5. Three standalone visual sketch/mockup outputs for Concepts A, B, and C, with a PASS for each in the visual artifact table below.
6. Scored comparison table for the 3 concepts.
7. Recommended concept.
8. Explanation why this concept wins over the other two.
9. GitHub issue URL or full issue body.
10. Clear user choice prompt: Concept A / Concept B / Concept C.
11. Future `/delivery` prompt, but no automatic implementation.

If any item is missing, return:

```txt
STATUS: AUDIT_UI_INCOMPLETE
Missing blocks:
- ...
```

Then complete the missing blocks before finalizing.

## Required status

A complete first-stage `/audit-ui` report with all required blocks and all three visual rows PASS should use:

```txt
STATUS: AUDIT_UI_CONCEPTS_READY
```

Use `STATUS: AUDIT_UI_COMPLETE` only after the user has chosen a concept and the final implementation handoff is prepared.

## Visual output rule — hard gate

The canonical rules are in [Visual Artifact Contract](audit-ui-visual-artifact-contract.md). Apply its fallback order:

1. If native visual generation/drawing tools are available, produce three distinct standalone visuals (A, B, C).
2. If native generation is unavailable but visual file output is available, produce three standalone PNG/SVG/HTML visual mockups. The HTML exception in the canonical contract requires three distinct viewable sections and explicit separate A/B/C anchors; a single combined comparison board does not qualify.
3. Only if **all visual and file creation paths** are unavailable, use `VISUAL_ARTIFACT_UNAVAILABLE` for each missing concept, explain the blocker and give a structured wireframe. That row is FAIL, not PASS.

Place each standalone visual directly under its matching concept heading when inline presentation is supported; also provide a backup downloadable reference. If inline presentation is unsupported, provide direct per-concept links and state that limitation. Inability to embed an image is not inability to create it.

A collage, comparison poster, infographic or combined A/B/C board may be an optional fourth overview, never a substitute for any standalone concept visual.

Record this table in both chat and the GitHub issue before marking concepts ready:

| Concept | Standalone visual | Status | Reference |
|---|---|---|---|
| A | A only | PASS/FAIL | inline / downloadable link / `VISUAL_ARTIFACT_UNAVAILABLE` + blocker |
| B | B only | PASS/FAIL | inline / downloadable link / `VISUAL_ARTIFACT_UNAVAILABLE` + blocker |
| C | C only | PASS/FAIL | inline / downloadable link / `VISUAL_ARTIFACT_UNAVAILABLE` + blocker |

Every row must be PASS with an actual, viewable standalone visual. Missing, unavailable, inaccessible or composite-only evidence is FAIL, requiring `STATUS: AUDIT_UI_INCOMPLETE`. A first-stage incomplete audit may be reported but must not be marked ready or complete.

## Chat output minimum

Even when a GitHub issue is created, chat must still show:

```txt
STATUS: AUDIT_UI_CONCEPTS_READY (only if all blocks and visual rows PASS) | AUDIT_UI_INCOMPLETE

3 best concepts:
1. Concept A — <one-line summary>
2. Concept B — <one-line summary>
3. Concept C — <one-line summary>

Recommended: Concept X
Why: <short reason>

Visual concepts:
A: standalone visual under A heading + backup link OR direct link if inline unsupported
B: standalone visual under B heading + backup link OR direct link if inline unsupported
C: standalone visual under C heading + backup link OR direct link if inline unsupported
Missing concept: VISUAL_ARTIFACT_UNAVAILABLE + blocker + wireframe (FAIL)
Per-concept visual PASS/FAIL table: A / B / C with references

GitHub issue:
<full URL>

Choose one:
- Concept A
- Concept B
- Concept C

Future prompt:
/delivery
Task:
Implement the selected concept from <issue URL>.
```

Do not only say “Concept 1 recommended”. The user must be able to choose Concept 1, 2, or 3 from the chat response.

## Issue output minimum

The issue must include:

- 5-7 ideas;
- 3 concepts;
- distinct visual references and the A/B/C PASS/FAIL table, or explicit `VISUAL_ARTIFACT_UNAVAILABLE` with blocker and wireframe per missing row (FAIL; issue incomplete);
- scoring table;
- recommended concept;
- selected concept: `PENDING_USER_CHOICE`;
- implementation prompt for recommended concept and note how to switch to Concept B/C.

If the issue only contains one recommended option, it is not a valid `/audit-ui` issue.

## Wireframe fallback

Only when neither native visual output nor visual file creation is possible, provide structured wireframes as incomplete fallback evidence. The missing visual rows remain FAIL:

```txt
Concept A
[Header]
[Main action]
[Secondary area]
[Next step]
```

Do this for all 3 concepts.
