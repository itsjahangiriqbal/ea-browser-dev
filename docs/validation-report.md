# EA Browser Concepts Brief: Validation Report

**Target:** `E:\Uni project\concepts_brief.md` (validation re-run, judged as it stands)
**Reference:** `E:\Uni project\_reference\nanobrowser` (nanobrowser 0.3.0, Apache-2.0)
**Date:** 2026-11-04
**Method:** all six review lenses (design, codebase details, zoom out, comprehension, implementation readiness, structural) applied inline against the checkout. Every checkable claim in the brief was verified by reading the cited files. The brief was not modified.

## Verdict

**Ready for design drafting (egm-draft) after four localized edits.** No new blockers. All factual pillars of the brief verified against the checkout, including exact line references. The stated novelty (D2) is defensible. Severity counts: 0 blockers, 4 majors, 7 nits. A full re-review is not needed.

## 1. Claim verification against the checkout

Verified accurate by direct reading:

| Claim | Result |
| --- | --- |
| nanobrowser 0.3.0, Apache-2.0 LICENSE | exact (package.json, LICENSE) |
| Stack: WXT 0.21.4, React 18.3.1, ai 7.0.150, @ai-sdk/anthropic 4.0.87, @ai-sdk/google 4.0.104, @ai-sdk/openai 4.0.101, zod 4.6.7, puppeteer-core 25.16.0, idb, vitest 5.0.5, react-markdown, rehype-sanitize | exact (package.json) |
| Node 24, pnpm 10 pinned via corepack | exact (README section "Build from Source", engines, packageManager) |
| 56,308 lines of TypeScript and TSX | exact on the basis of src/ plus entrypoints/ (56,284 + 24); root config files excluded |
| loop.ts 1108 lines; run-manager.ts 1420 lines | exact |
| controller.ts:220 and :761 audit references | exact line hits |
| beforeToolCall/afterToolCall hooks, verification debt, guards, turn cap, final salvage call, steering messages, user handover, Stop via AbortSignal, elision, compaction, overflow recovery | all present (loop.ts and related modules) |
| RESULT_CAP 8,000 (loop.ts:28); estimate() characters over 4 times count factor (loop.ts:342-346); now() threaded through LoopOptions (loop.ts:73) | exact |
| Confirmation gate: submit/pay/delete/upload classification, re-validation after the wait, site rules, USER_STEP handovers for secrets, payments, access grants | gate.ts as described; README permission table matches |
| Evidence system: baseline, settle window (navigation, dialog, new tab, downloads, network requests, mutations), postconditions, receipts; action-effect only, no fact provenance | evidence.ts as described |
| Intent record on disk before tool dispatch; structured result stored beside the model text | records.ts as described |
| Journal: sequence numbers, bounded storage.session window, sinceSeq replay | journal.ts as described |
| restore(), watchdog, pendingPrompt persisted in the run record, send command near line 801 | run-manager.ts (restore at 318, watchdog at 375, #send at about 801) |
| No pre-execution task plan anywhere | confirmed; see Nit 1 for a wording refinement |
| Results are plain Markdown (react-markdown with rehype-sanitize), no component registry | Markdown.tsx as described |
| README claims Chrome and Edge; provider list; acknowledgments Puppeteer, Vercel AI SDK, WXT, Browser Use; `pnpm autorun scenarios`; `open-test-panel`; `public/_locales`; `fixtures/server.mjs` | all confirmed |
| Read-family tools snapshot, read, find | confirmed, plus screenshot (brief does not name it; see Major 2) |
| store/types.ts Usage, tools.ts DONE_TOOL, ui/protocol.ts, page.url and page.rev on layer results | all confirmed (results.ts:15) |
| D10 commands `pnpm build` and `pnpm type-check` | both scripts exist (type-check is `wxt prepare && tsc --noEmit`) |

One brief claim is wrong:

- Section 2.2, cost row: "`model-info`/`catalogue` for prices". The catalogue holds context windows, output limits, vision flags and count factors. model-info.ts parses vendor API metadata and contains no prices. The only cost data in the foundation is provider-reported cost from OpenRouter, available only after a request (providers.ts takeCost, stream.ts cost). No price table exists anywhere in the checkout.

## 2. Internal consistency

No contradictions between Goals, Non-Goals, Alternatives and Decisions. N2 matches B3 and D1 (browser-control as a black box), N5 matches M1's V1 scope, N7 matches A5a and D5, A6 matches the M1-before-M2 staging order, A7 matches D9, A3 matches D3, G7 matches D7. Two localized inconsistencies and one ambiguity were found (Major 3 and Nits 4 and 3 below).

## 3. Is D2 defensible against the checkout?

Yes, on all four legs:

1. **Plan-before-execute:** no pre-execution plan artifact exists. The only plan namesakes are planRestore (restart recovery, restore.ts:32) and context-management internals. The insertion point (#send in run-manager.ts) is real and clean.
2. **Fact-level provenance:** evidence.ts produces action-effect receipts keyed to tool dispatch. Nothing attaches claim, quote, URL and capture time to extracted facts. The brief states this contrast correctly.
3. **Schema-validated rendering:** results are sanitized Markdown; no registry, no payload validation.
4. **Cost plus audit as user-facing surfaces:** estimate() is internal loop machinery for context management, not a user-facing estimate; intent records and controller.audit exist but there is no plain-language audit view.

B1's warning is confirmed by the README's own first paragraph ("it asks you before it submits, sends, deletes or uploads anything"). Any "agent that asks permission" framing would be falsified by the base product; the brief already handles this in B1 and D2.

## 4. Findings

### Blockers

None.

### Majors

**Major 1. The foundation has no price data; the cost estimate needs a new price source.**
* Where: section 2.2 cost row; section 2.1 M4.
* The brief claims the estimate reuses the foundation's machinery "exactly" and lists model-info/catalogue as the price source. Only the token side is reusable. Prices must come from a small static table EA Browser maintains itself, and per-run actual cost is exact only for OpenRouter (the one provider that reports it).
* Change: section 2.2 row, replace "`model-info`/`catalogue` for prices" with "a new static price table in EA Browser (the foundation has none; only OpenRouter reports per-request cost, after the request)". Section 2.1 M4, replace "The pre-run cost estimate feature reuses exactly this." with "The pre-run cost estimate reuses this for the token side; prices come from a small table EA Browser maintains, since the foundation carries none." Also add the viva answer: the projection is an approximation (characters over 4, with per-provider count factors such as anthropic 1.3).

**Major 2. Screenshot-derived facts have no evidence path.**
* Where: G3 (section 3), D4 (section 5), M1 definition of done.
* The read family is snapshot, find, read and screenshot. Vision models can extract facts from images, and a quote cannot be captured from an image. As written, G3 ("every extracted fact carries quote, URL and capture time") is unachievable for screenshot-derived facts, and the brief is silent on them.
* Change: add one sentence to G3 and D4: "A fact read from a screenshot carries the screenshot reference as its evidence artifact, or is marked unsourced; text quotes are only captured from text reads." Add "including screenshot-derived facts" to the M1 definition of done.

**Major 3. Feasibility arithmetic does not reconcile with the milestone table.**
* Where: section 2.3; M6 row (section 5).
* M0 to M5 total 180 hours, matching the "180 hours" claim. But M6 spans weeks 19 to 30 (12 weeks, 120 hours at 10 per week) while listing 60 hours. Total listed is 240 of the 300 to 340 available. The sentence "leaving about 40 percent for the foundation getting-running phase, the write-up, the demo, and slippage" double counts M0 (getting-running) and M5 (write-up and demo), which are inside the 180.
* Change: section 2.3, replace the sentence with: "The staged plan totals 240 hours: 180 to reach all four differentiators plus evaluation (M0 to M5), and 60 for M6. About 60 hours of the 300 available stay unallocated as extra slippage." In the M6 row, either set hours to 120 (recommended, since weeks 19 to 30 include exams and defense preparation) or shorten the span to weeks 19 to 24.

**Major 4. Plan-gating scope is ambiguous between G2 and the M2 definition of done.**
* Where: G2 (section 3); M2 row (section 5).
* G2 says the plan is "approved before execution" for every run. M2 says "plan approval gates every run with page mutations". Whether read-only runs skip approval is a state-machine input, and the Plan Mode state machine is the first design surface named in the next steps.
* Change: pick one. Recommended, in M2: "plan approval gates every run; a plan with no page-mutating steps offers a one-tap approve". This keeps the state machine single-path and matches differentiator 1's wording.

### Nits

1. Section 1, "The only 'plan' in the code is `planRestore`" is imprecise. planElision (elision.ts:60), planCompaction (compaction.ts:334) and planFrames (capture.ts:145) also exist; none is a task plan, but an examiner who greps will find them. Replace with: "No pre-execution task plan exists. The only `plan*` functions are `planRestore` (worker restart recovery) and context-management internals (`planElision`, `planCompaction`, `planFrames`)."
2. D10 omits `pnpm test`. The foundation ships a large vitest suite; running it is nearly free and protects the untouched 56k-line base. Add "and `pnpm test` is green" to the gate sentence in D10.
3. Label collisions: majors M1 to M6 versus milestones M0 to M6, and nits N1 to N4 versus non-goals N1 to N8. No current cross-reference breaks, but the design doc will inherit the ambiguity. Relabel the section 2.1 findings (for example F1 to F6 and T1 to T4).
4. Section 5 staging header says "M0 to M2 is the thesis-carrying minimum" while the fast path paragraph includes a two-component registry (M4 content) and the plan-card estimate (M3 content) in the minimum. Reword the header to "M0 to M2 plus a minimal registry and estimate is the thesis-carrying minimum" or reword the fast path to call those items additions to the core.
5. D1 names `src/report-ui` as a new module while section 2.2 puts the registry render path in `src/side-panel`. Pick one home in the design doc (recommended: registry and components in `src/report-ui`, render hooks called from `src/side-panel`).
6. A5a: since no OpenUI code is imported, no NOTICE entry is required, but the report's related-work section and DERIVATION.md's inspiration notes should cite OpenUI (Apache-2.0) so the "what exactly did you take from it" question is answered in the artifacts, not only in the brief.
7. Viva preparation, no brief edit needed: the foundation's compaction prompt (compaction.ts:391) already instructs the model to copy values "with where each came from". Prepare the answer that this is a prompt convention inside compaction summaries, while the EA Browser evidence layer is a structured, queryable per-fact record with URL, capture time and an unsourced marker.

## 5. New additions (A5a, D9, D10)

No new blockers or majors from these three additions. A5a is consistent with A5, D5 and N7, and its factual characterization of OpenUI is reasonable. D9 is consistent with A7 and D7 and adds nothing contradictory. D10's two named commands exist in package.json; its only gap is the missing test run (Nit 2).

## 6. Bottom line

Apply the four major edits and the nits, then proceed to egm-draft starting from the Plan Mode state machine and the EvidenceRecord schema, as the brief's next steps already state. The brief's factual grounding in the checkout is strong: every file path, line reference and version checked was exact, with one wrong claim about where prices live.
