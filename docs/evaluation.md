# Evaluation

How EA Browser is measured, and what the numbers mean. The design's evaluation decision (D8) pins the baseline and the metrics; this document is the chapter's working source.

## Baseline

The unmodified foundation (the labeled upstream import commit), running the same tasks on the same model and keys. Every comparison is EA Browser against that baseline, never against nothing.

## Metrics

1. **Evidence precision** — for every fact the agent reports with a citation, does the quoted text appear on the captured page at that revision? Text quotes only; screenshot-derived facts are reported separately. Measured by `fixtures/ea-autorun.mjs` over the fixture task suite.
2. **Plan adherence** — deviations per run, from the agent's own deviation marks ([plan:deviation]), persisted on the plan record.
3. **Task success** — the ground-truth answer for each fixture task, checked automatically.
4. **Cost per task** — the run record's real usage, priced where the model has a price row.

## Task suites

- **Deterministic fixture tasks**: the local fixture pages (fixtures/server.mjs), known-correct answers, no network flakiness. The automated checks (`pnpm autorun evidence`, `plan`, `report`) are the regression layer; the evaluation suite extends them to ten scored tasks.
- **Real-site tasks**: ten to twenty manually verified tasks against live sites, run by hand, results recorded in this file per session.

## What each feature must show

- **Evidence layer**: with the layer on, every reported fact carries a resolvable citation; with it off (the baseline), the same tasks produce unattributed answers. Precision is the delta.
- **Plan Mode**: plan adherence is measurable because the plan is a persisted artifact; the baseline has no plan to adhere to.
- **Report registry**: a price table cannot invent columns — the gate drops malformed payloads; the transcript shows the degradation.
- **Cost**: the estimate on the plan card against the audit's real usage per task.

## Status

The evaluation harness driver is the remaining build item (fixtures/ea-autorun.mjs); the automated checks it will score all pass in real Chrome today.
