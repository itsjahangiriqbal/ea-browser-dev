// The report renderer: draws only what the gate validated, one component at a time, inside the 300px panel. No raw
// HTML path exists; every cell and fact is a text node.
import type { ReportComponent, ReportPayload } from './schema';

function Component({ c }: { c: ReportComponent }) {
  if (c.type === 'fact-list')
    return (
      <div className="flex flex-col gap-1">
        {c.title ? <p className="text-sm font-semibold">{c.title}</p> : null}
        <dl className="flex flex-col gap-0.5">
          {c.facts.map((f, i) => (
            <div key={i} className="flex items-baseline justify-between gap-2">
              <dt className="shrink-0 text-nb-muted">{f.label}</dt>
              <dd className="min-w-0 break-words text-right">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  if (c.type === 'table')
    return (
      <div className="overflow-x-auto rounded-lg border border-nb-border">
        <table className="w-full border-collapse text-xs">
          {c.title ? (
            <caption className="bg-nb-surface px-2 py-1 text-left text-sm font-semibold">{c.title}</caption>
          ) : null}
          <thead>
            <tr>
              {c.columns.map((col, i) => (
                <th key={i} className="border-b border-nb-border bg-nb-surface px-2 py-1 text-left font-semibold">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, ci) => (
                  <td key={ci} className="border-b border-nb-border px-2 py-1 align-top">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (c.type === 'choices')
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm">{c.question}</p>
        <div className="flex flex-wrap gap-1.5">
          {c.options.map((o, i) => (
            <button
              key={i}
              type="button"
              className="rounded-lg border border-nb-accent/60 bg-nb-bg px-2.5 py-1 text-left text-sm text-nb-fg transition-colors hover:bg-nb-surface"
              onClick={() => window.dispatchEvent(new CustomEvent('nb-send', { detail: o.send }))}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
    );
  return <p className="whitespace-pre-wrap">{c.text}</p>;
}

/** A validated payload: one card per component. The caller renders the answer text beside or instead of it. */
export function ReportView({ payload }: { payload: ReportPayload }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-nb-border bg-nb-surface p-3" data-role="report">
      {payload.title ? <p className="text-sm font-semibold">{payload.title}</p> : null}
      {payload.components.map((c, i) => (
        <Component key={i} c={c} />
      ))}
    </div>
  );
}
