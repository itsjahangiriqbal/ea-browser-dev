// Settings → Memory: the instructions you write and the short notes kept from earlier work. No tool can write the
// instructions; notes saved from a run always need your click first.
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, settingsStorage } from '@src/store/settings';
import { addMemory, editMemory, memoryStorage, removeMemory } from '@src/store/memory';
import { CUSTOM_INSTRUCTIONS_MAX } from '@src/store/types';
import { Button, Input, Switch } from '@src/ui/components';
import { useStorage } from '@src/ui/hooks';
import { t } from '@src/ui/i18n';
import { SettingsCard, SettingsRow } from './SettingsCard';

/**
 * Custom instructions: edited here only, kept as typed and saved after a pause or on leaving the field, so the stored
 * value never moves the caret.
 */
function CustomInstructions() {
  const settings = useStorage(settingsStorage, DEFAULT_SETTINGS);
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const value = draft ?? settings.customInstructions;
  const save = (text: string) => {
    clearTimeout(timer.current);
    void settingsStorage.set(s => ({ ...s, customInstructions: text })).then(() => setSaved(true));
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <SettingsCard
      title={t('agent.instructions')}
      description={t('agent.instructionsHint')}
      className="flex flex-col gap-2">
      <textarea
        aria-label={t('agent.instructions')}
        value={value}
        rows={6}
        maxLength={CUSTOM_INSTRUCTIONS_MAX}
        className="rounded-lg border border-nb-border bg-nb-bg px-3 py-2 text-[15px] leading-relaxed focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25"
        onChange={e => {
          const text = e.target.value;
          setDraft(text);
          setSaved(false);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => save(text), 600);
        }}
        onBlur={() => draft !== null && draft !== settings.customInstructions && save(draft)}
      />
      <p className="text-sm text-nb-muted">
        {t('agent.instructionsCount', {
          count: value.length.toLocaleString(),
          max: CUSTOM_INSTRUCTIONS_MAX.toLocaleString(),
        })}
        {saved && draft !== null && draft === settings.customInstructions ? ` · ${t('agent.instructionsSaved')}` : ''}
      </p>
    </SettingsCard>
  );
}

function SavedMemory() {
  const settings = useStorage(settingsStorage, DEFAULT_SETTINGS);
  const memories = useStorage(memoryStorage, []);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  return (
    <SettingsCard title={t('memory.savedTitle')} description={t('memory.savedHint')} className="flex flex-col gap-3">
      <SettingsRow label={t('memory.remember')} description={t('memory.rememberHint')}>
        <Switch
          aria-label={t('memory.remember')}
          checked={settings.remember}
          onChange={on => void settingsStorage.set(s => ({ ...s, remember: on }))}
        />
      </SettingsRow>
      <form
        className="flex gap-2"
        onSubmit={e => {
          e.preventDefault();
          if (!draft.trim()) return;
          const text = draft;
          setDraft('');
          void addMemory({ text, source: 'user' });
        }}>
        <Input
          aria-label={t('memory.add')}
          value={draft}
          maxLength={400}
          placeholder={t('memory.add')}
          onChange={e => setDraft(e.target.value)}
        />
        <Button type="submit">{t('memory.add')}</Button>
      </form>
      {memories.length === 0 ? <p className="text-sm text-nb-muted">{t('memory.empty')}</p> : null}
      <ul className="flex flex-col gap-2">
        {memories.map(memory =>
          editing === memory.id ? (
            <li key={memory.id}>
              <form
                className="flex gap-2"
                onSubmit={e => {
                  e.preventDefault();
                  void editMemory(memory.id, editText);
                  setEditing(null);
                }}>
                <Input aria-label={t('memory.add')} value={editText} onChange={e => setEditText(e.target.value)} />
                <Button type="submit">{t('agent.instructionsSaved')}</Button>
              </form>
            </li>
          ) : (
            <li
              key={memory.id}
              className="flex flex-col gap-1 rounded-lg border border-nb-border bg-nb-bg px-2.5 py-2 text-sm">
              <button
                type="button"
                className="text-left leading-relaxed hover:underline"
                title={t('memory.add')}
                onClick={() => {
                  setEditing(memory.id);
                  setEditText(memory.text);
                }}>
                {memory.text}
              </button>
              <div className="flex items-center justify-between text-xs text-nb-muted">
                <span>{memory.source === 'saved' ? t('panel.remember') : t('memory.add')}</span>
                <button type="button" className="underline" onClick={() => void removeMemory(memory.id)}>
                  {t('memory.delete')}
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
    </SettingsCard>
  );
}

export function MemorySection() {
  return (
    <div className="flex flex-col gap-6">
      <h2 className="sr-only">{t('settings.nav.memory')}</h2>
      <CustomInstructions />
      <SavedMemory />
    </div>
  );
}
