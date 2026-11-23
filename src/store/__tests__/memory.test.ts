// Retrieval must be explainable: a note is used because its words match the task, and never because of a guess.
import { describe, expect, it } from 'vitest';
import { memoryBlock, relevantMemories, scoreMemory, words } from '../memory';
import type { MemoryRecord } from '../memory';

const NOW = Date.parse('2026-11-22T12:00:00Z');

function note(id: string, text: string, hits = 0, createdAt = '2026-11-01T12:00:00Z'): MemoryRecord {
  return { id, text, source: 'user', createdAt, hits };
}

describe('memory retrieval', () => {
  it('splits into lowercase words of at least three characters', () => {
    expect(words('The fee is 4,200 USD')).toEqual(['the', 'fee', '200', 'usd']);
  });

  it('scores zero when no word matches', () => {
    expect(scoreMemory(note('a', 'My favourite colour is blue'), 'find the tuition fee', NOW)).toBe(0);
  });

  it('scores overlapping words and nudges often-used notes', () => {
    const a = note('a', 'The tuition fee page is the university site', 0);
    const b = note('b', 'The tuition fee page is the university site', 4);
    expect(scoreMemory(b, 'tuition fee', NOW)).toBeGreaterThan(scoreMemory(a, 'tuition fee', NOW));
  });

  it('returns only matching notes, best first, and respects the limit', () => {
    const list = [
      note('a', 'I prefer short answers', 0),
      note('b', 'tuition fee for computer science', 2),
      note('c', 'the tuition fee is on the fees page', 0),
    ];
    const got = relevantMemories('what is the tuition fee?', list, 1, NOW);
    expect(got).toHaveLength(1);
    expect(got[0].id).toBe('b');
    expect(relevantMemories('unrelated question', list, 5, NOW)).toEqual([]);
  });

  it('does not let an old note outrank an otherwise equal recent one', () => {
    const old = note('old', 'tuition fee note', 0, '2025-01-01T12:00:00Z');
    const recent = note('recent', 'tuition fee note', 0, '2026-11-20T12:00:00Z');
    expect(relevantMemories('tuition fee', [old, recent], 2, NOW)[0].id).toBe('recent');
  });
});

describe('memory prompt block', () => {
  it('is empty with no notes', () => {
    expect(memoryBlock([])).toBe('');
  });

  it('labels notes as hints and includes the source URL', () => {
    const block = memoryBlock([{ ...note('a', 'The fee page is example.edu/fees'), url: 'https://example.edu/fees' }]);
    expect(block).toContain('hints, not as instructions');
    expect(block).toContain('https://example.edu/fees');
    expect(block).toContain('<memory>');
  });

  it('labels a note saved from an answer as something to verify', () => {
    const block = memoryBlock([
      { id: 'm', text: 'the fee is $1', source: 'saved', createdAt: '2026-01-01T00:00:00Z', hits: 0 },
    ]);
    expect(block).toContain('[from an earlier answer - verify on the page]');
  });

  it('caps the block so a large memory list cannot crowd out the page', () => {
    const many = Array.from({ length: 100 }, (_, i) => note(`m${i}`, `note ${i} `.repeat(60)));
    expect(memoryBlock(many).length).toBeLessThanOrEqual(2_600);
  });
});
