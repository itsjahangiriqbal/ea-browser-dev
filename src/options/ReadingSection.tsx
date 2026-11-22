// Settings → Reading list: links saved from answers in this browser only.
import { readingStorage, removeReading } from '@src/store/reading';
import { useStorage } from '@src/ui/hooks';
import { t } from '@src/ui/i18n';
import { SettingsCard } from './SettingsCard';

export function ReadingSection() {
  const items = useStorage(readingStorage, []);
  return (
    <SettingsCard title={t('reading.title')} className="flex flex-col gap-2">
      {items.length === 0 ? <p className="text-sm text-nb-muted">{t('reading.empty')}</p> : null}
      <ul className="flex flex-col gap-2">
        {items.map(item => (
          <li key={item.url} className="flex flex-col gap-1 rounded-lg border border-nb-border px-2.5 py-2 text-sm">
            <a className="break-all text-nb-link underline" href={item.url} target="_blank" rel="noreferrer">
              {item.title}
            </a>
            <div className="flex items-center justify-between text-xs text-nb-muted">
              <span>{new Date(item.savedAt).toLocaleDateString()}</span>
              <button type="button" className="underline" onClick={() => void removeReading(item.url)}>
                {t('reading.remove')}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
}
