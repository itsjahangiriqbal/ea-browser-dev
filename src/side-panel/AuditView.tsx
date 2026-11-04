// The audit view: the run's plain-language timeline, assembled worker-side from the durable records and fetched once
// when the user opens it. A claim without a source is the panel's business elsewhere; this view only reports what ran.
import { useState } from 'react';
import type { AuditReport } from '@src/audit/assemble';
import { AUDIT_REQUEST } from '@src/ui/protocol';
import { t } from '@src/ui/i18n';

export function AuditView({ conversationId }: { conversationId: string }) {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [error, setError] = useState('');

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && !report) {
      try {
        const res = (await chrome.runtime.sendMessage({
          type: AUDIT_REQUEST,
          conversationId,
        })) as { ok: boolean; report?: AuditReport; error?: string };
        if (res?.ok && res.report) setReport(res.report);
        else setError(res?.error ?? 'failed');
      } catch (e) {
        setError(String(e));
      }
    }
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        aria-expanded={open}
        className="self-start rounded-md text-xs text-nb-muted transition-colors hover:text-nb-fg"
        onClick={() => void toggle()}>
        {open ? t('audit.hide') : t('audit.view')}
      </button>
      {open ? (
        error ? (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        ) : !report ? (
          <p className="text-xs text-nb-muted">…</p>
        ) : report.lines.length ? (
          <ul className="flex w-full flex-col gap-0.5 rounded-xl border border-nb-border bg-nb-bg px-2.5 py-1.5 text-xs">
            {report.lines.map((line, i) => (
              <li key={i} className={line.kind === 'you' ? 'text-nb-fg' : 'text-nb-muted'}>
                <span className="mr-1.5 tabular-nums opacity-60">
                  {new Date(line.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                {line.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-nb-muted">{t('audit.empty')}</p>
        )
      ) : null}
    </div>
  );
}
