// Chosen source tabs, per conversation. The user picks them in the panel; the worker reads them when a run starts and
// tells the agent which tabs to research. Nothing here drives the tabs: the agent still works through its normal tools.
import { safePromptText } from './prompt-safe';
import { createStorage } from './storage';

export interface SourceTab {
  id: number;
  title: string;
  url: string;
}

export const sourcesStorage = createStorage<Record<string, SourceTab[]>>('nb.sources', {}, { liveUpdate: true });

export async function setSources(conversationId: string, tabs: SourceTab[]): Promise<void> {
  await sourcesStorage.set(all => ({ ...all, [conversationId]: tabs }));
}

export async function clearSources(conversationId: string): Promise<void> {
  await sourcesStorage.set(all => {
    const next = { ...all };
    delete next[conversationId];
    return next;
  });
}

/** A URL for matching: navigation, a trailing slash or a tracking query must not hide a source that was read. */
export function canonicalUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const query = [...parsed.searchParams.entries()]
      .filter(([key]) => !/^(utm_|fbclid|gclid|mc_)/i.test(key))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('&');
    return `${parsed.protocol}//${parsed.host.toLowerCase()}${parsed.pathname.replace(/\/$/, '')}${query ? `?${query}` : ''}`;
  } catch {
    return url.trim();
  }
}

/** The prompt block. Source numbers match the labels the panel shows under the answer. */
export function sourceBlock(tabs: SourceTab[]): string {
  if (!tabs.length) return '';
  return [
    '## Chosen sources',
    'The user picked these tabs as the sources for this task. Work in them first. When you report a fact, cite its evidence id and say which source number it came from.',
    '<sources>',
    ...tabs.map((tab, i) => `[Source ${i + 1}: ${safePromptText(tab.title, 120)}] ${safePromptText(tab.url, 500)}`),
    '</sources>',
  ].join('\n');
}
