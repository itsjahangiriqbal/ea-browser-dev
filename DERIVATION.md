# Derivation

This document maps every subsystem of EA Browser to its origin. It exists so that reused and original work can be told apart at any point in the project's history. The first commit in this repository is the labeled upstream import of nanobrowser 0.3.0; everything EA Browser adds is a separate commit on top.

## Inherited as-is (nanobrowser 0.3.0, Apache-2.0)

| Subsystem | Path | Notes |
| --- | --- | --- |
| Browser control layer | `src/browser-control/` | Controller, probe, CDP and Puppeteer host, action gate, action-effect evidence. Consumed as a black box; no EA Browser changes inside it. |
| Agent loop | `src/agent/loop.ts` | Execution policy, verification debt, compaction, Stop. Modified at defined touch points only (see below). |
| Extension glue | `src/extension/` | Run manager, journal, prompt broker, model resolution. Modified at defined touch points only. |
| LLM layer | `src/llm/` | Multi-provider streaming via the Vercel AI SDK. |
| Store | `src/store/` | IndexedDB (NanoDB), conversations, run records. Extended with a version bump and new stores. |
| UI substrate | `src/ui/` | Protocol, i18n, design tokens (`nb-*`), locales. Extended. |
| Side panel | `src/side-panel/`, `entrypoints/sidepanel/` | Panel shell, transcript, cards, activity rows. Extended with new surfaces. |
| Fixtures and tests | `fixtures/`, `src/**/__tests__/` | Local test pages, autorun harness, vitest suites. |

## Original EA Browser work (shipped)

| Module | Path | Status | Purpose |
| --- | --- | --- | --- |
| Plan Mode | `src/plan/` | shipped | Numbered, editable plan approved before execution; persisted run state; static price table. |
| Evidence layer | `src/evidence/` | shipped | Write-once fact provenance (quote, URL, capture time, page revision, tool call link) captured from read-family results. |
| Audit view | `src/audit/` | shipped | Plain-language per-run timeline assembled from intent records, receipts, confirmations, deviations, and usage. |
| Report registry | `src/report-ui/` | shipped | JSON component payload validated against a registered set (FactList, Table, Choices, Summary) with a visible fallback. |
| Memory and Skills | `src/store/memory.ts`, `src/ui/shortcuts.tsx` | shipped | Bounded local notes with word-overlap retrieval; ready-made and user-saved `/` steps. |
| Watchers | `src/watchers/` | shipped | Manual and scheduled page checks with alerts and evidence records. |
| Multi-tab sources | `src/store/sources.ts`, `src/ui/sources.tsx` | shipped | Chosen tabs labelled in the prompt and under the answer. |

## Defined touch points (modifications to inherited files)

`src/agent/loop.ts`, `src/agent/records.ts`, `src/agent/tools.ts`, `src/agent/restore.ts`, `src/extension/run-manager.ts`, `src/extension/journal.ts`, `src/extension/prompt-broker.ts`, `src/store/db.ts`, `src/store/conversations.ts`, `src/store/types.ts`, `src/store/settings.ts`, `src/ui/protocol.ts`, `src/ui/locales/en.json`, `src/side-panel/Transcript.tsx`, `src/side-panel/Markdown.tsx`, `public/_locales/` (branding strings). No dependency was added: report rendering uses the project's own registry.

## Inherited internal identifiers (not user-visible)

Four strings inside the shipped bundle still read "nanobrowser", and they stay on purpose:

1. The IndexedDB database name in `src/store/db.ts` (renaming it would break the store versioning for no user benefit).
2. The probe context name `nanobrowser-probe` in the untouched browser-control host layer.
3. and 4. Two migration fingerprints in `src/extension/upgrade.ts` (the old version's seeded promotional prompts, including its X handle): they are matched byte-exact to recognize and skip the old version's seeded prompts when a user imports old data. Changing them would break that matching.

No user interface, notification, page title, export, or agent prompt contains the old name; the tab-group titles, context-menu fallback and model-visible boundary label were rebranded. This is verifiable by searching the built output.

## References

- NOTICE.md (licenses and credits)
- `docs/designs/ea-browser.md` (the approved design)
- Upstream README preserved at `docs/UPSTREAM-README.md`
