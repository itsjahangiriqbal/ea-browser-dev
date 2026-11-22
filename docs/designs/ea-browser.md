# EA Browser: A Governance and Provenance Layer for a Browser Agent

*   **Author:** Jahangir Iqbal
*   **Status:** Approved (finalized 2026-11-04; build started)
*   **Date:** 2026-11-04

--------------------------------------------------------------------------------

## Overview

EA Browser is a Chrome browser agent for the author's Final Year Project at The Islamia University of Bahawalpur. It is built on the Apache-2.0 licensed nanobrowser source as a documented, openly attributed foundation, and adds four from-scratch layers that the foundation does not have:

1.  **Plan Mode:** a numbered, editable plan that the user approves before any action runs.
2.  **Evidence layer:** every extracted fact carries its quoted source text, the page URL, and the capture time. Facts with no source are marked missing, never guessed.
3.  **Registered-component report UI:** final results render only through a fixed set of React components whose props are validated with zod before render, with sanitized Markdown as the registered fallback.
4.  **Cost estimate and audit view:** an approximate token-and-price estimate shown with the plan before approval, and a plain-language audit view assembled from the run's records.

The project's thesis is a governance and provenance layer: the foundation confirms individual sensitive actions after the model decides them; EA Browser lets the user author and approve a plan before the model acts at all, and proves where every reported fact came from.

## The Problem

Browser agents already exist, including paid products (Claude in Chrome, ChatGPT Atlas) and open source (nanobrowser, the foundation of this project). All of them share four gaps from the user's point of view:

*   **No plan to check first.** The agent decides steps and executes them one by one. The user can approve or refuse individual sensitive actions after the fact, but never sees or edits the whole intended course of action before it starts.
*   **Answers with no per-fact provenance.** Results arrive as chat text. When the agent reports a price, a date, or a specification, nothing ties that specific claim to the page text it came from, so the user must re-check everything by hand. The foundation verifies whether *actions* took effect (receipts, settle windows); it attaches no provenance to *extracted facts*.
*   **Unvalidated result rendering.** Model output is rendered as generic Markdown. Nothing stops a malformed table or an invented column from being shown to the user as if it were a proper result.
*   **No cost visibility and no readable audit.** Token spend is invisible before a run, and the audit records that exist (intent records, confirmation events) have no plain-language surface a non-expert can read.

For the university context, the problem is also an opportunity: peers submit white-labeled forks with the derivation hidden. EA Browser takes the opposite position: the foundation is disclosed and attributed (LICENSE retained, NOTICE.md, DERIVATION.md, one labeled upstream import commit), and the value of the project is concentrated in the four layers above, which are demonstrably absent from the foundation. The context: one student, roughly 10 hours per week, Chrome first, compressed schedule, with an award-level bar for polish and a working evaluation chapter.

## Goals

*   **G1.** A working Chrome browser agent whose plan, execution, and results a non-expert user can inspect, built on the attributed nanobrowser foundation.
*   **G2.** Plan Mode: an editable, numbered plan approved before execution, persisted across MV3 worker restarts and panel closes, with Stop unchanged. A plan with no page-mutating steps offers a one-tap approve.
*   **G3.** Evidence layer: every extracted fact carries quote, URL, and capture time captured at read time; unsourced facts are marked missing. A fact read from a screenshot carries the screenshot reference as its evidence artifact, or is marked unsourced; text quotes are captured only from text reads.
*   **G4.** Registered-component result rendering with zod-validated props and a Markdown fallback that is itself part of the registry. Invalid payloads visibly degrade, never break.
*   **G5.** Pre-run cost estimate shown with the plan (approximation: characters over 4, times the provider's count factor, with prices from a small static table EA Browser maintains), and a plain-language audit view assembled from intent records, receipts, and confirmation events.
*   **G6.** An evaluation chapter: a ground-truth task suite (deterministic fixture tasks plus manually verified real-site tasks), with and without-feature comparisons against the unmodified foundation, and cost per task.
*   **G7.** Clean attribution: LICENSE retained, NOTICE.md and DERIVATION.md, honest README disclosure, upstream and original work distinguishable in git history.

## Non-Goals

*   **N1.** No Firefox, Safari, or non-Chromium browsers.
*   **N2.** No changes inside `src/browser-control` or the CDP/Puppeteer host layer; the browser control layer is consumed as-is. (Edge support is inherited from the foundation, verified once.)
*   **N3.** No Chrome Web Store publication; the demo loads unpacked.
*   **N4.** No server or backend of any kind; keys stay in the browser exactly as the foundation does it.
*   **N5.** No new agent capabilities: no voice work, no memory feature changes, no multi-agent orchestration, no mid-run automatic re-planning, no per-step pause-and-edit during execution in V1.
*   **N6.** No prompt-injection research claims; the foundation's stance is inherited and cited, not extended.
*   **N7.** No pursuit of visual polish in the report UI beyond the component set's clarity; the argument is validation and consistency.
*   **N8.** No full internal renaming of the fork in V1; user-visible branding only (`public/_locales`).

## Open Questions

None open. The four questions from the Overview pass were resolved during the Technical Plan pass:

*   **Q1 (plan-call model):** Option B, a per-plan model picker defaulting to the run model, provisionally per MJ4 guidance (section 5.2).
*   **Q2 (evidence storage):** IndexedDB via the foundation's `idb` dependency; decided on volume, quota, and worker-death grounds (section 5.3).
*   **Q3 (price table):** a small static, version-stamped TypeScript table; missing models show a token-only estimate with an explicit "price unavailable" state (section 5.5).
*   **Q4 (plan streaming):** the plan-only call streams progressively into the PlanCard during DRAFTING (section 5.2).

## Critical User Journeys (CUJs)

### CUJ 1: Plan, approve, execute a research task

*   **Given**: The user has configured a provider key and opened the side panel on any page.
*   **When**: The user types a task ("find the tuition fee for X university's CS program") and the agent produces a numbered plan.
*   **Then**: The plan appears as an editable PlanCard before any page action. The user edits a step, approves, and watches progress markers against the approved plan. Stop aborts cleanly at any point. The audit view later shows the steps taken and any deviations from the plan.

### CUJ 2: A result where every fact is checkable

*   **When**: The task completes and the agent reports facts (a fee, a deadline, a requirement).
*   **Then**: Each fact renders as a compact chip with a short quote; expanding it shows the full quote, the source URL, and the exact capture time. Clicking the URL opens the source page. Facts the agent could not trace are visibly marked unsourced. A screenshot-derived fact carries the screenshot as its artifact.

### CUJ 3: A malformed model report cannot break the panel

*   **When**: The model's `done` payload contains a report that violates the registry schema (a table with invented columns, an unknown component name).
*   **Then**: The zod validation rejects the payload, the affected part renders as sanitized Markdown (a registered fallback), and the panel never crashes or renders unregistered markup.

### CUJ 4: A plan survives a worker restart

*   **Given**: A plan is awaiting approval (or a run is mid-execution under an approved plan) and Chrome recycles the MV3 service worker, or the user closes and reopens the panel.
*   **When**: The panel reconnects.
*   **Then**: The pending plan (or run state under the approved plan) is restored from persisted run state and the journal replay; nothing is lost or orphaned.

## Technical Plan (Architecture)

### 5.1 System shape

Everything new sits above the foundation. The browser-control subsystem is consumed untouched (N2). The four layers attach at the points the brief verified:

```text
+--------------------------------------------------------------+
|  SIDE PANEL (React, src/side-panel)                          |
|  PlanCard | EvidenceChip | ReportRenderer | AuditView        |
+-----------------|--------------------------------------------+
                  | ui/protocol.ts events (extended)
+-----------------v--------------------------------------------+
|  EXTENSION GLUE (src/extension)                              |
|  run-manager: #send path now starts with a plan-only call    |
|  journal: seq events replayed with sinceSeq on reconnect     |
+-----------------|--------------------------------------------+
                  |
+-----------------v------------------+    +-------------------+
|  AGENT CORE (src/agent)            |    | NEW MODULES       |
|  loop.ts (system prompt gains the  |--->| src/plan/         |
|  approved plan as binding intent;  |    | src/evidence/     |
|  DONE_TOOL gains report payload)   |    | src/audit/        |
+-----------------|------------------+    | src/report-ui/    |
                  |                       +-------------------+
+-----------------v--------------------------------------------+
|  BROWSER CONTROL (src/browser-control)  -- UNTOUCHED         |
|  controller, probe, host (CDP + Puppeteer), gate, evidence   |
+--------------------------------------------------------------+
```

### 5.2 Plan Mode state machine

Plan approval is persisted run state (D3) and reuses the foundation's existing wait-for-user machinery: a new `plan` kind on the PromptBroker's `OpenPrompt` union, so Stop withdrawal, snapshot inclusion, and pendingPrompt persistence come without new infrastructure. Edits travel as one new panel command. The state machine, with all Stop paths:

```text
                  plan-only LLM call (streams)
  [Task] ---> DRAFTING -------------------------> AWAITING_APPROVAL
                |    |                                |             |
                |    | Stop                           | Stop        | approve / edit step /
                |    v                                v             | remove step / new message
                |  STOPPED (draft discarded)       STOPPED          | reject with note
                | (call fails)                    (wait cancelled)   v
                v                                                APPROVED --> EXECUTING --> COMPLETED
              FAILED (retry offer)                                  |               |
                                                                    |               +--> STOPPED
                                                                    v
                                                              REJECTED (note re-enters DRAFTING)
```

*   **Approval mechanism (pinned):** the `plan` prompt kind on the existing PromptBroker (`src/extension/prompt-broker.ts`); PlanCard renders from prompt data; the snapshot `prompts` array carries it automatically; Stop withdraws it automatically. Step edits and remove travel as one new `plan.edit` command.
*   **Persistence:** a `PlanRecord` (new entry type in `src/store/types.ts`) holds `{ runId, steps[], status, edits, createdAt, approvedAt, planModelId }`. Every transition is written to the database before it takes effect, so a worker recycle during `AWAITING_APPROVAL` reopens the approval from the persisted record.
*   **Restore contract (worker death, in `src/agent/restore.ts`):** `AWAITING_APPROVAL` restores as awaiting with the approval reopened from the persisted PlanRecord, never as interrupted; `DRAFTING` restores to `FAILED` with a retry offer; `EXECUTING` keeps the existing interrupted machinery and re-injects the binding intent on the continue path (`#continue`/`#launch`), not only on `#send`.
*   **Snapshot over journal:** journal events serve live updates only (the journal window is bounded at 300 events). The `snapshot` event and `snapshot()` in run-manager carry the current PlanRecord, the draft-so-far, and the open approval prompt, mirroring the existing `streaming` field, so a reopened panel is always correct regardless of journal reach.
*   **Plan call plumbing (named):** the plan-only call runs in the worker via `streamTurn` (`src/llm/stream.ts`) with the model resolved by the existing `resolveModel` (`src/extension/models.ts`); structured steps come from a plan tool definition with `toolChoice` required; the picked plan model id persists on the PlanRecord (Q1 resolution); the plan call's token usage is added to the run's usage record so cost per task stays honest.
*   **Editing (MJ1 scope):** approve as-is; edit step text; remove a step; reject with a note, which re-enters `DRAFTING` with the note included in the new plan prompt. No mid-run editing, no add or reorder in V1.
*   **Steering interaction (pinned):** a message typed during `AWAITING_APPROVAL` re-enters `DRAFTING` with the message appended to the task, because the plan must reflect it; messages during `EXECUTING` use the existing steering path unchanged.
*   **Binding intent:** on approval, the plan text is injected into the run's system prompt as the agreed course of action. The agent cites, in its narration, the step number it is working on, and reports deviations at run end. Deviations are logged as persisted deviation records, never prevented (D3).
*   **Progress markers (no panel-side heuristics):** markers come only from the agent's cited step numbers; uncited tool activity renders as neutral activity rows in the existing Activity grammar; deviation badges are computed once at run end from the agent's deviation report. A false deviation badge during the live demo is the single most likely on-stage failure, and this rule exists to prevent it.
*   **Gating (Major 4 resolution):** every run is gated by plan approval. A plan containing no page-mutating steps offers a one-tap approve on the PlanCard.
*   **RunStatus mapping:** `DRAFTING` and `AWAITING_APPROVAL` are active run states; awaiting approval behaves like the foundation's `awaiting_user` (new `status.*` keys in `src/ui/locales/en.json`).
*   **Waiting choreography:** the seconds between sending the task and the first streamed step show the drafting skeleton with the existing Activity elapsed timer; the estimate slot shows "estimating..." while the plan streams; on Approve the buttons collapse, an "Approved" chip appears, and progress markers arm.

**PlanCard visual state matrix** (mounted inside the run block above the Activity rows; uses the foundation's Cards Frame grammar: rounded 2xl, 2px border with colored accent bar, shadow-pop; every color from the `nb-*` token set so dark mode works):

| State | Card shows | Buttons |
| --- | --- | --- |
| Drafting | streaming skeleton of steps plus the Activity elapsed timer; estimate slot reads "estimating..." | Approve and Reject disabled; Stop enabled |
| Awaiting approval | full numbered plan, editable step text boxes, remove control per step, cost estimate (or the token-only line when the model has no price data) | Approve (also Ctrl+Enter when focused), Reject with note, Stop |
| Approved | "Approved" chip; steps locked; markers armed | none; card collapses to a header row |
| Executing | locked plan with per-step progress markers; deviations hidden until run end | Stop |
| Completed | final markers; "All steps followed." when clean, otherwise deviation lines | View audit, Copy |
| Stopped | steps in their last state with a "Stopped" chip | Retry |
| Failed | error line; draft discarded | Retry |

*   **Q1 (resolved provisionally):** Option B, the per-plan model picker on the PlanCard defaulting to the run model. It contains Option A as its default, and the brief's MJ4 guidance calls for a cheaper plan step. The author can revert to Option A at final review by removing the picker; the PlanRecord field and plumbing are unchanged.

### 5.3 Evidence layer

**EvidenceRecord schema (zod, in `src/evidence/schema.ts`), write-once and immutable:**

```text
EvidenceRecord = {
  id: string          // uuid, immutable once written
  runId: string
  quote: string       // text captured at read time, never re-read (D4)
  url: string         // page.url at capture
  capturedAt: number  // now() at capture, never recomputed
  pageRev: number     // page.rev at capture
  toolCallId: string  // links to the intent record
  artifact: { kind: "text" | "screenshot", ref: string }
}
```

*   **No mutable fields:** the earlier draft's `claim` and `stepIndex` fields are removed. Citation is a separate list on the report payload (the model cites evidence ids when it reports), so the record is never mutated after capture, and step attribution comes from the agent's cited step numbers in section 5.2 rather than from capture time.
*   **Capture path:** every read-family tool result (`snapshot`, `read`, `find`, and `screenshot`) produces a candidate record at result time. Screenshot artifacts store the screenshot blob reference; text quotes are captured only from text reads (Major 2 resolution).
*   **Citation transport:** evidence ids are appended to the result *text the model receives* (the model never reads stored structured results), and the report payload carries `{ evidenceIds: [...] }`. A cited claim whose id cannot be resolved renders as **"Not verified"** with the tooltip "The agent reported this without a quote to check it against."
*   **Storage:** IndexedDB through the foundation's NanoDB (`src/store/db.ts`): a new evidence object store, `DB_VERSION` bumped 1 to 2 with a hand-written upgrade step. Cascade cleanup is wired into both `deleteConversation` and `deleteEverything` in `src/store/conversations.ts`; the run record carries the conversation id so the runId-to-conversation mapping survives deletion passes.
*   **Transport to the panel:** the panel never reads IndexedDB itself (the protocol's stated rule). One protocol event carries the run's evidence records together with the report and is replayed from the snapshot on reconnect.
*   **Presentation (MJ2, 300 px width):** chips clamp quotes to two lines with the full text on expand; screenshot artifacts render through the existing `ToolRow.thumbnail` pattern; the zero-facts state reads "No facts needed checking for this task."

### 5.4 Report registry (generative UI)

*   **Wire format (revised 2026-11-04 at the author's direction):** the model's final report is emitted as an **OpenUI Lang** spec, the open standard for generative UI maintained by Thesys (MIT, [thesysdev/openui](https://github.com/thesysdev/openui)). The `done` payload shape is pinned: `{ format: "openui-lang", spec: string }`.
*   **Implementation note (2026-11-22, closes the disclosure gap):** the shipped build uses EA Browser's own compact JSON component payload validated by `gateReport` (`src/report-ui/schema.ts`), with no `@openuidev/react-lang` dependency. The registered-component *idea* is credited to OpenUI; the wire format, component set and validation gate are original work. README and NOTICE now say so. Adopting the OpenUI Lang runtime remains an optional future refinement, not a shipped claim.
*   **Validation gate (pinned order, this is the thesis):** parse the Lang text first, then validate the parsed component tree against a zod schema limited to the registered component set, with an 8,000 character spec cap. `Markdown` is itself a registered component and the fallback: any invalid, unregistered, or oversized payload degrades to sanitized Markdown visibly, never breaks (MJ5 resolution). A price table cannot invent columns, no matter what the model emits.
*   **Mandatory payload:** when the registry is enabled, `done` always carries a report payload. The flagship evidence demo cannot depend on the model choosing to emit a spec; the fallback path exists precisely so that a mandatory payload is safe.
*   **Render replacement:** a validated payload suppresses the plain-text render of that reply; the panel swaps the report in place when the stream ends, so the answer never appears twice and never flashes between two renders. Evidence chips inside the Markdown fallback path are wired through a link and citation component override in `src/side-panel/Markdown.tsx` (react-markdown component map).
*   **Render path:** `@openuidev/react-lang` interprets the spec at runtime inside the side panel, mapped to EA Browser's own registered components (V1 registry per D5: `FactList`, `Table`, `Steps`, `Summary`). Their design-system library, CLI scaffold, and paid Gateway are not used.
*   **Teaching the model the grammar:** the `done` tool description is generated from the registry's component definitions (the react-lang library ships prompt generation for exactly this), so the model always emits against the current registry.
*   **Tokens and width:** all report-ui components use only the foundation's `nb-*` token classes (dark mode via the existing `.dark` palette), sans typography is declared for chip and badge chrome inside the transcript's serif answer block, and `Table` reuses the existing `nb-table-frame` scroll wrapper for the 300 px panel.
*   **Why the standard helps the thesis:** following an open standard instead of a private format is defensible in the viva ("compatible with the OpenUI ecosystem, rendered only through our governed component set"); OpenUI Lang's token efficiency (roughly half the tokens of JSON-based formats per their published benchmark) directly reduces report cost, which feeds the cost-per-task metric (G6); and a deterministic spec-to-render path is straightforward to unit test.
*   **Components live in `src/report-ui/`;** render hooks are called from `src/side-panel` (D1 resolution). OpenUI's MIT license is credited in NOTICE.md.
*   **M4 precondition:** verify `@openuidev/react-lang`'s zod peer dependency against the foundation's zod 4.6.7 before adding the dependency; if they conflict, pin an adapter shim or fall back to the homegrown registry, whose gate design is unchanged either way.

### 5.5 Cost estimate and audit view

*   **Token side:** reuses the foundation's `estimate()` (characters over 4, times the provider's count factor) over the task plus the drafted plan.
*   **Price side:** a small static, version-stamped TypeScript table in `src/plan/prices.ts` mapping provider and model to input and output price per million tokens. The foundation has no price data; OpenRouter's per-request cost arrives only after the request. A model missing from the table shows the token estimate with the exact string "Token estimate only. No price data for this model yet." rather than a fabricated number.
*   **The estimate is labeled an approximation** on the PlanCard, and measured actual cost per task is an evaluation metric (G6), which closes the honesty loop.
*   **Audit view:** assembles, per run, a plain-language timeline from existing durable records only: intent records (before every dispatch), receipts and confirmation events (from the gate), persisted deviation records (section 5.2; deviations must be a new `EntryBody` type in `src/store/types.ts` because journal events are ephemeral session storage), and usage records. Read-only render; no new instrumentation in the foundation (D2).
*   **Placement:** the audit view renders as an expandable card at run end in the transcript, with a "View audit" affordance; no header navigation is added.
*   **States:** no records reads "No audit events for this run."; a clean run shows the positive confirmation "All steps followed." (absence of badges must not read as broken); rows are single-line with an expand affordance at the panel's 300 px width.
*   **Lexicon (product copy, defined once in `src/ui/locales/en.json`):** "Not verified" (unsourced fact), "The agent took a different path" (deviation), "Token estimate only. No price data for this model yet." (missing price), "All steps followed." (clean run). No component contains a hardcoded user-visible string; every string is a typed key, and worker-side notices follow the foundation's `notice.*` convention.

### 5.6 New and modified files (summary; full enumeration in Detailed Implementation)

*   **New modules:** `src/plan/` (state machine, service, prices), `src/evidence/` (schema, capture, store), `src/audit/` (assembly), `src/report-ui/` (registry plus four components).
*   **Modified touch points:** `src/extension/run-manager.ts` (plan call before the loop), `src/store/types.ts` (`PlanRecord`, evidence and audit entry types), `src/ui/protocol.ts` (panel events), `src/agent/loop.ts` (binding-intent prompt injection), `src/agent/tools.ts` (report payload on `done`), `src/side-panel/` (PlanCard, chips, registry render hook, AuditView).
*   **Untouched:** all of `src/browser-control` and `entrypoints/` beyond branding strings (N2, N8).

### 5.7 Persistence and handover contract

This section exists because the first review pass found the plan's persistence story referenced machinery it never named. These are the substrate rules every milestone inherits:

*   **Three substrate files join the modified list:** `src/store/db.ts` (new evidence object store, `DB_VERSION` 1 to 2 with a hand-written upgrade step), `src/store/conversations.ts` (cascade cleanup of evidence and deviation records in both delete functions), and `src/agent/restore.ts` (plan-aware restore transitions: awaiting approval reopens, drafting fails with retry, executing keeps interrupted machinery with binding-intent re-injection on continue).
*   **Approval is a PromptBroker prompt kind, not a custom channel:** Stop withdrawal, snapshot inclusion, and persistence are inherited behaviors; the PlanCard is a view over broker data.
*   **Snapshot is the source of truth on reconnect:** the snapshot event carries the PlanRecord, draft-so-far, open approval prompt, and the run's evidence records; journal plan events are live-update only.
*   **Feature flags:** named flags in `src/store/settings.ts` (`planGate`, `evidence`, `reportRegistry`, `auditView`) under the existing settings storage. `planGate` off means runs proceed without approval while evidence, report, and audit stay on; every differentiator is individually killable without touching the foundation (NFR rollout promise).
*   **Deviation records are durable:** a new `EntryBody` deviation type in `src/store/types.ts`; the audit view reads durable records only.

## Alternatives Considered

### Alternative A: Build the whole browser agent from scratch

*   **Pros**: A pure "everything is mine" story; no attribution work; no upstream divergence to manage.
*   **Cons**: 56,308 lines of hard-won correctness (actionability checks, intent-before-dispatch, settle windows, journal reconnect) cannot be reproduced in roughly 300 hours by one student; the demo would be less reliable than the foundation it replaces.
*   **Reason for Rejection**: Rejected by author: the supervisor permits attributed reuse, the honest-fork positioning is an asset at a university where peers white-label without disclosure, and the four differentiator layers are the thesis, not the plumbing underneath them.

### Alternative B: Reuse the classic, widely documented nanobrowser architecture instead of the current refactored checkout

*   **Pros**: Far more third-party tutorials and blog posts to lean on; the classic design is simpler to explain.
*   **Cons**: The current checkout is ahead of the classic design: it has the receipt and verification-debt systems, the journal, the confirmation gate, and the policy hooks that EA Browser's layers attach to. Building on the older codebase would mean recreating those substrates first.
*   **Reason for Rejection**: Rejected by author: the newer foundation provides the exact attachment points (records, journal, gate, hooks) that the plan, evidence, audit, and registry layers need.

### Alternative C: Implement Plan Mode as a first-turn tool inside the agent loop

*   **Pros**: No new pre-run phase; the plan is just a tool call the model makes; less new state.
*   **Cons**: Entangles approval with the execution loop; muddies Stop semantics; risks the model re-proposing or ignoring plans mid-run; harder to persist as a distinct artifact.
*   **Reason for Rejection**: Rejected by author: a plan-only call before the run starts, with the approved plan injected as binding intent in the system prompt, is simpler to build, easier to persist, and easier to defend in the viva; deviations then become measurable, which feeds the audit story.

### Alternative D: Re-verify evidence quotes against the live page at render time

*   **Pros**: Evidence would always reflect the page's current state; no storage needed.
*   **Cons**: Pages change; re-reading produces false mismatches and missed pages; drags the browser-control layer into the render path, violating the black-box rule.
*   **Reason for Rejection**: Rejected by author: evidence is captured and stored immutably at read time with URL and page revision; honesty at capture beats freshness at render.

### Alternative E: Full generative UI with dynamic component generation (OpenUI style)

*   **Pros**: Impressive demos; unlimited result layouts; closer to the research frontier.
*   **Cons**: Does not fit 10 hours per week; puts unvalidated, HTML-adjacent model output into the panel; the validation argument (the actual thesis point) is lost.
*   **Reason for Rejection**: Rejected by author: cut to a fixed registry of four components with validated props and a registered Markdown fallback; the trust argument survives the cut, dynamic generation does not.

### Alternative F: Adopt OpenUI wholesale (CLI scaffold, design system, Gateway) or build the report format from scratch

*   **Pros of wholesale adoption**: fastest path to a rich UI; their design system and demo tooling come ready; the Gateway would repair invalid streaming specs.
*   **Cons of wholesale adoption**: the CLI scaffolds standalone web apps, not extension side panels; their design system would override EA Browser's panel look; the Gateway is a paid hosted proxy, useless for a local-only, no-server project (N4); the validation gate, which is the thesis, would be someone else's code.
*   **Cons of building the spec format from scratch**: reinvents a published standard; larger token cost than OpenUI Lang (their benchmark: 52 to 67% fewer tokens than JSON-based formats); weaker viva story than "we implement an open standard with our own governance layer."
*   **Reason for Rejection**: Rejected by author: adopt the middle path. Use the MIT-licensed `@openuidev/react-lang` interpreter and the OpenUI Lang wire format (credited in NOTICE.md), keep EA Browser's own registered components, zod validation gate, and Markdown fallback. The earlier version of this alternative rejected importing the unrelated W&B Python prototype; the Thesys standard is a different project and is adopted for rendering only.

### Alternative G: Order the milestones Plan Mode first, evidence layer second

*   **Pros**: The flashiest demo feature lands first; earlier visible progress for supervisors.
*   **Cons**: The evidence layer carries the academic argument (provenance) and is independent of the run gate; deferring it delays the evaluation suite, which needs evidence to have anything to measure.
*   **Reason for Rejection**: Rejected by author: evidence first means the ground-truth task suite runs early on a stable substrate, and Plan Mode lands on top of a feature already demonstrated end to end.

### Alternative H: Mirror everything to the public repo from day one

*   **Pros**: Maximum transparency; no history surgery later; simpler backup story.
*   **Cons**: Months of private iteration noise, dead ends, and prompt-key mishaps become the public first impression.
*   **Reason for Rejection**: Rejected by author: the public repo receives one clearly labeled upstream import commit of the Apache-2.0 source followed by original-work commits, with NOTICE, the retained LICENSE, a derivation document, and a README disclosure; derivation stays honest and legible without exporting the mess.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Privacy:** unchanged from the foundation: keys and task data stay in the browser; no central server; page content goes only to the model provider the user picks. Evidence records add no new outbound data path.
*   **Performance and latency:** the plan-only call adds one model round trip before execution; the evidence layer adds storage writes at read time (bounded, per run); the registry adds one zod validation pass per report payload. Token overhead of the evidence instructions in prompts is measured as part of cost per task (G6).
*   **Reliability:** plan approval state is persisted run state, never in-memory (D3). All quality gates per milestone: `pnpm build`, `pnpm type-check`, `pnpm test` green, feature demonstrated live (D10).
*   **Rollout and rollback:** each differentiator lands as a coherent commit series on the private dev repo; the public repo receives the labeled upstream import plus original-work commits (D7, D9). Any layer can be feature-flagged off at the panel level without touching the foundation.

--------------------------------------------------------------------------------

### Additional Resources

*   `concepts_brief.md` in the project root (validated concept, D1 to D10 decisions)
*   `validation_report.md` in the project root (independent validation pass)
*   Foundation reference checkout: `E:\Uni project\_reference\nanobrowser` (nanobrowser 0.3.0, Apache-2.0)
*   Upstream project: https://github.com/nanobrowser/nanobrowser
*   OpenUI standard (report rendering, MIT, credited): https://github.com/thesysdev/openui and https://openui.com

### Future Improvements

*   **Mid-run plan editing and per-step approval** (post-V1; requires the persisted plan state machine from M2 as its substrate).
*   **A fifth registry component** (comparison layout) if the evaluation shows a recurring table-shaped result that the table component renders poorly.
*   **Live price refresh** for the static price table via OpenRouter's provider-reported costs, as a post-V1 refinement.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Ordering follows the brief's milestones (M0 to M5). Every entry lists the file, whether it is created or modified, and what changes and why. No file outside this list is touched. In particular, nothing inside `src/browser-control/` is modified (N2).

### Target Files to Create/Modify

**M0: foundation runs, attribution, branding**

1.  `NOTICE.md` (Create)
    *   **Type / Scope:** attribution document at repo root.
    *   **Proposed Changes:** credit nanobrowser (Apache-2.0) as the foundation, OpenUI by Thesys (MIT) as the report-rendering standard, and the foundation's acknowledged dependencies (Puppeteer, Vercel AI SDK, WXT, Browser Use). Required for honest derivation (D7, G7).
2.  `DERIVATION.md` (Create)
    *   **Type / Scope:** derivation document at repo root.
    *   **Proposed Changes:** a table mapping every subsystem to "reused from foundation" or "original EA Browser work", with the four new modules and all modified touch points listed. This is the file an examiner reads first.
3.  `README.md` (Create, at the private repo; public repo version written later)
    *   **Type / Scope:** project README.
    *   **Proposed Changes:** disclosure section (foundation, license, what is original), build and load-unpacked instructions, feature overview with the four differentiators.
4.  `package.json` (Modify)
    *   **Type / Scope:** build configuration.
    *   **Proposed Changes:** name and description updated to EA Browser; dependencies unchanged in M0. Later entries below add one dependency.
5.  `public/_locales/*/messages.json` (Modify)
    *   **Type / Scope:** user-visible branding strings.
    *   **Proposed Changes:** product name and user-facing strings become EA Browser. Internal module names are not renamed (N8, NIT3), which keeps the diff against upstream legible.

**M1: evidence layer**

6.  `src/evidence/schema.ts` (Create)
    *   **Type / Scope:** TypeScript module, zod schemas.
    *   **Proposed Changes:** `EvidenceRecord` schema exactly as specified in section 5.3 (id, runId, quote, url, capturedAt, pageRev, toolCallId, artifact kind text or screenshot; no mutable fields), plus the citation list schema used by the report payload when referencing evidence ids. Write-once semantics enforced at the type level.
7.  `src/evidence/store.ts` (Create)
    *   **Type / Scope:** TypeScript module, IndexedDB access via the existing `idb` dependency.
    *   **Proposed Changes:** write-once evidence records keyed by runId; query by runId for the panel and the audit view; a bounded cleanup on run deletion. Chosen over `chrome.storage` for volume, quota, and worker-death survival (Q2 resolution).
8.  `src/evidence/capture.ts` (Create)
    *   **Type / Scope:** TypeScript module, capture logic.
    *   **Proposed Changes:** builds an `EvidenceRecord` from each read-family tool result (snapshot, read, find, and screenshot): quote text, page URL and revision, capture time from the loop's `now()`, tool call id, artifact kind (text, or screenshot blob reference). Never re-reads the page (D4, MJ3).
9.  `src/agent/loop.ts` (Modify)
    *   **Type / Scope:** agent core loop (1,108 lines).
    *   **Proposed Changes:** three additions, none touching the execution policy: (a) an `afterToolCall`-path hook that invokes evidence capture for read-family results; (b) evidence ids appended to the result *text the model receives* (the model never reads stored structured results), which is what makes citation possible; (c) a system-prompt addendum stating the citation discipline (cite evidence ids for claims; unsourced claims will be marked "Not verified"), the step-citation rule (narrate the plan step number being worked on), and, in M2, the approved plan as binding intent (D3).
10. `src/agent/records.ts` (Modify)
    *   **Type / Scope:** run record types and writers.
    *   **Proposed Changes:** tool-result records gain an `evidenceIds` field referencing the evidence store. This is what makes citation auditable.
11. `src/side-panel/EvidenceChip.tsx` (Create)
    *   **Type / Scope:** React component.
    *   **Proposed Changes:** compact chip rendering claim plus short quote; expanded state shows the full quote, source URL, and exact capture time, with a link to the page (MJ2 resolution). Unsourced claims render with a visible unsourced marker; screenshot-derived claims render their artifact reference.
12. `src/side-panel/Transcript.tsx` (Modify)
    *   **Type / Scope:** side-panel transcript rendering.
    *   **Proposed Changes:** render evidence chips where read results and cited claims appear; wire the unsourced marker into summaries.

**M2: Plan Mode**

13. `src/plan/types.ts` (Create)
    *   **Type / Scope:** TypeScript types and the state machine definition.
    *   **Proposed Changes:** `PlanStep`, `PlanRecord`, and the status union (`drafting`, `awaitingApproval`, `approved`, `rejected`, `executing`, `completed`, `stopped`, `failed`) with the legal transitions from section 5.2. Editing scope per MJ1: step text edits before approval, reject with note; no mid-run editing.
14. `src/plan/service.ts` (Create)
    *   **Type / Scope:** TypeScript module, plan phase orchestration.
    *   **Proposed Changes:** runs the plan-only LLM call through the existing `llm` layer with progressive streaming into the panel (Q4 resolution); persists every status transition before it takes effect (a `PlanRecord` write, then the effect), modeled on the foundation's `pendingPrompt` handover so approval survives worker death and panel close (B2, D3); hands the approved plan to the run.
15. `src/plan/prompt.ts` (Create)
    *   **Type / Scope:** TypeScript module, prompt builders.
    *   **Proposed Changes:** the plan-drafting prompt (task in, numbered steps out, page-mutation flags per step) and the binding-intent block builder that injects the approved plan into the run's system prompt.
16. `src/extension/run-manager.ts` (Modify)
    *   **Type / Scope:** run lifecycle manager (1,420 lines).
    *   **Proposed Changes:** the `send` command path (around line 801) gains the plan phase before loop start: create PlanRecord, stream the draft, wait for approval as persisted state with reconnection via the existing journal patterns, then start the loop with the binding-intent prompt. Reject-with-note routes into the existing steering path for a re-plan. Stop semantics unchanged.
17. `src/extension/journal.ts` (Modify)
    *   **Type / Scope:** panel event journal.
    *   **Proposed Changes:** plan lifecycle events (drafted, awaiting, approved, edited, rejected, step progress, deviations) are journaled with sequence numbers so a reopened panel replays the full plan state via `sinceSeq`.
18. `src/ui/protocol.ts` (Modify)
    *   **Type / Scope:** panel protocol event types.
    *   **Proposed Changes:** typed events for plan states, plan edits, approval actions, progress markers, deviation badges, evidence citations, and audit updates.
19. `src/side-panel/PlanCard.tsx` (Create)
    *   **Type / Scope:** React component, the demo centerpiece.
    *   **Proposed Changes:** editable numbered plan card: approve, edit step text, reject with note; one-tap approve when the plan contains no page-mutating steps (Major 4 resolution); live progress markers against the approved plan; deviation badges; per-plan model picker for the plan step (Q1, Option B) and the cost estimate slot (M3).
20. `src/store/types.ts` (Modify)
    *   **Type / Scope:** canonical store types.
    *   **Proposed Changes:** PlanRecord and evidence index references added to the run record shape, so run state persists them across worker restarts exactly like existing run data.

**M3: cost estimate and audit view**

21. `src/plan/prices.ts` (Create)
    *   **Type / Scope:** TypeScript module, static data plus helper.
    *   **Proposed Changes:** version-stamped static price table (provider and model to input and output price per million tokens); estimate helper combining the loop's token `estimate()` with the table; missing model returns the token estimate with an explicit "price unavailable for this model" state, never a fabricated number (Q3, MJ4).
22. `src/audit/assemble.ts` (Create)
    *   **Type / Scope:** TypeScript module, read-only assembly.
    *   **Proposed Changes:** builds a per-run plain-language timeline from existing records only: intent records (written before every dispatch), receipts and confirmation events from the gate, plan deviations from M2, usage records. No new instrumentation in the foundation (D2).
23. `src/side-panel/AuditView.tsx` (Create)
    *   **Type / Scope:** React component.
    *   **Proposed Changes:** read-only timeline view of the assembled audit: what ran, what was confirmed, what deviated from the plan, what it cost.

**M4: report registry via OpenUI Lang**

24. `package.json` (Modify, second pass)
    *   **Proposed Changes:** add `@openuidev/react-lang` (MIT) as the single new dependency. Their design-system library, CLI, and Gateway are not added.
25. `src/report-ui/registry.ts` (Create)
    *   **Type / Scope:** TypeScript module, the governance gate.
    *   **Proposed Changes:** registers EA Browser's components with the OpenUI Lang interpreter; a zod schema restricts the accepted spec to registered components with validated props and a size cap; any invalid, unregistered, or oversized payload routes to the Markdown fallback, which is itself registered (D5, MJ5).
26. `src/report-ui/components/FactList.tsx`, `Table.tsx`, `Steps.tsx`, `Summary.tsx` (Create, four files)
    *   **Type / Scope:** React components.
    *   **Proposed Changes:** the V1 registry set. FactList renders claims wired to EvidenceChips; Table renders strict-column tables; Steps renders the executed plan with markers; Summary renders the closing text. Props validated before render; no raw HTML paths.
27. `src/agent/tools.ts` (Modify)
    *   **Type / Scope:** agent tool definitions (`DONE_TOOL`).
    *   **Proposed Changes:** `done` gains an optional report payload carrying an OpenUI Lang spec; the tool description instructs the model on the allowed components and on citing evidence ids.
28. `src/side-panel/ReportRenderer.tsx` (Create)
    *   **Type / Scope:** React component, render hook.
    *   **Proposed Changes:** validates the spec through the registry gate, renders via the OpenUI Lang interpreter with EA Browser's components, degrades visibly to sanitized Markdown on any failure. Called from `Transcript.tsx`.
29. `src/side-panel/Transcript.tsx` (Modify, second pass)
    *   **Proposed Changes:** route `done` payloads through `ReportRenderer` instead of plain Markdown.

**M5: evaluation**

30. `fixtures/ea-tasks/` (Create, directory with ten task definitions)
    *   **Type / Scope:** deterministic ground-truth task suite.
    *   **Proposed Changes:** ten tasks against the foundation's local fixture pages (`fixtures/server.mjs`) with known-correct answers, enabling evidence-precision measurement without live-site flakness (MJ6, D8).
31. `fixtures/ea-autorun.mjs` (Create)
    *   **Type / Scope:** evaluation driver script.
    *   **Proposed Changes:** runs each task against (a) the unmodified foundation and (b) EA Browser, with a plan-gate auto-approve flag so unattended evaluation never blocks at the approval card; collects evidence precision (does each quoted string appear on the captured page at that revision, defined over text quotes; screenshot artifacts are excluded from the precision number and reported separately), plan adherence (deviation count), task success, and cost per task; writes a results table.
32. `src/evidence/schema.test.ts`, `src/evidence/store.test.ts`, `src/plan/service.test.ts`, `src/report-ui/registry.test.ts`, `src/audit/assemble.test.ts` (Create, five test files)
    *   **Type / Scope:** vitest unit tests, colocated.
    *   **Proposed Changes:** schema round-trips and write-once enforcement; store persistence with a fake IndexedDB; every state-machine transition including illegal ones; registry gate acceptance and fallback cases (malformed spec, unknown component, oversized payload); audit assembly from synthetic records.
33. `docs/evaluation.md` (Create)
    *   **Type / Scope:** report chapter source.
    *   **Proposed Changes:** results tables from the autorun driver, with and without-feature comparisons against the baseline, cost per task, and the ten manually verified real-site tasks (D8).
34. `docs/architecture.md` (Create)
    *   **Type / Scope:** report chapter source.
    *   **Proposed Changes:** the architecture from this document plus the DERIVATION table, written for the university report.

**Addenda (entries 35 to 42, added by the implementation-readiness pass; each closes a gap the first file list missed)**

35. `src/store/db.ts` (Modify, M1)
    *   **Proposed Changes:** new evidence object store in the NanoDB interface, `DB_VERSION` bumped 1 to 2 with a hand-written upgrade step, per sections 5.3 and 5.7. Without this entry the evidence store has no home.
36. `src/store/conversations.ts` (Modify, M1)
    *   **Proposed Changes:** cascade cleanup of evidence and deviation records inside `deleteConversation` and `deleteEverything`, which enumerate stores explicitly; orphaned evidence after a conversation delete would otherwise accumulate.
37. `src/extension/prompt-broker.ts` (Modify, M2)
    *   **Proposed Changes:** new `plan` prompt kind on the `OpenPrompt` union; approval, step edit, and step remove flow through the broker so Stop withdrawal, snapshot inclusion, and persistence are inherited (section 5.2, pinned mechanism).
38. `src/agent/restore.ts` (Modify, M2)
    *   **Proposed Changes:** plan-aware restore transitions: `AWAITING_APPROVAL` reopens the approval from the persisted PlanRecord; `DRAFTING` fails with a retry offer; `EXECUTING` keeps interrupted machinery and re-injects binding intent on the continue path (sections 5.2 and 5.7). Without this, a worker death mid-approval interrupts the run and CUJ4 fails.
39. `src/ui/locales/en.json` (Modify, M1 to M4)
    *   **Proposed Changes:** typed keys for every new user-visible string: plan states and `status.*` keys, chip labels, the lexicon defined in section 5.5, audit lines, estimate lines. English-only V1 decision; the zh catalogues stay unchanged. No new component may contain a hardcoded user-visible string; worker-side notices follow the `notice.*` convention.
40. `src/store/settings.ts` (Modify, M2)
    *   **Proposed Changes:** feature flags (`planGate`, `evidence`, `reportRegistry`, `auditView`) with defaults under the existing settings storage, per section 5.7; each differentiator individually killable.
41. `src/side-panel/Markdown.tsx` (Modify, M4)
    *   **Proposed Changes:** react-markdown component override (link and citation map) so evidence chips render inside the Markdown fallback path, not only inside registry components.
42. `docs/demo-runbook.md` (Create, M5)
    *   **Proposed Changes:** one-page viva runbook: how to trigger CUJ3 on demand through the dev-only malformed-spec replay control in `ReportRenderer` (a live model cannot be trusted to produce one), the exact `chrome://serviceworker-internals` steps and expected on-screen recovery for CUJ4, and the fast plan model to pick for the demo.

### Verification Plan

*   **Compilation/Build:** `pnpm build` and `pnpm type-check` green at every milestone (D10).
*   **Unit Tests:** `pnpm test` green; the five new suites above; the foundation's existing vitest suites pass, updated only where their module legitimately changed (loop, records, restore, journal), with every other module untouched, which is how the black-box rule (N2) is proven.
*   **Static Analysis & Linting:** `pnpm lint` green.
*   **E2E/Integration:** unpacked extension loaded in Chrome; the ten fixture tasks run through `fixtures/ea-autorun.mjs` with the auto-approve flag against both baseline and EA Browser; CUJ1 and CUJ2 demonstrated manually; CUJ3 demonstrated on demand via the dev-only malformed-spec replay control; CUJ4 demonstrated by forcing a service-worker recycle while a plan awaits approval, following `docs/demo-runbook.md`; every milestone's demo gate includes a dark-mode screenshot of PlanCard, EvidenceChip, ReportRenderer, and AuditView against the `nb-*` token palette.
*   **Metrics:** evidence precision (text quotes; screenshot artifacts reported separately), plan adherence (deviation count), task success, cost per task; baseline is the unmodified foundation on the same tasks (D8).

--------------------------------------------------------------------------------

## Finalization Notes (2026-11-04)

*   **Reconciliation against the brief:** one recorded divergence. The brief's D4 EvidenceRecord includes a `claim` field set later, when the model cites the record; the design removes it because a later-set field contradicts the write-once rule the same decision establishes, and replaces it with a citation list carried on the report payload. The design's version governs; the brief's D4 text is superseded on that point only. Every other brief decision (D1 to D10, A5a) carries into this design unchanged.
*   **Quality passes applied:** the six-lens Goldfish brainstorm, the independent validation pass, the design-critique pass (UI states, tokens, demo choreography), and the implementation-readiness pass (persistence and handover contract 5.7, PlanCard state matrix, file list addenda 35 to 42, verification amendments).
*   **Authorization:** the author approved the final draft with "good to go" on 2026-11-04 for build milestone M0 onward.

*Drafted with EGM*
