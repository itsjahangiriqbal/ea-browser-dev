// The local-only switch makes a security decision from this answer, so pin which providers count as local.
import { describe, expect, it } from 'vitest';
import { isLocalProvider } from '../settings';

describe('local providers', () => {
  it('recognises the two on-machine providers', () => {
    expect(isLocalProvider('ollama')).toBe(true);
    expect(isLocalProvider('lmstudio')).toBe(true);
  });

  it('treats every cloud provider and an unknown id as non-local', () => {
    for (const id of ['openai', 'anthropic', 'google', 'openrouter', 'custom', '']) {
      expect(isLocalProvider(id)).toBe(false);
    }
  });
});
