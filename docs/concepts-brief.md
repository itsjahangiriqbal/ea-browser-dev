# EA Browser: Concepts Brief

**Author:** Jahangir Iqbal
**Date:** 2026-11-03
**Mode:** BRAINSTORM (six-lens Goldfish review, deduplicated)
**Status:** Validated (see validation_report.md); ready for design drafting

**Reviewer Status**

| Lens | Reviewer | Status |
| --- | --- | --- |
| egm-design | UX and Design Critic Brainstormer | completed (run inline by the synthesizer; workflow execution unavailable in this session) |
| egm-codebase-details | Codebase Details Brainstormer | completed (grounded in files read from the checkout) |
| egm-zoom-out | Skeptical Architect Brainstormer | completed |
| egm-comprehension | Comprehension Brainstormer | completed |
| egm-implementation-readiness | Implementation Readiness Brainstormer | completed |
| egm-structural | Structural Brainstormer | completed |

All six lenses were analyzed against the local reference checkout at `E:\Uni project\_reference\nanobrowser` (nanobrowser 0.3.0, Apache-2.0). File references in this brief point at files that were actually read. No prototype of EA Browser exists yet, so schedule and cost statements are estimates.

---

## 1. Overview

EA Browser is a Final Year Project at The Islamia University of Bahawalpur, built solo by Jahangir Iqbal at roughly 10 hours per week across semesters 7 and 8. It is a Chrome browser agent: the user types a task in the side panel, reviews an editable numbered plan before any action runs, and receives results in which every extracted fact carries a source URL, the quoted text it came from, and the time it was captured. Facts that cannot be traced are marked as unsourced rather than guessed.

The implementation strategy is to reuse the Apache-2.0 licensed nanobrowser source as a documented, openly attributed foundation, and to build four from-scratch layers that define the novelty:

1. **Plan Mode:** a numbered plan, editable and approvable before execution, with Stop.
2. **Evidence layer:** fact-level provenance (claim, quote, URL, capture time); unsourced facts are marked, never invented.
3. **Registered-component generative UI:** final results render only through a checked component set whose props are validated before render.
4. **Pre-run cost estimate and plain-language audit log.**

Chrome first; Edge support is inherited from the foundation rather than built later; Firefox is out of scope. Development happens in a private dev repo; the public showcase repo is `github.com/itsjahangiriqbal/EA-Browser`, with derivation disclosed.

### What the foundation actually is (verified from the checkout)

The checkout is materially larger and more disciplined than the hypothesis assumed: 56,308 lines of TypeScript and TSX. Verified facts:

- **Stack:** WXT build, React 18.3.1, Vercel AI SDK `ai` 7.0.150 with `@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/openai` (plus more providers named in the README), zod 4.6.7, puppeteer-core 25.16.0, idb, vitest, react-markdown. Node 24 LTS and pnpm 10 (pinned via corepack) per the README.
- **Agent loop** (`src/agent/loop.ts`, 1108 lines): one model call per turn, an execution policy with `beforeToolCall` / `afterToolCall` hooks, verification debt (page actions whose outcome is not yet confirmed), guards that stop runaway runs, user handover for secrets and payments, steering messages mid-run, Stop through an AbortSignal, context management (elision, compaction, overflow recovery), a turn cap, and a final salvage call that forces an honest summary.
- **Audit trail already partly exists:** an `intent` record is written to disk before every tool dispatch (`src/agent/records.ts`), and `controller.audit()` records confirmations (`src/browser-control/core/controller.ts:220`, `:761`).
- **A per-action confirmation gate already exists** (`src/browser-control/core/interaction/gate.ts`): actions classified as submit, pay, delete, or upload wait for user approval in the side panel, with re-validation after the wait and site rules (Allow / Ask / Block). Secret fields, payments and access grants are handed to the user as USER_STEP handovers.
- **Action-effect evidence already exists** (`src/browser-control/core/interaction/evidence.ts`): a baseline before dispatch, a settle window polling for signals (navigation, dialog, new tab, downloads, network requests, mutations), postconditions, and receipts. This verifies whether *actions* took effect. It does not attach provenance to *extracted facts*.
- **Panel lifecycle is engineered for MV3:** `src/extension/journal.ts` gives every panel event a sequence number, keeps a bounded window in `storage.session`, and lets a reopened panel replay what it missed with `sinceSeq`. `src/extension/run-manager.ts` (1420 lines) has `restore()`, a watchdog, and a `pendingPrompt` handover pattern that already waits indefinitely across worker restarts for a user decision.
- **No task plan exists anywhere.** Plan-named code exists only as restart and context machinery: `planRestore` (worker restart recovery, `src/agent/restore.ts`), `planElision` (`elision.ts:60`), `planCompaction` (`compaction.ts:334`), and `planFrames` (`capture.ts:145`). None of these is a task plan. A pre-execution plan is genuinely absent, and the run start path (`run-manager.ts`, the `send` command around line 801) is a clean insertion point for it.
- **Results rendering today is plain Markdown** (`src/side-panel/Markdown.tsx`, react-markdown with rehype-sanitize). A validated component registry does not exist.
- **The README already claims Chrome and Edge support.** The hypothesis line "Edge later, nearly free" should be corrected: Edge support is inherited, not deferred work.

The consequence for framing: the foundation is not a bare chatbot with a DOM tool. It already asks permission per sensitive action and verifies action effects. EA Browser's novelty must be stated as the layer the foundation does not have: a plan artifact before execution, fact-level evidence provenance, schema-validated result rendering, and cost plus audit as first-class user-facing surfaces.

---

## 2. Analysis

### 2.1 Deduplicated findings by severity

**Blocker (would sink the claim or the project if ignored)**

- **B1. Novelty framing versus the existing confirmation gate.** Three lenses converged on this. The foundation already asks before submits, payments, deletions and uploads, and hands secrets to the user. If the report or viva claims "an agent that asks permission before acting" as the contribution, one demonstration of the base product falsifies it. The defensible claim is: the foundation confirms individual actions after the model decides them; EA Browser introduces a plan the user authors and approves *before the model acts at all*, plus fact-level provenance the foundation does not attempt. Recommendation: reword every differentiator in the report to this contrast, and be ready to demo the base behavior as the baseline.

- **B2. Plan approval must survive MV3 worker death and panel close.** The plan gate introduces a new kind of indefinite wait (the user reading and editing a plan), on top of an existing one (handover). If approval state lives only in memory, a worker recycle mid-review loses or orphans the plan. The codebase already solved this class of problem twice: the `pendingPrompt` handover record persisted in the run record, and the journal's `sinceSeq` reconnect. Decision: plan approval is persisted run state (a `PlanRecord` entry plus a run status), not an in-memory callback. This is a design rule, not a nice-to-have.

- **B3. Scope discipline on a 56k-line foundation.** At 10 hours per week, the real cost is understanding enough of the foundation to modify it safely. The browser-control subsystem (controller, probe, host with CDP and Puppeteer frame topology, redaction, URL policy, masking) is the deepest part and the least necessary to touch. Decision recorded in section 5: browser-control is treated as a black box. All four differentiators are implemented in `agent`, `extension`, `store`, `ui`, and `side-panel`. A rule that forbids changes inside `src/browser-control` and `entrypoints` (beyond branding) goes into the project plan and the report.

**Major (costs weeks or weakens the core claims)**

- **MJ1. Plan editability needs a narrow definition.** An editable plan can mean anything from "tweak one line" to "co-author the task". The agent honors the plan as context, not as a hard program. V1 scope: approve as-is, edit step text before approval, reject with a comment (which feeds the existing steering path for a re-plan). No per-step run/pause, no mid-run plan editing, no automatic re-planning loop. The audit log shows where the agent deviated from the plan, which is itself a reportable behavior.

- **MJ2. Evidence presentation density.** URL, quote and capture time per fact triples the visible result length. Design: each fact renders as a compact chip (claim plus short quote), expandable to show full quote, URL and exact capture time; the full report view groups facts by source. Capture time is stored at read time (the loop already threads `now()` through `LoopOptions`), never recomputed.

- **MJ3. Evidence capture timing and stability.** Element refs go stale by design in the foundation (a changed page invalidates the ref), so evidence must quote *text captured at read time*, keyed by `page.url` and `page.rev` (both already returned on every layer result), and must never re-read the page at render time. This makes the evidence layer a storage problem, not a live-DOM problem, which is the only version that is stable and honest.

- **MJ4. Cost exposure.** The loop is token-hungry by design (headers, outlines, screenshots for vision models, compaction). Mitigations already in the foundation: an 8,000 character result cap (`RESULT_CAP` in `loop.ts`), compaction, turn caps, and `estimate()` (characters over 4, times the provider's count factor). The pre-run cost estimate reuses this for the token side; prices come from a small static price table EA Browser maintains, since the foundation carries none (only OpenRouter reports per-request cost, after the request). The projection is an approximation: characters over 4, times the provider's count factor (for example anthropic 1.3). Operationally: run the plan-only step on a cheaper model, keep default turn caps during development, and measure cost per task as an evaluation metric rather than hiding it.

- **MJ5. The registry claim as written is false.** "Results rendered only through a checked component set" cannot hold for open-ended agent answers. The honest definition: a fixed set of React components; the `done` tool optionally carries a structured report payload; a zod schema validates the payload against the registry before render; anything invalid or unregistered falls back to Markdown, which remains a registered component itself. The value argument for the viva is consistency and validation (a price table cannot invent columns), not visual polish.

- **MJ6. What the university will want to see.** A working demo, an evaluation chapter with ground truth, and architecture documentation. The foundation ships the tools for the first two: `fixtures/server.mjs` serves local test pages and `pnpm autorun scenarios` runs browser tests headlessly, so deterministic ground-truth tasks are possible without flaky live sites. Recommendation: 10 deterministic fixture tasks plus 10 to 20 manually verified real-site tasks; metrics: evidence precision (does the quoted text appear on the captured page), plan adherence, task success, cost per task; baseline: the unmodified foundation running the same tasks.

**Nit**

- **NIT1.** Hide or leave untouched: voice input, whats-new, rating, memory. None of them serve the thesis; touching them only costs hours.
- **NIT2.** Onboarding needs no new work in V1; the welcome and options flows for provider keys already exist.
- **NIT3.** Rename only user-visible strings (`public/_locales`) in V1; keep internal module names stable to minimize the diff against upstream.
- **NIT4.** The test panel (`entrypoints/testpanel`, `open-test-panel` command) is a ready-made lab for evidence capture experiments on controlled pages.

### 2.2 Where each differentiator lands in the code

| Differentiator | Insertion points (read, verified) | New code needed |
| --- | --- | --- |
| Plan Mode | `run-manager.ts` `handle`/`send` before the loop starts; `store/types.ts` for a `PlanRecord` entry; `ui/protocol.ts` for panel events; a new `PlanCard.tsx` in `src/side-panel`; plan injected into the system prompt for the run | Plan-only LLM call, approval state machine, card UI, persistence. Rough scale 600 to 1,000 lines |
| Evidence layer | `records.ts` `toolResult` already stores the structured result beside the text the model saw; `page.url`, `page.rev`, `now()` all available; evidence attaches at read-family tool results (`snapshot`, `read`, `find`) | `EvidenceRecord` entry type, quote capture at read time, chip UI, unsourced marker in summaries. Rough scale 800 to 1,200 lines |
| Generative UI registry | `done` tool parameters (`src/agent/tools.ts` `DONE_TOOL`) gain an optional report payload; `src/side-panel/Markdown.tsx` / `Transcript.tsx` gain a registry render path; zod 4.6.7 is already a dependency | Registry, 3 to 4 components, schema validation, fallback. Rough scale 500 to 800 lines |
| Cost estimate + audit view | `loop.ts` `estimate()`, `store/types.ts` `Usage`, a new static price table in EA Browser (the foundation has no prices; only OpenRouter reports per-request cost, after the request), `intent` records and `controller.audit` entries for the audit content | Estimate shown on the plan card, plain-language projection view. Rough scale 300 to 500 lines |

Total new or modified code across the four layers lands around 2,200 to 3,500 lines, which is the plausible unit of work for the available hours only because the foundation runs untouched underneath it.

### 2.3 Feasibility arithmetic

Roughly 30 to 34 usable weeks from November 2026 to a typical mid-2027 defense at 10 hours per week gives about 300 to 340 hours. The staged plan in section 5 totals 240 hours: 180 to reach all four differentiators plus evaluation (M0 to M5) and 120 for M6, which spans exams and defense preparation. About 60 of the 300 available hours stay unallocated as extra slippage. The schedule holds only under the scope rules in section 5. The compress-as-fast-as-possible instruction is honored by a fast path: the thesis-carrying minimum is M0 through M2 plus the fast-path additions (a two-component registry and the estimate on the plan card); M3's audit view and M4's remaining components are staged after and can be trimmed without losing the argument.

---

## 3. Goals vs. Non-Goals

### Goals

1. G1. A working Chrome browser agent whose plan, execution and results a non-expert user can inspect, built on the attributed nanobrowser foundation.
2. G2. Plan Mode: an editable, numbered plan approved before execution, persisted across worker restarts, with Stop unchanged.
3. G3. Evidence layer: every extracted fact carries quote, URL and capture time captured at read time; unsourced facts are marked missing. A fact read from a screenshot carries the screenshot reference as its evidence artifact, or is marked unsourced; text quotes are captured only from text reads.
4. G4. Registered-component result rendering with zod-validated props and a Markdown fallback that is itself part of the registry.
5. G5. Pre-run cost estimate shown with the plan, and a plain-language audit view assembled from intent records, receipts and confirmation events.
6. G6. An evaluation chapter: ground-truth task suite, with/without-feature comparisons against the unmodified foundation, cost per task.
7. G7. Clean attribution: LICENSE retained, NOTICE and derivation documents, honest README disclosure, upstream and original work distinguishable in history.

### Non-Goals

1. N1. No Firefox, Safari, or non-Chromium browsers.
2. N2. No changes inside `src/browser-control` or the CDP/Puppeteer host layer; the browser control layer is consumed as-is. (Edge support is inherited, not built.)
3. N3. No Chrome Web Store publication; the demo loads unpacked.
4. N4. No server or backend of any kind; keys stay in the browser exactly as the foundation does it.
5. N5. No new agent capabilities: no voice work, no memory feature changes, no multi-agent orchestration, no mid-run automatic re-planning, no per-step pause-and-edit during execution in V1.
6. N6. No prompt-injection research claims; the foundation's stance is inherited and cited, not extended.
7. N7. No pursuit of visual polish in the generative UI beyond the component set's clarity; the argument is validation and consistency.
8. N8. No full internal renaming of the fork in V1; user-visible branding only.

---

## 4. Alternatives Weighed

**A1. Build the whole browser agent from scratch.** Rejected. 56,308 lines of hard-won correctness (actionability checks, intent-before-dispatch, settle windows, journal reconnect) cannot be reproduced in 300 hours by one student, and the result would be a less reliable demo. The supervisor permits attributed reuse; the honest-fork positioning is an asset at a university where peers white-label without disclosure.

**A2. Reuse the well-known classic nanobrowser architecture (older public version) instead of this refactored checkout.** Rejected. The local checkout is ahead of the classic design: it has the receipt and debt systems, the journal, the gate, and the policy hooks that EA Browser's layers need as attachment points. Building the same features on the older codebase would mean recreating those substrates first.

**A3. Implement Plan Mode as a first-turn tool inside the loop (the model proposes a plan as a tool call, execution pauses on it).** Rejected for V1. It entangles approval with the execution loop, muddies Stop semantics, and risks the model deviating from or re-proposing plans. A plan-only call before the run starts, with the approved plan injected as binding intent in the system prompt, is simpler to build, easier to persist, and easier to explain in the viva. Deviations are then measurable against the plan, which feeds the audit story.

**A4. Make the evidence layer re-verify quotes at render time against the live page.** Rejected. Pages change; re-reading at render would produce both false mismatches and missed pages, and it drags the browser-control layer into the render path, violating N2. Evidence is captured and stored immutably at read time with URL and `page.rev`.

**A5. Full generative UI: many components, dynamic composition, OpenUI-style generation of new components at run time.** Rejected for the timeline. Cut to a fixed registry of 3 to 4 components with validated props and Markdown fallback. The thesis point (validated, trustworthy rendering) survives the cut; dynamic component generation does not fit 10 hours per week and would put unvalidated HTML-adjacent output into the panel.

**A5a. OpenUI integration, clarified per author request.** OpenUI's code is not imported and no "OpenUI skill" is installed. OpenUI (Apache-2.0) is a Python web research prototype; pulling it into a Chrome extension side panel would add a second runtime, a Python backend, and a second build system with zero thesis value. What EA Browser harvests is OpenUI's pattern: a registered component set whose props are schema-validated before render. The report cites OpenUI as the design inspiration for that pattern; the implementation is the project's own, in TypeScript, inside the registry described in D5. DERIVATION.md and the report's related-work section cite OpenUI (Apache-2.0) so the "what exactly was taken" question is answered in the artifacts.

**A5a correction (2026-11-04, author surfaced openui.com):** the relevant project is a different one: the Thesys OpenUI standard (MIT, `thesysdev/openui`, `@openuidev/react-lang`), an open generative-UI spec rendered from the author's own components. The design adopts it for report rendering (design doc section 5.4) while keeping the zod validation gate, the registered component set, and the Markdown fallback. The no-import rule now applies to the CLI scaffold, the design-system library, the paid Gateway, and the unrelated W&B prototype.

**A6. Keep the four differentiators but reorder to Plan Mode first.** Rejected. The evidence layer carries the thesis (provenance is the academic argument) and is independent of the run gate; Plan Mode carries the demo. Evidence first means the evaluation suite can be built and run early on a stable substrate, and Plan Mode lands on top of a feature already demonstrated end to end.

**A7. Public repo mirrors the private dev repo from day one.** Rejected in favor of a clean public history: one clearly labeled upstream import commit of the Apache-2.0 source, then original work as subsequent commits, with NOTICE, retained LICENSE, a derivation document, and a README disclosure section. This keeps the derivation honest and legible without exporting months of private iteration noise.

---

## 5. Key Decisions & Staging for Next Steps

### Key decisions carried forward

1. **D1. Reuse the foundation wholesale.** Agent loop, browser-control, llm, store, ui, extension glue and entrypoints are consumed as-is. All new work lives in `agent`, `extension`, `store`, `ui`, `side-panel` plus new `src/plan`, `src/evidence`, `src/audit`, and `src/report-ui` modules (`src/report-ui` holds the registry components; `src/side-panel` hosts the render hooks that call into it). No changes inside `src/browser-control`.
2. **D2. Novelty restated precisely.** The contribution is a governance and provenance layer on a browser agent: plan-before-execute as an editable artifact, fact-level evidence provenance, schema-validated result rendering, and cost plus audit as user-facing surfaces. Per-action confirmation is described as inherited from the foundation and used as the evaluation baseline. Viva note: the foundation's compaction prompt (`compaction.ts:391`) already asks the model to copy values "with where each came from"; that is a prompt convention inside compaction summaries, while EA Browser's evidence layer is a structured, queryable per-fact record with URL, capture time and an unsourced marker.
3. **D3. Plan gate is persisted run state** (PlanRecord plus run status), modeled on the existing `pendingPrompt` handover and journal reconnect patterns; the approved plan is injected into the system prompt as binding intent; deviations are logged, not prevented.
4. **D4. Evidence is immutable at capture time:** `{claim, quote, url, capturedAt, page.rev, toolCallId}` stored when the read happens; unsourced facts marked missing; no live re-verification at render. A fact read from a screenshot carries the screenshot reference as its evidence artifact, or is marked unsourced.
5. **D5. Registry is small and honest:** 3 to 4 components (fact list, table, steps, summary) with zod validation and Markdown fallback inside the registry.
6. **D6. Edge claim corrected:** Edge is inherited from the foundation and verified once, not scheduled as a work item.
7. **D7. Attribution package:** LICENSE retained, NOTICE.md crediting nanobrowser and its acknowledged dependencies (Puppeteer, Vercel AI SDK, WXT, Browser Use), DERIVATION.md documenting reused versus original subsystems, README disclosure, one upstream import commit plus original commits.
8. **D8. Evaluation design:** fixture-based deterministic ground truth (via the foundation's fixtures and autorun harness) plus manually verified real-site tasks; baseline is the unmodified foundation; metrics are evidence precision, plan adherence, task success, cost per task.
9. **D9. History and identity discipline:** the git identity is set to Jahangir Iqbal before the first commit; the private dev repo stays private; the public repo receives one labeled upstream import commit followed by original-work commits (per A7), so reused and original code stay distinguishable at any point in history.
10. **D10. Quality gates per milestone:** a milestone is done only when `pnpm build`, `pnpm type-check` and `pnpm test` are green, the feature demos live in Chrome on a real task, and the matching docs (DERIVATION.md, report section) are updated in the same pass. No long-lived branches and no carrying half-working code across milestones. Visual polish effort is confined to the demo surfaces (PlanCard, evidence chips, audit view) so "beautiful" never turns into scope creep.

### Staging (10 hours per week; the fast path below defines the thesis-carrying minimum)

| Milestone | Weeks | Hours | Definition of done |
| --- | --- | --- | --- |
| M0 Foundation runs | 1 to 2 | 20 | Node 24 + pnpm 10 via corepack on Windows; `pnpm build` green; unpacked extension loaded in Chrome; one real task completes end to end; LICENSE kept; NOTICE.md and DERIVATION.md committed; attribution decision D7 applied to repo history |
| M1 Evidence layer | 3 to 5 | 30 | EvidenceRecord attached to read-family results with quote, URL, capture time, rev; chips in the panel; unsourced marker, including screenshot-derived facts (screenshot reference as artifact or unsourced); 10 fixture ground-truth tasks running against `fixtures/server.mjs` |
| M2 Plan Mode | 6 to 9 | 40 | Plan-only call, editable numbered PlanCard, approve / edit / reject-with-note, persisted across worker restart, plan in system prompt, progress markers, Stop unchanged; plan approval gates every run, and a plan with no page-mutating steps offers a one-tap approve |
| M3 Estimate + audit | 10 to 11 | 20 | Token-and-price estimate shown on the plan card before approval; plain-language audit view from intent records, receipts and confirmation events |
| M4 Generative UI registry | 12 to 14 | 30 | Registry with 4 components, zod-validated payload on `done`, Markdown fallback; invalid payloads visibly degrade, never break |
| M5 Evaluation + write-up | 15 to 18 | 40 | 20 to 30 ground-truth tasks executed; with/without comparisons vs the base product; cost table; evaluation and architecture chapters drafted; demo video recorded |
| M6 Buffer and defense | 19 to 30 | 120 | Slippage absorption, viva rehearsal, Edge verification (inherited), final polish |

**Fast path if the schedule compresses:** M0, M1, M2 with a two-component registry and the estimate on the plan card is the minimum award-credible scope. M3's audit view and M4's remaining components are the first cuts.

### Immediate next steps

1. Run the next EGM stage (`egm-draft`) on this brief to produce the design document, starting from the Plan Mode state machine and the EvidenceRecord schema, which are the two contract surfaces everything else depends on.
2. Before writing any EA Browser code, complete M0 end to end, including the attribution files, so the fork starts from a running, honestly documented base.
3. Capture the reframed novelty statement (D2) verbatim into the report skeleton and the viva outline, so the claim and the demo never drift apart.
