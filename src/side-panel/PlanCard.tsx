// The plan card: the numbered plan the user approves, edits or rejects before the run acts. One-tap approve fits a
// plan with no page-mutating steps; the reject note re-enters drafting. The chosen steps travel in the approval, so an
// edit needs no command of its own.
import { useState } from 'react';
import type { OpenPrompt } from '@src/ui/protocol';
import { t } from '@src/ui/i18n';
import type { PlanAnswer } from '@src/plan/types';

interface StepData {
  text: string;
  mutates: boolean;
}

const btn = 'rounded-lg px-2.5 py-1.5 text-sm transition-colors';
const primary = `${btn} bg-nb-accent text-white shadow-sm hover:bg-nb-accent-strong`;
const secondary = `${btn} border border-nb-border bg-nb-bg hover:bg-nb-surface`;
const input =
  'min-w-0 flex-1 rounded-md border border-nb-border bg-nb-bg px-2 py-1 text-sm focus:border-nb-accent focus:outline-none';

export function PlanCard({ prompt, answer }: { prompt: OpenPrompt; answer: (a: PlanAnswer) => void }) {
  const steps = ((prompt.data.steps as StepData[] | undefined) ?? []).map(s => ({ ...s }));
  const [texts, setTexts] = useState(steps.map(s => s.text));
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set());
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');

  const mutates = steps.some(s => s.mutates);
  const approve = () => {
    const kept = steps
      .map((s, i) => ({ text: (texts[i] ?? '').trim() || s.text, mutates: s.mutates }))
      .filter((_, i) => !removed.has(i));
    answer({ kind: 'approve', steps: kept.map(s => ({ text: s.text, mutates: s.mutates })) });
  };

  return (
    <div
      className="flex flex-col gap-2 rounded-2xl border-2 border-nb-accent/50 bg-nb-surface p-3 shadow-pop"
      data-role="plan-card">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{t('plan.title')}</span>
        {!mutates ? (
          <span className="rounded-full bg-nb-bg px-1.5 py-px text-[10px] text-nb-muted">{t('plan.approveHint')}</span>
        ) : null}
      </div>
      {typeof prompt.data.estimate === 'string' ? (
        <p className="text-xs text-nb-muted">{prompt.data.estimate}</p>
      ) : null}
      <ol className="flex flex-col gap-1.5">
        {steps.map((s, i) =>
          removed.has(i) ? null : (
            <li key={i} className="flex items-center gap-1.5">
              <span aria-hidden className="w-4 shrink-0 text-right text-xs text-nb-muted">
                {i + 1}.
              </span>
              <input
                className={input}
                value={texts[i] ?? s.text}
                aria-label={t('plan.step', { n: i + 1 })}
                onChange={e => setTexts(v => v.map((t, j) => (j === i ? e.target.value : t)))}
              />
              <button
                type="button"
                aria-label={t('plan.stepRemove')}
                className="shrink-0 text-nb-muted transition-colors hover:text-nb-fg"
                onClick={() => setRemoved(v => new Set(v).add(i))}>
                ×
              </button>
            </li>
          ),
        )}
      </ol>
      {rejecting ? (
        <div className="flex flex-col gap-1.5">
          <textarea
            className="w-full rounded-lg border border-nb-border bg-nb-bg px-2 py-1.5 text-sm focus:border-nb-accent focus:outline-none"
            rows={2}
            placeholder={t('plan.rejectNote')}
            value={note}
            onChange={e => setNote(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => answer({ kind: 'reject', note: note.trim() })}>
              {t('plan.sendNote')}
            </button>
            <button type="button" className={secondary} onClick={() => setRejecting(false)}>
              {t('plan.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button type="button" className={primary} onClick={approve}>
            {t('plan.approve')}
          </button>
          <button type="button" className={secondary} onClick={() => setRejecting(true)}>
            {t('plan.reject')}
          </button>
        </div>
      )}
    </div>
  );
}
