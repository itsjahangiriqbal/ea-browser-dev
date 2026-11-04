// The planner's prompts: the plan-drafting system prompt and tool, and the binding-intent block the approved plan
// becomes in the run's system prompt. Kept short and stable, like the agent's own prompt, so the prefix stays cached.
import type { ToolDefinition } from '@src/llm';
import type { PlanStep } from './types';

export const PLAN_SYSTEM = `You are EA Browser's planner. The user gives a task for the browser agent. Write the plan the agent will follow:
- One to five steps, in order, each one short and concrete, in the user's language.
- Every step must be doable in the browser: open or read pages, click, type, fill forms, download.
- Mark a step mutates when it changes the page (clicks, typing, submitting, uploading). Reading, searching and scrolling do not mutate.
- Do not include steps for things that happen outside the browser (thinking, choosing a model).
Call the plan tool with the steps.`;

export const PLAN_TOOL: ToolDefinition = {
  description: 'Record the plan for the user to approve before the agent acts.',
  parameters: {
    type: 'object',
    properties: {
      steps: {
        type: 'array',
        minItems: 1,
        maxItems: 5,
        items: {
          type: 'object',
          properties: {
            text: { type: 'string', description: "One step, short and concrete, in the user's language" },
            mutates: {
              type: 'boolean',
              description: 'True when the step changes the page (click, type, submit, upload); false for pure reading',
            },
          },
          required: ['text', 'mutates'],
          additionalProperties: false,
        },
      },
    },
    required: ['steps'],
    additionalProperties: false,
  },
};

/** The approved plan, injected into the run's system prompt as binding intent. Deviations are logged, not prevented. */
export function bindingIntent(steps: PlanStep[]): string {
  const list = steps.map(s => `${s.n}. ${s.text}${s.mutates ? ' (changes the page)' : ''}`).join('\n');
  return `## The approved plan

The user approved this plan for the run. Work through its steps in order, in this conversation's tabs.

${list}

- In the text of each reply, state which plan step you are working on, as [plan:2].
- Follow the plan as written. If a step turns out impossible and you take a different path, say which step and why in your final answer, and mark it as [plan:deviation] right there.`;
}
