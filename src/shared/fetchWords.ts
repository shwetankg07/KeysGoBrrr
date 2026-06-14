import { getCachedWords, setCachedWords } from './storage';

const LANG_BASE =
  'https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/languages';
const QUOTE_BASE =
  'https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/quotes';

// Keys whose content lives in the quotes/ folder with the groups[][] schema.
// All other keys are assumed to be language lists with the { words: [] } schema.
const QUOTE_KEYS = new Set(['quotes']);

// Maps a quote list key to its actual filename in the quotes/ folder.
const QUOTE_FILE: Record<string, string> = {
  quotes: 'english',
};

// ── Schema types ──────────────────────────────────────────────────────────────

interface LangJson {
  words: string[];
}

interface QuoteEntry {
  text:   string;
  source: string;
}

interface QuoteJson {
  // groups contains integer pairs for length thresholds, e.g. [[0,15],[16,30]].
  // The actual quote objects live in the top-level `quotes` array.
  groups: number[][];
  quotes: QuoteEntry[];
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Fetch a word list or quote list from Monkeytype's GitHub repository.
 *
 * Language lists → /languages/{name}.json → { words: string[] }
 * Quote lists    → /quotes/{name}.json    → { groups: QuoteEntry[][] }
 *
 * For quotes, each entry's full `.text` string becomes a single "word" in
 * the pool. The engine's word-stream inserts a space separator between draws,
 * so the individual words inside each quote are preserved naturally.
 *
 * Results are stored in chrome.storage.local so subsequent calls are instant.
 */
export async function fetchWordList(name: string): Promise<string[]> {
  const cached = await getCachedWords(name);
  if (cached) return cached;

  let words: string[];

  if (QUOTE_KEYS.has(name)) {
    const file = QUOTE_FILE[name] ?? name;
    const res  = await fetch(`${QUOTE_BASE}/${file}.json`);
    if (!res.ok) throw new Error(`Quote list "${name}" not found (HTTP ${res.status})`);

    const data = await res.json() as QuoteJson;
    // groups[] holds length-threshold pairs, not quote objects — ignore it.
    // The actual quotes live in the top-level quotes[] array.
    words = data.quotes.map(q => q.text);
  } else {
    const res = await fetch(`${LANG_BASE}/${name}.json`);
    if (!res.ok) throw new Error(`Word list "${name}" not found (HTTP ${res.status})`);

    const data = await res.json() as LangJson;
    words = data.words;
  }

  await setCachedWords(name, words);
  return words;
}

// ── Utilities ─────────────────────────────────────────────────────────────────

/** Fisher-Yates shuffle; returns a new array, never mutates the original. */
export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Build an infinite word generator from a pool.
 * Re-shuffles automatically when the bag empties so the stream never repeats
 * the same sequence twice in a row.
 */
export function makeWordStream(pool: string[]): () => string {
  let bag = shuffle(pool);
  return function nextWord() {
    if (!bag.length) bag = shuffle(pool);
    return bag.pop()!;
  };
}
