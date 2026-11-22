// The plan payload is the one piece of model output the user is asked to approve. Validation belongs at that boundary:
// an empty result makes the gate re-draft, so garbage must never become a step the user sees.
import { describe, expect, it } from 'vitest';
import { toPlanSteps } from '../service';

const step = (text: string, mutates = false) => ({ text, mutates });

describe('plan payload validation', () => {
  it('numbers accepted steps from one and keeps the mutation flag', () => {
    expect(toPlanSteps({ steps: [step('Open the fee page'), step('Fill the form', true)] })).toEqual([
      { n: 1, text: 'Open the fee page', mutates: false },
      { n: 2, text: 'Fill the form', mutates: true },
    ]);
  });

  it('returns no steps for a missing or malformed payload', () => {
    for (const bad of [undefined, null, 'plan', {}, { steps: 'read' }]) {
      expect(toPlanSteps(bad)).toEqual([]);
    }
  });

  it('returns no steps for an empty list', () => {
    expect(toPlanSteps({ steps: [] })).toEqual([]);
  });

  it('returns no steps when there are more than five', () => {
    expect(toPlanSteps({ steps: Array.from({ length: 6 }, (_, i) => step(`Step ${i}`)) })).toEqual([]);
  });

  it('returns no steps when a step has no text or a non-boolean mutation flag', () => {
    expect(toPlanSteps({ steps: [{ text: '', mutates: false }] })).toEqual([]);
    expect(toPlanSteps({ steps: [{ text: 'Read', mutates: 'yes' }] })).toEqual([]);
    expect(toPlanSteps({ steps: [{ text: 'x'.repeat(301), mutates: false }] })).toEqual([]);
  });

  it('drops the whole payload when any step is invalid', () => {
    expect(toPlanSteps({ steps: [step('Good'), { text: '', mutates: false }] })).toEqual([]);
  });
});
