// The registry gate is the project's trust boundary: a model may emit any shape, but only the registered components
// with valid props reach the panel. These tests pin the accept/reject line, including the "answer text survives"
// fallback contract (the gate returns undefined; it never throws).
import { describe, expect, it } from 'vitest';
import { gateReport } from '../schema';
import { toCsv } from '../ReportView';

const summary = { type: 'summary', text: 'The fee is 4,200.' };

describe('CSV copy', () => {
  it('quotes cells containing commas, quotes and newlines', () => {
    expect(
      toCsv(
        ['A', 'B'],
        [
          ['x,y', 'he said "hi"'],
          ['line1\nline2', 'z'],
        ],
      ),
    ).toBe('"A","B"\r\n"x,y","he said ""hi"""\r\n"line1\nline2","z"');
  });
});

describe('report gate', () => {
  it('accepts a minimal valid report', () => {
    expect(gateReport({ components: [summary] })).toEqual({ components: [summary] });
  });

  it('accepts an optional title and every registered component', () => {
    const payload = {
      title: 'Comparison',
      components: [
        { type: 'summary', text: 'Here is the comparison.' },
        { type: 'fact-list', facts: [{ label: 'Fee', value: '4,200' }] },
        { type: 'table', columns: ['Item', 'Cost'], rows: [['Fee', '4,200']] },
        {
          type: 'choices',
          question: 'Next?',
          options: [
            { label: 'Yes', send: 'yes' },
            { label: 'No', send: 'no' },
          ],
        },
      ],
    };
    expect(gateReport(payload)).toEqual(payload);
  });

  it('rejects a table whose rows do not have one cell per column', () => {
    expect(gateReport({ components: [{ type: 'table', columns: ['Item', 'Cost'], rows: [['Fee']] }] })).toBeUndefined();
  });

  it('rejects a table with fewer than two columns', () => {
    expect(gateReport({ components: [{ type: 'table', columns: ['Only'], rows: [['x']] }] })).toBeUndefined();
  });

  it('rejects an unregistered component', () => {
    expect(gateReport({ components: [{ type: 'chart', data: [] }] })).toBeUndefined();
  });

  it('rejects too many components', () => {
    expect(gateReport({ components: Array.from({ length: 7 }, () => summary) })).toBeUndefined();
  });

  it('rejects a component with oversized props', () => {
    expect(gateReport({ components: [{ type: 'summary', text: 'x'.repeat(2001) }] })).toBeUndefined();
    expect(
      gateReport({ components: [{ type: 'fact-list', facts: [{ label: 'F', value: 'x'.repeat(301) }] }] }),
    ).toBeUndefined();
  });

  it('accepts a steps component and evidence ids', () => {
    const payload = {
      evidenceIds: ['ev-abcdef12'],
      components: [
        {
          type: 'steps',
          items: [
            { label: 'Read the page', status: 'done' },
            { label: 'Pay', status: 'skipped' },
          ],
        },
      ],
    };
    expect(gateReport(payload)).toEqual(payload);
  });

  it('rejects malformed evidence ids and too many steps', () => {
    expect(gateReport({ components: [summary], evidenceIds: ['not-an-id'] })).toBeUndefined();
    expect(
      gateReport({ components: [{ type: 'steps', items: Array.from({ length: 13 }, () => ({ label: 'x' })) }] }),
    ).toBeUndefined();
  });

  it('rejects choices with fewer than two options', () => {
    expect(
      gateReport({ components: [{ type: 'choices', question: 'Next?', options: [{ label: 'Yes', send: 'yes' }] }] }),
    ).toBeUndefined();
  });

  it('degrades silently for non-objects and missing components', () => {
    for (const bad of [undefined, null, 'report', 42, {}, { components: 'summary' }, { components: [] }]) {
      expect(gateReport(bad)).toBeUndefined();
    }
  });
});
