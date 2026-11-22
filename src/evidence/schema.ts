// The evidence record: the provenance of what the agent read. One record per read-family tool result, written once at
// capture time, never rewritten, and never re-read from the live page. The panel draws summaries; the store keeps
// records; M4's report payload and the audit view cite records by id.
import { z } from 'zod';

/** A read's quote is capped, so one page cannot bloat the store or the panel. */
export const EVIDENCE_QUOTE_MAX = 4_000;
/** What a chip shows before it is expanded. */
export const EVIDENCE_EXCERPT_MAX = 300;

export const EvidenceArtifactSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), ref: z.string().max(200) }),
  z.object({ kind: z.literal('screenshot'), ref: z.string().max(200_000) }),
]);
export type EvidenceArtifact = z.infer<typeof EvidenceArtifactSchema>;

export const EvidenceRecordSchema = z.object({
  id: z.string().regex(/^ev-[a-z0-9-]{6,64}$/),
  conversationId: z.string().min(1),
  runId: z.string().min(1),
  /** The text the model read, as the tool rendered it for the model, capped at EVIDENCE_QUOTE_MAX. */
  quote: z.string().max(EVIDENCE_QUOTE_MAX),
  url: z.string(),
  title: z.string().max(300).optional(),
  /** ISO timestamp of the capture, taken from the loop's clock and never recomputed. */
  capturedAt: z.string(),
  pageRev: z.number().int().nonnegative(),
  toolCallId: z.string(),
  tool: z.string(),
  artifact: EvidenceArtifactSchema,
});
export type EvidenceRecord = z.infer<typeof EvidenceRecordSchema>;

/** What the panel draws for one recorded read: the summary, small by design. */
export const EvidenceSummarySchema = z.object({
  id: z.string(),
  capturedAt: z.string(),
  url: z.string().optional(),
  title: z.string().optional(),
  excerpt: z.string().max(EVIDENCE_EXCERPT_MAX).optional(),
  /** A screenshot read keeps its thumbnail here so the panel can show what was actually seen. */
  artifact: z
    .object({ kind: z.literal('text') })
    .or(z.object({ kind: z.literal('screenshot'), ref: z.string() }))
    .optional(),
});
export type EvidenceSummary = z.infer<typeof EvidenceSummarySchema>;
