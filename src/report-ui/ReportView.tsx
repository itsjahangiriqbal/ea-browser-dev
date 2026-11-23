// The report renderer: draws only what the gate validated, one component at a time, inside the 300px panel. No raw
// HTML path exists; every cell and fact is a text node.
import { useEffect, useState } from 'react';
import type { ReportComponent } from './schema';
import { gateReport } from './schema';
import { t } from '@src/ui/i18n';
import { EvidenceChip } from '@src/side-panel/EvidenceChip';
import type { EvidenceSummary } from '@src/evidence/schema';

/** RFC-4180 style quoting, so a cell with a comma or quote cannot corrupt the sheet. */
export function toCsv(columns: string[], rows: string[][]): string {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  return [columns, ...rows].map(row => row.map(cell).join(',')).join('\r\n');
}

function CopyCsv({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className="mb-1 self-end text-xs text-nb-link underline"
      onClick={() =>
        void navigator.clipboard
          ?.writeText(value)
          .then(() => setCopied(true))
          .catch(() => undefined)
      }>
      {copied ? t('msg.copied') : t('report.copyCsv')}
    </button>
  );
}

/** A choice button reveals the exact text it would send, then asks once. No native dialog: it cannot be automated or
 * dismissed accessibly, and a hidden `send` string must not become a user instruction on a single click. */
function Choices({ c }: { c: Extract<ReportComponent, { type: 'choices' }> }) {
  const [confirming, setConfirming] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-1" data-role="choices">
      <p className="text-sm">{c.question}</p>
      <div className="flex flex-wrap gap-1.5">
        {c.options.map((o, i) => (
          <button
            key={i}
            type="button"
            title={o.send}
            className="rounded-lg border border-nb-accent/60 bg-nb-bg px-2.5 py-1 text-left text-sm text-nb-fg transition-colors hover:bg-nb-surface"
            onClick={() => setConfirming(i)}>
            <span>{o.label}</span>
            <span className="block max-w-52 truncate text-[10px] text-nb-muted">{o.send}</span>
          </button>
        ))}
      </div>
      {confirming !== null ? (
        <div
          role="group"
          aria-label={t('report.choicesAsk')}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-nb-border bg-nb-surface px-2 py-1 text-xs">
          <span className="break-words text-nb-muted">{c.options[confirming].send}</span>
          <button
            type="button"
            className="text-nb-link underline"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('nb-send', { detail: c.options[confirming].send }));
              setConfirming(null);
            }}>
            {t('report.choicesSend')}
          </button>
          <button type="button" className="text-nb-muted underline" onClick={() => setConfirming(null)}>
            {t('report.choicesCancel')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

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
      <div className="flex flex-col">
        <CopyCsv value={toCsv(c.columns, c.rows)} />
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
      </div>
    );
  if (c.type === 'steps')
    return (
      <div className="flex flex-col gap-1">
        {c.title ? <p className="text-sm font-semibold">{c.title}</p> : null}
        <ol className="flex flex-col gap-0.5">
          {c.items.map((item, i) => (
            <li key={i} className="flex items-baseline gap-1.5 text-xs">
              <span aria-hidden className="text-nb-muted">
                {item.status === 'done'
                  ? '✓'
                  : item.status === 'skipped'
                    ? '–'
                    : item.status === 'different'
                      ? '!'
                      : '·'}
              </span>
              <span className={item.status === 'skipped' ? 'text-nb-muted line-through' : ''}>{item.label}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  if (c.type === 'choices') return <Choices c={c} />;
  return <p className="whitespace-pre-wrap">{c.text}</p>;
}

/** Re-validate at the view: an invalid payload shows the fallback line instead of a broken card. */
export function ReportView({ payload, evidence }: { payload: unknown; evidence?: Record<string, EvidenceSummary> }) {
  const valid = gateReport(payload);
  if (!valid)
    return (
      <p className="text-xs text-nb-muted" data-role="report-fallback">
        {t('report.fallback')}
      </p>
    );
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-nb-border bg-nb-surface p-3" data-role="report">
      {valid.title ? <p className="text-sm font-semibold">{valid.title}</p> : null}
      {valid.components.map((c, i) => (
        <Component key={i} c={c} />
      ))}
      {valid.evidenceIds?.length ? (
        <div className="flex flex-wrap items-center gap-1 border-t border-nb-border pt-2">
          <span className="text-xs text-nb-muted">{t('report.sources')}</span>
          {valid.evidenceIds.map(id => (
            <EvidenceChip key={id} evidence={evidence?.[id]} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
