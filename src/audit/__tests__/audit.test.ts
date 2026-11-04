import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendEntry, createConversation } from '@src/store/conversations';
import { closeDb } from '@src/store/db';
import { assembleAudit } from '../assemble';

const PAGE = { tabId: 1, url: 'https://example.com/fees', title: 'Fees', rev: 1, changed: false };

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
afterEach(async () => {
  await closeDb();
});

describe('assembleAudit', () => {
  it('builds the plain-language timeline from the durable records', async () => {
    const c = await createConversation({ mode: 'ask', tabs: [1] });
    await appendEntry(c.id, {
      type: 'message',
      message: { role: 'user', parts: [{ type: 'text', text: 'What are the fees?\n' }] },
    });
    await appendEntry(c.id, { type: 'intent', toolCallId: 't1', tool: 'snapshot', args: {} });
    await appendEntry(c.id, {
      type: 'message',
      message: {
        role: 'tool',
        parts: [{ type: 'tool-result', toolCallId: 't1', toolName: 'snapshot', text: 'fees page', isError: false }],
      },
      result: { ok: true, receipt: { allowedBy: 'auto' }, page: PAGE },
    });
    await appendEntry(c.id, { type: 'ui', kind: 'notice', data: { text: 'The page did not react.', tone: 'warn' } });

    const report = await assembleAudit(c.id);
    const joined = report.lines.map(l => l.text).join('\n');
    expect(joined).toContain('You asked: What are the fees?');
    expect(joined).toContain('The page did not react.');
    expect(joined).toContain('Looked at the page');
    expect(report.lines.some(l => l.kind === 'step')).toBe(true);
  });

  it('marks a write the user approved', async () => {
    const c = await createConversation({ mode: 'ask', tabs: [1] });
    await appendEntry(c.id, { type: 'intent', toolCallId: 't2', tool: 'click', args: { ref: '[e3]' } });
    await appendEntry(c.id, {
      type: 'message',
      message: {
        role: 'tool',
        parts: [{ type: 'tool-result', toolCallId: 't2', toolName: 'click', text: 'clicked', isError: false }],
      },
      result: { ok: true, receipt: { allowedBy: 'user' }, page: PAGE },
    });
    const report = await assembleAudit(c.id);
    expect(report.lines.map(l => l.text).join('\n')).toContain('(you approved it)');
  });

  it('carries the plan and the run ending', async () => {
    const c = await createConversation({ mode: 'ask', tabs: [1] });
    const run = {
      conversationId: c.id,
      runId: 'r1',
      leafEntryId: null,
      status: 'completed' as const,
      outcome: 'success' as const,
      steering: [],
      turns: 2,
      usage: { input: 900, output: 100, cacheRead: 0, cacheWrite: 0 },
      debt: [],
      guards: { recent: [], noEffect: {}, errorsInRow: 0, plainEndings: 0, doneRefusals: 0 },
      tabs: [1],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      plan: {
        steps: [{ n: 1, text: 'Read the page', mutates: false }],
        status: 'completed' as const,
        createdAt: new Date().toISOString(),
        approvedAt: new Date().toISOString(),
        attempts: 1,
      },
    };
    const { putRun } = await import('@src/store/conversations');
    await putRun(run);
    const report = await assembleAudit(c.id);
    const joined = report.lines.map(l => l.text).join('\n');
    expect(joined).toContain('You approved the plan (1 steps).');
    expect(joined).toContain('The run completed (success). About 1,000 tokens');
    expect(report.plan?.steps).toBe(1);
  });
});
