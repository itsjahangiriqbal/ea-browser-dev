// Evidence capture: turns one read-family tool result into a write-once record. The quote is the tool's own model
// rendering taken before the loop's result cap, so the record holds exactly what the model read, with the page's URL
// and revision and the loop's clock. Screenshot reads record their thumbnail reference as the artifact.
import type { Result } from '@src/browser-control';
import { EVIDENCE_EXCERPT_MAX, EVIDENCE_QUOTE_MAX, type EvidenceRecord, type EvidenceSummary } from './schema';
import { putEvidence } from './store';

export interface CaptureInput {
  conversationId: string;
  runId: string;
  toolCallId: string;
  toolName: string;
  /** The tool's full model rendering, before the loop's result cap. */
  text: string;
  result?: Result;
  image?: { thumb?: string };
  now: Date;
}

export function newEvidenceId(): string {
  return `ev-${crypto.randomUUID()}`;
}

/**
 * Captures one read as an evidence record and returns the panel's summary of it. Undefined when the result carries no
 * page (nothing to cite), when it failed, or when the read had no text and is not a screenshot. Never throws: a
 * capture failure must not fail the run.
 */
export async function captureEvidence(input: CaptureInput): Promise<EvidenceSummary | undefined> {
  try {
    const { result } = input;
    if (!result?.ok || !result.page) return undefined;
    const isShot = input.toolName === 'screenshot';
    const quote = input.text.slice(0, EVIDENCE_QUOTE_MAX);
    if (!isShot && !quote.trim()) return undefined;
    const record: EvidenceRecord = {
      id: newEvidenceId(),
      conversationId: input.conversationId,
      runId: input.runId,
      toolCallId: input.toolCallId,
      tool: input.toolName,
      quote,
      url: result.page.url,
      ...(result.page.title ? { title: result.page.title } : {}),
      capturedAt: input.now.toISOString(),
      pageRev: result.page.rev,
      artifact: isShot
        ? { kind: 'screenshot', ref: (input.image?.thumb ?? '').slice(0, 200_000) }
        : { kind: 'text', ref: '' },
    };
    if (!(await putEvidence(record))) return undefined;
    return {
      id: record.id,
      capturedAt: record.capturedAt,
      url: record.url,
      ...(record.title ? { title: record.title } : {}),
      excerpt: quote.slice(0, EVIDENCE_EXCERPT_MAX),
      artifact: record.artifact,
    };
  } catch (error) {
    console.error('[evidence] capture failed', error);
    return undefined;
  }
}

/**
 * The line appended to the model's copy of the result, so the model knows the read's evidence id and the citation
 * form. The citation marker is what the transcript renders as a chip.
 */
export function evidenceNote(summary: EvidenceSummary): string {
  return `[EA Browser note: this read is recorded as evidence ${summary.id}; when your final answer states a fact you took from it, cite it right after the fact as [ev:${summary.id}].]`;
}

/** The loop's capture callback, bound to one run; production wires it, tests omit it. */
export type EvidenceCaptureFn = (input: {
  toolCallId: string;
  toolName: string;
  kind: string;
  text: string;
  result?: Result;
  image?: { thumb?: string };
  now: Date;
}) => Promise<EvidenceSummary | undefined>;

/** The production callback: only read-family results are captured. */
export function loopEvidenceCapture(conversationId: string, runId: string): EvidenceCaptureFn {
  return async input => {
    if (input.kind !== 'read') return undefined;
    return captureEvidence({
      conversationId,
      runId,
      toolCallId: input.toolCallId,
      toolName: input.toolName,
      text: input.text,
      result: input.result,
      image: input.image,
      now: input.now,
    });
  };
}
