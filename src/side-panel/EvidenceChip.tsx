// The evidence chip: the recorded provenance of one read, inline next to the tool that made it or beside a cited fact.
// Without a record it renders the unsourced marker instead. Page strings and URLs come from the worker's summary.
import { useState } from 'react';
import type { EvidenceSummary } from '@src/evidence/schema';
import { t } from '@src/ui/i18n';
import { safeUrl } from './Markdown';

function hostOf(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

function shortTime(iso: string): string {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? '' : at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** `evidence` absent means the claim it sits beside has no source: the unsourced marker. */
export function EvidenceChip({ evidence }: { evidence?: EvidenceSummary }) {
  const [open, setOpen] = useState(false);
  if (!evidence)
    return (
      <span
        className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-px align-middle text-[10px] text-amber-700 dark:text-amber-400"
        title={t('evidence.notVerifiedHint')}>
        {t('evidence.notVerified')}
      </span>
    );
  const domain = hostOf(evidence.url);
  return (
    <span className="inline-flex flex-col items-start gap-0.5 align-middle">
      <button
        type="button"
        aria-expanded={open}
        title={evidence.title || evidence.url || evidence.id}
        className="inline-flex items-center gap-1 rounded-full border border-nb-border bg-nb-surface px-1.5 py-px text-[10px] text-nb-muted transition-colors hover:text-nb-fg"
        onClick={() => setOpen(o => !o)}>
        <span>{t('evidence.recorded')}</span>
        {domain ? <span className="opacity-70">{domain}</span> : null}
        <span className="opacity-70">{shortTime(evidence.capturedAt)}</span>
      </button>
      {open ? (
        <span className="flex flex-col gap-0.5 rounded-lg border border-nb-border bg-nb-surface px-2 py-1 text-[11px] text-nb-muted">
          <span>{t('evidence.captured', { time: new Date(evidence.capturedAt).toLocaleString() })}</span>
          {evidence.artifact?.kind === 'screenshot' && evidence.artifact.ref.startsWith('data:image/') ? (
            <img
              src={evidence.artifact.ref}
              alt={t('evidence.screenshotAlt')}
              className="max-h-32 max-w-56 rounded border border-nb-border object-contain"
            />
          ) : null}
          {evidence.excerpt ? (
            <span className="max-h-24 overflow-auto whitespace-pre-wrap">{evidence.excerpt}</span>
          ) : null}
          {evidence.url && safeUrl(evidence.url) ? (
            <a
              className="break-all text-nb-link underline"
              href={safeUrl(evidence.url)}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}>
              {t('evidence.viewSource')}
            </a>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
