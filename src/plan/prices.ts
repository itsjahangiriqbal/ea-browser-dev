// The price table: a small, static, version-stamped list of approximate public list prices, because the foundation
// carries no price data and OpenRouter's per-request cost arrives only after the request. Every estimate is labeled an
// approximation in the UI; a model this table does not know shows the token estimate with the no-price line instead of
// a fabricated number.
import type { ProviderKind } from '@src/llm/providers';

export const PRICE_TABLE_VERSION = '2026-11-05';

/** USD per million tokens. */
interface PriceRow {
  providers?: ProviderKind[];
  model: RegExp;
  input: number;
  output: number;
}

const ROWS: PriceRow[] = [
  { providers: ['openai'], model: /gpt-5/i, input: 2.5, output: 10 },
  { providers: ['openai'], model: /gpt-4o/i, input: 2.5, output: 10 },
  { providers: ['openai'], model: /o4-mini|gpt-5-mini|gpt-4o-mini/i, input: 0.3, output: 1.2 },
  { providers: ['anthropic'], model: /opus/i, input: 15, output: 75 },
  { providers: ['anthropic'], model: /sonnet/i, input: 3, output: 15 },
  { providers: ['anthropic'], model: /haiku/i, input: 1, output: 5 },
  { providers: ['gemini', 'openai-compatible', 'openrouter'], model: /gemini.*pro/i, input: 1.25, output: 10 },
  { providers: ['gemini', 'openai-compatible', 'openrouter'], model: /gemini.*flash/i, input: 0.3, output: 2.5 },
  { providers: ['openai-compatible', 'openrouter'], model: /deepseek.*reasoner/i, input: 0.55, output: 2.2 },
  { providers: ['openai-compatible', 'openrouter'], model: /deepseek(?!.*reasoner)/i, input: 0.27, output: 1.1 },
  { providers: ['openai-compatible', 'openrouter'], model: /grok/i, input: 3, output: 15 },
  { providers: ['openai-compatible', 'openrouter'], model: /mistral.*large/i, input: 2, output: 6 },
];

const LOCAL: ReadonlySet<ProviderKind> = new Set(['ollama', 'lmstudio']);

export interface ModelPrice {
  priced: true;
  input: number;
  output: number;
}
export interface ModelUnpriced {
  priced: false;
  /** True when the model runs locally: there is no API cost at all. */
  local: boolean;
}

/** The price row for a provider and model name, or why the estimate stays token-only. */
export function priceOf(provider: ProviderKind | undefined, model: string | undefined): ModelPrice | ModelUnpriced {
  if (provider && LOCAL.has(provider)) return { priced: true, input: 0, output: 0 };
  if (!provider || !model) return { priced: false, local: false };
  const row = ROWS.find(r => (!r.providers || r.providers.includes(provider)) && r.model.test(model));
  if (!row) return { priced: false, local: false };
  return { priced: true, input: row.input, output: row.output };
}

/**
 * The plan card's estimate line: the token side from the estimator's rule (characters count 4 a token, times the
 * provider's count factor) over the task, the plan and a fixed system-and-headers allowance; the price side from the
 * table, with a 1,000-token answer assumed for the output. An approximation, and the audit's real usage closes it.
 */
export function estimateLabel(options: {
  taskChars: number;
  planChars: number;
  factor: number;
  provider?: ProviderKind;
  model?: string;
}): string {
  const chars = options.taskChars + options.planChars + 1_500;
  const tokens = Math.max(1, Math.round((chars / 4) * options.factor));
  const tok = `≈ ${tokens.toLocaleString('en-US')} tokens`;
  const price = priceOf(options.provider, options.model);
  if (!price.priced)
    return `${tok} · Token estimate only. No price data for this model yet.`;
  if (price.input === 0 && price.output === 0) return `${tok} · local model: no API cost.`;
  const usd = (tokens / 1e6) * price.input + (1_000 / 1e6) * price.output;
  return `${tok} · ≈ $${usd.toFixed(4)} (approximate)`;
}
