import { getCachedWords, setCachedWords } from './storage';

const RAW_BASE =
  'https://raw.githubusercontent.com/monkeytypecom/monkeytype/master/frontend/static/languages';

/**
 * Fetch a Monkeytype word-list JSON and return the words array.
 * Results are cached in chrome.storage.local so subsequent loads are instant.
 */
export async function fetchWordList(name: string): Promise<string[]> {
  const cached = await getCachedWords(name);
  if (cached) return cached;

  const res  = await fetch(`${RAW_BASE}/${name}.json`);
  if (!res.ok) throw new Error(`Word list "${name}" not found (HTTP ${res.status})`);

  const data = await res.json() as { words: string[] };
  await setCachedWords(name, data.words);
  return data.words;
}

/** Fisher-Yates shuffle; returns a new array. */
export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Build an infinite text generator from a word pool.
 * Returns a function that pops the next word, re-shuffling when exhausted.
 */
export function makeWordStream(pool: string[]): () => string {
  let bag = shuffle(pool);
  return function nextWord() {
    if (!bag.length) bag = shuffle(pool);
    return bag.pop()!;
  };
}
