# Demo Runbook

The live demo, in the order that tells the story. Rehearse it once with the same pages; nothing here depends on luck.

## Setup (before the audience)

1. Chrome with EA Browser loaded unpacked from `dist/` (chrome://extensions, Developer mode, Load unpacked).
2. Settings → Providers: the provider key added, the model chosen. Settings → General: **Plan before acting** on.
3. The fixture pages or the demo pages open in a second window, ready.
4. The fixture model is NOT used in the demo; the demo runs on the real provider, so the cost estimate and the audit's token line are real.

## Act 1: the plan (about 40 seconds)

1. Type: "Compare the pricing on these two pages and give me a table."
2. The **PlanCard** opens: numbered steps, the estimate line under the title ("≈ N tokens · ≈ $0.00XX (approximate)"), and the "No page changes in this plan" hint when every step reads.
3. Edit one step's text live, to show the card is editable. Approve.
4. The run proceeds; the activity block shows the steps; **Recorded** chips appear on the reads.

## Act 2: the evidence (about 30 seconds)

1. When the answer lands, point at the **citation chips** beside the facts.
2. Expand one: the quote, the source URL, the exact capture time. "Every fact carries where it came from."
3. Say the line: "A fact the agent cannot trace is marked **Not verified** — it never guesses."

## Act 3: the audit (about 30 seconds)

1. Under the finished run, click **View audit**.
2. Walk the timeline: the task, the plan approval, each step, how every write was allowed, the ending with real token use.
3. Say the line: "The audit is assembled from records written before anything ran — not a story after the fact."

## Failure demos, on demand

- **Stop mid-run**: the run stops, the transcript says what happened, the audit records it.
- **A wrong plan**: Reject with a note; the plan re-drafts taking the note into account.
- **A malformed report**: the dev build's scripted model can emit one; the panel shows the answer text and never a broken table.

## Known limits to state before anyone finds them

- Full-page capture below the fold can render blank (a Chrome DevTools Protocol limitation).
- The estimate is an approximation; the audit's token line is the real number.
- Firefox is out of scope; Edge is inherited from the foundation.
