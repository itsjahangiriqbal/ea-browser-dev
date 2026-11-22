# EA Browser — Architecture (plain-language chapter)

This chapter explains how EA Browser is put together, in words a student, a professor, or an office worker can follow. Every technical term is explained the first time it is used. The short version: **the browser does the clicking, the model does the thinking, and a set of small original modules make sure you agreed to the plan and can check every answer.**

## 1. The idea in one paragraph

A browser agent is a program that can use a web page the way a person does: read it, click, type, and move between tabs. The difficulty is not making it act — it is making its behaviour understandable and checkable. EA Browser adds four things to a working agent: you see and approve a **plan** before anything happens; each fact in the answer carries the **exact words it came from**, the page, and the time; results are drawn only from a small set of **checked layouts**; and a finished run can be opened as a plain-language **audit**. All of it stays inside your browser; there is no server and no account.

## 2. The layers

Think of the extension as four floors of a building. Each floor only talks to the floor next to it.

```
+------------------------------------------------------------+
|  SIDE PANEL — what you see                                 |
|  Plan card | source chips | result cards | audit timeline   |
+-----------------------------|------------------------------+
                              | one typed message channel
+-----------------------------v------------------------------+
|  EXTENSION WIRING — the reception desk                     |
|  starts/stops runs, remembers open questions, replays events|
+-----------------------------|------------------------------+
                              |
+-----------------------------v------------------------------+
|  AGENT CORE — the thinking                                 |
|  reads the plan, calls the model, records what happened     |
+-----------------------------|------------------------------+
                              |
+-----------------------------v------------------------------+
|  BROWSER CONTROL — the hands                               |
|  observes pages, clicks by handle, checks what changed      |
+------------------------------------------------------------+
```

The bottom floor is the **foundation** (nanobrowser 0.3.0, Apache-2.0). It was imported as one clearly labelled commit and is credited in `NOTICE.md` and `DERIVATION.md`. EA Browser does not change it. The three floors above, plus the new modules, are original work.

## 3. What each part does

**Browser control (the hands).** It looks at a page and produces a list of elements the agent is allowed to address. Each element gets a short reference that is valid only for the page version the agent actually saw. If the page changes, the reference fails closed — the agent gets an error instead of clicking the wrong button. Before a consequential action (submit, send, delete, upload, payment, secret, or page script) it asks a person. This floor contains no model; it is deterministic.

**Agent core (the thinking).** One loop per conversation. It receives your task and the approved plan, asks the chosen model what to do next, and calls the browser control floor through a small set of tools. Every tool call is written to a record *before* it is sent, so a crash cannot erase the trail. The loop also handles long pages by shortening old context, and stops cleanly when you press Stop.

**Extension wiring (the reception desk).** It owns the life of a run: start, pause for your approval, continue, stop, restore after Chrome restarts its background worker. It keeps a short "journal" of events so a panel you closed can be redrawn correctly when you reopen it.

**Side panel (what you see).** A view only. It never reads the stored data directly; it draws what the worker sends and sends your clicks back as typed commands. That is why a broken model answer cannot corrupt a conversation.

## 4. The four original layers

1. **Plan Mode** (`src/plan/`). Before acting, one short model call writes a numbered list of steps. You can edit the words, remove a step, or reject with a note and get a new draft. Approval is saved as run state, so killing the background worker does not lose it. The approved list is injected into the agent's instructions as the agreed course of action. If the agent departs from it, the departure is recorded, not silently hidden.

2. **Evidence** (`src/evidence/`). Every time the agent reads text or takes a screenshot, a write-once record is stored: the quoted words (or the image reference), the page address, the page version, and the exact capture time. The model is told to cite these records. A cited claim shows a small chip you can expand; a claim with no resolvable record is labelled **"Not verified"**. Nothing is guessed to fill a gap.

3. **Validated result cards** (`src/report-ui/`). A finished answer may carry a structured report: a fact list, a table, steps, choices, or a summary. Before anything is drawn, a schema check verifies the component name and every value, including a limit on rows, cells, and text length. If any check fails, the structured part is dropped and the plain answer — which is always present — remains. This is the same "registered component" idea published by OpenUI (MIT), but the component set, the check, and the wire format are EA Browser's own; no OpenUI runtime is used.

4. **Cost and audit** (`src/plan/prices.ts`, `src/audit/`). Before approval the plan card shows an *approximate* token and price figure. It is a projection, not a bill: the token side is characters divided by four with a per-provider factor, and prices come from a small table the project maintains. Models without a price row show "Token estimate only" instead of an invented number. After the run, the audit assembles a plain timeline from records that were written as things happened: the task, the approval, each step, how writes were allowed, and the real token use.

A fifth module, **Watchers** (`src/watchers/`), checks a page when asked, hashes its text, and records a source-linked note when it changes. Scheduled checks and alerts are built on the same store.

## 5. One run, step by step

1. You type a task in the panel. The panel sends one typed command to the worker.
2. (If the switch is on) the worker asks the model for a short plan and shows it to you. Nothing has touched a page yet.
3. You approve. The approval is written down, then the loop starts with the plan as binding intent.
4. The loop asks the model for the next action. The action is recorded, checked against your permission settings, and sent to browser control.
5. Browser control acts and reports three separate things: the input was sent, the page reacted, and the expected state was reached. Reads create evidence records.
6. Your panel updates after each event. You can Stop at any time.
7. The answer arrives. Source chips, result cards (if any), and the audit are drawn from the records — not invented at render time.

## 6. Privacy and storage

API keys and settings live in the browser's local storage, under their own key; they are never exported or logged. Conversations and evidence live in IndexedDB in the browser. Page text goes only to the model provider you chose. There is no EA Browser server. Anonymous product analytics (a daily count and usage counts, no identifier) can be turned off in Settings. The local-only switch, when enabled, uses a model on your own machine so page content does not leave it.

## 7. Rollout switches

Each differentiator can be turned off independently in Settings, without changing the foundation:

| Setting | Turning it off does |
|---|---|
| Plan before acting | Runs start without an approval step |
| Show where facts came from | Citation chips are hidden; the answer text stays |
| Use checked result cards | Structured cards are hidden; the answer text stays |
| Show what happened | The audit card is hidden; records are still kept |

## 8. How we know it works

The project has three levels of checking:

- **Unit tests** (Vitest, 832 passing at the last verified baseline) cover the modules in isolation, including the report gate and plan validation.
- **Browser checks** (the `autorun` harness) drive real Chrome against local fixture pages and verify plan approval, evidence, reports, screenshots, restart recovery, and more.
- **Evaluation** compares the full product with the unmodified foundation on the same tasks, measuring source accuracy, plan adherence, task success, and cost per task.

Every push and pull request runs formatting, lint, type checking, unit tests, and a production build. Browser checks and checks that call real models are run by hand before a release.

## 9. Known limits, stated plainly

- Very long full-page screenshots can come out blank below the fold; this is a Chrome DevTools Protocol limit.
- The price on the plan card is an estimate; the audit shows the real token use.
- Evidence is frozen at the moment of reading. If a page changes later, the chip still shows what was on the page when it was read — that is deliberate.
- Chrome and Edge only; Firefox and Safari are out of scope.
- Reports use the small registered set of cards. A layout outside that set is treated as invalid on purpose.

## 10. Glossary

**Agent** — the program that decides the next action. **Model** — the AI service that answers questions about what to do. **Tool** — one allowed action, such as read, click, or navigate. **Ref** — a short name for an element on the page version the agent saw. **Record** — a note written to storage before an action happens. **Receipt** — the proof that an action had the expected effect. **Journal** — a short list of events that lets a reopened panel catch up. **Worker restart** — Chrome stopping and restarting the extension's background script; the saved records make this invisible to you. **Schema check** — a rule that says which shapes of result are allowed, so a malformed one is dropped instead of shown.
