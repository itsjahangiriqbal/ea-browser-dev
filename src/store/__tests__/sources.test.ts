// Source labels are the contract between the picker, the prompt and the chips under the answer: the number must match.
import { describe, expect, it } from 'vitest';
import { canonicalUrl, sourceBlock } from '../sources';

describe('source matching', () => {
  it('treats a navigated URL, a trailing slash and tracking parameters as the same source', () => {
    const picked = 'https://Example.edu/fees/?utm_source=search';
    const read = 'https://example.edu/fees';
    expect(canonicalUrl(picked)).toBe(canonicalUrl(read));
  });

  it('keeps genuinely different pages apart', () => {
    expect(canonicalUrl('https://example.edu/fees')).not.toBe(canonicalUrl('https://example.edu/courses'));
  });
});

describe('source block', () => {
  it('is empty with no chosen tabs', () => {
    expect(sourceBlock([])).toBe('');
  });

  it('numbers tabs from one and includes their titles and addresses', () => {
    const block = sourceBlock([
      { id: 1, title: 'Fees', url: 'https://example.edu/fees' },
      { id: 2, title: 'Courses', url: 'https://example.edu/courses' },
    ]);
    expect(block).toContain('[Source 1: Fees] https://example.edu/fees');
    expect(block).toContain('[Source 2: Courses] https://example.edu/courses');
    expect(block).toContain('which source number it came from');
  });
});
