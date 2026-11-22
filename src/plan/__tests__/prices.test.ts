import { describe, expect, it } from 'vitest';
import { estimateLabel, priceOf } from '../prices';

describe('priceOf', () => {
  it('matches known cloud models', () => {
    expect(priceOf('anthropic', 'claude-sonnet-4-5')).toEqual({ priced: true, input: 3, output: 15 });
    expect(priceOf('openai', 'gpt-5.1').priced).toBe(true);
  });

  it('prices local models at zero', () => {
    expect(priceOf('ollama', 'qwen3:8b')).toEqual({ priced: true, input: 0, output: 0 });
  });

  it('stays token-only for unknown models', () => {
    expect(priceOf('openai-compatible', 'mystery-model-v9')).toEqual({ priced: false, local: false });
    expect(priceOf(undefined, 'gpt-5').priced).toBe(false);
  });
});

describe('estimateLabel', () => {
  it('shows the token side and the approximate price for a known model', () => {
    const label = estimateLabel({
      taskChars: 400,
      planChars: 200,
      factor: 1.3,
      provider: 'anthropic',
      model: 'claude-sonnet-4-5',
    });
    expect(label).toMatch(/^≈ [\d,]+ tokens · ≈ \$\d+\.\d+ \(approximate\)$/);
  });

  it('says token-only for a model with no price row', () => {
    const label = estimateLabel({
      taskChars: 400,
      planChars: 200,
      factor: 1,
      provider: 'openai-compatible',
      model: 'mystery-v9',
    });
    expect(label).toContain('Token estimate only. No price data for this model yet.');
  });

  it('says no API cost for a local model', () => {
    const label = estimateLabel({ taskChars: 400, planChars: 200, factor: 1, provider: 'ollama', model: 'qwen3:8b' });
    expect(label).toContain('local model: no API cost');
  });
});
