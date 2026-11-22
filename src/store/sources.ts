// Chosen source tabs, per conversation. The user picks them in the panel; the worker reads them when a run starts and
// tells the agent which tabs to research. Nothing here drives the tabs: the agent still works through its normal tools.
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

/** The prompt block. Source numbers match the labels the panel shows under the answer. */
export function sourceBlock(tabs: SourceTab[]): string {
  if (!tabs.length) return '';
  return [
    '## Chosen sources',
    'The user picked these tabs as the sources for this task. Work in them first. When you report a fact, cite its evidence id and say which source number it came from.',
    '<sources>',
    ...tabs.map((tab, i) => `[Source ${i + 1}: ${tab.title}] ${tab.url}`),
    '</sources>',
  ].join('\n');
}
