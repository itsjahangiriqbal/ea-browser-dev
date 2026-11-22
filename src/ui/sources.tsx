// The "Use these tabs as sources" picker. Plain checkboxes over the tabs of this window; the choice is saved for the
// conversation, so the worker sees it on the next run and the answer can show a source label under each used tab.
import { useEffect, useState } from 'react';
import { clearSources, setSources, sourcesStorage } from '@src/store/sources';
import type { SourceTab } from '@src/store/sources';
import { useStorage } from './hooks';
import { t } from './i18n';

export function useSources(conversationId?: string): SourceTab[] {
  const all = useStorage(sourcesStorage, {});
  return conversationId ? (all[conversationId] ?? []) : [];
}

function toSource(tab: chrome.tabs.Tab): SourceTab | null {
  return tab.id !== undefined && /^https?:/.test(tab.url ?? '')
    ? { id: tab.id, title: tab.title || tab.url || '', url: tab.url! }
    : null;
}

export function SourcePicker({ conversationId }: { conversationId?: string }) {
  const sources = useSources(conversationId);
  const [open, setOpen] = useState(false);
  const [tabs, setTabs] = useState<chrome.tabs.Tab[]>([]);

  useEffect(() => {
    if (!open) return;
    void chrome.tabs
      .query({ currentWindow: true })
      .then(setTabs)
      .catch(() => undefined);
  }, [open]);

  if (!conversationId) return null;
  const toggle = (source: SourceTab) => {
    const next = sources.some(s => s.id === source.id) ? sources.filter(s => s.id !== source.id) : [...sources, source];
    void setSources(conversationId, next);
  };

  return (
    <div className="px-2 pb-1">
      <button
        type="button"
        aria-expanded={open}
        className="rounded-full border border-nb-border bg-nb-surface px-2.5 py-0.5 text-xs text-nb-muted transition-colors hover:border-nb-accent hover:text-nb-fg"
        onClick={() => setOpen(value => !value)}>
        {sources.length ? t('sources.count', { count: sources.length }) : t('sources.pick')}
      </button>
      {open ? (
        <div
          role="group"
          aria-label={t('sources.pick')}
          className="mt-1 flex max-h-48 flex-col gap-1 overflow-y-auto rounded-xl border border-nb-border bg-nb-bg p-2 text-xs shadow-pop">
          {tabs.map(tab => {
            const source = toSource(tab);
            if (!source) return null;
            return (
              <label
                key={source.id}
                className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 hover:bg-nb-surface">
                <input
                  type="checkbox"
                  checked={sources.some(s => s.id === source.id)}
                  onChange={() => toggle(source)}
                />
                <span className="min-w-0 truncate">{source.title}</span>
              </label>
            );
          })}
          {sources.length ? (
            <button
              type="button"
              className="self-start text-nb-link underline"
              onClick={() => void clearSources(conversationId)}>
              {t('sources.clear')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
