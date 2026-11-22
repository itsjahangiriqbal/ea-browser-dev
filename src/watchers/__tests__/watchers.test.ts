import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb } from '@src/store/db';
import { countEvidence, evidenceForConversation } from '@src/evidence/store';
import { checkWatch, htmlToText, lineDiff, textHash } from '../check';
import { watchConversationId, type WatchRule } from '../model';

const NOW = new Date('2026-11-04T12:00:00Z');

function rule(partial: Partial<WatchRule> = {}): WatchRule {
  return {
    id: 'w-test1234',
    url: 'https://portal.example.edu/notices',
    name: 'Notices',
    createdAt: NOW.toISOString(),
    revision: 0,
    changes: [],
    ...partial,
  };
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response('<html><body><h1>Notices</h1><p>The library closes at eight.</p></body></html>', {
          status: 200,
        }),
    ),
  );
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await closeDb();
});

describe('html to text', () => {
  it('strips scripts, styles and tags, and decodes entities', () => {
    const text = htmlToText('<p>a &amp; b</p><script>alert(1)</script><style>.x{}</style><div>c &lt;d&gt;</div>');
    expect(text).toBe('a & b c <d>');
  });

  it('caps the length', () => {
    expect(htmlToText('<p>'.concat('x'.repeat(30_000), '</p>')).length).toBeLessThanOrEqual(20_000);
  });
});

describe('hash and diff', () => {
  it('hashes stably and differently', () => {
    expect(textHash('same')).toBe(textHash('same'));
    expect(textHash('same')).not.toBe(textHash('other'));
  });

  it('summarises what a change added and removed', () => {
    const diff = lineDiff('Old notice one. Shared line.', 'New notice two. Shared line.');
    expect(diff).toContain('new: New notice two');
    expect(diff).toContain('gone: Old notice one');
    expect(diff).not.toContain('Shared line');
  });
});

describe('checkWatch', () => {
  it('records the first check as the baseline, with no change', async () => {
    const result = await checkWatch(rule(), NOW);
    expect(result.changed).toBe(false);
    expect(result.summary).toContain('baseline');
    expect(result.rule.revision).toBe(1);
    expect(result.rule.lastHash).toBeDefined();
    expect(await countEvidence()).toBe(0);
  });

  it('records a change as an evidence record with what changed, when, and the source', async () => {
    const first = await checkWatch(rule(), NOW);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            '<html><body><h1>Notices</h1><p>The library closes at ten now.</p><p>Exam schedule posted.</p></body></html>',
            { status: 200 },
          ),
      ),
    );
    const second = await checkWatch(first.rule, new Date(NOW.getTime() + 3_600_000));
    expect(second.changed).toBe(true);
    expect(second.summary).toContain('new:');
    const records = await evidenceForConversation(watchConversationId('w-test1234'));
    expect(records.length).toBe(1);
    expect(records[0].url).toBe('https://portal.example.edu/notices');
    expect(records[0].quote).toContain('Exam schedule posted');
    expect(records[0].pageRev).toBe(2);
    expect(second.rule.changes[0].evidenceId).toBe(records[0].id);
  });

  it('reports no change when the hash matches', async () => {
    const first = await checkWatch(rule(), NOW);
    const second = await checkWatch(first.rule, new Date(NOW.getTime() + 3_600_000));
    expect(second.changed).toBe(false);
    expect(second.summary).toContain('No change');
    expect(await countEvidence()).toBe(0);
  });

  it('reports a failed fetch instead of throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 500 })),
    );
    const result = await checkWatch(rule(), NOW);
    expect(result.error).toContain('500');
    expect(result.rule.lastHash).toBeUndefined();
  });
});
