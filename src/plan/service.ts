// The plan-only call: one model request with the planner's system prompt and the plan tool required, before the run's
// loop starts. The call streams (the loop's own plumbing is reused), but V1 draws no live draft: the panel's thinking
// phase with its elapsed timer covers the wait, and the PlanCard mounts when the steps arrive.
import { streamTurn } from '@src/llm';
import type { ChatModel } from '@src/llm';
import type { TokenUsage } from '@src/llm/stream';
import { z } from 'zod';
import { PLAN_SYSTEM, PLAN_TOOL } from './prompt';
import type { PlanStep } from './types';

const PlanStepsSchema = z.object({
  steps: z
    .array(
      z.object({
        text: z.string().min(1).max(300),
        mutates: z.boolean(),
      }),
    )
    .min(1)
    .max(5),
});

/**
 * Turns a plan tool payload into numbered steps, or an empty list when it did not validate. Kept separate from the
 * model call so the validation contract is directly testable.
 */
export function toPlanSteps(input: unknown): PlanStep[] {
  const parsed = PlanStepsSchema.safeParse(input);
  if (!parsed.success) return [];
  return parsed.data.steps.map((s, i) => ({ n: i + 1, text: s.text, mutates: s.mutates }));
}

/**
 * Drafts the plan for one task. Empty when the model called no plan tool or the payload did not validate: the caller
 * retries with a note, and an aborted signal propagates so the gate can stop the run.
 */
export interface PlanDraft {
  steps: PlanStep[];
  /** The plan call's own usage, so the run's cost includes the approval round trip. */
  usage: TokenUsage | null;
}

export async function draftPlan(options: { chat: ChatModel; task: string; signal: AbortSignal }): Promise<PlanDraft> {
  const result = await streamTurn({
    chat: options.chat,
    system: PLAN_SYSTEM,
    messages: [{ role: 'user', content: options.task }],
    tools: { plan: PLAN_TOOL },
    toolChoice: 'required',
    signal: options.signal,
  });
  if (options.signal.aborted) throw new DOMException('Aborted', 'AbortError');
  const call = result.toolCalls.find(c => c.toolName === 'plan');
  return { steps: toPlanSteps(call?.input), usage: result.usage };
}
