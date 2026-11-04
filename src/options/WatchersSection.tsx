// Settings → Watchers: the pages the user wants checked for changes. V1 checks run when the user asks; every detected
// change is recorded as evidence (what changed, when, from which source) and shown on the rule.
import { useState } from 'react';
import { useStorage } from '@src/ui/hooks';
import { t } from '@src/ui/i18n';
import { checkWatch } from '@src/watchers/check';
import { newWatchId, watchersStorage, type WatchRule } from '@src/watchers/model';
import { SettingsCard } from './SettingsCard';

const inputClass =
  'min-w-0 flex-1 rounded-lg border border-nb-border bg-nb-bg px-2.5 py-1.5 text-sm focus:border-nb-accent focus:outline-none';
const buttonClass =
  'shrink-0 rounded-lg border border-nb-border bg-nb-surface px-2.5 py-1.5 text-sm transition-colors hover:border-nb-accent';

function timeOf(iso?: string): string {
  const at = iso ? new Date(iso) : null;
  return at && !Number.isNaN(at.getTime()) ? at.toLocaleString() : '';
}

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function WatchersSection() {
  const rules = useStorage(watchersStorage, [] as WatchRule[]) ?? [];
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const add = async () => {
    const normalized = normalizeUrl(url);
    if (!normalized) {
      setError(t('watchers.invalidUrl'));
      return;
    }
    setError('');
    if (rules.some(r => r.url === normalized)) {
      setError(t('watchers.duplicate'));
      return;
    }
    const parsed = new URL(normalized);
    const rule: WatchRule = {
      id: newWatchId(),
      url: normalized,
      name: name.trim() || parsed.host + (parsed.pathname === '/' ? '' : parsed.pathname),
      createdAt: new Date().toISOString(),
      revision: 0,
      changes: [],
    };
    await watchersStorage.set(list => [...list, rule]);
    setUrl('');
    setName('');
  };

  const remove = async (id: string) => {
    await watchersStorage.set(list => list.filter(w => w.id !== id));
  };

  const checkNow = async (rule: WatchRule) => {
    setBusyId(rule.id);
    setError('');
    const result = await checkWatch(rule);
    if (result.error) setError(t('watchers.checkFailed', { message: result.error }));
    setBusyId('');
  };

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard title={t('watchers.title')} className="flex flex-col gap-3">
        <p className="text-sm text-nb-muted">{t('watchers.description')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="url"
            className={`${inputClass} min-w-48`}
            placeholder={t('watchers.urlPlaceholder')}
            value={url}
            onChange={e => setUrl(e.target.value)}
          />
          <input
            type="text"
            className={inputClass}
            placeholder={t('watchers.namePlaceholder')}
            value={name}
            onChange={e => setName(e.target.value)}
          />
          <button type="button" className={buttonClass} onClick={() => void add()}>
            {t('watchers.add')}
          </button>
        </div>
        {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}
      </SettingsCard>
      {rules.map(rule => {
        const latest = rule.changes[0];
        return (
          <SettingsCard key={rule.id} title={rule.name} className="flex flex-col gap-2">
            <a
              className="break-all text-sm text-nb-link underline"
              href={rule.url}
              target="_blank"
              rel="noreferrer">
              {rule.url}
            </a>
            <p className="text-xs text-nb-muted">
              {rule.lastCheckedAt
                ? t('watchers.lastChecked', { time: timeOf(rule.lastCheckedAt) })
                : t('watchers.neverChecked')}
            </p>
            {latest ? (
              <p className="text-sm">
                <span className="text-nb-muted">{timeOf(latest.at)}: </span>
                {latest.summary}
              </p>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                className={buttonClass}
                disabled={busyId === rule.id}
                onClick={() => void checkNow(rule)}>
                {t('watchers.checkNow')}
              </button>
              <button type="button" className={buttonClass} onClick={() => void remove(rule.id)}>
                {t('watchers.remove')}
              </button>
            </div>
          </SettingsCard>
        );
      })}
    </div>
  );
}
