// A small local reading list: links the user wants to come back to, kept in the browser with no sync and no account.
import { createStorage } from './storage';

export interface ReadingItem {
  url: string;
  title: string;
  savedAt: string;
}

export const READING_MAX = 50;
export const readingStorage = createStorage<ReadingItem[]>('nb.reading', [], { liveUpdate: true });

export async function addReading(url: string, title?: string): Promise<void> {
  await readingStorage.set(list =>
    [
      { url, title: (title || url).trim() || url, savedAt: new Date().toISOString() },
      ...list.filter(i => i.url !== url),
    ].slice(0, READING_MAX),
  );
}

export async function removeReading(url: string): Promise<void> {
  await readingStorage.set(list => list.filter(item => item.url !== url));
}
