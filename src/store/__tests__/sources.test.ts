// Source labels are the contract between the picker, the prompt and the chips under the answer: the number must match.
import { describe, expect, it } from 'vitest';
import { sourceBlock } from '../sources';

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
