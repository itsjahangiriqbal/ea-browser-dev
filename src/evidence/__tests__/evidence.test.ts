import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Result } from '@src/browser-control';
import { deleteConversation } from '@src/store/conversations';
import { closeDb } from '@src/store/db';
import { captureEvidence, evidenceNote, newEvidenceId } from '../capture';
import { EVIDENCE_QUOTE_MAX, EvidenceRecordSchema } from '../schema';
import { countEvidence, evidenceById, evidenceForConversation, evidenceForRun, putEvidence } from '../store';

const PAGE = { tabId: 1, url: 'https://example.com/fees', title: 'Fee Schedule', rev: 3, changed: false };

function readResult(text: string, ok = true): Result {
  return { ok, text, page: PAGE } as unknown as Result;
}

const NOW = new Date('2026-11-04T10:30:00Z');

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
afterEach(async () => {
  await closeDb();
});

describe('evidence schema', () => {
  it('parses a full record', () => {
    const parsed = EvidenceRecordSchema.safeParse({
      id: 'ev-abc123',
      conversationId: 'c1',
      runId: 'r1',
      quote: 'The fee is 5,000 per semester.',
      url: 'https://example.com/fees',
      title: 'Fee Schedule',
      capturedAt: NOW.toISOString(),
      pageRev: 3,
      toolCallId: 't1',
      tool: 'read',
      artifact: { kind: 'text', ref: '' },
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects a quote past the cap and a bad id', () => {
    const base = {
      conversationId: 'c1',
      runId: 'r1',
      url: 'https://example.com',
      capturedAt: NOW.toISOString(),
      pageRev: 1,
      toolCallId: 't1',
      tool: 'read',
      artifact: { kind: 'text', ref: '' },
    };
    expect(EvidenceRecordSchema.safeParse({ ...base, id: 'bad id!', quote: 'x' }).success).toBe(false);
    expect(
      EvidenceRecordSchema.safeParse({ ...base, id: 'ev-abc123', quote: 'x'.repeat(EVIDENCE_QUOTE_MAX + 1) }).success,
    ).toBe(false);
  });
});

describe('evidence capture', () => {
  it('records a read with the page provenance and returns the chip summary', async () => {
    const summary = await captureEvidence({
      conversationId: 'c1',
      runId: 'r1',
      toolCallId: 't1',
      toolName: 'read',
      text: 'The fee is 5,000 per semester.',
      result: readResult('The fee is 5,000 per semester.'),
      now: NOW,
    });
    expect(summary?.id).toMatch(/^ev-[a-z0-9-]+$/);
    expect(summary?.url).toBe(PAGE.url);
    expect(summary?.title).toBe('Fee Schedule');
    expect(summary?.excerpt).toBe('The fee is 5,000 per semester.');
    const record = await evidenceById(summary!.id);
    expect(record?.capturedAt).toBe(NOW.toISOString());
    expect(record?.pageRev).toBe(3);
    expect(record?.artifact).toEqual({ kind: 'text', ref: '' });
  });

  it('records a screenshot as the screenshot artifact', async () => {
    const summary = await captureEvidence({
      conversationId: 'c1',
      runId: 'r1',
      toolCallId: 't2',
      toolName: 'screenshot',
      text: '',
      result: readResult(''),
      image: { thumb: 'data:image/png;base64,aaa' },
      now: NOW,
    });
    expect(summary).toBeDefined();
    const record = await evidenceById(summary!.id);
    expect(record?.artifact.kind).toBe('screenshot');
    expect(record?.artifact.ref).toBe('data:image/png;base64,aaa');
  });

  it('skips failures, pageless results and empty reads', async () => {
    const none = { conversationId: 'c1', runId: 'r1', toolCallId: 't3', toolName: 'read', now: NOW };
    expect((await captureEvidence({ ...none, text: 'x', result: readResult('x', false) }))).toBeUndefined();
    expect((await captureEvidence({ ...none, text: 'x', result: { ok: true, text: 'x' } as unknown as Result })))
      .toBeUndefined();
    expect(
      (await captureEvidence({ ...none, text: '   ', result: readResult('   ') })),
    ).toBeUndefined();
    expect(await countEvidence()).toBe(0);
  });

  it('caps the quote at the limit', async () => {
    const long = 'a'.repeat(EVIDENCE_QUOTE_MAX + 500);
    const summary = await captureEvidence({
      conversationId: 'c1',
      runId: 'r1',
      toolCallId: 't4',
      toolName: 'snapshot',
      text: long,
      result: readResult(long),
      now: NOW,
    });
    const record = await evidenceById(summary!.id);
    expect(record?.quote.length).toBe(EVIDENCE_QUOTE_MAX);
  });

  it('write-once: a record that already exists is left as it is', async () => {
    const parsed = EvidenceRecordSchema.parse({
      id: 'ev-fixdup1',
      conversationId: 'c1',
      runId: 'r1',
      quote: 'original',
      url: PAGE.url,
      capturedAt: NOW.toISOString(),
      pageRev: 1,
      toolCallId: 't5',
      tool: 'read',
      artifact: { kind: 'text', ref: '' },
    });
    expect(await putEvidence(parsed)).toBe(true);
    const rewritten = { ...parsed, quote: 'tampered' };
    expect(await putEvidence(rewritten)).toBe(false);
    expect((await evidenceById('ev-fixdup1'))?.quote).toBe('original');
    // Two captures of the same read are two reads: each gets its own record.
    const input = {
      conversationId: 'c1',
      runId: 'r1',
      toolCallId: 't6',
      toolName: 'read',
      text: 'first',
      result: readResult('first'),
      now: NOW,
    };
    const first = await captureEvidence(input);
    const second = await captureEvidence(input);
    expect(first!.id).not.toBe(second!.id);
    expect(await countEvidence()).toBe(3);
  });

  it('formats the model note with the citation marker', () => {
    const note = evidenceNote({ id: 'ev-test123', capturedAt: NOW.toISOString() });
    expect(note).toContain('[EA Browser note:');
    expect(note).toContain('[ev:ev-test123]');
    expect(newEvidenceId()).toMatch(/^ev-[a-z0-9-]+$/);
  });
});

describe('evidence store', () => {
  it('queries by run and by conversation', async () => {
    for (const run of ['r1', 'r1', 'r2']) {
      await captureEvidence({
        conversationId: 'c1',
        runId: run,
        toolCallId: `t-${run}-${Math.random()}`,
        toolName: 'read',
        text: 'quote',
        result: readResult('quote'),
        now: NOW,
      });
    }
    expect((await evidenceForRun('r1')).length).toBe(2);
    expect((await evidenceForConversation('c1')).length).toBe(3);
  });

  it('is removed with its conversation', async () => {
    await captureEvidence({
      conversationId: 'c2',
      runId: 'r1',
      toolCallId: 't1',
      toolName: 'read',
      text: 'quote',
      result: readResult('quote'),
      now: NOW,
    });
    expect(await countEvidence()).toBe(1);
    await deleteConversation('c2');
    expect(await countEvidence()).toBe(0);
  });
});
